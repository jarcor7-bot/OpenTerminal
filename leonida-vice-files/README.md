# Leonida Vice Files: offline GTA 6 completion tracker

A standalone, offline rebuild of the "Leonida Vice Files" pocket guide: a complete GTA 6 tracker with story
missions, all 480 trading cards and every 100% completion category built in. No account, no server, no
network: everything runs in the browser and progress is saved on the device.

It's an unofficial fan companion, not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.

## Two ways to use it

**1. Single file (simplest).** Open `dist/leonida-vice-files.html` in any modern browser: double-click it,
AirDrop it to a phone, or put it in a cloud-drive folder. Everything is inside that one file (about 560 KB):
styles, font, icons, scripts and all the GTA 6 data. It works with no connection, but it can't be "installed"
as a home-screen app.

**2. Installable app (PWA).** Host this folder on any static web server (GitHub Pages, Netlify, a local
`python3 -m http.server`) and open `index.html`. On first visit a service worker caches the whole app. After
that it opens with no connection, and you can **Add to Home Screen** (iOS Safari: Share → Add to Home Screen;
Android Chrome: menu → Install app).

> Browser storage is per site. The single file and a hosted copy keep **separate** progress. Use
> **Export backup** and **Import backup** to move progress between them or to a new device.

## What's inside

| Area | Screens |
|---|---|
| Your playthrough | Completion dashboard (the full 100% checklist, filled from your ticks), Story missions, Side missions, Next trip & starred, Session planner, Custom challenges, Playthrough journal |
| Collections | Robberies & tools, Weapons, Card album, Stunts & sports, Side activities, Challenges, Cocaine Flamingos, WAiNK scans, Styles & watches, Underwater & treasure, Reading & Book Swaps, Meditations, Unique playlists, Vehicle scans, Animals, Street art, Meteorites. Each has search, set/status/area filters, sorting, chapter gating, stars, notes and per-set progress |
| Reference | Location atlas (5,167 places), Character bios & lore (chapter-aware contact notes), Criminal profiles, Offline map (your own map image with pan/zoom and custom pins), Guide & toolkit (random target picker, scratchpad, sources), Display & backups |
| Yours | My garage, Profile & device save (several playthroughs on one device) |

## GTA 6 data

| Category | Entries | 100% target |
|---|---|---|
| Story missions | 91 (5 chapters, names only) | finish the story |
| Side missions | 70 quests from 23 contacts, Strangers & Freaks tagged | 100 optional tasks (entered by hand) |
| Robberies & tools | 103: 39 Gang Operations, 22 Bank Jobs (8 vaults), 7 Payday Loans, 35 Smash 'n' Grabs | all, 34 Smash 'n' Grabs, 8 vaults |
| Weapons | 196: 53 guns, 9 melee, 4 explosives, 130 variants (5 still unnamed) | 50 of the 66 standard weapons |
| Card album | 480 in 18 sets, all located | 15 complete sets |
| Stunts & sports | 603: 397 stunts, 100 hoops, 42 drone trials, 40 races, 13 race challenges, 7 pool opponents, 4 video games | 300 stunts, 90 hoops, all drones, 30 races, 10 gold medals, 5 pool, all 4 games |
| Side activities | 42 shooting range gold medals, 5 golf courses, 15 Target Decks, 12 Kitty Litter Labs | all medals, 2 mini golf, all decks |
| Challenges | 80 in 8 categories | 70 |
| Cocaine Flamingos | 125, all located | 100 |
| WAiNK scans | 108 in 5 sets | 100 |
| Styles & watches | 79 (5 watches still unnamed) | 70 |
| Underwater & treasure | 33 discoveries, 7 Kenton sets, 99 Gold Doubloons (unlisted) | 33 discoveries, 5 sets |
| Reading & Book Swaps | 27 + 7, all located | 30 |
| Meditations | 18 at 10 spots | 15 |
| Unique playlists | 5 posters for 2 playlists | both playlists |
| Vehicle scans | 277 base models in 18 classes | 200 |
| Animals | 255 (23 "Other" still unnamed) | 100 |
| Street art | 117 Ahol scans and 1010 murals | none |
| Meteorites | 89 placed on the community map | none |
| Location atlas | 5,167 places in 84 categories | none |

The 100% checklist on Home follows PowerPyx's breakdown of the in-game checklist (35 rows). Rows the app can
count fill themselves from your ticks; optional tasks, Stick Ups and fenced amounts are entered by hand.

Entries tagged **Unlisted** are real in-game items that the sources don't name or locate yet. They keep every
category at its true total so ticking still tracks 100%. Players note where they found each one in My notes, and
a data pack can fill them in later by reusing the same id.

Sources, compiled into `js/gta6-data.js` by the scripts in `tools/`:

- [PowerPyx: GTA 6 Wiki & 100% Completion Checklist](https://www.powerpyx.com/gta-6-100-completion-checklist-guide/): weapons, robberies, stunts and sports, activities, challenges, flamingos, WAiNK, styles, underwater, reading, meditations, playlists, side missions, vehicles, animals, street art and the Los Santos Pounders cards
- [GTA VI Landmarks Data](https://map.gtadb.org) by gtadb.org and contributors, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as adapted by [GTA6 Land](https://gta6land.com/en/map): the location atlas, meteorites, and map areas for weapon variants and robberies. Changes: category names translated to English, places grouped into a checklist, coordinates and real-world references left out.
- [Gfinity: All Collectible Cards Guide](https://www.gfinityesports.com/article/gta-6-all-collectible-cards-guide-sets-locations-100-rules): 17 card sets, 456 cards
- [Gfinity: Complete Mission List](https://www.gfinityesports.com/article/gta-6-complete-mission-list-and-story-recap): mission names and chapters only
- [The Big Lead: GTA 6 collectibles guide](https://www.thebiglead.com/gta-6-collectibles-guide-cards-styles-meteorite-chunks-landmark-scans/): card locations cross-check
- [GTADB: GTA 6 Collectibles Guide](https://gtadb.net/articles/gta-6-collectibles-guide/): category totals and 100% thresholds only (no entries copied, per the site's content signals)

Not used, because their robots.txt or bot protection refuses this kind of access: Game8, MeowDB, GTA6 Bible,
GTA Six Map and KeenGamer. Locations are community-reported and may be imprecise.

To regenerate, save the guide pages as plain text (one `<slug>.txt` per PowerPyx page), download GTA6 Land's
`/mapa/puntos.json`, and run:

```sh
python3 -I tools/gta6_extract.py gfinity-cards.txt biglead.txt raw.json
python3 -I tools/gta6_sources.py powerpyx-pages/ puntos.json raw2.json
python3 -I tools/gta6_build.py raw.json gfinity-missions.txt raw2.json js/gta6-data.js
node tools/build-single.js
```

## Where data lives

| What | Where |
|---|---|
| Progress, notes, journal, garage, challenges, settings, playthroughs | `localStorage` (`lvf.state.v1`) |
| Imported data pack, offline map image | IndexedDB (`lvf` database) |

**Export backup** downloads all playthroughs as JSON. **Import backup** restores them. Backups don't include the
data pack or the map image; keep those files yourself.

## Development

Plain HTML, CSS and JavaScript with no framework and no install step. Scripts are classic (not modules), so
the app also runs from `file://`.

```
index.html              app shell
css/app.css             styles
js/data.js              built-in content (characters, lore, challenges, guide)
js/gta6-data.js         generated GTA 6 missions, collectibles and 100% checklist
js/store.js             persistence, data-pack merge, backups
js/app.js               router, drawer, sheet, helpers
js/views-*.js           screens
sw.js                   offline cache (bump CACHE when files change)
manifest.webmanifest    install metadata
tools/build-single.js   builds dist/leonida-vice-files.html
tools/make-icons.js     renders PNG icons from icons/icon.svg (needs Playwright)
```

After changing anything, rebuild the single file and bump `CACHE` in `sw.js`:

```sh
node tools/build-single.js
```

Display font: [Anton](https://github.com/googlefonts/AntonFont), SIL Open Font License (`fonts/OFL-Anton.txt`).
