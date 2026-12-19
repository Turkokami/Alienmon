#!/usr/bin/env python3
"""Turn the World Build Packs (Documents/GitHub/Alienmon/*_World_Build_Pack/*.md) into scene specs the
Roblox WorldKit can build.

Each outdoor scene card in a pack has: an id like B3 with its global tile range ("global x 60-89, y 30-59"),
a 6x6 zone map (each cell is 5x5 tiles), a Crossings line (which edges have paths, at which local tiles),
a numbered building list with footprints and zone cells, a centrepiece, and story spots. This script
reads all of that into roblox/worlds/<world>.json. The prose and prompts stay in the packs.

usage: parse_build_packs.py <folder holding the *_World_Build_Pack folders> <out dir>
"""
import json, os, re, sys

WORLDS = [  # key, pack file(s), title (story order from the web game's planets.json keys)
    ("dustara", ["Dustara_World_Build_Pack/DUSTARA_FULL_MAP_BUILD_PACK.md"]),
    ("ferrox", ["Ferrox_World_Build_Pack/FERROX_FULL_MAP_BUILD_PACK.md"]),
    ("sporeholm", ["Sporeholm_World_Build_Pack/SPOREHOLM_MIREFEN_BUILD_PACK.md",
                   "Sporeholm_World_Build_Pack_Part2/SPOREHOLM_PART2_WILDS_BUILD_PACK.md"]),
    ("thalassa", ["Thalassa_World_Build_Pack/THALASSA_FULL_MAP_BUILD_PACK.md"]),
    ("neonis", ["Neonis_World_Build_Pack/NEONIS_FULL_MAP_BUILD_PACK.md"]),
    ("glyphos", ["Glyphos_World_Build_Pack/GLYPHOS_FULL_MAP_BUILD_PACK.md"]),
    ("pyros", ["Pyros_World_Build_Pack/PYROS_FULL_MAP_BUILD_PACK.md"]),
    ("glacia", ["Glacia_World_Build_Pack/GLACIA_FULL_MAP_BUILD_PACK.md"]),
    ("helix", ["Helix_Station_World_Build_Pack/HELIX_STATION_FULL_MAP_BUILD_PACK.md"]),
    ("halo", ["Halo_World_Build_Pack/HALO_FULL_MAP_BUILD_PACK.md"]),
    ("umbra", ["Umbra_World_Build_Pack/UMBRA_FULL_MAP_BUILD_PACK.md"]),
    ("starfall", ["Starfall_Rift_World_Build_Pack/STARFALL_RIFT_FULL_MAP_BUILD_PACK.md"]),
    ("apex", ["Apex_Array_World_Build_Pack/APEX_ARRAY_FULL_MAP_BUILD_PACK.md"]),
    ("ystra", ["Ystra_World_Build_Pack/YSTRA_FULL_MAP_BUILD_PACK.md"]),
]

DASH = r"[\u2013\u2014\-]"
HEAD = re.compile(r"^### ([A-Z]{1,2}\d{1,2})\s*[:\u00b7]\s*(.+?)\s*$")
NUM = r"([\-\u2212]?\d+)"
SEP = r"\s*(?:" + DASH + r"|to)\s*"
GLOBAL = re.compile(r"global x " + NUM + SEP + NUM + r",\s*y " + NUM + SEP + NUM)
EDGE = re.compile(r"\b(north|south|east|west)\b[^;.]*?\b(rows|row|columns|column|cols)\s+(\d+)\s*(?:" + DASH + r"|to)\s*(\d+)", re.I)
CELLS = re.compile(r"\(\s*r(\d)(?:\s*" + DASH + r"\s*r?(\d))?\s*,\s*c(\d)(?:\s*" + DASH + r"\s*c?(\d))?\s*\)")
FOOT = re.compile(r"(\d+)\s*[\u00d7x]\s*(\d+)")
BUILD = re.compile(r"^\s*\d+\.\s+\*\*(.+?)\*\*(.*)$")


def legend(text):
    m = re.search(r"Each cell is 5 \u00d7 5 tiles.\*\* Letters:\s*\n(.+)", text)
    out = {}
    if m:
        for code, desc in re.findall(r"`([A-Z])`\s*([^`\u00b7]+)", m.group(1)):
            out[code] = desc.strip(" .\u00b7")
    return out


def parse_card(lines):
    card = {"buildings": [], "storySpots": 0}
    text = "\n".join(lines)
    g = GLOBAL.search(text)
    if not g:
        return None
    x0, x1, y0, y1 = (int(v.replace("\u2212", "-")) for v in g.groups())
    card["x"], card["y"], card["w"], card["h"] = x0, y0, x1 - x0 + 1, y1 - y0 + 1
    # zone map: rows r0..r5 inside the first code block after "Zone map"
    zm = []
    for ln in lines:
        m = re.match(r"^r(\d)\s+(.+)$", ln.strip())
        if m and len(zm) < 6:
            cells = m.group(2).split()
            zm.append([c[0] for c in cells[:6]])
    card["zones"] = zm
    # crossings
    cx = re.search(r"\*\*Crossings?:\*\*(.+)", text)
    cross = []
    if cx:
        for part in re.split(r"[;,.](?![^(]*\))", cx.group(1)):
            for e in EDGE.finditer(part):
                edge, _, a, b = e.groups()
                tgt = re.search(r"\(to ([^)]+)\)", part)
                cross.append({"edge": edge.lower(), "a": int(a), "b": int(b), "to": tgt.group(1).strip() if tgt else None,
                              "kind": "stairs" if "stair" in part.lower() else ("bridge" if re.search(r"bridge|catwalk|trestle|plank|boardwalk|causeway|skybridge", part, re.I) else "path")})
    card["crossings"] = cross
    # buildings: every numbered bold item in the card (cards title the list differently)
    inb = True
    for ln in lines:
        if ln.startswith("**Prompt"):
            break
        if inb:
            m = BUILD.match(ln)
            if m:
                name, rest = m.group(1), m.group(2)
                f = FOOT.search(rest)
                c = CELLS.search(rest)
                b = {"name": re.sub(r"\s*\(.*?\)\s*", "", name).strip(), "required": "required" in rest[:40]}
                if f:
                    b["fw"], b["fh"] = int(f.group(1)), int(f.group(2))
                if c:
                    r0, r1, c0, c1 = c.groups()
                    b["r0"], b["r1"] = int(r0), int(r1 or r0)
                    b["c0"], b["c1"] = int(c0), int(c1 or c0)
                low = (name + rest).lower()
                b["kind"] = ("bay" if "recovery bay" in low or "orange cross" in low else
                             "shop" if re.search(r"\(the shop|outfitter|supply|mart\b|general store|pickaxe icon", low) else
                             "home" if re.search(r"\bhomes?\b|cottage|house", low) else "hall")
                card["buildings"].append(b)
    # centrepiece name
    cp = re.search(r"\*\*(?:Plaza and centerpiece|Centerpiece|Centrepiece|Landmark)[^*]*:\*\*([^\n]+)", text)
    if cp:
        nm = re.search(r"\*\*([^*]+)\*\*", cp.group(1))
        card["landmark"] = nm.group(1) if nm else cp.group(1)[:80].strip()
    ss = re.search(r"\*\*Story spots[^*]*:\*\*([^\n]+)", text)
    if ss:
        card["storySpots"] = max(1, len(re.findall(r",| and ", ss.group(1))) + 1)
    rep = re.search(r"\*\*Replaces sections?:\*\*\s*([^\n]+)", text)
    if rep:
        card["sections"] = re.findall(r"\b(\d{3})\b", rep.group(1))
    role = re.search(r"\*\*Role:\*\*\s*([^\n]+)", text)
    if role:
        card["role"] = role.group(1)[:300]
    return card


def parse_world(paths):
    text = "\n".join(open(p, encoding="utf-8").read() for p in paths)
    world = {"legend": legend(text), "scenes": {}}
    lines = text.split("\n")
    cur, buf = None, []

    def flush():
        if cur:
            c = parse_card(buf)
            if c and len(c["zones"]) == 6:
                c["id"], c["name"] = cur
                world["scenes"][cur[0]] = c

    for ln in lines:
        m = HEAD.match(ln)
        if m:
            flush()
            cur, buf = (m.group(1), m.group(2).replace("(build this first)", "").strip()), []
        elif ln.startswith("## "):
            flush()
            cur, buf = None, []
        elif cur:
            buf.append(ln)
    flush()
    return world


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for key, files in WORLDS:
        w = parse_world([os.path.join(src, f) for f in files])
        w["key"] = key
        xs = [s["x"] + s["w"] for s in w["scenes"].values()] or [0]
        ys = [s["y"] + s["h"] for s in w["scenes"].values()] or [0]
        mx = min(s["x"] for s in w["scenes"].values())
        my = min(s["y"] for s in w["scenes"].values())
        w["bounds"] = [mx, my, max(xs), max(ys)]
        json.dump(w, open(os.path.join(out, key + ".json"), "w"), indent=1)
        nb = sum(len(s["buildings"]) for s in w["scenes"].values())
        nc = sum(len(s["crossings"]) for s in w["scenes"].values())
        print(f"{key:10s} scenes {len(w['scenes']):3d}  buildings {nb:3d}  crossings {nc:3d}  bounds {w['bounds']}")


if __name__ == "__main__":
    main()
