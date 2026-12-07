#!/usr/bin/env python3
"""Announcer audio pipeline for the Madden 27 reaction mod.

Works on commentary clips exported as WAV files from a Frostbite mod editor.
It never changes the exported files: retuned copies go to a separate folder,
ready to import back with the editor.

    catalog  measure every clip and sort it into a reaction category
    report   show, per category, how late the calls start and how loud they are
    process  write retuned copies (less dead air, energy matched to the moment)

Rules live in config/reactions.toml. See README.md for the full workflow.
"""

from __future__ import annotations

import argparse
import csv
import math
import re
import statistics
import sys
import tomllib
import wave
from dataclasses import dataclass, fields
from pathlib import Path

import numpy as np

DEFAULT_CONFIG = Path(__file__).resolve().parent.parent / "config" / "reactions.toml"
FRAME_MS = 10
SKIP_CATEGORIES = {"", "unsorted", "skip"}
CATALOG_FIELDS = [
    "file", "auto_category", "category", "transcript", "notes",
    "duration_ms", "sample_rate", "channels", "bit_depth",
    "lead_silence_ms", "tail_silence_ms", "active_rms_dbfs", "peak_dbfs",
]
USER_FIELDS = ("category", "transcript", "notes")
MANIFEST_FIELDS = [
    "file", "category", "duration_ms_before", "duration_ms_after",
    "lead_ms_before", "lead_ms_after", "tail_ms_before", "tail_ms_after",
    "gain_db", "peak_limited",
]


# --------------------------------------------------------------------------- config

@dataclass(frozen=True)
class Rule:
    silence_threshold_dbfs: float = -50.0
    max_lead_silence_ms: float = 150.0
    keep_preroll_ms: float = 30.0
    max_tail_silence_ms: float = 300.0
    keep_tail_ms: float = 150.0
    fade_ms: float = 5.0
    peak_ceiling_dbfs: float = -1.0
    max_boost_db: float = 6.0
    max_cut_db: float = 9.0
    trim_lead: bool = True
    trim_tail: bool = True
    target_rms_dbfs: float | None = None


RULE_KEYS = {f.name for f in fields(Rule)}
CATEGORY_ONLY_KEYS = {"description", "events", "keywords", "match_transcript"}


@dataclass
class Category:
    name: str
    rule: Rule
    keywords: list[str]
    match_transcript: bool
    description: str = ""


@dataclass
class Config:
    defaults: Rule
    categories: dict[str, Category]  # in matching order


class ConfigError(Exception):
    pass


def load_config(path: Path) -> Config:
    try:
        with open(path, "rb") as fh:
            data = tomllib.load(fh)
    except FileNotFoundError:
        raise ConfigError(f"config file not found: {path}") from None
    except tomllib.TOMLDecodeError as exc:
        raise ConfigError(f"{path}: {exc}") from None

    raw_defaults = data.get("defaults", {})
    _check_keys(raw_defaults, RULE_KEYS, "[defaults]")
    defaults = Rule(**raw_defaults)

    raw_categories = data.get("categories", {})
    order = data.get("order", list(raw_categories))
    for name in order:
        if name not in raw_categories:
            raise ConfigError(f"`order` lists '{name}' but there is no [categories.{name}]")
    missing = [n for n in raw_categories if n not in order]
    if missing:
        raise ConfigError(f"categories missing from `order`: {', '.join(missing)}")

    categories: dict[str, Category] = {}
    for name in order:
        if name in SKIP_CATEGORIES:
            raise ConfigError(f"'{name}' is reserved and cannot be a category name")
        raw = raw_categories[name]
        _check_keys(raw, RULE_KEYS | CATEGORY_ONLY_KEYS, f"[categories.{name}]")
        overrides = {k: v for k, v in raw.items() if k in RULE_KEYS}
        rule = Rule(**{**raw_defaults, **overrides})
        categories[name] = Category(
            name=name,
            rule=rule,
            keywords=list(raw.get("keywords", [])),
            match_transcript=bool(raw.get("match_transcript", True)),
            description=" ".join(str(raw.get("description", "")).split()),
        )
    return Config(defaults=defaults, categories=categories)


def _check_keys(table: dict, allowed: set[str], where: str) -> None:
    unknown = sorted(set(table) - allowed)
    if unknown:
        raise ConfigError(f"{where}: unknown setting(s): {', '.join(unknown)}")


# --------------------------------------------------------------------------- tagging

def normalize_words(text: str) -> str:
    """'TouchdownCall_03' -> ' touchdown call 03 ' for whole-word matching."""
    text = re.sub(r"([a-z])([A-Z])", r"\1 \2", text)
    text = re.sub(r"([A-Za-z])(\d)", r"\1 \2", text)
    text = re.sub(r"(\d)([A-Za-z])", r"\1 \2", text)
    words = [w for w in re.split(r"[^a-z0-9]+", text.lower()) if w]
    return " " + " ".join(words) + " "


def auto_category(config: Config, rel_path: str, transcript: str = "") -> str:
    path_words = normalize_words(str(Path(rel_path).with_suffix("")))
    transcript_words = normalize_words(transcript)
    for category in config.categories.values():
        haystack = path_words + (transcript_words if category.match_transcript else "")
        for keyword in category.keywords:
            needle = normalize_words(keyword)
            if needle.strip() and needle in haystack:
                return category.name
    return "unsorted"


# --------------------------------------------------------------------------- audio

@dataclass
class Audio:
    samples: np.ndarray  # float64, shape (frames, channels), range [-1, 1)
    sample_rate: int
    sample_width: int  # bytes per sample: 1, 2, 3 or 4


def read_wav(path: Path) -> Audio:
    with wave.open(str(path), "rb") as wf:
        channels = wf.getnchannels()
        width = wf.getsampwidth()
        rate = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    return Audio(_decode(raw, width).reshape(-1, channels), rate, width)


def write_wav(path: Path, audio: Audio) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(audio.samples.shape[1])
        wf.setsampwidth(audio.sample_width)
        wf.setframerate(audio.sample_rate)
        wf.writeframes(_encode(audio.samples, audio.sample_width))


def _decode(raw: bytes, width: int) -> np.ndarray:
    if width == 1:
        return (np.frombuffer(raw, np.uint8).astype(np.float64) - 128.0) / 128.0
    if width == 2:
        return np.frombuffer(raw, "<i2").astype(np.float64) / 32768.0
    if width == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)
        v = np.where(v >= 1 << 23, v - (1 << 24), v)
        return v.astype(np.float64) / float(1 << 23)
    if width == 4:
        return np.frombuffer(raw, "<i4").astype(np.float64) / float(1 << 31)
    raise ValueError(f"unsupported sample width: {width} bytes")


def _encode(samples: np.ndarray, width: int) -> bytes:
    flat = samples.reshape(-1)
    if width == 1:
        return np.clip(np.round(flat * 128.0) + 128.0, 0, 255).astype(np.uint8).tobytes()
    scale = {2: 1 << 15, 3: 1 << 23, 4: 1 << 31}.get(width)
    if scale is None:
        raise ValueError(f"unsupported sample width: {width} bytes")
    v = np.clip(np.round(flat * scale), -scale, scale - 1).astype(np.int64)
    if width == 2:
        return v.astype("<i2").tobytes()
    if width == 4:
        return v.astype("<i4").tobytes()
    v = v & 0xFFFFFF
    return np.stack([v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF], axis=1).astype(np.uint8).tobytes()


def to_db(value: float) -> float:
    return 20.0 * math.log10(value) if value > 0 else -math.inf


@dataclass
class Analysis:
    duration_ms: float
    lead_ms: float
    tail_ms: float
    active_rms_dbfs: float  # loudness of the spoken part (first to last non-silent slice)
    peak_dbfs: float
    start: int  # first sample of the spoken part
    end: int  # one past the last sample of the spoken part
    silent: bool


def analyze(audio: Audio, threshold_dbfs: float) -> Analysis:
    x = audio.samples
    n = len(x)
    rate = audio.sample_rate
    duration_ms = n * 1000.0 / rate
    peak = to_db(float(np.abs(x).max())) if n else -math.inf
    frame = max(1, int(rate * FRAME_MS / 1000))
    n_frames = math.ceil(n / frame)
    if n_frames == 0:
        return Analysis(0.0, 0.0, 0.0, -math.inf, -math.inf, 0, 0, True)
    padded = np.pad(x, ((0, n_frames * frame - n), (0, 0)))
    frame_rms = np.sqrt(np.mean(padded.reshape(n_frames, frame, -1) ** 2, axis=1)).max(axis=1)
    active = np.flatnonzero(frame_rms >= 10 ** (threshold_dbfs / 20.0))
    if active.size == 0:
        return Analysis(duration_ms, duration_ms, 0.0, -math.inf, peak, 0, 0, True)
    start = int(active[0]) * frame
    end = min(n, (int(active[-1]) + 1) * frame)
    rms = float(np.sqrt(np.mean(x[start:end] ** 2)))
    return Analysis(
        duration_ms=duration_ms,
        lead_ms=start * 1000.0 / rate,
        tail_ms=(n - end) * 1000.0 / rate,
        active_rms_dbfs=to_db(rms),
        peak_dbfs=peak,
        start=start,
        end=end,
        silent=False,
    )


@dataclass
class Change:
    changed: bool
    duration_ms_before: float
    duration_ms_after: float
    lead_ms_before: float
    lead_ms_after: float
    tail_ms_before: float
    tail_ms_after: float
    gain_db: float
    peak_limited: bool
    note: str = ""


def process_audio(audio: Audio, rule: Rule) -> tuple[Audio, Change]:
    """Return a retuned copy of `audio` and a record of what changed."""
    an = analyze(audio, rule.silence_threshold_dbfs)
    x = audio.samples
    n = len(x)
    rate = audio.sample_rate

    def samples(ms: float) -> int:
        return int(round(rate * ms / 1000.0))

    def unchanged(note: str) -> tuple[Audio, Change]:
        return audio, Change(False, an.duration_ms, an.duration_ms, an.lead_ms, an.lead_ms,
                             an.tail_ms, an.tail_ms, 0.0, False, note)

    if an.silent:
        return unchanged("silent clip")

    start, end = 0, n
    if rule.trim_lead and an.lead_ms > rule.max_lead_silence_ms:
        start = max(0, an.start - samples(rule.keep_preroll_ms))
    if rule.trim_tail and an.tail_ms > rule.max_tail_silence_ms:
        end = min(n, an.end + samples(rule.keep_tail_ms))
    y = x[start:end].copy()

    fade = min(samples(rule.fade_ms), len(y))
    if fade > 0 and start > 0:
        y[:fade] *= np.linspace(0.0, 1.0, fade, endpoint=False)[:, None]
    if fade > 0 and end < n:
        y[-fade:] *= np.linspace(1.0, 0.0, fade, endpoint=False)[:, None]

    gain_db, limited = 0.0, False
    if rule.target_rms_dbfs is not None:
        wanted = rule.target_rms_dbfs - an.active_rms_dbfs
        wanted = max(-rule.max_cut_db, min(rule.max_boost_db, wanted))
        headroom = rule.peak_ceiling_dbfs - to_db(float(np.abs(y).max()))
        if wanted > headroom:
            wanted, limited = headroom, True
        if abs(wanted) >= 0.1:
            gain_db = wanted
            y *= 10 ** (gain_db / 20.0)

    if start == 0 and end == n and gain_db == 0.0:
        return unchanged("already within the rules")

    return Audio(y, rate, audio.sample_width), Change(
        changed=True,
        duration_ms_before=an.duration_ms,
        duration_ms_after=len(y) * 1000.0 / rate,
        lead_ms_before=an.lead_ms,
        lead_ms_after=(an.start - start) * 1000.0 / rate,
        tail_ms_before=an.tail_ms,
        tail_ms_after=(end - an.end) * 1000.0 / rate,
        gain_db=gain_db,
        peak_limited=limited,
    )


# --------------------------------------------------------------------------- csv helpers

def fmt(value: float) -> str:
    if math.isinf(value):
        return "-inf"
    return f"{value:.1f}"


def read_catalog(path: Path) -> list[dict[str, str]]:
    with open(path, newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def write_csv(path: Path, field_names: list[str], rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=field_names)
        writer.writeheader()
        writer.writerows(rows)


def effective_category(row: dict[str, str]) -> str:
    return (row.get("category") or "").strip() or (row.get("auto_category") or "").strip()


def wav_files(root: Path) -> list[Path]:
    return sorted(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() == ".wav")


# --------------------------------------------------------------------------- commands

def cmd_catalog(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    source = Path(args.export_dir)
    if not source.is_dir():
        print(f"error: {source} is not a folder", file=sys.stderr)
        return 2
    catalog_path = Path(args.output)
    previous = {}
    if catalog_path.exists():
        previous = {row["file"]: row for row in read_catalog(catalog_path)}

    rows, unreadable = [], []
    for path in wav_files(source):
        rel = path.relative_to(source).as_posix()
        try:
            audio = read_wav(path)
        except (wave.Error, EOFError, ValueError) as exc:
            unreadable.append(f"{rel}: {exc}")
            continue
        kept = {k: previous.get(rel, {}).get(k, "") for k in USER_FIELDS}
        an = analyze(audio, config.defaults.silence_threshold_dbfs)
        rows.append({
            "file": rel,
            "auto_category": auto_category(config, rel, kept["transcript"]),
            **kept,
            "duration_ms": fmt(an.duration_ms),
            "sample_rate": audio.sample_rate,
            "channels": audio.samples.shape[1],
            "bit_depth": audio.sample_width * 8,
            "lead_silence_ms": fmt(an.lead_ms),
            "tail_silence_ms": fmt(an.tail_ms),
            "active_rms_dbfs": fmt(an.active_rms_dbfs),
            "peak_dbfs": fmt(an.peak_dbfs),
        })

    write_csv(catalog_path, CATALOG_FIELDS, rows)
    counts: dict[str, int] = {}
    for row in rows:
        counts[effective_category(row)] = counts.get(effective_category(row), 0) + 1
    print(f"Catalogued {len(rows)} clip(s) into {catalog_path}")
    for name in [*config.categories, "unsorted", "skip"]:
        if counts.get(name):
            print(f"  {name:<14}{counts.pop(name):>6}")
    for name, count in sorted(counts.items()):
        print(f"  {name:<14}{count:>6}   (not a category in the config: will be skipped)")
    gone = sorted(set(previous) - {r["file"] for r in rows})
    if gone:
        print(f"Dropped {len(gone)} catalog row(s) whose file is no longer in the export.")
    if unreadable:
        print(f"Could not read {len(unreadable)} file(s) (only PCM WAV is supported):")
        for line in unreadable:
            print(f"  {line}")
    return 0


def cmd_report(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    rows = read_catalog(Path(args.catalog))
    groups: dict[str, list[dict[str, str]]] = {}
    for row in rows:
        groups.setdefault(effective_category(row), []).append(row)

    def num(row: dict[str, str], key: str) -> float:
        return float(row[key]) if row.get(key) not in (None, "", "-inf") else -math.inf

    print("| Category | Clips | Median start delay | Slow starts | Median speech level | Target level |")
    print("|---|---:|---:|---:|---:|---:|")
    for name, category in config.categories.items():
        group = groups.pop(name, [])
        rule = category.rule
        if not group:
            print(f"| {name} | 0 | | | | |")
            continue
        leads = [num(r, "lead_silence_ms") for r in group]
        levels = [v for v in (num(r, "active_rms_dbfs") for r in group) if not math.isinf(v)]
        slow = sum(1 for v in leads if v > rule.max_lead_silence_ms) if rule.trim_lead else 0
        target = fmt(rule.target_rms_dbfs) + " dBFS" if rule.target_rms_dbfs is not None else "keep"
        level = fmt(statistics.median(levels)) + " dBFS" if levels else "-"
        print(f"| {name} | {len(group)} | {statistics.median(leads):.0f} ms | {slow} | {level} | {target} |")
    for name, group in sorted(groups.items()):
        label = name or "unsorted"
        print(f"| {label} (not processed) | {len(group)} | | | | |")
    print()
    print("Slow starts: clips whose first word comes later than the category allows;")
    print("`process` trims them so the call lands sooner after the play.")
    return 0


def cmd_process(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    source = Path(args.export_dir).resolve()
    out = Path(args.output).resolve()
    if out == source or source in out.parents:
        print("error: the output folder must be outside the export folder, "
              "so originals are never overwritten", file=sys.stderr)
        return 2
    rows = read_catalog(Path(args.catalog))

    manifest, skipped, unchanged, unknown, missing = [], 0, 0, set(), []
    for row in rows:
        name = effective_category(row)
        if name in SKIP_CATEGORIES:
            skipped += 1
            continue
        category = config.categories.get(name)
        if category is None:
            unknown.add(name)
            skipped += 1
            continue
        src = source / row["file"]
        dest = out / row["file"]
        if not src.is_file():
            missing.append(row["file"])
            continue
        if dest.resolve() == src.resolve():
            print(f"error: refusing to overwrite original {src}", file=sys.stderr)
            return 2
        result, change = process_audio(read_wav(src), category.rule)
        if not change.changed:
            unchanged += 1
            continue
        if not args.dry_run:
            write_wav(dest, result)
        manifest.append({
            "file": row["file"],
            "category": name,
            "duration_ms_before": fmt(change.duration_ms_before),
            "duration_ms_after": fmt(change.duration_ms_after),
            "lead_ms_before": fmt(change.lead_ms_before),
            "lead_ms_after": fmt(change.lead_ms_after),
            "tail_ms_before": fmt(change.tail_ms_before),
            "tail_ms_after": fmt(change.tail_ms_after),
            "gain_db": fmt(change.gain_db),
            "peak_limited": "yes" if change.peak_limited else "",
        })

    if args.dry_run:
        print(f"Dry run: {len(manifest)} clip(s) would be retuned, nothing written.")
        for entry in manifest[:20]:
            print(f"  {entry['file']}: start {entry['lead_ms_before']} -> {entry['lead_ms_after']} ms, "
                  f"gain {entry['gain_db']} dB")
        if len(manifest) > 20:
            print(f"  ... and {len(manifest) - 20} more")
    else:
        write_csv(out / "manifest.csv", MANIFEST_FIELDS, manifest)
        print(f"Retuned {len(manifest)} clip(s) into {out} (list in manifest.csv).")
    print(f"Already within the rules: {unchanged}. Skipped (unsorted/skip): {skipped}.")
    if unknown:
        print(f"Categories not in the config, skipped: {', '.join(sorted(unknown))}")
    if missing:
        print(f"{len(missing)} catalogued file(s) not found in the export; re-run `catalog`.")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("-c", "--config", type=Path, default=DEFAULT_CONFIG,
                        help="rules file (default: config/reactions.toml)")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("catalog", help="measure and categorise exported clips")
    p.add_argument("export_dir", help="folder of WAV files exported from the mod editor")
    p.add_argument("-o", "--output", default="catalog.csv", help="catalog file (default: catalog.csv)")
    p.set_defaults(func=cmd_catalog)

    p = sub.add_parser("report", help="summarise timing and levels per category")
    p.add_argument("catalog", nargs="?", default="catalog.csv")
    p.set_defaults(func=cmd_report)

    p = sub.add_parser("process", help="write retuned copies of the clips")
    p.add_argument("export_dir", help="the same folder given to `catalog`")
    p.add_argument("-o", "--output", required=True, help="folder for retuned copies (outside export_dir)")
    p.add_argument("--catalog", default="catalog.csv")
    p.add_argument("--dry-run", action="store_true", help="show what would change, write nothing")
    p.set_defaults(func=cmd_process)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except ConfigError as exc:
        print(f"config error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
