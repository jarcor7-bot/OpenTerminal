"""Build js/gta6-data.js, the GTA 6 completion data that ships inside the app.

Usage:
  python3 -I tools/gta6_extract.py gfinity.txt biglead.txt raw.json
  python3 -I tools/gta6_build.py raw.json missions.txt js/gta6-data.js

Sources (all cached as plain text first; see README "GTA 6 data"):
  - Gfinity: "GTA 6: All Collectible Cards Guide" (17 card sets, 456 cards)
             "GTA 6 Complete Mission List and Story Recap" (mission names + chapters only)
  - The Big Lead: "GTA 6 collectibles guide" (region-by-region finds)
  - GTADB collectibles overview: totals and 100% thresholds only (facts, no entries copied)

Entries that the sources do not list are added as numbered "Unlisted" slots so every
category adds up to its in-game total and can still be ticked off.
"""
import json, re, sys, os, importlib.util

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("gx", os.path.join(here, "gta6_extract.py"))
gx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gx)
area_of, slug = gx.area_of, gx.slug

SRC = {
    "gfinity_cards": "Gfinity · GTA 6: All Collectible Cards Guide",
    "gfinity_missions": "Gfinity · GTA 6 Complete Mission List",
    "biglead": "The Big Lead · GTA 6 collectibles guide",
    "gtadb": "GTADB · GTA 6 Collectibles Guide (totals and 100% rules)",
}
SOURCE_URLS = {
    "gfinity_cards": "https://www.gfinityesports.com/article/gta-6-all-collectible-cards-guide-sets-locations-100-rules",
    "gfinity_missions": "https://www.gfinityesports.com/article/gta-6-complete-mission-list-and-story-recap",
    "biglead": "https://www.thebiglead.com/gta-6-collectibles-guide-cards-styles-meteorite-chunks-landmark-scans/",
    "gtadb": "https://gtadb.net/articles/gta-6-collectibles-guide/",
}

def fix_text(s):
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("–", "-")
    return re.sub(r"\s+", " ", s).strip()

def unlisted(prefix, label, n_from, n_to, extra=None):
    out = []
    for i in range(n_from, n_to + 1):
        it = {"id": f"{prefix}-u{i}", "name": f"{label} #{i}", "tags": ["Unlisted"],
              "detail": "Location not listed yet: tick it when the in-game counter goes up"}
        if extra:
            it.update(extra)
        out.append(it)
    return out

# ------------------------------------------------------------------ cards
def build_cards(raw):
    items, set_meta = [], []
    for s in raw["sets"]:
        set_name = s["name"]
        set_meta.append({"name": set_name, "count": s["count"]})
        for k in s["cards"]:
            where = fix_text(k["where"])
            who, variant = fix_text(k["who"]), k["variant"]
            tags, chapter = gx.chapter_tags(where)
            if who == "Vicki" and set_name == "Delight Dancers":
                tags = ["Missable"]
            if who == "Jason" and set_name == "Delight Dancers":
                chapter = 3
            it = {"id": "card-" + slug(set_name) + "-" + slug(who) + "-" + slug(variant),
                  "name": f"{who} ({variant})", "set": set_name, "area": area_of(where),
                  "detail": where, "color": variant, "src": "gfinity_cards"}
            if tags: it["tags"] = tags
            if chapter: it["chapter"] = chapter
            items.append(it)
    # Los Santos Pounders: the 18th set (24 cards), missing from Gfinity. Big Lead names a few.
    pounders = []
    for b in raw["biglead"]:
        lab = fix_text(b["label"])
        m = re.match(r"^Los Santos Pounders\s+(.+?)\s+card$", lab)
        if not m:
            continue
        who = m.group(1)
        variant = "Standard"
        mv = re.match(r"^(.+?) (Standard|Bronze|Silver|Gold)$", who)
        if mv:
            who, variant = mv.group(1), mv.group(2)
        who = who.replace("Laki Maiva", "Laki Maivia")
        text = fix_text(b["text"])
        pounders.append({"id": "card-los-santos-pounders-" + slug(who) + "-" + slug(variant),
                         "name": f"{who} ({variant})", "set": "Los Santos Pounders",
                         "area": area_of(text) or b["region"], "detail": text, "color": variant, "src": "biglead"})
    seen = set()
    pounders = [p for p in pounders if not (p["id"] in seen or seen.add(p["id"]))]
    items += pounders + unlisted("card-los-santos-pounders", "Los Santos Pounders card", 1, 24 - len(pounders),
                                 {"set": "Los Santos Pounders"})
    set_meta.append({"name": "Los Santos Pounders", "count": 24})
    assert len(items) == 480, len(items)
    return items, set_meta

# ------------------------------------------------------------------ Big Lead finds
def classify(label):
    l = label.lower()
    if re.search(r"\bcard\b", l) or re.match(r"^(jack of hearts dancers|the legends of ratface)", l):
        return "card"
    if "flamingo" in l: return "flamingo"
    if "meteorite" in l: return "meteorite"
    if "stunt jump" in l: return "stunt"
    if "meditation" in l: return "meditation"
    if l == "underwater discovery": return "underwater"
    if "waink" in l or l.startswith("utility markings"): return "waink"
    if re.search(r"\bissue\b|\bbook\b", l) and "hair" not in l: return "reading"
    if re.search(r"makeup|hair ?style|tattoo", l): return "style"
    if re.search(r"standout vehicle|wyman|riata|junker", l): return "vehicle"
    if re.search(r"hoop", l): return "hoop"
    if re.search(r"pistol|shotgun|sniper", l): return "weapon"
    if re.search(r"poodle|labrador", l): return "animal"
    return "other"

MULTI = {"Two Meteorites": 2, "Five Meteorite chunks": 5, "Two basketball hoops": 2}

def clean_label(label, kind):
    l = fix_text(label)
    l = re.sub(r"^(Waink (Scan|scan|Sculptures?|Curiosit(y|ies)|Spot|sculpture)\s*[-–]?\s*)", "", l)
    l = re.sub(r"\s+Waink (spot|Spot)$", "", l)
    return l.strip(" -")

def build_finds(raw):
    out = {k: [] for k in ["flamingo", "meteorite", "stunt", "meditation", "underwater", "waink", "reading", "style", "vehicle", "hoop", "weapon", "animal", "other"]}
    for i, b in enumerate(raw["biglead"]):
        kind = classify(fix_text(b["label"]))
        if kind == "card":
            continue
        label, text = fix_text(b["label"]), fix_text(b["text"])
        n = MULTI.get(label, 1)
        fallback = {"Islands": "Outer islands", "Wilderness": "Wilderness", "Leonida Keys waters": "Leonida Keys waters"}
        area = area_of(text) or area_of(label) or fallback.get(b["region"], b["region"])
        text = text[:1].upper() + text[1:]
        for j in range(n):
            lab = clean_label(label, kind)
            t = text
            if n > 1:
                lab = {"meteorite": "Meteorite", "hoop": "Hoop"}.get(kind, lab)
                t = f"{text} ({j + 1} of {n})"
            if kind == "meditation":
                lab = re.sub(r"^Meditation spot\s+", "", lab)
            if kind == "underwater":
                lab = re.split(r"[.:]| with ", t)[0][:60]
            out[kind].append({"label": lab, "text": t, "area": area, "k": f"{i}-{j}"})
    # Finds mentioned inside other entries' text.
    def add(kind, label, text, area):
        out[kind].append({"label": label, "text": text, "area": area, "k": slug(label + text)[:40]})
    for f in list(out["flamingo"]):
        if "Another on the southeast coast" in f["text"]:
            f["text"] = "Northernmost point of the northern island in the Featherstone Islands."
            add("flamingo", "Cocaine Flamingo", "Southeast coast of the northern island in the Featherstone Islands.", "Featherstone Islands")
            add("flamingo", "Cocaine Flamingo", "South coast of the northern island in the Featherstone Islands.", "Featherstone Islands")
    for w in out["waink"]:
        if w["label"].startswith("Wreck of the Meerwunder"):
            for n in range(1, 4):
                add("flamingo", "Cocaine Flamingo", f"On the beach near the Wreck of the Meerwunder ({n} of 3), Featherstone Islands.", "Featherstone Islands")
            add("meteorite", "Meteorite", "Up against the Wreck of the Meerwunder, under the fallen mast.", "Featherstone Islands")
        if w["label"].startswith("Halloween House"):
            add("flamingo", "Cocaine Flamingo", "Garden of the Halloween House, south of Tortoise Lake in Capri.", "Capri")
    for u in out["underwater"]:
        if re.search(r"meteorite chunk", u["text"], re.I):
            add("meteorite", "Meteorite chunk (underwater)", u["text"], "Leonida Keys waters")
    add("flamingo", "Cocaine Flamingo", "Behind the house next door to the Delight Dancers Chip card house, north end of Watson Bay.", "Watson Bay")
    return out

def finds_items(prefix, finds, src="biglead", name_fn=None):
    items = []
    for i, f in enumerate(finds, 1):
        name = name_fn(f, i) if name_fn else f["label"]
        items.append({"id": f"{prefix}-{slug(f['area'] or 'x')}-{slug(name)[:30]}-{i}", "name": name,
                      "area": f["area"], "detail": f["text"], "src": src})
    return items

# ------------------------------------------------------------------ missions
def build_missions(path):
    items, chapter, order = [], 0, 0
    for raw in open(path, encoding="utf8"):
        line = raw.strip()
        m = re.match(r"^Chapter (\d)$", line)
        if m:
            chapter = int(m.group(1)); continue
        if not chapter or line.startswith("Credit") or line.startswith("And that"):
            continue
        if chapter == 5 and line.startswith("And that"):
            break
        m = re.match(r"^([^:]{2,40}):\s", line)
        if m:
            order += 1
            name = fix_text(m.group(1))
            items.append({"id": "mission-" + slug(name), "name": name, "set": f"Chapter {chapter}", "chapter": chapter, "src": "gfinity_missions"})
        if chapter == 5 and len([i for i in items if i["chapter"] == 5]) >= 7 and line.startswith("The End Of The Road"):
            break
    return items

def main(raw_path, missions_path, out_path):
    raw = json.load(open(raw_path, encoding="utf8"))
    cards, card_sets = build_cards(raw)
    finds = build_finds(raw)
    missions = build_missions(missions_path)

    flamingos = finds_items("flamingo", finds["flamingo"], name_fn=lambda f, i: f"Cocaine Flamingo · {f['area'] or 'Leonida'}")
    flamingos += unlisted("flamingo", "Cocaine Flamingo", len(flamingos) + 1, 125)

    stunts = [dict(it, set="Stunt Jumps") for it in finds_items("stunt", finds["stunt"], name_fn=lambda f, i: f"Stunt Jump · {f['area'] or 'Leonida'}")]
    stunts += unlisted("stunt-jump", "Stunt Jump", len(stunts) + 1, 130, {"set": "Stunt Jumps"})
    stunts += unlisted("under-bridge", "Under the Bridge", 1, 202, {"set": "Under the Bridge"})
    stunts += unlisted("knife-flight", "Knife Flight", 1, 40, {"set": "Knife Flights"})
    stunts += unlisted("base-jump", "BASE Jump", 1, 25, {"set": "BASE Jumps"})

    wainks = finds_items("waink", finds["waink"])
    wainks += unlisted("waink", "WAiNK location scan", len(wainks) + 1, 100)

    meteorites = finds_items("meteorite", finds["meteorite"], name_fn=lambda f, i: f"{f['label'] if 'chunk' in f['label'].lower() or 'shard' in f['label'].lower() else 'Meteorite'} · {f['area'] or 'Leonida'}")

    underwater = [dict(it, set="Underwater discoveries") for it in finds_items("underwater", finds["underwater"], name_fn=lambda f, i: f["label"])]
    underwater += unlisted("underwater", "Underwater discovery", len(underwater) + 1, 33, {"set": "Underwater discoveries"})
    underwater += unlisted("kenton-set", "Kenton's treasure set", 1, 7, {"set": "Kenton's treasure"})
    underwater += unlisted("doubloon", "Gold Doubloon", 1, 99, {"set": "Gold Doubloons"})

    reading = [dict(it, set="Books, magazines & comics") for it in finds_items("reading", finds["reading"])]
    reading += unlisted("reading", "Book, magazine or comic", len(reading) + 1, 27, {"set": "Books, magazines & comics"})
    reading += unlisted("book-swap", "Book Swap", 1, 7, {"set": "Book Swaps"})

    meditations = finds_items("meditation", finds["meditation"], name_fn=lambda f, i: f["label"] if f["label"] != "Meditation Spot" else f"Meditation spot · {f['area'] or 'Leonida'}")
    meditations += unlisted("meditation", "Meditation spot", len(meditations) + 1, 10)

    posters = unlisted("poster", "Playlist poster", 1, 5)

    extras = []
    for kind, set_name in [("style", "Styles & tattoos"), ("vehicle", "Standout & Wyman vehicles"), ("hoop", "Basketball hoops"),
                           ("weapon", "Unique weapons"), ("animal", "Unique animals"), ("other", "Curiosities")]:
        extras += [dict(it, set=set_name) for it in finds_items("find-" + kind, finds[kind],
                   name_fn=(lambda f, i: f"Hoop · {f['area'] or 'Leonida'}") if kind == "hoop" else None)]

    collections = [
        {"id": "missions", "name": "Story missions", "group": "playthrough", "icon": "🎬", "setLabel": "Chapter", "eyebrow": "Your playthrough",
         "blurb": f"{len(missions)} story missions across five chapters. Later chapters stay hidden until you set Story reached.",
         "guideNotes": "Mission names and chapters only, so nothing is spoiled beyond the titles. Counts vary slightly by source and by choices you make; tick what your game shows.",
         "sources": ["gfinity_missions"], "items": missions},
        {"id": "cards", "name": "Card album", "icon": "🃏", "thumb": "card", "setLabel": "Set", "eyebrow": "Your collection",
         "blurb": "480 trading cards in 18 sets. Colour variants count as separate cards. 100% needs 15 complete sets.",
         "guideNotes": "Selling a card at a pawn shop does not remove it from your collection progress. Some cards sit in safes: look for the code nearby instead of blowing the safe, which can damage the card. A few are missable when a chapter ends (tagged Missable), so make a manual save before moving the story on. Los Santos Pounders entries marked Unlisted are not in the bundled sources yet.",
         "sources": ["gfinity_cards", "biglead", "gtadb"], "items": cards, "setTotals": {s["name"]: s["count"] for s in card_sets}},
        {"id": "flamingos", "name": "Cocaine Flamingos", "icon": "🦩", "eyebrow": "Your collection",
         "blurb": "125 lawn flamingos stuffed with contraband. Destroy 100 for 100%.",
         "guideNotes": "Spot the beak before shooting. Many are in gardens of houses you can't enter, plus beaches on the outer islands.",
         "sources": ["biglead", "gtadb"], "items": flamingos},
        {"id": "stunts", "name": "Stunts", "icon": "🏁", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "397 stunts: 130 Stunt Jumps, 202 Under the Bridge, 40 Knife Flights, 25 BASE Jumps. Any 300 count for 100%.",
         "guideNotes": "Cunning Stunts uses a separate 250-stunt threshold. A BASE Jump only counts once you finish the ring course after jumping; check the in-game counter after each attempt.",
         "sources": ["biglead", "gtadb"], "items": stunts},
        {"id": "waink", "name": "WAiNK scans", "icon": "📷", "eyebrow": "Your collection",
         "blurb": "Landmarks, sculptures and curiosities you scan with WAiNK. 100 location scans count for 100%.",
         "guideNotes": "Visiting a spot is not enough: point WAiNK at the subject itself. Unlisted slots are there so you can track all 100.",
         "sources": ["biglead", "gtadb"], "items": wainks},
        {"id": "underwater", "name": "Underwater & treasure", "icon": "🤿", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "33 underwater discoveries, Kenton's 7 treasure sets and 99 Gold Doubloons.",
         "guideNotes": "Kenton's questline starts after the mission Island Dreams. The 100% checklist asks for 5 of the 7 treasure sets but all 33 underwater discoveries. Doubloons need diving gear and a metal detector.",
         "sources": ["biglead", "gtadb"], "items": underwater},
        {"id": "meteorites", "name": "Meteorites", "icon": "☄️", "eyebrow": "Your collection",
         "blurb": "Meteorite chunks and shards. The total isn't confirmed and there's no separate 100% quota.",
         "guideNotes": "They glow at night, so islands are easiest after dark. Use your scanner in caves and underwater.",
         "sources": ["biglead", "gtadb"], "items": meteorites},
        {"id": "reading", "name": "Reading & Book Swaps", "icon": "📚", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "27 books, magazines and comics plus 7 Book Swaps. 30 of the 34 count for 100%.",
         "sources": ["biglead", "gtadb"], "items": reading},
        {"id": "meditations", "name": "Meditations", "icon": "🧘", "eyebrow": "Your collection",
         "blurb": "10 meditation spots with 18 possible completions. 100% needs 15 completions.",
         "sources": ["biglead", "gtadb"], "items": meditations},
        {"id": "posters", "name": "Playlist posters", "icon": "🎵", "eyebrow": "Your collection",
         "blurb": "5 posters unlock 2 unique playlists. Unlock both for 100%.",
         "sources": ["gtadb"], "items": posters},
        {"id": "extras", "name": "Other finds", "icon": "✨", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "Styles, tattoos, standout and Wyman vehicles, hoops, unique weapons and curiosities. Not part of 100%.",
         "sources": ["biglead"], "items": extras},
    ]

    dashboard = [
        {"id": "dash-missions", "name": "Story missions", "max": len(missions), "auto": {"col": "missions"}},
        {"id": "dash-card-sets", "name": "Complete card sets", "max": 15, "auto": {"completeSets": "cards"}},
        {"id": "dash-flamingos", "name": "Cocaine Flamingos destroyed", "max": 100, "auto": {"col": "flamingos"}},
        {"id": "dash-stunts", "name": "Stunts", "max": 300, "auto": {"col": "stunts"}},
        {"id": "dash-waink", "name": "WAiNK location scans", "max": 100, "auto": {"col": "waink"}},
        {"id": "dash-underwater", "name": "Underwater discoveries", "max": 33, "auto": {"col": "underwater", "set": "Underwater discoveries"}},
        {"id": "dash-kenton", "name": "Kenton's treasure sets", "max": 5, "auto": {"col": "underwater", "set": "Kenton's treasure"}},
        {"id": "dash-reading", "name": "Reading material & Book Swaps", "max": 30, "auto": {"col": "reading"}},
        {"id": "dash-meditations", "name": "Meditation completions", "max": 15, "value": 0},
        {"id": "dash-playlists", "name": "Unique playlists unlocked", "max": 2, "value": 0},
    ]

    data = {"collections": collections, "dashboard": dashboard,
            "sources": [{"id": k, "name": SRC[k], "url": SOURCE_URLS[k]} for k in SRC]}
    js = ("/* GTA 6 completion data. Generated by tools/gta6_build.py; do not edit by hand.\n"
          " * Sources: " + "; ".join(SRC.values()) + ".\n"
          " * Unofficial fan data: locations are community-reported and may be imperfect. */\n"
          "window.LVF_GTA6 = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    open(out_path, "w", encoding="utf8").write(js)
    for c in collections:
        listed = sum(1 for i in c["items"] if "Unlisted" not in (i.get("tags") or []))
        print(f'{c["name"]:28s} {len(c["items"]):4d} entries, {listed:4d} with locations')
    print("bytes", os.path.getsize(out_path))

if __name__ == "__main__":
    main(*sys.argv[1:4])
