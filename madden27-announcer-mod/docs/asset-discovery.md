# Finding the commentary in the game files

Madden 27 runs on Frostbite. Its assets are opened with a community mod
editor: historically Frosty-based tools, the FIFA/Madden Editor Tool, or
Paulv2k4's FMT. Check each tool's release page or Discord for **Madden 27
support** before starting; none of this can begin until one supports it.

## Ground rules

- **Back up first.** Use the editor's mod/project system rather than editing
  game files in place, and know how to verify game files in the EA app to undo
  everything.
- **Offline only.** Don't launch modded files into online modes. EA's
  anti-cheat blocks them, and doing it risks your account.
- **Don't share EA's audio.** Exported clips stay on your PC. This folder's
  `.gitignore` keeps WAV files out of git for that reason.

## What to look for

Write findings into the log below as you go; the asset names you find become
keywords in `config/reactions.toml`.

1. **Commentary sound assets.** Search the asset browser for `commentary`,
   `comm`, `speech`, `announcer`, `pbp` (play-by-play), `color`, `vo`. Note the
   folder layout. Is there one folder per line type? Are play-by-play and color
   separate?
2. **How lines are stored.** Is each line its own asset, or are many lines
   packed into one large asset with an index? Packed banks are harder: the
   pipeline needs individual clips, so check whether the editor can export
   individual entries.
3. **Export format.** Export one asset. Note sample rate, channels, bit depth
   (the `catalog` command prints them). The pipeline keeps all three unchanged.
   If the editor exports float WAV, convert to 24-bit PCM first, e.g.
   `ffmpeg -i in.wav -c:a pcm_s24le out.wav`.
4. **Re-import.** Import one unchanged clip back, and launch the game offline.
   Does the line still play? Then import a deliberately trimmed one. Does the
   game accept a **shorter** clip? Do subtitles still line up?
5. **Commentary data (level B).** Look for non-audio assets next to the sound
   assets, with fields named like `priority`, `weight`, `probability`,
   `cooldown`, `repeat`, `interrupt`, `volume`, `duck`. Record the asset name,
   the field, the current value, and what it seems to control.
6. **Stitch pieces.** Find where names and numbers live, and add their naming
   pattern to the `stitch` keywords so they are never touched.

## Discovery log

| Date | Editor + version | Asset / path | Finding | Field + value (level B) | Next step |
|---|---|---|---|---|---|
| | | | | | |
