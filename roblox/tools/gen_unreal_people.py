#!/usr/bin/env python3
"""Unreal people (unreal_data/NPCs.csv) -> src/shared/Data/UnrealPeople.luau.
Per Roblox world: trainers {id,name,model,team,prize,lines} and folk {name,model,lines,show}.
Models are picked from the Roblox NPC rigs by name and Unreal model; WorldLife.castFor still gives named story people their own model."""
import csv, hashlib, re, os, sys
sys.path.insert(0, os.path.dirname(__file__))
HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, "..")
MAP = {"L_DustaraV2": "dustara", "L_FerroxV2": "ferrox", "L_SporeholmV2": "sporeholm", "L_ThalassaV2": "thalassa", "L_Neonis": "neonis",
       "L_Glyphos": "glyphos", "L_Pyros": "pyros", "L_Glacia": "glacia", "L_HelixStation": "helix", "L_Halo": "halo", "L_Umbra": "umbra",
       "L_StarfallRift": "starfall", "L_ApexArray": "apex", "L_Ystra": "ystra", "L_FrontierV3": "frontier", "L_SporeFrontier": "sporefrontier"}
ADULTS = ["d017_dune_farmer", "d023_cactus_nectar_vendor", "d024_sand_sail_mechanic", "d027_water_token_clerk", "d030_clay_cistern_mason",
          "d033_oasis_orchard_tender", "d039_brass_cooling_fan_maker", "d048_basalt_storm_sentinel", "d052_heat_shield_caravan_escort",
          "d054_saltstorm_shelter_builder", "d016_crater_stargazer", "d013_snack_trader", "d019_sand_ranger", "d021_mesa_mechanic",
          "d034_mirage_surveyor", "d044_windmill_tender", "d050_deep_well_diver", "d018_spice_vendor", "s_coach", "s_sampler", "s_technician"]
KIDS = ["d014_sheepish_kid", "d037_desert_kite_child", "d011_rock_girl", "d043_dune_flute_pupil", "d038_fossil_brush_apprentice"]
RULES = [
    (r"sola", "d002_sola_reyes"), (r"vashti", "d004_dr_imogen_vashti"), (r"\bkit\b", "n2_story_kit"), (r"fenna", "n2_story_fenna"),
    (r"\bmom\b", "d003_mom"), (r"dusty|elder|\bold\b|grandpa", "d007_old_dusty"), (r"dx-?4|robot|bot\b", "d005_dx_4"),
    (r"referee|judge", "d012_referee"),
    (r"kid|child|boy|girl|scout|pupil|youngster|little|sheepish", KIDS),
    (r"diver|fisher|sailor|swimmer|dock", ["d050_deep_well_diver"]),
    (r"miner|smith|forge|mason|drill|carver|crane|weld|foreman|builder", ["d030_clay_cistern_mason", "d039_brass_cooling_fan_maker", "d054_saltstorm_shelter_builder"]),
    (r"mechanic|tech|tinker|engineer|cable|coder|courier", ["d024_sand_sail_mechanic", "d021_mesa_mechanic", "s_technician"]),
    (r"research|scholar|archae|dr\.|doctor|scient|astronom|stargaz|scribe|librarian|cartograph|surveyor", ["d016_crater_stargazer", "d034_mirage_surveyor", "s_sampler"]),
    (r"grunt|helix|admin|director|soldier|strand", ["w_helix_grunt"]),
    (r"guard|warden|gatekeeper|sentinel|inspector|escort|ranger|tracker", ["d048_basalt_storm_sentinel", "d052_heat_shield_caravan_escort", "d019_sand_ranger"]),
    (r"coach|ace|climber|runner|dancer|singer|pilot|walker|seeker", ["s_coach", "d019_sand_ranger"]),
    (r"vendor|trader|cook|merchant|clerk|shop|teahost|negotiator|snack", ["d013_snack_trader", "d023_cactus_nectar_vendor", "d027_water_token_clerk", "d018_spice_vendor"]),
    (r"farmer|forager|herb|garden|orchard|spore|bog|pilgrim|tender|caretaker|ritualist|nurse", ["d017_dune_farmer", "d033_oasis_orchard_tender", "d044_windmill_tender"]),
]


def h(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16)


def model_for(name, umodel):
    text = (name + " " + re.sub(r"(?<!^)(?=[A-Z])", " ", umodel)).lower()
    for pat, pick in RULES:
        if re.search(pat, text):
            return pick if isinstance(pick, str) else pick[h(text) % len(pick)]
    return ADULTS[h(text) % len(ADULTS)]


def q(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ") + '"'


import json
ZF = {v: k for k, v in MAP.items()}


def zones_of(mapname):
    f = os.path.join(R, "unreal_data", "zones", mapname[2:] + ".json")
    return json.load(open(f)) if os.path.exists(f) else []


def auto_team(r):
    """Unreal TeamOf for a trainer with no team: the wild Alienmon of the nearest zone, picked by a hash of the name."""
    zs = [z for z in zones_of(r["Map"]) if z.get("species") and z.get("levels")]
    x, y = float(r["X"]) / 100, float(r["Y"]) / 100
    if zs:
        z = min(zs, key=lambda z: (z["x"] - x) ** 2 + (z["y"] - y) ** 2)
        pool, l0, l1 = list(z["species"]), z["levels"][0], z["levels"][1]
    else:
        pool, l0, l1 = ["Dunetrot"], 3, 7
    H = 0
    for c in r["DisplayName"]:
        H = (H * 31 + ord(c)) & 0xFFFFFFFF
    count = 1 + H % 2 + (1 if l0 >= 8 else 0)
    team = [(pool[(H >> (i * 3)) % len(pool)], l0 + (H >> (i * 2 + 5)) % max(1, l1 - l0 + 1)) for i in range(count)]
    return team


rows = list(csv.DictReader(open(os.path.join(R, "unreal_data", "NPCs.csv"), encoding="utf-8")))
out = {k: {"trainers": [], "folk": []} for k in MAP.values()}
for r in rows:
    k = MAP.get(r["Map"])
    if not k or r["Role"] not in ("talk", "trainer"):
        continue
    lines = [l.strip() for l in r["Lines"].split("|") if l.strip()]
    name = r["DisplayName"].strip()
    model = model_for(name, r["Model"])
    if r["Role"] == "trainer":
        team = []
        for t in r["Team"].split("|") if r["Team"] else []:
            sp, lv = t.split(":")
            team.append((sp.strip(), int(lv)))
        if not team:
            team = auto_team(r)
        prize = int(r["Prize"] or 0) or 60 * sum(l for _, l in team)
        out[k]["trainers"].append({"id": r["---"], "name": name, "model": model, "team": team, "prize": prize, "lines": lines, "show": r["Show"]})
    elif lines:
        out[k]["folk"].append({"name": name, "model": model, "lines": lines, "show": r["Show"]})

# Roblox places at most FOLK_CAP townsfolk per world (WorldLife), and Dustara and the two Frontiers are wired up by the story port
FOLK_CAP = 40
for k in out:
    out[k]["folk"] = [f for f in out[k]["folk"] if not f["show"]][:FOLK_CAP]
ONLY = [k for k in out if k not in ("dustara", "frontier", "sporefrontier")]
out = {k: out[k] for k in ONLY}
# repeated strings (models, shared lines) go in one table S and are referenced as S[i]
import collections
cnt = collections.Counter()
for v in out.values():
    for t in v["trainers"]:
        cnt.update([t["model"]] + t["lines"])
    for f in v["folk"]:
        cnt.update([f["model"]] + f["lines"])
S = [x for x, n in cnt.items() if n > 1 and len(x) * (n - 1) > 12]
SI = {x: i + 1 for i, x in enumerate(S)}


def r_(x):
    return "S[%d]" % SI[x] if x in SI else q(x)


L = ["-- AUTO-GENERATED by roblox/tools/gen_unreal_people.py from the Unreal game's Data/NPCs.csv. Do not hand-edit.",
     "-- [world] = {trainers = {{id, name, model, team = {{species, level}}, prize, lines, show}}, folk = {{name, model, lines}}}",
     "local S = {" + ",".join(q(x) for x in S) + "}", "return {"]
for k, v in out.items():
    L.append(k + "={trainers={")
    for t in v["trainers"]:
        L.append("{id=%s,name=%s,model=%s,prize=%d,%steam={%s},lines={%s}}," % (q(t["id"]), q(t["name"]), r_(t["model"]), t["prize"], ("show=%s," % q(t["show"])) if t["show"] else "",
                 ",".join("{%s,%d}" % (q(s), l) for s, l in t["team"]), ",".join(r_(x) for x in t["lines"])))
    L.append("},folk={")
    for f in v["folk"]:
        L.append("{name=%s,model=%s,lines={%s}}," % (q(f["name"]), r_(f["model"]), ",".join(r_(x) for x in f["lines"])))
    L.append("}},")
L.append("}")
p = os.path.join(R, "src", "shared", "Data", "UnrealPeople.luau")
open(p, "w", encoding="utf-8").write("\n".join(L) + "\n")
print(p, os.path.getsize(p), len(S), {k: (len(v["trainers"]), len(v["folk"])) for k, v in out.items()})
