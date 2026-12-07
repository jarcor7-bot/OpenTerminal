# Data pack format

The GTA 6 missions and collectibles are built into the app. A **data pack** is an optional JSON file that adds
or corrects entries, for example filling in an Unlisted slot once you know where it is. Import it from
**Display & backups → Import a data pack**. The pack is stored in the browser's IndexedDB on that device and
works offline from then on.

Progress (ticks, stars, notes) is stored by each entry's `id`, separately from the pack. Importing a newer
version of a pack keeps your progress, as long as the ids stay the same.

**Display & backups → Download pack template** gives you a small example file to start from.

## Top level

Every section is optional, but a pack needs at least one of them.

```json
{
  "meta": { "name": "My Leonida data pack", "version": 1, "chapters": 8, "chapterLabel": "Chapter" },
  "collections": [],
  "characters": [],
  "lore": [],
  "loreSections": [],
  "profiles": [],
  "campaigns": [],
  "guide": [],
  "dashboard": []
}
```

Sections are merged **by `id`**. An entry whose id matches a built-in entry updates it. An entry with a new id
is added.

## `collections`

The built-in collection ids are `missions`, `side-missions`, `robberies`, `weapons`, `cards`, `stunts`,
`activities`, `challenges`, `flamingos`, `waink`, `styles`, `underwater`, `reading`, `meditations`, `posters`,
`vehicles`, `animals`, `street-art`, `meteorites` and `atlas`. Giving `items` for a collection **replaces its whole list**, so
start from the existing entries (see `js/gta6-data.js`) when correcting one. A collection with a new id becomes
a new collection in the menu.

To locate an Unlisted slot, keep its id (for example `doubloon-u15` or `style-watch-u31`) and drop the `Unlisted` tag; progress
already ticked on that slot carries over.

```json
{
  "id": "cards",
  "items": [
    {
      "id": "card-jude-flores-white",
      "name": "Jude Flores (White)",
      "set": "Album #2",
      "area": "Key Lento",
      "place": "Apartment #13",
      "detail": "patio",
      "color": "White",
      "chapter": 1,
      "x": 42.5,
      "y": 61.2,
      "notes": "Guide notes shown in the detail view.",
      "tags": ["rooftop"],
      "image": "data:image/jpeg;base64,..."
    }
  ]
}
```

| Field | Required | Meaning |
|---|---|---|
| `id` | strongly recommended | Stable unique id. Progress is saved against it. Without one, the item's position in the list is used, which breaks if the list is reordered. |
| `name` | yes | Title of the entry. |
| `set` | no | Sub-collection, e.g. the album. Feeds the album filter. |
| `area`, `place`, `detail` | no | Shown under the title and searchable. `area` is used to group starred targets. |
| `color` | no | Searchable; printed on generated card art. |
| `chapter` | no | First story chapter the entry is available from. It stays hidden until the player's "Story reached" setting gets there, unless they tick "Search all chapters". |
| `x`, `y` | no | Map position as percentages (0–100) across and down the map image. Entries with both appear on the Offline map. |
| `notes` | no | Guide notes. |
| `tags` | no | Array of strings; searchable. |
| `image` | no | A `data:image/...` URL, or a path relative to `index.html` (for example `img/cards/01.jpg`) if you ship image files beside the app. Web URLs are ignored so the app never needs the network. |

Collection-level fields you can also set: `name`, `blurb`, `guideNotes`, `icon` (an emoji), `setLabel`
(for example "Album") and `thumb: "card"` for generated card art.

## `characters`

```json
{ "id": "lucia", "contacts": [ { "chapter": 3, "text": "A contact note that appears from Chapter 3." } ] }
```

The built-in character ids are `lucia`, `jason`, `cal`, `brian`, `boobie`, `drequan`, `dimez` and `raul`. Fields:
`name`, `role`, `region`, `bio`, `facts` (array), `connections` (array of character ids), `contacts`
(chapter-gated notes), `hue` (0–360, portrait colour) and `image`.

## `lore` and `loreSections`

`lore` entries: `{ "id", "section", "name", "tag", "text", "image" }`. The built-in sections are `places` and
`business`. Add a `loreSections` entry `{ "id": "gangs", "name": "Gangs" }` to create another section.

## `profiles` (Criminal profiles)

`{ "id", "name", "alias", "turf", "threat": "1"–"5", "known" }`

## `campaigns` (Custom challenges)

`{ "id", "name", "blurb", "challenges": [ { "id", "title", "brief", "steps": [], "minutes", "difficulty": 1–3 } ] }`
