"""Build js/gta6-data.js, the GTA 6 completion data that ships inside the app.

Usage:
  python3 -I tools/gta6_extract.py gfinity.txt biglead.txt raw.json
  python3 -I tools/gta6_sources.py powerpyx-pages/ puntos.json raw2.json
  python3 -I tools/gta6_build.py raw.json missions.txt raw2.json js/gta6-data.js

Sources (all cached as plain text first; see README "GTA 6 data"):
  - Gfinity: "GTA 6: All Collectible Cards Guide" (17 card sets, 456 cards)
             "GTA 6 Complete Mission List and Story Recap" (mission names + chapters only)
  - The Big Lead: "GTA 6 collectibles guide" (region-by-region finds)
  - GTADB collectibles overview: totals and 100% thresholds only (facts, no entries copied)
  - PowerPyx GTA 6 Wiki and the GTA VI Landmarks Data (CC BY 4.0): see tools/gta6_more.py

Entries that the sources do not list are added as numbered "Unlisted" slots so every
category adds up to its in-game total and can still be ticked off.
"""
import json, re, sys, os, importlib.util

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("gx", os.path.join(here, "gta6_extract.py"))
gx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gx)
area_of, slug = gx.area_of, gx.slug
spec2 = importlib.util.spec_from_file_location("gm", os.path.join(here, "gta6_more.py"))
gm = importlib.util.module_from_spec(spec2)
spec2.loader.exec_module(gm)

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

def main(raw_path, missions_path, raw2_path, out_path):
    raw = json.load(open(raw_path, encoding="utf8"))
    cards, card_sets = build_cards(raw)
    finds = build_finds(raw)
    missions = build_missions(missions_path)
    mx = gm.Ctx(json.load(open(raw2_path, encoding="utf8")), gx, fix_text, unlisted)

    # Los Santos Pounders: PowerPyx lists all 24, the card guides only five.
    pounders = mx.pounders()
    if len(pounders) == 24:
        cards = [c for c in cards if c.get("set") != "Los Santos Pounders"] + pounders

    weapons = mx.weapons()
    robberies = mx.robberies()
    stunts = mx.stunts_sports()
    activities = mx.activities()
    side = mx.side_missions()
    challenges = mx.challenges()
    styles = mx.styles()
    wainks = mx.waink()
    flamingos = mx.flamingos()
    underwater = mx.underwater()
    reading = mx.reading()
    meditations = mx.meditations()
    posters = mx.playlists()
    vehicles = mx.vehicles()
    animals = mx.animals()
    street = mx.street_art()
    meteorites = mx.meteorites()
    atlas = mx.atlas()

    def count(items, set_):
        return sum(1 for i in items if i.get("set") == set_)

    collections = [
        {"id": "missions", "name": "Story missions", "group": "playthrough", "icon": "🎬", "setLabel": "Chapter", "eyebrow": "Your playthrough",
         "blurb": f"{len(missions)} story missions across five chapters. Later chapters stay hidden until you set Story reached.",
         "guideNotes": "Mission names and chapters only, so nothing is spoiled beyond the titles. Counts vary slightly by source and by choices you make; tick what your game shows.",
         "sources": ["gfinity_missions"], "items": missions},
        {"id": "side-missions", "name": "Side missions", "group": "playthrough", "icon": "🧭", "setLabel": "Contact", "eyebrow": "Your playthrough",
         "blurb": f"{len(side)} optional missions grouped by who gives them, including every Strangers & Freaks strand.",
         "guideNotes": "Tagged Strangers & Freaks where the strand counts toward that trophy. Missable and character-only quests are tagged. Each optional task also counts toward the 100 Optional Tasks on the checklist.",
         "sources": ["powerpyx"], "items": side},
        {"id": "robberies", "name": "Robberies & tools", "icon": "💰", "setLabel": "Type", "eyebrow": "Your criminal record",
         "blurb": "103 robberies: 39 Gang Operations, 22 Bank Jobs (8 with vaults), 7 Payday Loans and 35 Smash 'n' Grabs.",
         "guideNotes": "Bank Jobs and Payday Loans need the Dye Pack Jammer from the Chapter 3 mission Credit Check. Pawn shops open mid Chapter 2 (Coffee Break), jewelry stores mid Chapter 3 (Yasmani's Jewelry Jobs), bank vaults at the end of Chapter 4. Sell what you steal to a fence: narcotics, jewelry and marked bills each have a 100% target.",
         "sources": ["powerpyx", "landmarks"], "items": robberies},
        {"id": "weapons", "name": "Weapons", "icon": "🔫", "setLabel": "Type", "eyebrow": "Your arsenal",
         "blurb": "196 weapons: 53 guns, 9 melee, 4 explosives and 130 unique variants. Any 50 of the 66 standard weapons count for 100%.",
         "guideNotes": "Holding a standard weapon once is enough: buy it at an Ammu-Nation with Expanded stock, or take it from an enemy. Variants sit in fixed places (often inside Gang Operations) and many are also sold at Ammu-Nations, 1 or 2 per store. Bought and found weapons can be taken back out of any Ammu-Nation weapon locker or your car's trunk.",
         "sources": ["powerpyx", "landmarks"], "items": weapons},
        {"id": "cards", "name": "Card album", "icon": "🃏", "thumb": "card", "setLabel": "Set", "eyebrow": "Your collection",
         "blurb": "480 trading cards in 18 sets. Colour variants count as separate cards. 100% needs 15 complete sets.",
         "guideNotes": "Selling a card at a pawn shop does not remove it from your collection progress. Some cards sit in safes: look for the code nearby instead of blowing the safe, which can damage the card. A few are missable when a chapter ends (tagged Missable), so make a manual save before moving the story on.",
         "sources": ["gfinity_cards", "biglead", "powerpyx", "gtadb"], "items": cards, "setTotals": {s["name"]: s["count"] for s in card_sets}},
        {"id": "stunts", "name": "Stunts & sports", "icon": "🏁", "setLabel": "Type", "eyebrow": "Your stunt reel",
         "blurb": f"{len(stunts)} stunts and sports: 397 stunts (130 Stunt Jumps, 202 Under the Bridge, 40 Knife Flights, 25 BASE Jumps), 100 basketball hoops, 42 drone trials, 40 races, 13 race challenges, 7 pool opponents and 4 video games.",
         "guideNotes": "Any 300 of the 397 stunts count for 100% (250 for Cunning Stunts); Under the Bridges are the quickest. Performing a stunt once is enough; the extra challenge on its map icon isn't needed. Drone trials: beat par on the first two at each site to unlock the third, which only needs finishing.",
         "sources": ["powerpyx"], "items": stunts},
        {"id": "activities", "name": "Side activities", "icon": "🎯", "setLabel": "Type", "eyebrow": "Your free time",
         "blurb": "Shooting range gold medals, golf and mini golf, Bret's 15 Target Decks and Tyrone's Kitty Litter Labs.",
         "guideNotes": "Buy the $5 Waiver Pass from the clerk at each shooting range first. Bret's hunts are Jason only and need Good or Pristine carcasses. Two of the three mini golf courses count for 100%; the full golf courses don't.",
         "sources": ["powerpyx"], "items": activities},
        {"id": "challenges", "name": "Challenges", "icon": "🏅", "setLabel": "Category", "eyebrow": "Your record",
         "blurb": "80 in-game challenges, 10 in each of 8 categories. Any 70 count for 100%.",
         "guideNotes": "All challenges are open from the start. You'll finish many naturally, so leave this until late and pick off the easiest leftovers.",
         "sources": ["powerpyx"], "items": challenges},
        {"id": "flamingos", "name": "Cocaine Flamingos", "icon": "🦩", "eyebrow": "Your collection",
         "blurb": "125 lawn flamingos stuffed with contraband. Destroy 100 for 100%.",
         "guideNotes": "Look for a black and white beak; decorative flamingos have yellow and black ones. Shoot the body and pick up the package to sell to a fence.",
         "sources": ["powerpyx"], "items": flamingos},
        {"id": "waink", "name": "WAiNK scans", "icon": "📷", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": f"{len(wainks)} scan locations in 5 sets: landmarks, curiosities, sculptures, Peewees billboards and No Flusher tags. Any 100 count for 100%.",
         "guideNotes": "Walk up on foot: the scan prompt only appears out of a vehicle. Point WAiNK at the subject itself.",
         "sources": ["powerpyx"], "items": wainks},
        {"id": "styles", "name": "Styles & watches", "icon": "⌚", "setLabel": "Type", "eyebrow": "Your wardrobe",
         "blurb": "79 discoverable styles: 13 of Jason's and 15 of Lucia's magazine styles, 17 magazine tattoos and 34 luxury watches. Any 70 count for 100%.",
         "guideNotes": "Magazines are scanned with WAiNK. Luxury watches are picked up and often sit inside Gang Operations or safes.",
         "sources": ["powerpyx"], "items": styles},
        {"id": "underwater", "name": "Underwater & treasure", "icon": "🤿", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "33 underwater discoveries, Kenton's 7 treasure sets and 99 Gold Doubloons.",
         "guideNotes": "Kenton's questline starts after the mission Island Dreams. The 100% checklist asks for 5 of the 7 treasure sets but all 33 underwater discoveries. Bring scuba gear and a metal detector.",
         "sources": ["powerpyx", "gtadb"], "items": underwater},
        {"id": "reading", "name": "Reading & Book Swaps", "icon": "📚", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "27 books, magazines and comics plus 7 Book Swaps. 30 of the 34 count for 100%.",
         "sources": ["powerpyx"], "items": reading},
        {"id": "meditations", "name": "Meditations", "icon": "🧘", "eyebrow": "Your collection",
         "blurb": "18 meditations at 10 spots: meditate as both Jason and Lucia at most spots. 15 count for 100%.",
         "guideNotes": "Call your partner and go together. The tenth spot only appears after all the others.",
         "sources": ["powerpyx"], "items": meditations},
        {"id": "posters", "name": "Unique playlists", "icon": "🎵", "setLabel": "Playlist", "eyebrow": "Your collection",
         "blurb": "5 posters unlock 2 unique playlists. Unlock both for 100%.",
         "sources": ["powerpyx"], "items": posters},
        {"id": "vehicles", "name": "Vehicle scans", "icon": "🚗", "setLabel": "Class", "eyebrow": "Your garage",
         "blurb": "277 base model vehicles. Scan any 200 with WAiNK (or drive them once) for 100%.",
         "guideNotes": "Each region has its own traffic: supercars around the Ocean Beach hotels, vans and trucks in Port Gellhorn. Scan boats and aircraft too. The 280 standout vehicles don't count; they're in the Location atlas.",
         "sources": ["powerpyx"], "items": vehicles},
        {"id": "animals", "name": "Animals", "icon": "🦅", "setLabel": "Type", "eyebrow": "Your field notes",
         "blurb": "255 animals. Study any 100 through the binoculars for 100%; every cat and dog breed counts.",
         "guideNotes": "Zoom in with the binoculars and hold to study. Fish count when you swim near them. The 23 Other animals aren't named in the bundled guide yet.",
         "sources": ["powerpyx"], "items": animals},
        {"id": "street-art", "name": "Street art", "icon": "🎨", "setLabel": "Type", "eyebrow": "Your collection",
         "blurb": "Ahol's Geographies of Trash scans and 1010 murals. Not part of 100%.",
         "sources": ["powerpyx"], "items": street},
        {"id": "meteorites", "name": "Meteorites", "icon": "☄️", "eyebrow": "Your collection",
         "blurb": f"{len(meteorites)} meteorite fragments placed on the community map. The in-game total isn't confirmed and there's no 100% quota.",
         "guideNotes": "They glow at night, so islands are easiest after dark. Use your scanner in caves and underwater.",
         "sources": ["landmarks"], "items": meteorites},
        {"id": "atlas", "name": "Location atlas", "group": "reference", "icon": "🗺️", "setLabel": "Category", "eyebrow": "Leonida",
         "blurb": f"{len(atlas):,} places across Leonida: shops, services, robbery targets, loot, stunts, activities, standout vehicles, secrets and more.",
         "guideNotes": "Tick a place once you've been there. Built from the community GTA VI Landmarks map; positions are crowd-sourced and still growing.",
         "sources": ["landmarks"], "items": atlas},
    ]

    dashboard = [
        # Story & tasks
        {"id": "dash-missions", "name": "Story missions", "max": len(missions), "auto": {"col": "missions"}},
        {"id": "dash-optional", "name": "Optional tasks completed", "max": 100, "value": 0},
        {"id": "dash-gang-ops", "name": "Gang Operations cleared", "max": 39, "auto": {"col": "robberies", "set": "Gang Operations"}},
        {"id": "dash-banks", "name": "Bank Jobs fully completed", "max": 22, "auto": {"col": "robberies", "set": "Bank Jobs"}},
        {"id": "dash-payday", "name": "Payday Loan jobs", "max": 7, "auto": {"col": "robberies", "set": "Payday Loans"}},
        {"id": "dash-smash", "name": "Smash 'n' Grabs", "max": 34, "auto": {"col": "robberies", "set": "Smash 'n' Grabs"}},
        {"id": "dash-stickups", "name": "Stick Ups (different stores)", "max": 50, "value": 0},
        {"id": "dash-vaults", "name": "Bank vaults hit", "max": 8, "auto": {"col": "robberies", "tag": "Vault"}},
        {"id": "dash-fence-narcotics", "name": "Narcotics fenced ($)", "max": 100000, "value": 0},
        {"id": "dash-fence-jewelry", "name": "Jewelry fenced ($)", "max": 100000, "value": 0},
        {"id": "dash-fence-bills", "name": "Marked bills fenced ($)", "max": 250000, "value": 0},
        {"id": "dash-fence-vehicles", "name": "Vehicles fenced ($)", "max": 200000, "value": 0},
        # Exploration & activities
        {"id": "dash-kenton", "name": "Kenton's treasure sets", "max": 5, "auto": {"col": "underwater", "set": "Kenton's treasure"}},
        {"id": "dash-card-sets", "name": "Complete card sets", "max": 15, "auto": {"completeSets": "cards"}},
        {"id": "dash-waink", "name": "WAiNK location scans", "max": 100, "auto": {"col": "waink"}},
        {"id": "dash-underwater", "name": "Underwater discoveries", "max": 33, "auto": {"col": "underwater", "set": "Underwater discoveries"}},
        {"id": "dash-reading", "name": "Reading material & Book Swaps", "max": 30, "auto": {"col": "reading"}},
        {"id": "dash-meditations", "name": "Meditations", "max": 15, "auto": {"col": "meditations"}},
        {"id": "dash-flamingos", "name": "Cocaine Flamingos destroyed", "max": 100, "auto": {"col": "flamingos"}},
        {"id": "dash-playlists", "name": "Unique playlist posters scanned (5 unlock both)", "max": 5, "auto": {"col": "posters"}},
        {"id": "dash-styles", "name": "Discovered styles", "max": 70, "auto": {"col": "styles"}},
        {"id": "dash-races", "name": "Unique races won", "max": 30, "auto": {"col": "stunts", "set": "Unique Races"}},
        {"id": "dash-race-challenges", "name": "Race challenge gold medals", "max": 10, "auto": {"col": "stunts", "set": "Race Challenges"}},
        {"id": "dash-shooting", "name": "Shooting range gold medals", "max": count(activities, "Shooting range gold medals") or 42,
         "auto": {"col": "activities", "set": "Shooting range gold medals"}},
        {"id": "dash-video-games", "name": "Video games played", "max": 4, "auto": {"col": "stunts", "set": "Video Games"}},
        {"id": "dash-pool", "name": "Pool opponents beaten", "max": 5, "auto": {"col": "stunts", "set": "Pool Opponents"}},
        {"id": "dash-mini-golf", "name": "Mini golf courses played", "max": 2, "auto": {"col": "activities", "set": "Mini golf"}},
        {"id": "dash-hoops", "name": "Basketball hoops", "max": 90, "auto": {"col": "stunts", "set": "Basketball Hoops"}},
        {"id": "dash-drones", "name": "Drone time trials", "max": 42, "auto": {"col": "stunts", "set": "Drone Time Trials"}},
        {"id": "dash-stunts", "name": "Stunts", "max": 300, "auto": {"col": "stunts", "sets": ["Stunt Jumps", "Under the Bridge", "Knife Flights", "BASE Jumps"]}},
        {"id": "dash-challenges", "name": "Challenges", "max": 70, "auto": {"col": "challenges"}},
        {"id": "dash-bret", "name": "Bret's Target Decks", "max": 15, "auto": {"col": "activities", "set": "Bret's Target Decks"}},
        # Discovery
        {"id": "dash-vehicles", "name": "Base model vehicles scanned", "max": 200, "auto": {"col": "vehicles"}},
        {"id": "dash-weapons", "name": "Standard weapons found", "max": 50, "auto": {"col": "weapons", "sets": ["Guns", "Melee", "Explosives"]}},
        {"id": "dash-animals", "name": "Animals studied", "max": 100, "auto": {"col": "animals"}},
    ]

    mapinfo = mx.locate(collections)

    sources = dict(SRC, **gm.SRC)
    urls = dict(SOURCE_URLS, **gm.SOURCE_URLS)
    data = {"collections": collections, "dashboard": dashboard, "map": mapinfo,
            "sources": [dict({"id": k, "name": sources[k], "url": urls[k]}, **({"note": gm.SOURCE_NOTES[k]} if k in gm.SOURCE_NOTES else {}))
                        for k in sources]}
    js = ("/* GTA 6 completion data. Generated by tools/gta6_build.py; do not edit by hand.\n"
          " * Sources: " + "; ".join(sources.values()) + ".\n"
          " * Unofficial fan data: locations are community-reported and may be imperfect. */\n"
          "window.LVF_GTA6 = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    open(out_path, "w", encoding="utf8").write(js)
    for c in collections:
        listed = sum(1 for i in c["items"] if "Unlisted" not in (i.get("tags") or []))
        print(f'{c["name"]:28s} {len(c["items"]):4d} entries, {listed:4d} with locations')
    print("bytes", os.path.getsize(out_path))

if __name__ == "__main__":
    main(*sys.argv[1:5])
