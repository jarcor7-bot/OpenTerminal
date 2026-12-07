# Leonida Vice Files: offline collector's companion

A standalone, offline rebuild of the "Leonida Vice Files" pocket guide. No account, no server, no network:
everything runs in the browser and progress is saved on the device.

It's an unofficial fan companion, not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.

## Two ways to use it

**1. Single file (simplest).** Open `dist/leonida-vice-files.html` in any modern browser: double-click it,
AirDrop it to a phone, or put it in a cloud-drive folder. Everything is inside that one file (about 240 KB):
styles, font, icons, scripts and built-in content. It works with no connection, but it can't be "installed"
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
| Your playthrough | Completion dashboard (enter your in-game Progress menu values), Next trip & starred, Session planner, Custom challenges, Playthrough journal |
| Collections | Card album, Stunts & sports, Robberies & tools, Weapons, Location atlas: search, album/status filters, sort, chapter gating, pagination, stars, notes |
| Reference | Character bios & lore (chapter-aware contact notes), Criminal profiles, Offline map (your own map image with pan/zoom, pins and custom pins), Guide & toolkit (random target picker, scratchpad), Display & backups |
| Yours | My garage, Profile & device save (several playthroughs on one device) |

### Built-in content

- **8 character dossiers and 9 place/business entries**: setup and background only, written in our own words from
  publicly released pre-launch material.
- **32 original custom challenges** across 8 campaigns.
- Guide text and toolkit.

### Not built in: collectible lists

Collectible lists (the card album, stunts, robberies, weapons and atlas entries) come from a **data pack** you
import once. See [DATA-PACK.md](DATA-PACK.md) for the format and how to export the lists from the original site.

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
