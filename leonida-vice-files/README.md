# Leonida Vice Files: offline GTA 6 completion tracker

A standalone, offline rebuild of the "Leonida Vice Files" pocket guide: a complete GTA 6 tracker with story
missions, all 480 trading cards and every 100% completion category built in. No account, no server, no
network: everything runs in the browser and progress is saved on the device.

It's an unofficial fan companion, not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.

## Install it on iPhone, Windows and Mac

Vice Files is a Progressive Web App: one web address that installs like a normal app on every device, opens in
its own window, and works with no connection after the first visit.

Open **https://jarcor7-bot.github.io/OpenTerminal/** (once it's hosted, see below), then:

| Device | How to install |
|---|---|
| iPhone / iPad | In **Safari**: Share → **Add to Home Screen** → Add |
| Windows | In **Edge** or **Chrome**: the install icon at the right of the address bar, or menu → Apps / Cast, save and share → Install |
| Mac | In **Safari** (macOS Sonoma+): File → **Add to Dock**. In **Chrome** or **Edge**: the install icon in the address bar |
| Android | In **Chrome**: menu → **Install app** |

The app's **Install & sync** screen (in the menu) shows the right steps for the device you're on, and an Install
button where the browser offers one. Firefox can't install web apps; it still runs the app in a tab.

Updates install themselves: when you're online the app checks for a new version each time it comes to the
front, and shows **"A new version is ready · Reload"**.

### Windows program

There's also a normal Windows program with everything built in, pictures included, so it never needs the
internet. Download it from **[Vice Files for Windows](https://github.com/jarcor7-bot/OpenTerminal/releases/tag/vice-files-windows)**:

- **Leonida-Vice-Files-Setup.exe** installs it, with a Start menu and desktop shortcut.
- **Leonida-Vice-Files-Portable.exe** runs straight away with no install and keeps your progress in a
  "Vice Files data" folder beside it, so it can live on a USB stick.

The program isn't code-signed, so the first time Windows may say "Windows protected your PC": click **More info**,
then **Run anyway**. It keeps its own progress, separate from the website and your phone; use Install & sync →
**Send progress** and **Bring in progress** to move it. It doesn't update itself: download the new release and run it,
and your progress stays.

The release is rebuilt by `.github/workflows/vice-files-windows.yml` on a Windows machine whenever the app changes
on `main` (or by hand: Actions → Vice Files for Windows → Run workflow). The wrapper is in `desktop/`: Electron
serves the app from a private `app://` address so storage works as it does on the website. To try it locally:

```sh
cd desktop && npm ci && npm start      # run it
npm run dist                           # build the .exe files into desktop/out (on Windows)
```

### Move progress between devices

Each device keeps its own progress (there is no account or server). To carry it across, open **Install & sync**:

1. On the device you just played on, tap **Send progress**. On iPhone this opens the share sheet (AirDrop to your
   Mac, save to Files / iCloud Drive, Mail…); on a computer it saves a `.json` file to Downloads.
2. On the other device, tap **Bring in progress** and pick that file.

Bringing in **merges** rather than replaces: ticks, stars, notes, journal entries, garage cars, pins and custom
checklist rows from both devices are kept. If you un-ticked or deleted something, the newer change wins, and the
newest edit of a note wins. Playthroughs with the same name are combined; others are added. Syncing both ways
leaves both devices identical.

**Restore backup** (under Display & backups) is different: it replaces everything on this device with the file.

### Hosting it (one-time)

The repository includes a GitHub Pages workflow (`.github/workflows/vice-files-pages.yml`) that publishes this
folder whenever it changes on `main`:

1. Merge this branch into `main`.
2. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Run the **Vice Files on Pages** workflow (Actions tab) or push a change. The app appears at
   `https://<owner>.github.io/<repo>/`.

If the address is different (another account, a custom domain), change `meta.appUrl` in `js/data.js` so the
single-file copy links to it. Any static HTTPS host works too: drag this folder onto Netlify Drop or Cloudflare
Pages. Service workers need HTTPS (or `localhost`); to try it locally run `python3 -m http.server` in this folder
and open `http://localhost:8000`.

### Single-file copy

`dist/leonida-vice-files.html` is the whole app in one file (about 1.3 MB): open it in any browser, from a
desktop, a USB stick or the Files app. It works offline but can't be installed, and its progress is stored
separately from the installed app's. Use **Send progress** / **Bring in progress** to move between them.

## What's inside

| Area | Screens |
|---|---|
| Your playthrough | Completion dashboard (the full 100% checklist, filled from your ticks), Story missions, Side missions, Next trip & starred, Session planner, Custom challenges, Playthrough journal |
| Collections | Robberies & tools, Weapons, Card album, Stunts & sports, Side activities, Challenges, Cocaine Flamingos, WAiNK scans, Styles & watches, Underwater & treasure, Reading & Book Swaps, Meditations, Unique playlists, Vehicle scans, Animals, Street art, Meteorites. Each has search, set/status/area filters, sorting, chapter gating, stars, notes and per-set progress |
| Leonida | People & places (official screenshots of every lead, contact and region, chapter-aware contact notes), Gallery, Criminal profiles, Location atlas (5,167 places), Offline map (a built-in outline of Leonida with a pin for every positioned entry, pan/zoom, custom pins, or your own map image), Guide & toolkit |
| Yours | My screenshots on any collectible, person or place, My garage, Journal, Playthroughs (several on one device) |

**Where to find things.** About 1,000 collectibles (cards, weapon variants, stunts, WAiNK scans, street art,
robbery targets, meteorites and more) and all 5,167 atlas places carry a position from the community map. Each of
those entries shows a **Where** line such as "About 80 m north of Globe Oil Food Center - Hamlet", worked out from the
nearest named place, and a **Show on map** button. Side activities also lists Bret's nine **Legendary hunts** with
his clue, the payout and a tip.

**Leonida life** (Custom challenges → 🌴 Leonida life, or Plan & track → Leonida life) is an optional section of 37
challenges for living in the world rather than racing through it: Bret's Hunting Club (hunting spots, Pristine pelts,
bow hunts, legendary animals), Saltwater Log (swims, wreck dives, Kenton's treasure), Gone Fishin' (hotspots),
Ride or Die (Jason and Lucia as a couple: date night, meditating and training together, matching tattoos, a road trip),
Local Life (routines, Book Swaps, golf, a week in the life) and Wild Leonida (Mount Kalaga, the Grassrivers, off-grid
days). Challenges can carry a `where` line and `links` that open a set (`{ to: "col/atlas", set: "Hunting grounds" }`)
or a named place on the map (`{ place: "Kalaga Lookout" }`).

**Screen heists** (Custom challenges → 🎬 Screen heists, or Plan & track → Screen heists) is an optional section of 22
roleplay challenges based on famous film and TV robberies: Getaway Drivers (Baby Driver, Drive, The Italian Job, Gone
in 60 Seconds), Bank Jobs (Point Break, The Dark Knight, Hell or High Water, Heat, Dog Day Afternoon), Big Scores
(Ocean's Eleven, Fast Five, Logan Lucky, The Town, Inside Man, Reservoir Dogs), Sunshine State (Bad Boys, Spring
Breakers, Out of Sight) and TV Heists (Breaking Bad "Dead Freight" and "Live Free or Die", Money Heist Part 1, Lupin
Part 1). Each names the film or episode and the scene it recreates, with a short spoiler-folded summary written for
this app, then a brief and steps set in Leonida. They live in `campaigns` in `js/data.js` with `section: "screen"` and a
`screen` block (`title`, `year`, `kind`, `ref`, `scene`), so a data pack can add more.

The menu folds into Story, Activities, Collectibles, Plan & track, Leonida and App & data. The bottom bar on phones
has Home, All collections, Leonida (people & places), Gallery and Menu.

## Pictures

**Official art.** 54 official GTA VI screenshots from [rockstargames.com/VI](https://www.rockstargames.com/VI), 3 to 6 for
each of the 8 characters and 6 regions, plus Jason & Lucia on the home screen. They are © Rockstar Games and appear
here in a free, non-commercial fan app, credited wherever they're shown. Take-Two's
[policy on fan use](https://support.rockstargames.com/articles/7bNaeoMFTV0iUDGhStTXvz) allows non-commercial use without
spoilers but reserves the right to ask for removal; if that happens, delete `art/` and `js/art.js` and the app falls
back to its drawn portraits.

Each picture comes in two sizes: `art/<name>-s.webp` (480×270, all saved for offline use when the app installs, about
1 MB) and `art/<name>-l.webp` (1600×900, saved as you view them, or all at once from Gallery → Save all pictures, about
5.5 MB). Offline, a large picture you never opened shows its small version instead. Pictures are kept in their own cache,
so app updates don't download them again. The single-file copy loads them from the hosted app when online.

To change the selection, edit `PICK` in `tools/make-art.py` and run it on a folder of the originals:
`python3 -I tools/make-art.py <folder>`.

**Your screenshots.** Every collectible, person and place has **Add screenshot**: pick one or more pictures (on iPhone
straight from Photos), and they're shrunk to 1600px JPEGs and kept on that device in IndexedDB. Tap one to see it full
screen or delete it. Items with screenshots show 📷 in their list, and Gallery → Your screenshots collects them all.
Screenshots are **not** included in Send progress or backups (they'd make the file too big to share easily).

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
- [GTA VI Landmarks Data](https://map.gtadb.org) by gtadb.org and contributors, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as adapted by [GTA6 Land](https://gta6land.com/en/map): the location atlas, meteorites, and map areas for weapon variants and robberies. Changes: category names translated to English, places grouped into a checklist, game coordinates turned into map positions and "near …" directions, real-world references left out.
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
| Imported data pack, offline map image, your screenshots | IndexedDB (`lvf` database) |
| App files, official pictures | Service-worker caches (`lvf-<hash>`, `lvf-art-1`) |

**Send progress** / **Export backup** save all playthroughs as JSON. **Bring in progress** merges a file into this
device; **Restore backup** replaces this device's data with it. Backups don't include the data pack or the map
image; keep those files yourself.

An installed app asks the browser to keep its storage ("persistent storage"), so it isn't cleared when the device
runs low on space. Safari may still clear data of sites you haven't opened for weeks unless the app is on the Home
Screen, so install it and keep a recent progress file.

## Development

Plain HTML, CSS and JavaScript with no framework and no install step. Scripts are classic (not modules), so
the app also runs from `file://`.

```
index.html              app shell
css/app.css             styles
js/data.js              built-in content (characters, lore, challenges, guide)
js/art.js               generated list of official pictures by subject (tools/make-art.py)
art/                    official pictures, small and large WebP
js/gta6-data.js         generated GTA 6 missions, collectibles and 100% checklist
js/store.js             persistence, data-pack merge, backups
js/app.js               router, drawer, sheet, helpers
js/views-*.js           screens
sw.js                   offline cache (cache name stamped by the build)
manifest.webmanifest    install metadata: icons, shortcuts, screenshots
tools/build-single.js   builds dist/leonida-vice-files.html and stamps sw.js
tools/make-icons.js     renders PNG icons from icons/icon.svg (needs Playwright)
tools/make-screens.js   renders the install-dialog screenshots in icons/screens/ (needs Playwright)
tools/make-art.py       resizes Rockstar's official screenshots into art/ and writes js/art.js
desktop/                the Windows program (Electron): main.js, prepare.js copies the app in
```

After changing anything, run the build. It rebuilds the single file and sets `CACHE` in `sw.js` to a hash of the
app files, so installed copies pick up the new version:

```sh
node tools/build-single.js
```

Display font: [Anton](https://github.com/googlefonts/AntonFont), SIL Open Font License (`fonts/OFL-Anton.txt`).
