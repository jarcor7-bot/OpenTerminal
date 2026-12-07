# Announcer plugin: step 2 load test

The first step toward a runtime announcer plugin (design doc, section 9). It
proves one thing: **code from this mod can run inside Madden 27** when Frosty
Mod Manager launches the game. It changes nothing in the game.

- `src/AnnouncerPlugin.cs`: a Frosty Mod Manager plugin. When you launch the
  game, it waits for the Madden process, then loads the probe into it once.
- `native/probe.cpp`: the probe. Read-only: no hooks, no writes to game
  memory, no calls into game code. It logs the game's executable details, then
  a heartbeat every minute for ten minutes, then goes idle.
- `bin/MaddenAnnouncerProbe.dll`: the prebuilt probe, with its SHA-256 in
  `bin/MaddenAnnouncerProbe.dll.sha256`. The plugin refuses any probe file
  that doesn't match.

**Offline only.** This is for offline modes with your mod setup. Don't take a
modded game online; that risks your EA account.

## Build and install (Windows)

You need your Frosty folder (the one with `FrostyModManager.exe`,
`FrostyCore.dll` and `FrostySdk.dll`). No Visual Studio needed: the build uses
the C# compiler built into Windows.

1. Download this branch from GitHub (**Code > Download ZIP**) and unzip it.
2. Close Frosty Mod Manager.
3. Open PowerShell in `madden27-announcer-mod\plugin` and run:

   ```
   powershell -ExecutionPolicy Bypass -File .\build.ps1 -FrostyFolder "C:\Path\To\Frosty" -Install
   ```

   This builds `MaddenAnnouncer.dll` against *your* Frosty version and copies
   it, plus a `MaddenAnnouncer` folder with the probe, into Frosty's `Plugins`
   folder. Leave out `-Install` to build only (output in `dist\Plugins`).

## Test

1. Open Frosty Mod Manager. The plugin should be listed under its plugins as
   "Madden 27 Announcer Reactions (load test)". If not, it failed to load: see
   below.
2. Launch Madden 27 through Frosty, as usual, and go to the main menu.
3. Wait one minute, then open `<Frosty>\Plugins\MaddenAnnouncer\`:
   - `launcher.log`: what the plugin did. It should end with
     `Probe loaded into PID ...`.
   - `probe.log`: written from **inside the game**. It should say
     `Step 2 passed if you can read this` and gain a heartbeat line each minute.
4. Play a few minutes offline to confirm nothing crashes or stutters.

**Send back:** both log files, and whether the game behaved normally.
`probe.log` includes the game's build details, which step 3 needs.

## If something goes wrong

| What you see | Likely cause | Fix |
|---|---|---|
| Build error mentioning `ExecutionAction` or an attribute | Your Frosty build's plugin API differs from the one Ace's plugins use | Send me the error text |
| Plugin not listed in Frosty | Frosty couldn't load it | Check Frosty's own log; send it to me |
| `launcher.log` says no `Madden27.exe` and lists other names | The game's process has another name | Put the right name in `Plugins\MaddenAnnouncer\settings.ini` (`GameProcess=`) |
| `Cannot open the game process` | Game or Frosty running as administrator, the other not | Run both the same way |
| `LoadLibraryW returned 0` or a timeout | Antivirus, or the game refused the load | Check Windows Security's Protection history; send me the logs |
| Game crashes | The probe or the load itself | Set `Enabled=false` in `settings.ini` and send me the logs |

To remove it: delete `MaddenAnnouncer.dll` and the `MaddenAnnouncer` folder
from Frosty's `Plugins` folder.

## What was checked, and what wasn't

- The probe compiles for 64-bit Windows with all warnings on, statically
  linked, depending only on `KERNEL32.dll` and `msvcrt.dll`.
- The plugin compiles as C# 5 (the language level of Windows' built-in
  compiler) against stand-ins for Frosty's types, and its settings parser
  passes its checks: `checks/compile-check.sh`.
- **Not run on Windows or in the game yet.** Your test above is the first real
  run. It also isn't compiled against the real Frosty DLLs until `build.ps1`
  runs on your PC.

Rebuild the probe on Linux or WSL with `./build-native.sh` (MinGW-w64).
