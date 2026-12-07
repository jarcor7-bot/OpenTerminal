"""Extract GTA 6 collectible data from cached guide pages into JSON.

Usage: python3 -I tools/gta6_extract.py GFINITY_TXT BIGLEAD_TXT OUT_JSON

Inputs are plain-text dumps of:
  - Gfinity, "GTA 6: All Collectible Cards Guide (Sets, Locations & 100% Rules)"
  - The Big Lead, "GTA 6 collectibles guide: cards, styles, meteorite chunks, landmark scans"
Counts and 100% rules come from GTADB's public collectibles overview (facts only).
"""
import json, re, sys

AREAS = """Mount Kalaga National Park|Richard Barebone State Park|Salton Memorial Island|Little Hardin Island|
Saint Attaway Islands|Featherstone Islands|Frampton Islands|Zephyr Islands|Mile Zero Air Station|Kalaga Reservoir|
Cottonmouth Lake|Lake Leonida|Emerald Springs|Manifest Canyon|Breakwater Quarry|Buckskin Swamp|Pelican Valley|Gullet Marsh|
North Kelly County|East Lummox County|South Leonard County|North Mariana County|Lummox County|Kelly County|Mariana County|
Ambrosia County|Vice-Dale County|Port Gellhorn|Port Millport|Gellhorn Raceway|Wild Hog Point|Watson Bay|Wetman Bay|Leonida Bay|
Key Lento|Abismo Key|Ambismo Key|Corsair Key|Catalan Key|Gloriana Keys|Gloriana Key|Bobcat Key|Maroon Key|Permit Keys|Shoeless Keys|Riquezas Keys|
Starfish Island|Casanova Island|Vespucci Island|Hyde Island|Draper Island|Dalton Island|Belpoint Island|Leaf Links|Waning Sands|
Vinewood Beach|Washington Beach|Ocean Beach|Vice Beach|Peacock Estates|Peacock Bay|Tequesta Retreat|Tequesta|Little Cuba|Crosstown|
La Perle|Rockridge|Southside|Balsero|Salton|Downtown|Capri|VCIA|Southwind|Sandbars|Millport|Moreau|Hamlet|Grayson|Belville|
Bonanza|Ambrosia|Grassrivers|Gellhorn|Vice City|
North Leonard County|Washington Island|Vespucci Beach|Catalan Island|Penmarch Isle|Oldby Island|Decor District|Frogswater|
Bluegrass|Stockyard|Big Pine|Bayside|Tallaloko|Delights Cabaret|King Gator Adventure Golf|Thrillbilly Mud Club"""
AREA_LIST = sorted({a.strip() for a in AREAS.replace("\n", "").split("|") if a.strip()}, key=len, reverse=True)
CANON = {"Ambismo Key": "Abismo Key", "Gloriana Keys": "Gloriana Key", "Gellhorn": "Port Gellhorn",
         "Delights Cabaret": "Port Gellhorn", "Catalan Island": "Catalan Key"}

def area_of(text):
    best = None
    for a in AREA_LIST:
        for m in re.finditer(r"\b" + re.escape(a) + r"\b", text):
            if best is None or m.start() < best[0] or (m.start() == best[0] and len(a) > len(best[1])):
                best = (m.start(), a)
            break
    if not best:
        return ""
    a = CANON.get(best[1], best[1])
    # A county name followed by a more specific place: prefer the place.
    if a.endswith("County"):
        rest = text[best[0] + len(best[1]):]
        inner = area_of(rest[:80]) if rest else ""
        if inner and not inner.endswith("County"):
            return inner
    return a

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def chapter_tags(text):
    tags, chapter = [], None
    if re.search(r"missable|won't be able to get it|permanently inaccessible", text, re.I):
        tags.append("Missable")
    m = re.search(r"Chapter (\d+)\s*\+|only available in Chapter (\d+)|Chapter (\d+)\+", text)
    if m:
        chapter = int(next(g for g in m.groups() if g))
    return tags, chapter

# ---------------- Gfinity cards ----------------
def parse_gfinity(path):
    sets, cur = [], None
    for raw in open(path, encoding="utf8"):
        line = raw.strip()
        if not line:
            continue
        h = re.match(r"^(.+?) \((\d+) Cards\)$", line)
        if h and "Collectible" not in h.group(1):
            cur = {"name": h.group(1).strip(), "count": int(h.group(2)), "cards": [], "blurb": ""}
            sets.append(cur)
            continue
        if cur is None or line.startswith("Credit"):
            continue
        if " — " in line:
            who, where = line.split(" — ", 1)
        else:
            m = re.match(r"^([^-–]{2,40}\([^)]+\)) - (.+)$", line)
            if not m:
                if not cur["cards"] and not cur["blurb"]:
                    cur["blurb"] = line
                continue
            who, where = m.group(1), m.group(2)
        who = who.strip()
        variant = "Standard"
        m = re.match(r"^(.+?) \((.+)\)$", who)
        if m:
            who, variant = m.group(1), m.group(2)
        else:
            m = re.match(r"^(.+?) - (.+)$", who)
            if m:
                who, variant = m.group(1), m.group(2)
        cur["cards"].append({"who": who.strip(), "variant": variant.strip(), "where": where.strip().rstrip(".")})
    return sets

# ---------------- Big Lead ----------------
REGION_HEADERS = {
    "Key Lento collectibles GTA 6": "Key Lento", "Underwater Discoveries": "Leonida Keys waters",
    "Port Gellhorn collectibles GTA 6": "Port Gellhorn", "Capri collectibles GTA 6": "Capri",
    "Vice City collectibles GTA 6": "Vice City", "Hamlet collectibles GTA 6": "Hamlet",
    "Watson Bay collectibles GTA 6": "Watson Bay", "Belville collectibles GTA 6": "Belville",
    "Nature park and wilderness collectibles GTA 6": "Wilderness", "Islands and misc collectibles GTA 6": "Islands",
}

def parse_biglead(path):
    out, region, on = [], None, False
    for raw in open(path, encoding="utf8"):
        line = raw.strip()
        if line in REGION_HEADERS:
            region, on = REGION_HEADERS[line], True
            continue
        if line.startswith("Kirk McKeand") and on:
            break
        if not on or not line:
            continue
        if region == "Leonida Keys waters":
            out.append({"region": region, "label": "Underwater discovery", "text": line})
            continue
        if ":" in line:
            label, text = line.split(":", 1)
        else:
            parts = re.split(r" (?=(?:on|in|at|near|inside|under|behind|beside) )", line, maxsplit=1)
            label, text = (parts + [""])[:2]
        out.append({"region": region, "label": label.strip(), "text": text.strip()})
    return out

def main(gf, bl, outp):
    sets = parse_gfinity(gf)
    bigs = parse_biglead(bl)
    json.dump({"sets": sets, "biglead": bigs}, open(outp, "w"), indent=1, ensure_ascii=False)
    print("sets:", len(sets), "cards:", sum(len(s["cards"]) for s in sets), "declared:", sum(s["count"] for s in sets))
    for s in sets:
        print(f'  {s["name"]}: {len(s["cards"])}/{s["count"]}')
    print("biglead lines:", len(bigs))

if __name__ == "__main__":
    main(*sys.argv[1:4])
