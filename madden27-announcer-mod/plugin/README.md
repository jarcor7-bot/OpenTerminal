# Announcer plugin: step 2 load test

The first step toward a runtime announcer plugin (design doc, sections 9 and
10). It proves one thing: **code from this mod can run inside the game** when
your mod manager launches it. It changes nothing in the game. It supports:

| Game | Mod manager | Process it waits for |
|---|---|---|
| Madden 27 | Frosty Mod Manager | `Madden27.exe` (assumed; see below) |
| College Football 27 | MMC (`MMCModManager.exe`, Frosty-based) | `CollegeFB27.exe` (confirmed from Ace's mods) |

- `src/AnnouncerPlugin.cs`: a plugin for Frosty Mod Manager or MMC. When you
  launch the game, it waits for a supported game process, then loads the probe
  into it once.
- `native/probe.cpp`: the probe. Read-only: no hooks, no writes to game
  memory, no calls into game code. It logs the game's executable details, then
  a heartbeat every minute for ten minutes, then goes idle.
- `bin/MaddenAnnouncerProbe.dll`: the prebuilt probe, with its SHA-256 in
  `bin/MaddenAnnouncerProbe.dll.sha256`. The plugin refuses any probe file
  that doesn't match.

**Offline only.** This is for offline modes with your mod setup. Don't take a
modded game online; that risks your EA account.

## Build and install (Windows)

You need your mod manager's folder: the one with `FrostyCore.dll` and
`FrostySdk.dll` next to `FrostyModManager.exe` (Madden 27) or
`MMCModManager.exe` (College Football 27). If you use both games, run the build
once for each folder. No Visual Studio needed: the build uses the C# compiler
built into Windows.

1. Download this branch from GitHub (**Code > Download ZIP**) and unzip it.
2. Close the mod manager.
3. Open PowerShell in `madden27-announcer-mod\plugin` and run (use your MMC
   folder for College Football 27):

   ```
   powershell -ExecutionPolicy Bypass -File .\build.ps1 -FrostyFolder "C:\Path\To\Frosty" -Install
   ```

   This builds `MaddenAnnouncer.dll` against *your* mod manager's version and
   copies it, plus a `MaddenAnnouncer` folder with the probe, into its
   `Plugins` folder. Leave out `-Install` to build only (output in `dist\Plugins`).

## Test

1. Open the mod manager. The plugin should be listed as "Announcer Reactions:
   Madden 27 / CFB 27 (load test)". If not, it failed to load: see below.
2. Launch the game through the mod manager, as usual, and go to the main menu.
3. Wait one minute, then open `<mod manager folder>\Plugins\MaddenAnnouncer\`:
   - `launcher.log`: what the plugin did. It should end with
     `Probe loaded into PID ...`.
   - `probe.log`: written from **inside the game**. It should say
     `Step 2 passed if you can read this` and gain a heartbeat line each minute.
4. Play a few minutes offline to confirm nothing crashes or stutters.

**Send back:** both log files, and whether the game behaved normally, for each
game you tested.

**College Football 27 with Ace's mods:** the probe only reads, so it can sit
next to Gameday Atmosphere and Beyond the Field. Test once with them installed,
as you normally play.
`probe.log` includes the game's build details, which step 3 needs.

## If something goes wrong

| What you see | Likely cause | Fix |
|---|---|---|
| Build error mentioning `ExecutionAction` or an attribute | Your Frosty build's plugin API differs from the one Ace's plugins use | Send me the error text |
| Plugin not listed in the mod manager | It couldn't load it | Check the mod manager's own log; send it to me |
| `launcher.log` says no supported game and lists other names | The game's process has another name | Add it to `GameProcess=` in `Plugins\MaddenAnnouncer\settings.ini` (comma-separated) |
| `Cannot open the game process` | Game or mod manager running as administrator, the other not | Run both the same way |
| `LoadLibraryW returned 0` or a timeout | Antivirus, or the game refused the load | Check Windows Security's Protection history; send me the logs |
| Game crashes | The probe or the load itself | Set `Enabled=false` in `settings.ini` and send me the logs |

To remove it: delete `MaddenAnnouncer.dll` and the `MaddenAnnouncer` folder
from the mod manager's `Plugins` folder.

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
