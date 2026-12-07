import csv
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import announcer_tool as at  # noqa: E402

RATE = 48000


def clip(lead_ms, speech_ms, tail_ms, level=0.1, channels=1):
    """Silence, a tone standing in for speech at the given amplitude, silence."""
    n_lead = int(RATE * lead_ms / 1000)
    n_speech = int(RATE * speech_ms / 1000)
    n_tail = int(RATE * tail_ms / 1000)
    t = np.arange(n_speech) / RATE
    tone = level * np.sin(2 * np.pi * 220 * t)
    mono = np.concatenate([np.zeros(n_lead), tone, np.zeros(n_tail)])
    return np.repeat(mono[:, None], channels, axis=1)


def save(path, samples, width=2):
    at.write_wav(path, at.Audio(samples, RATE, width))


@pytest.fixture
def config():
    return at.load_config(at.DEFAULT_CONFIG)


@pytest.mark.parametrize("width", [1, 2, 3, 4])
def test_round_trip_keeps_format(tmp_path, width):
    samples = clip(10, 50, 10, level=0.5, channels=2)
    save(tmp_path / "a.wav", samples, width)
    audio = at.read_wav(tmp_path / "a.wav")
    assert audio.sample_width == width
    assert audio.samples.shape == samples.shape
    tolerance = 1 / 64 if width == 1 else 1e-4
    assert np.max(np.abs(audio.samples - samples)) < tolerance


def test_analyze_finds_speech(tmp_path):
    save(tmp_path / "a.wav", clip(400, 1000, 600, level=0.1))
    an = at.analyze(at.read_wav(tmp_path / "a.wav"), -50)
    assert an.lead_ms == pytest.approx(400, abs=10)
    assert an.tail_ms == pytest.approx(600, abs=10)
    assert an.active_rms_dbfs == pytest.approx(20 * np.log10(0.1 / np.sqrt(2)), abs=0.3)


def test_auto_category(config):
    assert at.auto_category(config, "comm/TouchdownCall_03.wav") == "must_call"
    assert at.auto_category(config, "comm/pbp/Incomplete-07.wav") == "routine"
    assert at.auto_category(config, "comm/PlayerName_Smith.wav") == "stitch"
    assert at.auto_category(config, "comm/line_0412.wav") == "unsorted"
    # transcripts count for full lines...
    assert at.auto_category(config, "comm/line_0412.wav", "He's sacked at the 30!") == "big_play"
    # ...but stitch words in a transcript don't hijack a full sentence
    assert at.auto_category(config, "comm/line_9.wav", "Touchdown! 80 yards!") == "must_call"
    # whole words only: "pickup" is not "pick"
    assert at.auto_category(config, "comm/pickup_truck.wav") == "unsorted"


def test_must_call_is_trimmed_and_lifted(config):
    audio = at.Audio(clip(400, 1000, 900, level=0.05), RATE, 2)
    out, change = at.process_audio(audio, config.categories["must_call"].rule)
    rule = config.categories["must_call"].rule
    assert change.changed
    assert change.lead_ms_after == pytest.approx(rule.keep_preroll_ms, abs=1)
    assert change.tail_ms_after == pytest.approx(rule.keep_tail_ms, abs=1)
    assert change.gain_db > 0
    after = at.analyze(out, rule.silence_threshold_dbfs)
    assert after.lead_ms < 40
    assert after.peak_dbfs <= rule.peak_ceiling_dbfs + 0.05


def test_gain_respects_peak_ceiling(config):
    rule = config.categories["must_call"].rule
    audio = at.Audio(clip(0, 500, 0, level=0.85), RATE, 2)  # peak about -1.4 dBFS
    out, change = at.process_audio(audio, rule)
    assert at.analyze(out, -50).peak_dbfs <= rule.peak_ceiling_dbfs + 0.05


def test_filler_is_lowered(config):
    rule = config.categories["color_filler"].rule
    audio = at.Audio(clip(100, 1000, 100, level=0.5), RATE, 2)
    _, change = at.process_audio(audio, rule)
    assert change.gain_db < 0
    assert change.gain_db >= -rule.max_cut_db


def test_stitch_is_left_alone(config):
    audio = at.Audio(clip(400, 500, 900, level=0.05), RATE, 2)
    out, change = at.process_audio(audio, config.categories["stitch"].rule)
    assert not change.changed
    assert out is audio


def run(*argv):
    return at.main([str(a) for a in argv])


def test_full_workflow(tmp_path, capsys):
    export = tmp_path / "export"
    save(export / "comm" / "TouchdownCall_01.wav", clip(500, 800, 800, level=0.05), width=3)
    save(export / "comm" / "PlayerName_Jones.wav", clip(300, 400, 300, level=0.05))
    save(export / "comm" / "line_0001.wav", clip(300, 400, 300, level=0.05))
    original = (export / "comm" / "TouchdownCall_01.wav").read_bytes()
    catalog = tmp_path / "catalog.csv"

    assert run("catalog", export, "-o", catalog) == 0
    rows = {r["file"]: r for r in at.read_catalog(catalog)}
    assert rows["comm/TouchdownCall_01.wav"]["auto_category"] == "must_call"
    assert rows["comm/line_0001.wav"]["auto_category"] == "unsorted"

    # manual edits survive a re-catalog
    rows["comm/line_0001.wav"]["category"] = "big_play"
    rows["comm/line_0001.wav"]["notes"] = "sack call, checked in game"
    at.write_csv(catalog, at.CATALOG_FIELDS, list(rows.values()))
    assert run("catalog", export, "-o", catalog) == 0
    rows = {r["file"]: r for r in at.read_catalog(catalog)}
    assert rows["comm/line_0001.wav"]["category"] == "big_play"
    assert rows["comm/line_0001.wav"]["notes"] == "sack call, checked in game"

    assert run("report", catalog) == 0
    assert "| must_call | 1 |" in capsys.readouterr().out

    out = tmp_path / "retuned"
    assert run("process", export, "-o", out, "--catalog", catalog, "--dry-run") == 0
    assert not out.exists()

    assert run("process", export, "-o", out, "--catalog", catalog) == 0
    assert (export / "comm" / "TouchdownCall_01.wav").read_bytes() == original
    assert (out / "comm" / "TouchdownCall_01.wav").exists()
    assert (out / "comm" / "line_0001.wav").exists()
    assert not (out / "comm" / "PlayerName_Jones.wav").exists()  # stitch: untouched
    retuned = at.read_wav(out / "comm" / "TouchdownCall_01.wav")
    assert retuned.sample_width == 3 and retuned.sample_rate == RATE
    with open(out / "manifest.csv", newline="") as fh:
        assert {r["file"] for r in csv.DictReader(fh)} == {
            "comm/TouchdownCall_01.wav", "comm/line_0001.wav"}


def test_refuses_output_inside_export(tmp_path):
    export = tmp_path / "export"
    save(export / "TouchdownCall.wav", clip(500, 500, 500))
    catalog = tmp_path / "catalog.csv"
    run("catalog", export, "-o", catalog)
    assert run("process", export, "-o", export / "out", "--catalog", catalog) == 2
    assert run("process", export, "-o", export, "--catalog", catalog) == 2


def test_config_errors(tmp_path):
    bad = tmp_path / "bad.toml"
    bad.write_text('order = ["a"]\n[categories.a]\ntrim_lead = true\nloudness = 3\n')
    with pytest.raises(at.ConfigError, match="loudness"):
        at.load_config(bad)
    bad.write_text('order = ["a", "b"]\n[categories.a]\n')
    with pytest.raises(at.ConfigError, match="'b'"):
        at.load_config(bad)
