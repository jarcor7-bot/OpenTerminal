# Announcer reaction mod: Madden 27 and College Football 27

Makes the game's own announcer lines react like a broadcast, in Madden 27 and
College Football 27 (same engine, same tools): the
plays that change the game get called instantly and with full energy, routine
snaps stay calm, and filler sits underneath. It uses only the game's existing
commentary, and only for **PC, offline modes**.

- [docs/reaction-design.md](docs/reaction-design.md): the blueprint. Reaction
  tiers, what each event should sound like, the test plan.
- [docs/asset-discovery.md](docs/asset-discovery.md): finding the commentary
  in the game files with a mod editor, and a log for what you find.
- `config/reactions.toml`: the tuning rules (one category per tier).
- `tools/announcer_tool.py`: the audio pipeline.
- [plugin/](plugin/README.md): step 2 of the runtime plugin, a load test
  that proves code can run inside the game through Frosty Mod Manager
  (Madden 27) or MMC (College Football 27).

## What the pipeline does

For every exported commentary clip it:

1. **Sorts it into a tier** (`must_call`, `big_play`, `situational`, `routine`,
   `color_filler`, or `stitch`) from words in its file name or transcript.
2. **Trims dead air** before the first word, so the call lands sooner after
   the play. Big moments get the tightest start.
3. **Re-levels the spoken part** so touchdowns are louder than incompletions,
   which are louder than filler, without ever clipping.

Stitch pieces (names, numbers, yard lines) are never touched, and neither is
anything it can't classify. Retuned copies keep the original sample rate,
channels and bit depth, go to a separate folder, and the originals are never
modified.

## Setup

Requires Python 3.11+ and numpy.

```
pip install -r requirements.txt
```

## Workflow

Commands below are run from this folder. `-c other.toml` (before the command
name) uses a different rules file.

**1. Export** the commentary clips from the mod editor as WAV into a folder,
for example `D:\madden-export`. Start with one bank (touchdown calls) until the
import path is proven (see design doc, milestone 2).

**2. Catalog** them:

```
python tools/announcer_tool.py catalog D:\madden-export -o catalog.csv
```

This writes `catalog.csv` with each clip's tier, length, start delay and level.

**3. Check and calibrate:**

```
python tools/announcer_tool.py report catalog.csv
```

Look at the median speech level of the real clips. The `target_rms_dbfs`
values in `config/reactions.toml` are starting points: if the game's clips sit
around −24 dBFS, move every target down so `must_call` is a few dB above that
and the 2 dB steps between tiers stay. Otherwise every clip hits the boost
limit and the tiers flatten out.

**4. Fix the sorting.** Open `catalog.csv` in Excel or a text editor. For
anything in the wrong tier or `unsorted`, type the right tier in the `category`
column, or `skip` to protect a clip. A short `transcript` helps auto-sorting.
These columns are kept when you re-run `catalog`. Better still: add the
naming patterns you see to the `keywords` in `config/reactions.toml`.

**5. Preview, then process:**

```
python tools/announcer_tool.py process D:\madden-export -o D:\madden-retuned --dry-run
python tools/announcer_tool.py process D:\madden-export -o D:\madden-retuned
```

Only clips that actually changed are written, listed in
`D:\madden-retuned\manifest.csv` with before/after start delay and gain.

**6. Import** the retuned clips with the editor, save as a mod, and run the
test plan in the design doc, offline.

## Tests

```
python -m pytest
```

## Notes

- Only PCM WAV (8/16/24/32-bit) is read. Convert float WAV with
  `ffmpeg -i in.wav -c:a pcm_s24le out.wav`.
- Trimming makes clips shorter. If the game turns out to need the original
  length (for example for subtitle timing), set `trim_lead = false` and
  `trim_tail = false` in `[defaults]` and keep only the level changes.
- Exported game audio is EA's: don't commit or share it. `.gitignore` here
  excludes WAV files and work folders.
