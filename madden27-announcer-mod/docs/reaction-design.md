# Announcer reaction design

**Goal:** make the existing announcer lines in Madden 27 and College Football 27
react to the game the way a
real broadcast does: instant and loud on the plays that change the game, calm on
routine snaps, quiet when nothing is happening. No new voice lines; only the
game's own commentary, retimed, re-levelled and (where the data allows)
re-prioritised.

Scope: PC, offline modes only (Franchise, Play Now, Superstar, Practice).

---

## 1. How the commentary system probably works

EA hasn't documented Madden's commentary internals. The model below is what
sports commentary systems generally look like, and the things it assumes are
marked **to verify**. [asset-discovery.md](asset-discovery.md) explains how to
check each one in the mod editor.

1. **Triggers.** The game raises an event after each play (touchdown, sack,
   incompletion...), plus state events (red zone, two-minute warning, score
   change).
2. **Line banks.** Each trigger points at a bank of interchangeable recorded
   lines. Full sentences live alongside **stitch pieces**: names, numbers and
   yard lines that are spliced into a sentence at runtime.
3. **Selection.** A line is picked from the bank, usually with weights and a
   "don't repeat recently used" rule. *To verify:* whether weights, cooldowns or
   repeat windows are stored as editable data.
4. **Priority and interrupts.** A high-priority call can cut off filler. Low
   priority lines are dropped if they would play too late. *To verify:* whether
   priority values are editable.
5. **Mix.** Commentary is ducked against crowd and on-field sound. *To verify:*
   whether ducking amounts or commentary bus volume are editable.

## 2. The three levels of change

| Level | What it is | What we can change | Status |
|---|---|---|---|
| **A. Clip audio** | The recorded WAV for each line | Dead air before/after the words (how fast the call lands), loudness (how much energy it carries) | **Ready:** `tools/announcer_tool.py` |
| **B. Commentary data** | Priority, weights, cooldowns, volume settings stored in game data | Which lines win, how often they repeat, how loud commentary sits against the crowd | Depends on what the editor exposes for 27: discovery needed |
| **C. Runtime plugin** | A DLL loaded by a mod manager that watches the live game and acts on it | New triggers, context-aware reactions, choosing what plays when | Proven on College Football 27 (see section 8); for Madden 27 it depends on a plugin-capable mod manager existing |

Level A works however the data turns out. Level B is where the biggest wins
are if the data is editable, so discovery should start early. Level C is the
most powerful, but only if a plugin route exists for Madden 27.

## 3. Reaction tiers

Every event is put in one tier. The tier decides how the announcers should
react, and maps directly to a category in `config/reactions.toml`.

| Tier (category) | Events | Wanted reaction | Clip rules (level A) | Data goal (level B) |
|---|---|---|---|---|
| **Must call** (`must_call`) | Touchdown, interception, pick-six, lost fumble, fumble-return TD, safety, blocked kick, return TD, game-winning score, goal-line stand | Call starts within ~50 ms of the moment, at full energy; always beats any other line | Start ≤ 40 ms, level −16 dBFS | Highest priority, interrupts filler, never dropped, short repeat window is fine (big plays are rare) |
| **Big play** (`big_play`) | Sack, big hit, takeaway-adjacent plays (strip attempt, near-pick), explosive play (20+ yd completion at the catch, or 15+ yd run or catch-and-run), long scramble, long kick return, 3rd/4th-down conversion, 4th-down stop, long or missed FG | Fast and excited, a notch below must-call | Start ≤ 60 ms, level −18 dBFS | High priority, interrupts filler |
| **Situational** (`situational`) | Two-minute drill, red-zone entry, comeback building, blowout, momentum swing, milestone, overtime | Sets the stakes between plays; never steps on a call | Start ≤ 100 ms, level −19 dBFS | Medium priority, longer cooldown so it doesn't repeat every drive |
| **Routine** (`routine`) | Incompletion, short run/pass, routine tackle, penalty, punt, kickoff, extra point | Calm, informative, clearly below the big moments | Level −21 dBFS | Normal priority, strong anti-repeat |
| **Color / filler** (`color_filler`) | Analysis, stories, stat chatter, replays, pre-snap talk | Background; yields to everything | Start ≤ 250 ms, level −23 dBFS | Lowest priority, dropped if late, long cooldowns |
| **Stitch pieces** (`stitch`) | Player names, numbers, yard lines, team and city names | Must sound like part of the sentence they're spliced into | **Never touched** | n/a |

The level numbers are starting points. Run `report` on your real export and
shift them so the *gaps* between tiers stay about 2 dB, centered on the level
the game's clips already have (see README, step 3).

## 4. Game context (level B only)

The same play deserves a different reaction depending on the moment. If the
data has per-situation weighting, the aim is:

| Context | Wanted change |
|---|---|
| Late and close (4th quarter, within one score) | Promote big plays toward must-call energy; suppress filler entirely |
| Important down (3rd or 4th and short-to-medium, especially late) | Situational setup line before the snap; conversion or stop gets big-play energy |
| "Major moment" (first TD of the game, late go-ahead or winning score, overtime winner, game-sealing takeaway) | The single biggest call of the game: must-call tier, never interrupted, no filler for the next few plays |
| Red zone | Situational lines allowed; routine lines more terse |
| 4th down attempt | Treat both the conversion and the stop as big plays |
| Comeback building (trailing team scores twice in a row) | Prefer momentum lines over generic ones |
| Blowout (3+ scores in the 4th) | Calmer calls overall, more color/filler allowed |
| Overtime | Every score is a must-call |

If none of this is editable, the clip-level tiers in section 3 still give most
of the feel, because the most important moments become the fastest and loudest
lines in the game.

## 5. Problems this mod targets

| Problem | Cause (likely) | Fix |
|---|---|---|
| Call comes late after a big play | Dead air at the start of the clip; filler line still playing | Level A trim; level B priority/interrupt |
| Touchdown sounds no more excited than a punt | All lines mastered at the same level | Level A tiered loudness |
| Same line heard again and again | Short repeat window, small bank | Level B cooldown/repeat window (if editable) |
| Analysis talk over a game-winning drive | Filler priority too high or not context-aware | Level B priority; level A lowers filler |
| Announcers drowned by the crowd on big plays | Ducking or bus level | Level B mix settings (if editable), else level A boost on top tiers |

## 6. Test plan

Test every build offline, with the same scenarios each time so the results can
be compared:

1. **Practice / Play Now, one quarter.** Score a TD, throw an interception,
   take a sack, run three routine plays.
2. **Late-game script.** Use Play Now with a short quarter length, down by 4 with
   2:00 left, and drive for the winning score.
3. **Repetition check.** Play a full game and tally how often each must-call
   line repeats (the `notes` column in `catalog.csv` is handy for this).
4. **Measure the delay.** Record with OBS or the Xbox Game Bar, then in any
   audio editor measure from the moment of the play (the whistle, the
   ball crossing the line) to the first word. Target: must-call under 0.5 s
   end to end.
5. **Listen for breakage.** Clipped starts, clicks at cut points, stitched
   sentences that sound wrong, and subtitles out of sync with shorter clips.

Write down for each build: what changed, scenario results, issues.

## 7. Milestones

1. **Discovery:** find the commentary assets, export a test bank, fill in
   [asset-discovery.md](asset-discovery.md).
2. **One-bank prototype:** retune only touchdown calls, re-import, run test
   scenario 1. This proves the import path works.
3. **All tiers at level A:** catalogue everything, tag `unsorted` clips, process,
   re-import, run the full test plan.
4. **Level B:** if priority, cooldown or mix data is editable, apply the data
   goals from section 3 and the context rules from section 4.
5. **Crowd (later):** same tiers, applied to crowd reactions.

## 8. Reference: Ace's Gameday Atmosphere (College Football 27)

An established crowd mod that was looked at for ideas (version 2.1.41, read
from its README, feature list and player guide; its DLL was not run or
inspected). It is **for College Football 27, not Madden 27**, and it does not
change commentary ("commentary and the game's own presentation have separate
rules"). What it shows:

- **Runtime plugins exist for EA's current football engine.** It is a DLL that
  a mod manager loads from a `Plugins` folder. It reads live game state (score,
  clock, down, play result, yards, who has the ball, crowd count) and triggers
  sounds, camera shake and replays in response. That is level C, which
  section 2 had called out of reach. If the same kind of mod manager and plugin
  support exists for Madden 27, an announcer plugin could choose and time lines
  by game context instead of only retuning clips.
- **Event thresholds worth copying.** A long completion counts at 20 yards at
  the catch, a long run or catch-and-run at 15 total yards. Important downs
  are close 3rd and 4th downs. "Major celebrations" are reserved for an early
  touchdown, a late winner, an overtime win or a game-sealing takeaway. These
  are now in sections 3 and 4.
- **Context it tracks:** home vs. visiting side, an underdog challenging a
  ranked team (from Q2 on), blowouts calming the crowd, comebacks keeping it
  engaged, overtime, play-selection build-up. The same contexts suit
  commentary.
- **Settings pattern.** In-game menu for the main switches, an `.ini` file for
  fine tuning, and plain-language logs (`status.txt`) for troubleshooting.
  Worth copying if this becomes a plugin.

**Open question for Madden 27:** does the mod manager it installs into
("MMC") or another tool support Madden 27 with plugins, and is there a
documented plugin API? A plugin can't be built without one. If it exists,
milestone 4 can become "announcer plugin" instead of data edits.

### How Ace's runtime plugins work (from public source)

Source read: [ArtVsTheWorld/BeyondTheField @ 340f707](https://github.com/ArtVsTheWorld/BeyondTheField/commit/340f70780a8880e420335feb1f7d00d32693da42),
another of Ace's College Football 27 mods. **No license:** the repository is
public to read, but carries no license granting reuse, so treat it as a
reference only and ask Ace before copying any of it. (The MIT file in his
repositories covers a separate project, Ace's CFB Toolkit, not these mods.)

- **MMC is a Frosty-based mod manager.** Its plugins are ordinary Frosty
  plugins: C# DLLs built against `FrostyCore.dll` and `FrostySdk.dll` that
  register an `ExecutionAction`, which runs when the mod manager launches the
  game.
- **That plugin injects native code into the game.** It waits for
  `CollegeFB27.exe`, then runs a small loader that loads a C++ DLL into the game
  process (`OpenProcess` + `CreateRemoteThread` + `LoadLibraryW`). The C++ code
  then reads and changes game state and UI from inside the game.
- **College Football 27 shares Madden code.** Its UI classes are named
  `madden.*`, so a Madden 27 version of the same approach is plausible.
- **Nothing in this repository touches audio.** The crowd-sound logic lives in
  Gameday Atmosphere, whose source is in Ace's shared DynastyCOT workspace.
  That source is the best reference for detecting plays and triggering sounds.

**Anti-cheat:** the owner's PC already runs Madden 27 offline with mods; that
setup is theirs and outside this project. This project contains nothing that
deals with anti-cheat, and every part of it is for offline modes only. Taking a
modded game online risks the EA account.

## 9. Blueprint: how Gameday Atmosphere works (and what an announcer plugin would learn from)

Source read: [ArtVsTheWorld/DynastyCOT @ bef29fe](https://github.com/ArtVsTheWorld/DynastyCOT/tree/bef29fe9f6da128ee019237d3bdfe2f3e2fbcfc2/Modules/GamedayAtmosphere),
`Modules/GamedayAtmosphere`. **No license** (see section 8): read it to
understand the approach, but do not copy its code or its address tables without
Ace's permission. It never touches commentary, but every piece an announcer
plugin needs has a working crowd equivalent here.

| Piece | How Gameday Atmosphere does it (College Football 27) | Announcer equivalent for Madden 27 |
|---|---|---|
| **Getting in** | MMC/Frosty `ExecutionAction` plugin, then a loader puts a native DLL into the game (`Source/MmcPlugin.cs`, `ManagedRuntimeLoader.cs`) | Same; built as the step 2 load test in `plugin/` |
| **Reading the game** | About 100 fixed addresses in `Source/GameBindings.h`: match, clock, down, offense, turnover, sack/fumble checks, play stats, ball state, pause, replay. It calls the game's own getter functions and checks their bytes before each use | The same kind of addresses, found again in `Madden27.exe`. CFB and Madden share code, so the names are a map of what to look for, but **every address will differ** |
| **Spotting plays** | A rules layer turns polled state into events: long catch (20+ yds), long run (15+), sack, interception, forced fumble, 4th-down conversion, goal-line stop, blocked FG, truck/hurdle/juke/spin/hit stick, overtime events (`LiveReactions.h`, `ExcitementRules.h`). It ignores pause, replay and sim, and fires each play only once | Our own implementation of the same idea, written from the design, not copied. The thresholds are just football facts (20 yards, etc.) and ours to reuse |
| **Making sound** | No new audio. It builds the game's own `Trigger_AreaReaction` event with a `reacType` number and sends it to the game's sound entity (`ReactionAudioRuntime.h`). The numbers (catch+ = 17–19, sack+ = 57–59, rushing TD+ = 73–75...) were mapped **by listening tests**, 84 tested and 80 audible (`docs/REACTION-AUDIO-CATALOG.md`) | Find the commentary system's own trigger event, then map its line or situation IDs the same way, by listening |
| **Mixing** | Builds its own presets for the game's mixer and sets gains on named groups such as `Chants/Response` (`AttendanceMixer.h`, `ChantMixerPreset.h`) | **Probably the easiest first win:** if commentary is a group in the same mixer, raise it on big calls and lower crowd and filler under it |
| **Surviving patches** | Every EA patch can move every address. `docs/UPDATING-THE-GAME.md` describes re-checking against a snapshot of the running game, because the executable on disk is protected | The same ongoing work, every patch |
| **Testing** | Large C++/C# test suite for the rules; the sound itself is only checked by listening in game | Same: rules tested on any computer, sound by ear |

**Plugin road map, if it's allowed:**
1. Confirm the setup runs Madden 27 offline with mods (done on the owner's PC).
2. Load a do-nothing plugin into Madden 27 offline and write a log line.
   **Built:** [`plugin/`](../plugin/README.md), waiting for its first run.
3. Find the clock, down, score and play result in `Madden27.exe`, and log them.
4. Port the play-spotting rules and log events without changing anything.
5. Find the commentary group in the mixer and drive its gain from the tiers in
   section 3.
6. Only after that: commentary trigger events, priority and line choice.

Steps 3, 5 and 6 need reverse engineering of the game on a Windows PC (a
disassembler and a debugger, working on a snapshot of the running game). That
is a large, ongoing effort: Gameday Atmosphere has been through dozens of
releases.

## 10. College Football 27

The mod targets College Football 27 as well. Same engine, same Frosty-based
tooling (MMC is a Frosty fork), and commentary works the same way, so
sections 1 to 7 apply as written. What differs:

- **Clip retuning (level A):** unchanged. College broadcasts splice in school
  names, mascots, conferences and rankings, now protected as `stitch`
  keywords in `config/reactions.toml`.
- **Extra context worth reacting to:** rivalry games, ranked opponents and
  upsets (a home underdog challenging a ranked visitor from Q2 on), home vs.
  visiting crowd, neutral sites, postseason. Gameday Atmosphere already tracks
  all of these for the crowd; the announcer tiers in section 3 can use the same
  signals.
- **Runtime plugin (level C), a known starting point:** Ace's
  `Modules/GamedayAtmosphere/Source/GameBindings.h` in DynastyCOT shows that the
  College Football 27 addresses for the clock, down, offense, turnovers, sacks,
  fumbles, play stats, ball state, pause and replay have been located for his
  build. That proves the data is findable and roughly where to look, which is
  why CFB27 is likely the faster route. But **that file has no license** (see
  section 8): it cannot simply be lifted. Either ask Ace for permission to use
  his addresses, or find them independently. Any address is tied to the game
  update it was made for and must be checked against your build (the probe logs
  it) before being relied on.
- **Living next to Ace's mods:** many CFB27 players run Gameday Atmosphere. An
  announcer plugin must leave the crowd mixer groups and crowd events alone and
  work only on commentary, so the two mods don't fight.
