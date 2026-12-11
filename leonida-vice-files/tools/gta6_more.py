"""Collections built from the PowerPyx GTA 6 guides and the GTA VI Landmarks Data.

Imported by tools/gta6_build.py. Input is raw2.json from tools/gta6_sources.py.

  - PowerPyx GTA 6 Wiki: names, regions and directions for weapons, robberies, stunts,
    sports, activities, challenges, styles, WAiNK scans, vehicles and animals.
  - GTA VI Landmarks Data by gtadb.org and contributors (CC BY 4.0), as adapted by GTA6 Land:
    the location atlas, map areas for unique weapons and gang operations, meteorites and
    the Los Santos Pounders card locations.
"""
import difflib, hashlib, re

SRC = {
    "powerpyx": "PowerPyx · GTA 6 Wiki & 100% Completion Checklist",
    "landmarks": "GTA VI Landmarks Data by gtadb.org & contributors (map.gtadb.org), CC BY 4.0, adapted via GTA6 Land",
}
SOURCE_NOTES = {
    "landmarks": "Licensed CC BY 4.0 (creativecommons.org/licenses/by/4.0). Changes: category names translated to English, "
                 "places grouped into a checklist, coordinates and real-world references left out.",
}
SOURCE_URLS = {
    "powerpyx": "https://www.powerpyx.com/gta-6-100-completion-checklist-guide/",
    "landmarks": "https://gta6land.com/en/map",
}

# GTA6 Land's point types (Spanish slugs) with English labels and an atlas section.
ATLAS_TYPES = {
    "destacado": ("Landmarks", "Places"), "hotel": ("Hotels", "Places"), "naturaleza": ("Nature spots", "Places"),
    "piso-franco": ("Safehouses", "Places"), "garaje": ("Garages", "Services"), "centro-comercial": ("Malls", "Shops"),
    "armas": ("Gun stores", "Shops"), "ropa": ("Clothing stores", "Shops"), "calzado": ("Footwear stores", "Shops"),
    "peluqueria": ("Hair & beauty salons", "Shops"), "tatuajes": ("Tattoo studios", "Shops"),
    "electronica": ("Electronics stores", "Shops"), "super": ("Convenience stores & supermarkets", "Shops"),
    "licoreria": ("Liquor stores", "Shops"), "farmacia": ("Pharmacies", "Shops"), "tienda": ("Other shops", "Shops"),
    "joyeria": ("Jewelry stores", "Robbery targets"), "prestamista": ("Payday lenders", "Robbery targets"),
    "restaurante": ("Restaurants", "Food & drink"), "cafe": ("Cafes", "Food & drink"), "comida-rapida": ("Fast food", "Food & drink"),
    "puesto": ("Street food stalls", "Food & drink"), "bar": ("Bars", "Food & drink"), "club": ("Nightclubs", "Food & drink"),
    "striptease": ("Strip clubs", "Food & drink"), "perista": ("Fences", "Services"), "gasolinera": ("Gas stations", "Services"),
    "taller": ("Mod shops", "Services"), "pintura": ("Pay 'n' Spray", "Services"), "lavadero": ("Car washes", "Services"),
    "cargador": ("EV chargers", "Services"), "concesionario": ("Dealerships", "Services"), "bus": ("Bus stops", "Transport"),
    "tren": ("Train stations", "Transport"), "metro": ("Metro stations", "Transport"), "aeropuerto": ("Airports & airfields", "Transport"),
    "helipuerto": ("Helipads", "Transport"), "puerto": ("Ports & marinas", "Transport"), "ferry": ("Ferry terminals", "Transport"),
    "circuito": ("Race circuits", "Activities"), "deporte": ("Sports venues", "Activities"), "gimnasio": ("Gyms", "Activities"),
    "ocio": ("Leisure", "Activities"), "policia": ("Police stations", "Public services"), "hospital": ("Hospitals", "Public services"),
    "bomberos": ("Fire stations", "Public services"), "cajero": ("ATMs", "Services"), "prision": ("Prisons", "Public services"),
    "banco": ("Banks", "Robbery targets"), "gobierno": ("Government", "Public services"), "industria": ("Industry", "Places"),
    "vivienda": ("Homes", "Places"), "otro": ("Other", "Places"), "carta": ("Collectible cards", "Collectibles"),
    "caja-botin": ("Loot boxes", "Loot"), "objeto-oculto": ("Hidden stashes & flamingos", "Loot"),
    "meteorito": ("Meteorites", "Collectibles"), "arma-unica": ("Unique weapons", "Collectibles"),
    "contenedor-scoop": ("SCOOP containers", "Loot"), "caja-fuerte": ("Safes", "Loot"), "tesoro": ("Treasure", "Collectibles"),
    "waink": ("WAiNK scans", "Collectibles"), "lectura": ("Reading material", "Collectibles"), "reloj": ("Luxury watches", "Collectibles"),
    "arte-urbano": ("Street art", "Collectibles"), "secreto": ("Secrets & Easter eggs", "Places"),
    "arma-suelta": ("Weapon pickups", "Loot"), "vehiculo-especial": ("Standout vehicles", "Vehicles"),
    "suceso": ("Random events", "Activities"), "salto": ("Stunt jumps", "Stunts"), "salto-base": ("BASE jumps", "Stunts"),
    "vuelo": ("Under the bridges & knife flights", "Stunts"), "carrera": ("Races", "Activities"),
    "carrera-dron": ("Drone races", "Activities"), "pesca": ("Fishing spots", "Activities"), "caza": ("Hunting grounds", "Activities"),
    "baloncesto": ("Basketball hoops", "Activities"), "billar": ("Pool tables", "Activities"), "recreativa": ("Arcade machines", "Activities"),
    "tiro": ("Shooting ranges", "Activities"), "meditacion": ("Meditation spots", "Activities"),
    "operacion-ilegal": ("Gang operations", "Robbery targets"), "cajero-remolcable": ("Towable ATMs", "Robbery targets"),
}

COUNTY_RE = r"(?:(?:North|South|East|West) )?(?:Mariana|Vice-Dale|Leonard|Kelly|Lummox|Lumox) County|Vice Beach|Vice City"


class Ctx:
    def __init__(self, raw2, gx, fix_text, unlisted):
        self.pp = raw2["powerpyx"]
        self.land = raw2["land"]
        self.gx, self.fix, self.unlisted = gx, fix_text, unlisted
        self.slug = gx.slug
        L = self.land
        self.types = L["tipos"]
        self.zones = [z[0] for z in L["zonas"]]
        self.subareas = L["areas"]
        extra = set(self.zones) | {a for a in self.subareas if not re.match(r"^(Route|Interstate|SW |Prison|Historic)", a)}
        self.extra_areas = sorted((a for a in extra if len(a) > 3), key=len, reverse=True)

    # ---------------------------------------------------------------- helpers
    def page(self, slug):
        return self.pp[slug]["parsed"]

    def area(self, *texts, fallback=None):
        for t in texts:
            if not t:
                continue
            a = self.gx.area_of(t)
            if a and not a.endswith("County"):
                return a
            for name in self.extra_areas:
                if re.search(r"\b" + re.escape(name) + r"\b", t):
                    return name
            if a:
                return a
        return fallback if fallback is not None else "Leonida"

    def point_area(self, p):
        """Area for a landmarks point: its district (field 6) if set, else its area (field 5)."""
        raw = ""
        for k in (6, 5):
            if isinstance(p[k], int) and 0 <= p[k] < len(self.subareas):
                raw = self.subareas[p[k]]
                break
        if not raw or raw.endswith("County") or raw == "Leonida" or re.match(r"^(Route|Interstate|Historic|SW |Moonstone|Peach Palm|Vickery|Catalan Blvd|Admiral)", raw):
            guess = self.area(p[2], fallback="")
            if guess and guess != "Leonida" and (not guess.endswith("County") or not raw or raw == "Leonida"):
                return guess
        return raw if raw and raw != "Leonida" else "Leonida"

    def land_area(self, name, kinds):
        """Area of the landmarks point whose name best matches `name`, among the given point types."""
        key = self.norm(re.sub(r"\(.*?\)", "", name))
        if not key:
            return None
        cands = [p for p in self.land["p"] if self.types[p[1]] in kinds]
        for p in cands:
            if key in self.norm(p[2]):
                return self.point_area(p)
        names = {self.norm(p[2]): p for p in cands}
        hit = difflib.get_close_matches(key, list(names), n=1, cutoff=0.8)
        return self.point_area(names[hit[0]]) if hit else None

    def points(self, kind):
        return [p for p in self.land["p"] if self.types[p[1]] == kind]

    def wnorm(self, s):
        s = self.norm(s)
        s = re.sub(r"\b(heavy smg|assault rifle|sniper rifle|smg|pistol|shotgun|rifle|revolver)$", "", s).strip()
        return s.replace(" ", "")

    @staticmethod
    def norm(s):
        s = s.replace("’", "'").lower()
        return re.sub(r"[^a-z0-9]+", " ", s).strip()

    @staticmethod
    def split_where(s):
        """'Thing - County > Place, directions' -> ('Thing', 'County', 'Place', 'directions')."""
        m = re.match(r"^(?:(.*?)\s*-\s+)?(" + COUNTY_RE + r"|[A-Z][\w' ]+?)\s*>\s*([^,;]+?)(?:\s*[,;]\s*(.*))?$", s)
        if m and (m.group(1) or re.match(COUNTY_RE, m.group(2))):
            return (m.group(1) or "").strip(), m.group(2).strip(), m.group(3).strip(), (m.group(4) or "").strip()
        return s, "", "", ""

    def it(self, id_, name, set_=None, area=None, detail=None, src="powerpyx", tags=None, chapter=None):
        o = {"id": id_, "name": name}
        if set_:
            o["set"] = set_
        if area:
            o["area"] = area
        if detail:
            o["detail"] = detail
        if tags:
            o["tags"] = tags
        if chapter:
            o["chapter"] = chapter
        o["src"] = src
        return o

    def numbered(self, slug, prefix, set_, name_fn=None, legacy_ids=False, expect=None, detail_fn=None, total=None, label=None):
        """Items from a page of '#N - Name' entries."""
        out, seen = [], set()
        for e in self.page(slug)["entries"]:
            if e["n"] in seen:
                continue
            seen.add(e["n"])
            raw_name = e.get("sub") or e["name"]
            thing, county, place, rest = self.split_where(raw_name)
            text = e["text"]
            if not place and text:
                _, c2, p2, r2 = self.split_where(text)
                if p2:
                    county, place, text = c2, p2, r2
            elif rest:
                text = (rest + " " + text).strip()
            if text:
                text = text[:1].upper() + text[1:]
            name = name_fn(e, thing) if name_fn else thing
            area = place or self.area(raw_name, text, fallback=e.get("region") or county)
            if area and re.search(r"\(.*\)$", area):
                area = re.sub(r"\s*\(.*\)$", "", area)
            e = dict(e, text=text, county=county, place=place)
            detail = detail_fn(e) if detail_fn else (text or None)
            id_ = f"{prefix}-u{e['n']}" if legacy_ids else f"{prefix}-{e['n']}-{self.slug(name)[:28]}"
            out.append(self.it(id_, name, set_, area, detail))
        if expect and len(out) != expect:
            print(f"  ! {slug}: {len(out)} entries, expected {expect}")
        if total and len(out) < total:
            out += self.unlisted(prefix, label or set_, len(out) + 1, total, {"set": set_} if set_ else None)
        return out

    # ---------------------------------------------------------------- weapons
    def weapons(self):
        p = self.page("gta-6-all-weapons")
        land = {self.wnorm(x[2]): x for x in self.points("arma-unica")}
        set_names = {"Guns": "Guns", "Melee": "Melee", "Explosives": "Explosives", "Variants": "Variants"}
        items, used, unknown = [], set(), []
        for row in p["list"]:
            region = re.sub(r"\s*\(.*$", "", row["region"] or "")
            if region not in set_names:
                continue
            name = row["name"]
            if name == "?":
                unknown.append(len(items))
                items.append(None)
                continue
            key = self.wnorm(name)
            hit = difflib.get_close_matches(key, [k for k in land if k not in used], n=1, cutoff=0.84)
            pt = land[hit[0]] if hit else None
            if hit:
                used.add(hit[0])
            base = region != "Variants"
            detail = ("Buy it at an Ammu-Nation or pick one up from an enemy. Counts toward the 66 standard weapons."
                      if base else "Unique variant in a fixed location; many are also sold at Ammu-Nations.")
            items.append(self.it("weapon-" + self.slug(name), name, region,
                                 self.point_area(pt) if pt else None, detail))
        # Variants the map knows about but PowerPyx hasn't named yet fill the "?" slots.
        spare = [x for k, x in land.items() if k not in used]
        for n, idx in enumerate(unknown, 1):
            if spare:
                pt = spare.pop(0)
                items[idx] = self.it("weapon-" + self.slug(pt[2]), self.fix(pt[2]), "Variants", self.point_area(pt),
                                     "Named on the GTA VI Landmarks map; not yet in PowerPyx's list.", src="landmarks")
            else:
                items[idx] = dict(self.unlisted("weapon-variant", "Weapon variant", n, n, {"set": "Variants"})[0])
        ids = set()
        for i in items:
            while i["id"] in ids:
                i["id"] += "-2"
            ids.add(i["id"])
        return items

    # ---------------------------------------------------------------- robberies
    def robberies(self):
        land_ops = self.points("operacion-ilegal")

        def op_area(e, name):
            n = self.norm(name)
            for pt in land_ops:
                if n and n in self.norm(pt[2]):
                    return self.point_area(pt)
            return None

        items = []
        p = self.page("gta-6-all-illegal-gang-operations-locations")
        for e in p["entries"]:
            gang = re.sub(r"\s*\(.*$", "", e["region"] or "")
            name = e["name"]
            area = op_area(e, name) or self.area(name, e["text"], fallback="") or \
                self.land_area(name, ("operacion-ilegal", "industria", "vivienda", "otro", "caja-fuerte", "hotel", "ocio", "tienda")) or "Leonida"
            items.append(self.it(f"gang-op-{e['n']}-{self.slug(name)[:28]}", name, "Gang Operations", area,
                                 f"{gang} operation. Loot every key valuable (hover its map icon to see how many).",
                                 tags=[gang] if gang else None))
        p = self.page("gta-6-all-bank-jobs-locations-bank-vaults")
        for e in p["entries"]:
            m = re.match(r"^(.*?)\s*\((\$[^)]*)\)$", e["name"])
            name, take = (m.group(1), m.group(2)) if m else (e["name"], "")
            vault = e["n"] >= 15
            area = self.area(name, fallback="") or self.land_area(name, ("banco",)) or e.get("region") or "Vice City"
            if area in ("Small Banks", "Large Banks"):
                area = "Vice City"
            detail = ("Large bank: vault, cash drawer and safe. Vaults open after the Chapter 4 optional mission That's Where The Money Is…"
                      if vault else "Small bank: loot the cash drawer and the safe. Opens after the Chapter 3 mission Credit Check.")
            if take:
                detail += f" Take: {take}."
            items.append(self.it(f"bank-{e['n']}-{self.slug(name)[:28]}", name, "Bank Jobs", area, detail,
                                 tags=["Vault"] if vault else None, chapter=4 if vault else 3))
        items += self.numbered("gta-6-all-payday-loans-jobs-locations", "payday", "Payday Loans",
                               detail_fn=lambda e: (e["text"] + " " if e["text"] else "") + "Threaten the teller, then rob the back-room safe.")
        for i in items[-7:]:
            i["chapter"] = 3
            m = re.match(r"^(.+?)\s*\((\$[^)]*)\)$", i["name"])
            if m:
                i["name"] = m.group(1)
                i["detail"] = f"Take: {m.group(2)}. " + i.get("detail", "")
            if i.get("area", "").endswith("County"):
                i["area"] = self.area(i["name"], fallback="") or self.land_area(i["name"], ("prestamista",)) or i["area"]
        smash = self.numbered("gta-6-all-smash-n-grabs-locations", "smash", "Smash 'n' Grabs")
        for i in smash:
            m = re.match(r"^(Jewelry|Pawn Shop)\s*-\s*(.+?)\s*\((\$[^)]*)\)$", i["name"])
            jewel = bool(m and m.group(1) == "Jewelry")
            if m:
                i["name"] = m.group(2)
                i["detail"] = ("Jewelry store. Smash the cases and loot the back-room safe (switch off security there first). "
                               if jewel else "Pawn shop. Rob it and loot the back-room safe. ") + f"Take: {m.group(3)}."
                i["tags"] = ["Jewelry store" if jewel else "Pawn shop"]
            i["chapter"] = 3 if jewel else 2
            if i.get("area", "").endswith("County") or i.get("area") == "Leonida":
                i["area"] = self.land_area(i["name"], ("joyeria", "prestamista", "tienda")) or i["area"]
        items += smash
        return items

    # ---------------------------------------------------------------- stunts & sports (603)
    def lines(self, slug):
        return self.pp[slug]["lines"]

    def drones(self):
        items, loc, n = [], None, 0
        for l in self.lines("gta-6-all-top-fun-drone-race-time-trial-locations"):
            m = re.match(r"^Top Fun Drones #(\d+)\s*-\s*(.+)$", l)
            if m:
                loc, k = m.group(2).strip(), 0
                continue
            m = re.match(r"^(.+?)\s*-\s*Par Time:\s*([\d:]+)", l)
            if m and loc:
                n += 1
                k += 1
                note = "Beat the par time to unlock the next trial." if k < 3 else "Finishing once with any time counts for 100%."
                items.append(self.it(f"drone-{n}-{self.slug(m.group(1))[:24]}", f"{m.group(1).strip()} (drone trial)", "Drone Time Trials",
                                     self.area(loc, fallback=loc), f"Top Fun Drones, {loc}. Trial {k} of 3, par time {m.group(2)}. {note}"))
        return items

    def stunts_sports(self):
        items = []
        items += self.numbered("gta-6-all-stunt-jump-locations", "stunt-jump", "Stunt Jumps", legacy_ids=True, expect=130)
        items += self.under_bridges()
        items += self.numbered("gta-6-all-knife-flight-locations", "knife-flight", "Knife Flights", legacy_ids=True, expect=40)
        items += self.numbered("gta-6-all-base-jump-locations", "base-jump", "BASE Jumps", legacy_ids=True, expect=25)
        hoops = self.numbered("gta-6-all-basketball-hoop-locations", "hoop", "Basketball Hoops", expect=100,
                              name_fn=lambda e, t: f"Hoop #{e['n']}")
        for h in hoops:
            h["name"] = f"{h['name']} · {h['area']}"
        items += hoops
        items += self.drones()
        items += self.races()
        items += self.numbered("gta-6-all-race-challenge-locations-gold-medals", "race-challenge", "Race Challenges", expect=13,
                               detail_fn=lambda e: ("Gold medal: " + e["text"]) if e["text"] else "Win the gold medal.")
        items += self.numbered("gta-6-all-pool-opponent-locations", "pool", "Pool Opponents", expect=7)
        items += self.numbered("gta-6-all-video-game-locations", "video-game", "Video Games", expect=4)
        for i in items:
            if i.get("detail") and len(i["detail"]) > 420:
                i["detail"] = i["detail"][:400].rsplit(" ", 1)[0] + "…"
        return items

    # ---------------------------------------------------------------- side activities
    def shooting(self):
        items, venue, course = [], None, None
        for l in self.lines("gta-6-all-shooting-range-gold-medal-challenges"):
            if l in ("Griffin Shooting Range", "Rodgers Ranch & Shooting Range"):
                venue = l
                continue
            if not venue:
                continue
            m = re.match(r"^(Beginner|Intermediate|Advanced|Master)\b(?:\s*-\s*(.+))?$", l)
            if m and course:
                w = f" ({m.group(2)})" if m.group(2) else ""
                items.append(self.it(f"shooting-{self.slug(course)}-{m.group(1).lower()}", f"{course}: {m.group(1)}{w}", "Shooting range gold medals",
                                     "Port Gellhorn" if venue.startswith("Rodgers") else "Vice City",
                                     f"{venue}. Buy the $5 Waiver Pass from the clerk first."))
                continue
            if len(l) <= 30 and not re.search(r"[.:!?]$", l):
                course = l
        return items

    def activities(self):
        items = self.shooting()
        golf = self.numbered("gta-6-all-golf-course-locations", "golf", "Golf")
        for g in golf:
            g["set"] = "Mini golf" if re.search(r"adventure|dino", g["name"], re.I) else "Golf courses"
        items += golf
        decks = []
        p = self.page("gta-6-all-brets-target-decks-locations-brets-hunts")
        for l in self.lines("gta-6-all-brets-target-decks-locations-brets-hunts"):
            m = re.match(r"^Target Deck #(\d+):\s*(.+)$", l)
            if m and int(m.group(1)) not in [d[0] for d in decks]:
                decks.append((int(m.group(1)), m.group(2).strip()))
        for n, name in decks:
            items.append(self.it(f"bret-deck-{n}", name, "Bret's Target Decks", "Lummox County",
                                 "Jason only. Bring the animals in Good or Pristine condition.", chapter=2))
        labs, group = [], None
        for l in self.lines("gta-6-all-kitty-litter-lab-locations"):
            if len(l) < 40 and re.match(r"^.+ Labs?$", l):
                group = re.sub(r" Labs?$", "", l)
                continue
            m = re.match(r"^Location #(\d+)\s*-\s*Reward:\s*(\$[\d,]+)", l)
            if m and group:
                labs.append(self.it(f"kitty-lab-{self.slug(group)}-{m.group(1)}", f"{group} lab #{m.group(1)}", "Kitty Litter Labs (Tyrone)",
                                    self.area(group, fallback="Vice City"), f"Reward {m.group(2)}.", chapter=3))
        items += labs
        # Bret's legendary (Snapmatic) animals: where his clue points, what it pays, one tip.
        for e in self.page("gta-6-all-unique-snapmatic-animal-locations-legendary-animals")["entries"]:
            name = re.sub(r"\s*\(part of .*?\)", "", e.get("sub") or "").strip()
            if not name:
                continue
            t = self.fix(e["text"])
            clue = re.search(r"Clue:\s*(.+?)(?=\s*Reward:|$)", t)
            pay = re.search(r"Reward:\s*(\$[\d,]+\s*-\s*\$[\d,]+)", t)
            rest = re.sub(r"^.*?Reward:\s*\$[\d,]+\s*-\s*\$[\d,]+\s*", "", t)
            tip = re.split(r"(?<=[.!?])\s+", rest)[0] if rest and rest != t else ""
            where = clue.group(1).strip() if clue else ""
            where = re.sub(r"^Bret (?:mentioned|said)(?: it)?\s*", "", where)
            where = re.sub(r"^has been\s+", "", where)
            where = where[:1].upper() + where[1:]
            detail = " ".join(x for x in [("Bret's clue: " + where) if where else "", ("Pays " + pay.group(1).replace(" - ", "–") + ".") if pay else "", tip] if x)
            items.append(self.it("legendary-" + self.slug(name), name.replace("Snapmatic ", "Legendary "), "Legendary hunts",
                                 self.area(where, fallback=e.get("region") or "Leonida"), detail, tags=["Jason"], chapter=2))
        return items

    # ---------------------------------------------------------------- in-game challenges (80)
    def challenges(self):
        items = []
        for e in self.page("gta-6-all-challenges-guide")["entries"]:
            cat = e["region"] or e["name"]
            name, _, rest = (e.get("sub") or e["text"]).partition(" - ")
            goal = rest.strip().rstrip(".") + "." if rest else ""
            items.append(self.it(f"challenge-{self.slug(cat)}-{e['n']}", name.strip() or f"{cat} #{e['n']}", cat, None, goal or None))
        return items

    # ---------------------------------------------------------------- styles (79)
    def styles(self):
        items = []
        for slug, set_, prefix in [("gta-6-all-jasons-magazine-styles-locations", "Jason's Magazine Styles", "style-jason"),
                                   ("gta-6-all-lucias-magazine-styles-locations", "Lucia's Magazine Styles", "style-lucia"),
                                   ("gta-6-all-magazine-tattoos-locations", "Magazine Tattoos", "style-tattoo"),
                                   ("gta-6-all-luxury-watches-locations", "Luxury Watches", "style-watch")]:
            items += self.numbered(slug, prefix, set_, total=34 if prefix == "style-watch" else None, label="Luxury watch")
        return items

    # ---------------------------------------------------------------- WAiNK (108)
    def waink(self):
        items = []
        for slug, set_, prefix in [("gta-6-all-landmark-scan-locations", "Landmarks", "waink-landmark"),
                                   ("gta-6-all-curiosities-scan-locations", "Curiosities", "waink-curiosity"),
                                   ("gta-6-all-sculptures-scan-locations", "Sculptures", "waink-sculpture"),
                                   ("gta-6-all-peewees-billboard-locations", "Peewees Billboards", "waink-peewees"),
                                   ("gta-6-all-no-flusher-tag-utility-markings-locations", "No Flusher Tags", "waink-noflusher")]:
            got = self.numbered(slug, prefix, set_)
            if not got:  # plain "Name - County > Place" lines
                for k, line in enumerate(l for l in self.lines(slug) if ">" in l and len(l) < 120):
                    thing, county, place, rest = self.split_where(line.replace("–", "-"))
                    if not place:
                        continue
                    got.append(self.it(f"{prefix}-{k + 1}-{self.slug(thing)[:28]}", thing, set_, place, rest or None))
            items += got
        return items

    def flamingos(self):
        def name(e, thing):
            return f"Cocaine Flamingo #{e['n']}"
        out = []
        for e in self.page("gta-6-all-cocaine-flamingo-locations")["entries"]:
            where, _, how = e["name"].partition(" - ")
            area = self.area(where, how, fallback=e.get("region") or "Leonida")
            if where and not re.search(r"\bCounty\b", where) and len(where) < 40:
                area = where
            out.append(self.it(f"flamingo-{e['n']}", f"Cocaine Flamingo #{e['n']} · {area}", None, area,
                               (how or e["name"]) + ((" " + e["text"]) if e["text"] else "")))
        return out

    def underwater(self):
        items = self.numbered("gta-6-all-underwater-discoveries-locations", "underwater", "Underwater discoveries",
                              legacy_ids=True, expect=33)
        sets, cur = [], None
        for l in self.lines("gta-6-all-kenton-sets-locations-search-the-dive-sites"):
            m = re.match(r"^#(\d+)\s*-\s*(.+)$", l)
            if m:
                cur = [int(m.group(1)), m.group(2).strip(), []]
                sets.append(cur)
                continue
            m = re.match(r"^Treasure #\d+:\s*(.+)$", l)
            if m and cur:
                cur[2].append(m.group(1).strip())
        for n, name, treasures in sets:
            items.append(self.it(f"kenton-set-u{n}", name, "Kenton's treasure", "Leonida Keys waters",
                                 ("Treasures: " + ", ".join(treasures) + ". ") if treasures else None))
        items += self.unlisted("doubloon", "Gold Doubloon", 1, 99, {"set": "Gold Doubloons"})
        return items

    def reading(self):
        items = self.numbered("gta-6-all-magazines-books-comics-locations", "reading", "Books, magazines & comics", expect=27)
        items += self.numbered("gta-6-all-book-swap-locations", "book-swap", "Book Swaps", legacy_ids=True, expect=7)
        return items

    def meditations(self):
        items, cur = [], None
        for l in self.lines("gta-6-all-meditation-spot-locations"):
            m = re.match(r"^Meditation Spot #(\d+) \(Meditation ([\d-]+)\)\s*-\s*([^\[]+?)\s*(\[.*\])?$", l)
            if m:
                cur = {"n": int(m.group(1)), "nums": m.group(2), "name": m.group(3).strip(), "note": m.group(4) or "", "where": ""}
                items.append(cur)
                continue
            if cur and l.startswith("Location:") and not cur["where"]:
                cur["where"] = l[len("Location:"):].strip()
        out = []
        for s in items:
            county, _, how = s["where"].partition(" - ")
            area = self.area(how, county, fallback=county or "Leonida")
            if ">" in county:
                area = county.split(">")[1].strip()
            first, _, last = s["nums"].partition("-")
            whos = ["Jason", "Lucia"] if last else [None]
            for k, who in enumerate(whos):
                num = int(first) + k
                tags = ["Missable"] if "MISSABLE" in s["note"] else None
                nm = s["name"] + (f" ({who})" if who else "")
                det = (how[:1].upper() + how[1:]) if how else s["where"] or None
                if s["note"]:
                    det = (det + " " if det else "") + "Chapter 1 only and not needed for the trophy."
                out.append(self.it(f"meditation-{num}", nm, None, area, det, tags=tags))
        return out

    def playlists(self):
        items, cur, k = [], None, 0
        for l in self.lines("gta-6-all-unique-playlist-collectible-locations"):
            if l in ("The Sniper of La Perle", "The Vault Radio"):
                cur = l
                continue
            thing, county, place, rest = self.split_where(l)
            if cur and place:
                k += 1
                items.append(self.it(f"poster-u{k}", f"{cur} poster · {place}", cur, place, (rest[:1].upper() + rest[1:]) if rest else None))
        return items

    def under_bridges(self):
        counties = ("Mariana County", "Vice-Dale County", "Leonard County", "Kelly County", "Lummox County")
        rows = [r for r in self.page("gta-6-all-under-the-bridges-locations")["list"]
                if r["region"] in counties and not r["name"].startswith("Where to find")]
        # Quick-select headings come first and hold no rows; keep the real sections only.
        out = []
        for k, r in enumerate(rows, 1):
            county = r["region"]
            out.append(self.it(f"under-bridge-u{k}", r["name"], "Under the Bridge", self.area(r["name"], fallback=county),
                               f"{county}. Fly under it cleanly in a plane or helicopter (the Lapwing Mallard fits every bridge)."))
        if len(out) != 202:
            print(f"  ! under the bridges: {len(out)}")
        return out

    def races(self):
        out, group, where, n, subs = [], None, "", 0, []

        def flush():
            nonlocal n
            if not group:
                return
            gname, gcount = group
            if not subs:
                subs.append((gname, gcount))
            for sname, scount in subs:
                for k in range(1, scount + 1):
                    n += 1
                    out.append(self.it(f"race-{n}", f"{sname} · race {k}" if scount > 1 else sname, "Unique Races",
                                       self.area(sname, where, fallback=where.split(">")[0].strip() or "Leonida"),
                                       (where[:1].upper() + where[1:]) if where else None))

        for l in self.lines("gta-6-all-unique-race-locations-racing-activities"):
            m = re.match(r"^Races \d+-\d+\s*-\s*(.+?)\s*\((\d+) Unique Races?\)$", l)
            if m:
                flush()
                group, where, subs = (m.group(1), int(m.group(2))), "", []
                continue
            if group and l.startswith("Location:") and not where:
                where = l[len("Location:"):].strip().split(" - ")[0]
                continue
            m = re.match(r"^(.+?)\s*\((\d+) Races?\)$", l)
            if group and m:
                subs.append((m.group(1).strip(), int(m.group(2))))
        flush()
        if len(out) != 40:
            print(f"  ! unique races: {len(out)}")
        return out

    # ---------------------------------------------------------------- side missions
    def side_missions(self):
        out, chapter, giver, counts = [], None, None, False
        for l in self.lines("gta-6-all-strangers-freaks-side-missions"):
            if l.startswith("For all other"):
                break
            m = re.match(r"^(Any Chapter|Chapter (\d))$", l)
            if m:
                chapter = int(m.group(2)) if m.group(2) else None
                giver = None
                continue
            if chapter is None and giver is None and not l.startswith("Any") and not out and len(l) > 80:
                continue  # intro text
            if l.endswith(":") or re.fullmatch(r"[A-Z][a-z]+", l):
                giver = re.sub(r"\s*-\s*(counts for|doesn't count for).*$", "", l.rstrip(":")).strip()
                counts = "counts for" in l and "doesn't" not in l
                continue
            if not giver or len(l) > 140:
                continue
            name = re.split(r"\s+-\s+", l)[0].strip()
            tags = []
            if re.search(r"JASON ONLY", l):
                tags.append("Jason only")
            if re.search(r"LUCIA ONLY", l):
                tags.append("Lucia only")
            if re.search(r"Missable", l):
                tags.append("Missable")
            if re.search(r"Ultimate Edition", l):
                tags.append("Ultimate Edition")
            if counts:
                tags.append("Strangers & Freaks")
            name = re.sub(r"\s*\(\*[^)]*\*[^)]*\)", "", name).strip()
            out.append(self.it(f"side-{self.slug(giver)[:16]}-{self.slug(name)[:30]}", name, giver, None,
                               None, tags=tags or None, chapter=chapter))
        ids = set()
        for i in out:
            while i["id"] in ids:
                i["id"] += "-2"
            ids.add(i["id"])
        return out

    # ---------------------------------------------------------------- vehicles & animals
    VEHICLE_PAGES = ["coupes", "muscle-cars", "sedans", "sports-cars", "supercars", "suvs", "off-road-vehicles",
                     "pickups-pickup-trucks", "vans", "bikes-motorcycles", "service-trucks", "utility-vehicles",
                     "emergency-vehicles", "military-vehicles", "industrial-vehicles", "transport-vehicles",
                     "watercraft-boats", "aircraft"]
    ANIMAL_PAGES = ["hunting-animals", "fish-fishing", "mammals", "cats-dogs", "reptiles-amphibians", "birds", "aquatic-animals"]

    def plain_pages(self, pages, prefix, detail):
        out, ids = [], set()
        for pg in pages:
            for r in self.page("gta-6-all-" + pg)["list"]:
                set_ = re.sub(r"\s*\(\d+ Total\)$", "", r["region"] or "")
                set_ = re.sub(r"^(Cars|Vehicles|Animals)\s*-\s*", "", set_)
                if not set_ or r["name"] in ("None", "?"):
                    continue
                id_ = f"{prefix}-{self.slug(r['name'])[:36]}"
                while id_ in ids:
                    id_ += "-2"
                ids.add(id_)
                out.append(self.it(id_, r["name"], set_, None, detail))
        return out

    def vehicles(self):
        out = self.plain_pages(self.VEHICLE_PAGES, "vehicle", None)
        if len(out) != 277:
            print(f"  ! vehicles: {len(out)}")
        return out

    def animals(self):
        out = self.plain_pages(self.ANIMAL_PAGES, "animal", None)
        out += self.unlisted("animal-other", "Other animal", 1, 255 - len(out), {"set": "Other"})
        return out

    # ---------------------------------------------------------------- street art (Ahol + 1010)
    def street_art(self):
        out = self.numbered("gta-6-all-1010-mural-locations", "mural-1010", "1010 Murals")
        for pg in ["mattress", "tire", "wheel", "fridge", "armchairs", "tv", "container", "cone", "bucket", "pallet", "chair"]:
            slug = f"gta-6-all-ahol-{pg}-scan-locations"
            label = {"tv": "TVs", "armchairs": "Armchairs"}.get(pg, pg.capitalize() + "s")
            out += self.numbered(slug, f"ahol-{pg}", f"Ahol: {label}")
        for it in out:  # "Rockridge - on the rooftop of ..." is a place followed by directions
            a = it.get("area") or ""
            if " - " in a and len(a) > 40:
                place, how = a.split(" - ", 1)
                it["area"] = place.strip()
                how = how.strip()
                how = how[:1].upper() + how[1:]
                if it.get("detail"):
                    how = how.rstrip() + ("" if how.rstrip()[-1:] in ".!?" else ".") + " " + it["detail"]
                it["detail"] = how
        return out

    # ---------------------------------------------------------------- map-data collections
    def meteorites(self):
        out = []
        for k, p in enumerate(self.points("meteorito"), 1):
            area = self.point_area(p)
            name = self.fix(p[2])
            if area != "Leonida" and area.lower() not in name.lower():
                name = f"{name} · {area}"
            out.append({"id": "meteorite-" + hashlib.sha1(str(p[0]).encode()).hexdigest()[:10], "name": name, "area": area, "_pt": p[0]})
        return out

    def pounders(self):
        out = []
        for e in self.page("gta-6-los-santos-pounders-collectible-card-set-locations")["entries"]:
            m = re.match(r"^Card\s+(\d+):\s*(.+)$", e["name"])
            if not m:
                continue
            where, _, how = e["text"].partition(" - ")
            out.append(self.it(f"card-los-santos-pounders-{m.group(1)}-{self.slug(m.group(2))}", f"{m.group(2)} (card {m.group(1)})",
                               "Los Santos Pounders", self.area(where, how, fallback=e.get("region") or "Leonida"),
                               (where + ": " + how) if how else e["text"] or None))
        return out

    def atlas(self):
        out = []
        for p in self.land["p"]:
            kind = self.types[p[1]]
            label, _section = ATLAS_TYPES.get(kind, ("Other", "Places"))
            out.append({"id": "atlas-" + hashlib.sha1(str(p[0]).encode()).hexdigest()[:10], "name": self.fix(p[2]), "set": label,
                        "area": self.point_area(p), "_pt": p[0]})
        ids = set()
        for i in out:
            while i["id"] in ids:
                i["id"] += "-2"
            ids.add(i["id"])
        return out


# ---------------------------------------------------------------------------- positions
# Which map-point types can hold each collection's entries.
LOCATE_TYPES = {
    "cards": ["carta"], "weapons": ["arma-unica", "arma-suelta"],
    "waink": ["waink", "destacado", "objeto-oculto"], "styles": ["reloj", "objeto-oculto", "waink"],
    "reading": ["lectura"], "meditations": ["meditacion"], "street-art": ["arte-urbano"],
    "underwater": ["tesoro", "objeto-oculto", "waink"],
    "stunts": ["salto", "salto-base", "vuelo", "carrera", "carrera-dron", "baloncesto", "billar", "recreativa"],
    "activities": ["tiro", "ocio", "deporte", "caza", "pesca"],
    "robberies": ["operacion-ilegal", "banco", "joyeria", "prestamista", "cajero-remolcable"],
}
# Named places that make good reference points for "near ..." directions.
NEAR_TYPES = {"destacado", "hotel", "naturaleza", "centro-comercial", "restaurante", "bar", "club", "gasolinera",
              "super", "licoreria", "tienda", "concesionario", "aeropuerto", "puerto", "deporte", "gimnasio", "ocio",
              "policia", "hospital", "bomberos", "prision", "banco", "industria", "tren", "metro", "ferry", "circuito",
              "piso-franco", "garaje", "farmacia", "cafe", "comida-rapida", "ropa", "taller", "lavadero", "pintura"}
DIRS = ["east", "northeast", "north", "northwest", "west", "southwest", "south", "southeast"]


def _locate(self, collections):
    import math
    P = self.land["p"]
    xs = [p[3] for p in P]; ys = [p[4] for p in P]
    size = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.06
    x0 = (min(xs) + max(xs)) / 2 - size / 2
    y1 = (min(ys) + max(ys)) / 2 + size / 2
    self.map_frame = {"x0": round(x0, 1), "y1": round(y1, 1), "size": round(size, 1)}

    def pct(p):
        return round((p[3] - x0) / size * 100, 2), round((y1 - p[4]) / size * 100, 2)

    refs = [p for p in P if self.types[p[1]] in NEAR_TYPES and not re.search(r"#\d|^(ATM|Bus|EV|Helipad)\b", p[2])]
    seen_names = {}
    for r in refs:
        seen_names[self.norm(r[2])] = seen_names.get(self.norm(r[2]), 0) + 1
    # A reference must be recognisable: unique on the map and more than one generic word.
    refs = [r for r in refs if seen_names[self.norm(r[2])] == 1 and len(self.norm(r[2]).split()) > 1]

    def near(p):
        best, bd = None, 1e18
        for r in refs:
            if r is p:
                continue
            d = (r[3] - p[3]) ** 2 + (r[4] - p[4]) ** 2
            if d < bd:
                best, bd = r, d
        if not best:
            return None
        d = math.sqrt(bd)
        name = self.fix(best[2])
        if d < 60:
            return "At " + name
        ang = math.degrees(math.atan2(p[4] - best[4], p[3] - best[3])) % 360
        way = DIRS[int((ang + 22.5) // 45) % 8]
        dist = f"{int(round(d, -1))} m" if d < 1000 else f"{d / 1000:.1f} km"
        return f"About {dist} {way} of {name}"

    def key(s):
        s = self.norm(re.sub(r"\b(card|scan|location|luxury watch|book|magazine|comic|ahol street art|drone trial|stunt jump|knife flight|base jump)\b", " ", s, flags=re.I))
        return " ".join(sorted(set(s.split())))

    stats = {}
    for c in collections:
        cid = c["id"]
        if cid in ("atlas", "meteorites"):
            pts = {p[0]: p for p in P}
            for it in c["items"]:
                p = pts.get(it.pop("_pt", None))
                if p:
                    it["x"], it["y"] = pct(p)
                    if cid == "meteorites":
                        it["near"] = near(p)
            continue
        kinds = LOCATE_TYPES.get(cid)
        if not kinds:
            continue
        cands = [p for p in P if self.types[p[1]] in kinds]
        pkeys = {}
        for p in cands:
            pkeys[key(p[2])] = pkeys.get(key(p[2]), 0) + 1
        names = {}
        for it in c["items"]:
            names[it["name"]] = names.get(it["name"], 0) + 1
        scored = []
        for i, it in enumerate(c["items"]):
            if "Unlisted" in (it.get("tags") or []) or names[it["name"]] > 1:
                continue
            nm = re.sub(r"\s*·.*$", "", it["name"])
            nm = re.sub(r"\s*\((?:card \d+|drone trial|Jason|Lucia)\)$", "", nm)
            if cid == "street-art":
                nm = re.sub(r"\s+-\s+.*$", "", nm)
            k1 = key(((it.get("set") or "") + " " + nm) if cid == "cards" else nm)
            if len(k1) < 4:
                continue
            for j, p in enumerate(cands):
                if cid == "cards":
                    variants = [p[2]]
                else:
                    inner = re.findall(r"\(([^)]*)\)", p[2])
                    variants = [re.sub(r"\s*\([^)]*\)", "", p[2])] + inner
                if pkeys[key(p[2])] > 1:
                    continue  # the same name sits in several places: can't tell which one
                k2s = [key(v) for v in variants if key(v)]
                if not k2s:
                    continue
                r = max(difflib.SequenceMatcher(None, k1, k2).ratio() for k2 in k2s)
                if r < 0.97:
                    # A near-miss on the name must at least agree on the area.
                    ia, pa = (it.get("area") or ""), self.point_area(p)
                    if ia and not ia.endswith("County") and ia != "Leonida" and pa != "Leonida" and not pa.endswith("County") \
                            and self.norm(ia) not in self.norm(pa) and self.norm(pa) not in self.norm(ia):
                        continue
                if r >= 0.86:
                    scored.append((r, i, j))
        scored.sort(reverse=True)
        used_i, used_j = set(), set()
        for r, i, j in scored:
            if i in used_i or j in used_j:
                continue
            used_i.add(i); used_j.add(j)
            it, p = c["items"][i], cands[j]
            it["x"], it["y"] = pct(p)
            it["near"] = near(p)
        stats[cid] = (len(used_i), len(c["items"]))
    for k, (a, b) in stats.items():
        print(f"  positions {k:12s} {a:4d} / {b}")
    labels = []
    for z in self.land["zonas"]:
        labels.append({"name": z[0], "x": round((z[1] - x0) / size * 100, 2), "y": round((y1 - z[2]) / size * 100, 2), "level": z[3]})
    return {"frame": self.map_frame, "labels": labels}


Ctx.locate = _locate
