# Announcer reaction design

**Goal:** make Madden 27's existing announcer lines react to the game the way a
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
| **C. Game code** | The compiled logic that decides when triggers fire | New triggers, new situations | Out of reach; not part of this mod |

Level A works however the data turns out. Level B is where the biggest wins
are if the data is editable, so discovery should start early.

## 3. Reaction tiers

Every event is put in one tier. The tier decides how the announcers should
react, and maps directly to a category in `config/reactions.toml`.

| Tier (category) | Events | Wanted reaction | Clip rules (level A) | Data goal (level B) |
|---|---|---|---|---|
| **Must call** (`must_call`) | Touchdown, interception, pick-six, lost fumble, fumble-return TD, safety, blocked kick, return TD, game-winning score, goal-line stand | Call starts within ~50 ms of the moment, at full energy; always beats any other line | Start ≤ 40 ms, level −16 dBFS | Highest priority, interrupts filler, never dropped, short repeat window is fine (big plays are rare) |
| **Big play** (`big_play`) | Sack, big hit, explosive run/pass (20+ yds), 3rd/4th-down conversion, 4th-down stop, long or missed FG | Fast and excited, a notch below must-call | Start ≤ 60 ms, level −18 dBFS | High priority, interrupts filler |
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
