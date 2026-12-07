"""Parse cached guide pages into one intermediate JSON for tools/gta6_build.py.

Usage:
  python3 -I tools/gta6_sources.py <powerpyx-text-dir> <gta6land-puntos.json> raw2.json

Inputs (download them yourself first, politely, and keep them out of the repo):
  - PowerPyx GTA 6 guides (https://www.powerpyx.com/gta-6-grand-theft-auto-vi-wiki-strategy-guide/),
    each page converted to plain text and saved as <slug>.txt.
  - GTA6 Land's map points (https://gta6land.com/mapa/puntos.json), an adaptation of
    "GTA VI Landmarks Data" by gtadb.org and contributors, licensed CC BY 4.0.

Every PowerPyx guide uses the same layout: an intro, optional "Quick Select" links,
region headings such as "Mariana County (17 Stunt Jumps)", then numbered entries
("#1 – Name" or "Name #1"), each optionally followed by a line or two of directions.
"""
import json, os, re, sys

END = re.compile(r"^(For all other (Collectible|types)|« Prev|Share$|Filed Under)")
COUNTY = re.compile(r"^(?P<name>(?:North |South |East |West )?(?:Mariana|Vice-Dale|Leonard|Kelly|Lummox|Lumox) County)(?: \([A-Za-z ]+\))?(?: Map \(All Locations\):?)?$")
SKIP = re.compile(r"^(Map \(All Locations\):?|Map:|Video:?|Image:?)$")
HEADER = re.compile(r"^(?P<name>[^#\n]{3,60}?)\s*\((?P<n>\d+)(?: Total| [A-Za-z’'&,\- ]+)?\)$")
ENTRY_A = re.compile(r"^#(?P<n>\d+)\s*[–-]\s*(?P<name>.+)$")
ENTRY_B = re.compile(r"^(?P<name>[^#]{2,80}?)\s*#(?P<n>\d+)(?P<more>(?:\s*(?:,|&|and)\s*#\d+)*)(?:\s*\((?P<paren>[^)]*)\))?(?:(?:\s*[–-]|:)\s*(?P<rest>.+))?$")


def fix(s):
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("–", "-").replace(" ", " ")
    return re.sub(r"\s+", " ", s).strip()


def body_lines(path):
    lines = [l.strip() for l in open(path, encoding="utf8", errors="replace")]
    lines = [l for l in lines if l]
    # The article starts after its byline ("<date> by <author> Leave a Comment").
    start = next((i for i, l in enumerate(lines) if re.search(r"\bby \w+.*Leave a Comment", l)), 0) + 1
    out = []
    for l in lines[start:]:
        if END.match(l):
            break
        out.append(l)
    return out


def parse_page(path):
    """Return {"intro": [...], "headers": [(name, n)], "entries": [{n, name, region, text}]}."""
    lines = body_lines(path)
    intro, headers, entries, plain = [], [], [], []
    region, cur = None, None
    for l in lines:
        if l.startswith("Quick Select") or l.startswith("All Collectibles Overview") or l == "GTA 6 Collectible Guide":
            continue
        if SKIP.match(l):
            continue
        m = COUNTY.match(l)
        if m:
            region, cur = fix(m.group("name")), None
            headers.append((region, 0))
            continue
        m = HEADER.match(l)
        if m and not ENTRY_A.match(l):
            name = fix(m.group("name"))
            headers.append((name, int(m.group("n"))))
            region, cur = name, None
            continue
        m = ENTRY_A.match(l) or ENTRY_B.match(l)
        if m:
            name = fix(m.group("name"))
            rest = m.groupdict().get("rest")
            group = []
            for n in [int(m.group("n"))] + [int(x) for x in re.findall(r"#(\d+)", m.groupdict().get("more") or "")]:
                cur = {"n": n, "name": name, "region": region, "text": ""}
                if rest:
                    cur["sub" if m.re is ENTRY_B else "text"] = fix(rest)
                if m.groupdict().get("paren"):
                    cur["paren"] = fix(m.group("paren"))
                entries.append(cur)
                group.append(cur)
            if len(group) > 1:
                cur = {"group": group, "text": ""}
            continue
        if cur is None and region and len(l) <= 70 and (l == "?" or not re.search(r"[.:!?]$", l)):
            plain.append({"name": fix(l), "region": region})
            continue
        if cur is not None:
            for c in cur.get("group", [cur]):
                c["text"] = (c["text"] + " " + fix(l)).strip()
        elif not headers:
            intro.append(fix(l))
    return {"intro": intro, "headers": headers, "entries": entries, "list": plain}


def plain_list(path, stop_words=()):
    """Lines between the intro and the end marker, for pages that are simple name lists."""
    return [fix(l) for l in body_lines(path)]


def main(pp_dir, land_path, out_path):
    pages = {}
    for f in sorted(os.listdir(pp_dir)):
        if f.endswith(".txt"):
            slug = f[:-4]
            pages[slug] = {"parsed": parse_page(os.path.join(pp_dir, f)), "lines": plain_list(os.path.join(pp_dir, f))}
    land = json.load(open(land_path, encoding="utf8"))
    json.dump({"powerpyx": pages, "land": land}, open(out_path, "w", encoding="utf8"), ensure_ascii=False)
    for slug, p in pages.items():
        e = p["parsed"]["entries"]
        print(f"{slug[:60]:60s} entries={len(e):4d} list={len(p['parsed']['list']):4d} headers={len(p['parsed']['headers'])}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
