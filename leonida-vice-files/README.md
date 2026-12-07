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
| Your playthrough | Completion dashboard (100% checklist that fills itself from your ticks), Story missions, Next trip & starred, Session planner, Custom challenges, Playthrough journal |
| Collections | Card album, Cocaine Flamingos, Stunts, WAiNK scans, Underwater & treasure, Meteorites, Reading & Book Swaps, Meditations, Playlist posters, Other finds. Each has search, set/status/area filters, sorting, chapter gating, stars, notes and per-set progress |
| Reference | Character bios & lore (chapter-aware contact notes), Criminal profiles, Offline map (your own map image with pan/zoom and custom pins), Guide & toolkit (random target picker, scratchpad, sources), Display & backups |
| Yours | My garage, Profile & device save (several playthroughs on one device) |

## GTA 6 data

| Category | Entries | With a location | 100% target |
|---|---|---|---|
| Story missions | 91 (5 chapters) | names only | all |
| Trading cards | 480 in 18 sets | 461 | 15 complete sets |
| Cocaine Flamingos | 125 | 14 | destroy 100 |
| Stunts | 397 (130 jumps, 202 Under the Bridge, 40 Knife Flights, 25 BASE) | 6 | any 300 |
| WAiNK scans | 100 | 36 | 100 location scans |
| Underwater & treasure | 33 discoveries, 7 Kenton sets, 99 Gold Doubloons | 4 | 33 discoveries, 5 sets |
| Reading & Book Swaps | 27 + 7 | 8 | 30 of 34 |
| Meditations | 10 spots | 2 | 15 completions |
| Playlist posters | 5 | 0 | both playlists |
| Meteorites | 29 found so far (total unconfirmed) | 29 | none |
| Other finds | 43 styles, vehicles, hoops, weapons, curiosities | 43 | none |

Entries tagged **Unlisted** are real in-game items that the sources don't locate yet. They keep every category
at its true total so ticking still tracks 100%. Players note where they found each one in My notes, and a data
pack can fill them in later by reusing the same id.

Sources, compiled into `js/gta6-data.js` by `tools/gta6_extract.py` and `tools/gta6_build.py`:

- [Gfinity: All Collectible Cards Guide](https://www.gfinityesports.com/article/gta-6-all-collectible-cards-guide-sets-locations-100-rules): 17 card sets, 456 cards
- [Gfinity: Complete Mission List](https://www.gfinityesports.com/article/gta-6-complete-mission-list-and-story-recap): mission names and chapters only
- [The Big Lead: GTA 6 collectibles guide](https://www.thebiglead.com/gta-6-collectibles-guide-cards-styles-meteorite-chunks-landmark-scans/): Los Santos Pounders cards and the other located finds
- [GTADB: GTA 6 Collectibles Guide](https://gtadb.net/articles/gta-6-collectibles-guide/): category totals and 100% thresholds only (no entries copied, per the site's content signals)

Game8 was not used: its robots.txt blocks Claude's crawlers. Locations are community-reported and may be
imprecise. To regenerate, save the three Gfinity/Big Lead pages as text and run:

```sh
python3 -I tools/gta6_extract.py gfinity-cards.txt biglead.txt raw.json
python3 -I tools/gta6_build.py raw.json gfinity-missions.txt js/gta6-data.js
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
