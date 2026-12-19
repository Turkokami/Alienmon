#!/usr/bin/env python3
"""Packs the people and quests of the 13 Roblox worlds into Luau data.

Reads (repo root):
  data/batches/batch01_kessler/planets.json   keepers, planet pools, level ranges
  data/batches/batch01_kessler/alienmon.json  species ids -> names
  data/progression.json                       keeper rewards, boss levels, rival levels
  data/town_people.json                       trainers and townsfolk lines per planet
  data/quests.json                            side and main quests (story canon text, unchanged)
  data/story.json                             book-sync scenes that play in a section
  roblox/worlds/<key>.json                    scenes (from parse_build_packs.py)

Writes:
  roblox/src/shared/Data/WorldPeople.luau   keepers, trainers, townsfolk, legends per world
  roblox/src/shared/Data/WorldQuests.luau   quests that happen on the 13 worlds, and section scenes

Every quest objective gets the scene (Build Pack id) where it happens. Story text is copied as is.
Usage: python3 roblox/tools/pack_people.py   (from the repo root, or anywhere)
"""
import json, os, re, hashlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RB = os.path.join(ROOT, "roblox")
WORLDS = "ferrox sporeholm thalassa neonis glyphos pyros glacia helix halo umbra starfall apex ystra".split()


def load(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return json.load(f)


planets = {p["key"]: p for p in load("data/batches/batch01_kessler/planets.json")}
mons = load("data/batches/batch01_kessler/alienmon.json")
mons = mons if isinstance(mons, list) else mons.get("alienmon", mons)
NAME = {}
for i, m in enumerate(mons):
    NAME[m.get("id", i + 1)] = m["name"]
TYPES = {m["name"]: m.get("types", []) for m in mons}
prog = load("data/progression.json")
people = load("data/town_people.json")
quests = load("data/quests.json")["quests"]
story_scenes = load("data/story.json")["scenes"]
worlds = {k: json.load(open(os.path.join(RB, "worlds", k + ".json"), encoding="utf-8")) for k in WORLDS}


def h(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16)


# ---------- character models (the Dustara rigs we have; picked by role) ----------
ADULTS = ["d017_dune_farmer", "d023_cactus_nectar_vendor", "d024_sand_sail_mechanic", "d027_water_token_clerk",
          "d030_clay_cistern_mason", "d033_oasis_orchard_tender", "d039_brass_cooling_fan_maker", "d048_basalt_storm_sentinel",
          "d052_heat_shield_caravan_escort", "d054_saltstorm_shelter_builder", "d016_crater_stargazer", "d013_snack_trader"]
KIDS = ["d014_sheepish_kid", "d037_desert_kite_child", "d011_rock_girl", "d043_dune_flute_pupil", "d038_fossil_brush_apprentice"]
RULES = [
    (r"sola", "d002_sola_reyes"), (r"vashti", "d004_dr_imogen_vashti"), (r"\bkit\b", "n2_story_kit"), (r"fenna", "n2_story_fenna"),
    (r"\bmom\b", "d003_mom"), (r"dusty|basalt|elder|\bold\b|grandpa|kade|ostrander", "d007_old_dusty"), (r"dx-?4|dx4|robot|nullbot", "d005_dx_4"),
    (r"referee|judge", "d012_referee"),
    (r"kid|child|boy|girl|scout|apprentice|pupil|youngster|little", KIDS),
    (r"miner|smith|forge|mason|drill|dax|carver|crane|weld|foreman|builder", ["d030_clay_cistern_mason", "d039_brass_cooling_fan_maker", "d054_saltstorm_shelter_builder"]),
    (r"mechanic|tech|tinker|engineer|cable|coder|hank|static|dj", ["d024_sand_sail_mechanic", "d039_brass_cooling_fan_maker"]),
    (r"research|scholar|archae|dr\.|doctor|scient|moor|ingrid|saga|astronom|stargaz|tamsin", ["d016_crater_stargazer", "d038_fossil_brush_apprentice"]),
    (r"guard|warden|grunt|helix|admin|director|thorne|vex|bronn|captain|marsh|sentinel|sailor|soldier|strand|crew", ["d048_basalt_storm_sentinel", "d052_heat_shield_caravan_escort"]),
    (r"vendor|trader|cook|fish|merchant|clerk|grub|shop", ["d013_snack_trader", "d023_cactus_nectar_vendor", "d027_water_token_clerk"]),
    (r"farmer|forager|herb|garden|orchard|spore|bog|pilgrim|twins|iris|echo|ystran|orra|liss|mina|teo", ["d017_dune_farmer", "d033_oasis_orchard_tender", "d016_crater_stargazer"]),
]


def model_for(*keys):
    text = " ".join(k for k in keys if k).lower()
    for pat, pick in RULES:
        if re.search(pat, text):
            return pick if isinstance(pick, str) else pick[h(text) % len(pick)]
    return ADULTS[h(text) % len(ADULTS)]


# ---------- scenes ----------
def scene_list(k):
    return list(worlds[k]["scenes"].values())


def town_scenes(k):
    return [s for s in scene_list(k) if s["buildings"]]


def arrival_scene(k):
    for s in scene_list(k):
        n = s["name"].lower()
        if any(w in n for w in ("spaceport", "starport", "landing", "arrival", "dock")):
            return s["id"]
    bays = [s for s in scene_list(k) if any(b["kind"] == "bay" for b in s["buildings"])]
    return (bays or town_scenes(k) or scene_list(k))[0]["id"]


STOP = set("the and of to a in on at by with for from town planet tile map future painted place this spot when building near around inside outside top edge side old new".split())


def words(s):
    return [w for w in re.findall(r"[a-z']+", (s or "").lower()) if len(w) > 3 and w not in STOP]


def scene_for(k, sec=None, qid=None, texts=(), prefer_town=False):
    sc = scene_list(k)
    if sec:
        sec = str(sec).zfill(3)
        for s in sc:
            if sec in s.get("sections", []):
                return s["id"]
    if qid:
        hit = [s for s in sc if re.search(r"\b" + re.escape(qid) + r"\b", s.get("role") or "")]
        if prefer_town:
            hit = [s for s in hit if s["buildings"]] or hit
        if hit:
            return hit[0]["id"]
    want = []
    for t in texts:
        want += words(t)
    if want:
        best, bs = None, 0
        for s in sc:
            name_side = " ".join([s["name"], s.get("landmark") or ""] + [b["name"] for b in s["buildings"]]).lower()
            role = (s.get("role") or "").lower()
            score = sum(3 for w in want if w in name_side) + sum(1 for w in want if w in role)
            if prefer_town and s["buildings"]:
                score += 0.5
            if score > bs:
                best, bs = s, score
        if best and bs >= 2:
            return best["id"]
    pool = town_scenes(k) if prefer_town else sc
    if not pool:
        pool = sc
    return arrival_scene(k) if prefer_town else pool[h(k + str(qid) + " ".join(texts)) % len(pool)]["id"]


# ---------- teams ----------
def pool(k):
    p = planets[k]["pool"]
    return [NAME[i] for i in p["c"] + p["e"] if i in NAME]


def gen_team(k, seed, n, lv):
    pl = pool(k)
    return [[pl[h(seed + str(i)) % len(pl)], max(2, lv - (n - 1 - i))] for i in range(n)]


def top_lv(k):
    return planets[k]["lv"][1]


# ---------- people ----------
def keeper_of(k):
    kp = planets[k].get("keeper")
    if not kp:
        return None
    pr = prog["keepers"].get(k, {})
    return {
        "name": kp["name"], "model": model_for(kp["art"], kp["name"]), "intro": kp.get("intro") or "", "lose": kp.get("lose") or "",
        "after": kp.get("after") or "", "shard": bool(kp.get("shard")), "dust": pr.get("reward_stardust", 1000),
        "team": [[NAME[i], lv] for i, lv in kp["team"] if i in NAME],
        "scene": scene_for(k, texts=[kp["name"], kp["name"].split()[-1]], prefer_town=True),
    }


def trainers_of(k):
    out = []
    for key in (k, k + "_route"):
        for t in people.get(key, {}).get("trainers", []):
            lv = top_lv(k) + 2
            if t.get("app"):
                team = gen_team(k, t["id"], 1, lv - 2)
            elif t.get("route"):
                team = gen_team(k, t["id"], 2, lv - 1)
            else:
                team = gen_team(k, t["id"], 2, lv)
            out.append({"id": t["id"], "name": t.get("cls", "Linker") + " " + t.get("name", ""), "model": model_for(t.get("art"), t.get("cls")),
                        "team": team, "route": bool(t.get("route"))})
    return out


def folk_of(k):
    out = []
    lines = [(f["t"][0], f.get("art")) for f in people.get(k, {}).get("folk", []) if f.get("t")]
    if planets[k].get("npc"):
        lines.append((planets[k]["npc"], planets[k].get("npcArt")))
    for i, (line, art) in enumerate(lines):
        who, _, said = line.partition(": ")
        if not said:
            who, said = "Local", line
        m = model_for(who if who != "Sola" else "sola", art if who == "Sola" else "", str(i))
        kp = planets[k].get("keeper")
        if kp and m == model_for(kp["art"], kp["name"]):  # don't dress a townsperson as the Keeper
            m = ADULTS[(h(who + k) % (len(ADULTS) - 1) + 1) % len(ADULTS)]
            if m == model_for(kp["art"], kp["name"]):
                m = ADULTS[0]
        out.append({"name": who, "line": said, "model": m})
    return out


def legends_of(k):
    return [[l["mon"], l["lv"]] for l in people.get(k, {}).get("legends", [])]


# ---------- quests ----------
def obj_planet(o):
    loc = o.get("location") or {}
    if loc.get("planet"):
        return loc["planet"]
    tgt = str(o.get("target", ""))
    m = re.match(r"(planet|node):(\w+)", tgt)
    if m and m.group(2) in planets:
        return m.group(2)
    return None


def quest_world(q):
    if q["location"].get("planet") in WORLDS:
        return q["location"]["planet"]
    for o in q["objectives"]:
        p = obj_planet(o)
        if p in WORLDS:
            return p
    return None


QS = {q["id"]: q for q in quests}
IN = {q["id"]: quest_world(q) for q in quests if quest_world(q)}


def resolve_prereq(ids, depth=0):
    out = []
    for p in ids:
        if p in IN:
            out.append(p)
        elif p in QS and depth < 12:
            out += resolve_prereq(QS[p].get("prereq", []), depth + 1)
    return sorted(set(out))


RIVAL = {"sola_2": (15, 1), "sola_3": (22, 2), "sola_4": (36, 2), "sola_5": (56, 3), "sola_6": (70, 4)}
BOSS_LV = {"admin_vex": 36, "admin_bronn": 34, "director_thorne": 52, "quorum_marisol": 54, "quorum_harrow": 55, "quorum_saga": 56,
           "quorum_ostrander": 57, "orra_venn": 60}
BOSS_KEEPER = {"admin_vex": "helix", "director_thorne": "starfall", "orra_venn": "apex"}


def pretty(target):
    return re.sub(r"_", " ", str(target)).strip().title()


def objective(q, o, world):
    t = o["type"]
    loc0 = o.get("location")
    # an objective placed somewhere that is not one of the 13 worlds (Molten Frontier, Dustara, space) is told, not played
    if obj_planet(o):
        p = obj_planet(o)
    elif loc0 and (loc0.get("area") or "").split("_")[0] in ("molten", "dustara", "dustmere", "space", "world"):
        p = None
    else:
        p = world if t != "visit" else None
    if t == "visit" and not re.match(r"(planet|node):", str(o.get("target", ""))) and (p or world) in WORLDS:
        t = "examine"  # "go to these spots" on one world: glowing spots to reach
        o = dict(o, type="examine", msg=o.get("msg") or "You made it here.")
        p = p or world
    ob = {"t": t, "target": str(o.get("target", "")), "count": o.get("count", 1)}
    for key in ("hint", "noun", "intro", "lose", "title", "msg", "options", "default"):
        if o.get(key) not in (None, "", []):
            ob[key] = o[key]
    lines = list(o.get("lines") or [])
    if o.get("then") and o["then"].get("lines"):
        lines += o["then"]["lines"]
    if t in ("cutscene", "spot_event") and not lines:
        for s in story_scenes:
            if s["id"] == ob["target"]:
                lines = s["lines"]
    if lines:
        ob["lines"] = lines
    if o.get("skip_if"):
        ob["skip"] = {"flag": o["skip_if"]["flag"], "value": o["skip_if"]["value"], "lines": o["skip_if"].get("lines", [])}
    if t == "visit":
        m = re.match(r"(planet|node):(\w+)", ob["target"])
        if m and m.group(2) in WORLDS:
            ob["world"] = m.group(2)
        else:
            ob["auto"] = True  # Molten Frontier / space stops: told, not played
        return ob
    if p not in WORLDS and t not in ("catch", "catch_type", "xenodex", "win_battle", "deliver", "show"):
        ob["auto"] = True
        return ob
    w = p if p in WORLDS else world
    ob["world"] = w
    loc = o.get("location") or {}
    ob["scene"] = scene_for(w, sec=o.get("at"), qid=q["id"], texts=[loc.get("spot", ""), ob["target"], o.get("hint", "")])
    if t == "battle_trainer":
        trs = []
        for i, tr in enumerate(o.get("trainers") or []):
            if tr.get("team"):
                team = [[a, b] for a, b in tr["team"]]
            else:
                lv = BOSS_LV.get(tr.get("target", ""), top_lv(world) + 2) + tr.get("lvup", 0)
                team = gen_team(world, q["id"] + tr["name"] + str(i), 4 if tr.get("target") else 2, lv)
            trs.append({"name": tr["name"], "model": model_for(tr.get("art"), tr["name"]), "team": team,
                        "intro": tr.get("intro", ""), "lose": tr.get("lose", "")})
        if not trs:
            lv = BOSS_LV.get(ob["target"], top_lv(w) + 2)
            team = [[a, b] for a, b in o["team"]] if o.get("team") else gen_team(w, ob["target"], 3, lv)
            trs = [{"name": pretty(ob["target"]), "model": model_for(ob["target"]), "team": team, "intro": o.get("intro", ""), "lose": o.get("lose", "")}]
        ob["trainers"] = trs
    elif t == "defeat_boss" and o.get("trainers"):
        trs = []
        for i, tr in enumerate(o["trainers"]):
            lv = BOSS_LV.get(tr.get("target", ""), top_lv(w) + 2) + tr.get("lvup", 0)
            team = [[a, b] for a, b in tr["team"]] if tr.get("team") else gen_team(w, q["id"] + tr["name"], 4, lv)
            trs.append({"name": tr["name"], "model": model_for(tr.get("art"), tr["name"]), "team": team, "intro": tr.get("intro", ""), "lose": tr.get("lose", "")})
        ob["trainers"] = trs
    elif t == "defeat_boss":
        bk = BOSS_KEEPER.get(ob["target"])
        if o.get("team"):
            team = [[a, b] for a, b in o["team"]]
        elif bk and planets[bk].get("keeper"):
            lv = BOSS_LV.get(ob["target"], top_lv(w) + 4)
            kt = planets[bk]["keeper"]["team"]
            team = [[NAME[i], max(l, lv - 2) if j < len(kt) - 1 else max(l, lv)] for j, (i, l) in enumerate(kt) if i in NAME]
        else:
            lv = BOSS_LV.get(ob["target"], top_lv(w) + 4)
            team = gen_team(w, ob["target"], 4, lv)
        ob["trainers"] = [{"name": pretty(ob["target"]).replace("Quorum ", "Quorum: "), "model": model_for(ob["target"]), "team": team,
                           "intro": o.get("intro", ""), "lose": o.get("lose", "")}]
    elif t == "battle_rival":
        lv, extra = RIVAL.get(ob["target"], (top_lv(w) + 2, 2))
        ob["lv"] = lv
        ob["extra"] = gen_team(w, ob["target"], extra, lv - 1)
    elif t == "legendary_encounter":
        ob["lv"] = o.get("lv") or prog["legendaries"].get(ob["target"], {}).get("level", 60)
    elif t in ("talk", "show", "deliver"):
        art = (o.get("then") or {}).get("art") or (o.get("location") or {}).get("art") or ob["target"]
        ob["npc"] = {"name": q["giver"]["name"] if t != "talk" else pretty(re.sub(r"_harbor|_defects", "", ob["target"])), "model": model_for(art, ob["target"])}
    return ob


def quest_of(q):
    w = IN[q["id"]]
    objs = [objective(q, o, w) for o in q["objectives"]]
    giver = q["giver"]
    r = q.get("rewards", {})
    rew = {}
    if r.get("dust"):
        rew["dust"] = r["dust"]
    if r.get("items"):
        rew["items"] = r["items"]
    if r.get("shard"):
        rew["shard"] = True
    if r.get("flags"):
        rew["flags"] = r["flags"]
    g = r.get("alienmon_gift")
    if g:
        if g.get("name") == "random_helix_pool":
            rew["gift"] = [[n, g.get("lv", 30)] for n, _ in gen_team("helix", q["id"], g.get("count", 1), g.get("lv", 30))]
        else:
            rew["gift"] = [[g["name"], g.get("lv", 10)]]
    loc = q["location"]
    out = {
        "id": q["id"], "type": q["type"], "title": q["title"], "world": w, "prereq": resolve_prereq(q.get("prereq", [])),
        "start": q["dialogue"].get("start", []), "done": q["dialogue"].get("complete", []),
        "objs": objs, "rew": rew,
    }
    prog = q["dialogue"].get("progress", [])
    if prog and prog[0] != "Keep at it, Linker. You've got this.":
        out["progress"] = prog
    for ob in objs:
        if ob.get("count") == 1:
            del ob["count"]
        if ob.get("world") == w and ob["t"] != "visit":
            del ob["world"]
    if q.get("epilogue"):
        out["epilogue"] = q["epilogue"]
    if q["type"] == "side" or loc.get("planet") == w:
        gname = giver.get("name") or "Linker"
        out["giver"] = {"name": gname, "model": model_for(giver.get("art"), gname),
                        "scene": scene_for(w, qid=q["id"], texts=[loc.get("spot", ""), gname], prefer_town=True)}
    return out


def scenes_out():
    # book-sync scenes: they play when you walk into their section's scene while their quest condition holds.
    # A section that isn't in any Build Pack goes to the scene of the quest it belongs to.
    out = []
    for s in story_scenes:
        sec = str(s.get("sec", "")).zfill(3)
        when = s.get("when", {})
        place = None
        for k in WORLDS:
            hit = [x["id"] for x in scene_list(k) if sec in x.get("sections", [])]
            if hit:
                place = (k, hit[0])
                break
        qid = when.get("active") or when.get("after")
        if not place and qid in IN:
            k = IN[qid]
            place = (k, scene_for(k, qid=qid, texts=[s["id"].replace("_", " ")]))
        if place and (not qid or qid in IN):
            out.append({"id": s["id"], "world": place[0], "scene": place[1], "when": when, "lines": s["lines"]})
    return out


# ---------- Luau writer ----------
LUA_RESERVED = set("and break do else elseif end false for function if in local nil not or repeat return then true until while continue".split())
def lua(v, ind=0):
    pad = "\t" * ind
    if isinstance(v, bool):
        return "true" if v else "false"
    if v is None:
        return "nil"
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, list):
        if all(not isinstance(x, (dict, list)) for x in v):
            return "{" + ",".join(lua(x) for x in v) + "}"
        return "{" + ",".join(lua(x, ind + 1) for x in v) + "}"
    if isinstance(v, dict):
        parts = []
        for k, x in v.items():
            key = k if re.match(r"^[A-Za-z_]\w*$", k) and k not in LUA_RESERVED else "[" + json.dumps(k) + "]"
            parts.append(key + "=" + lua(x, ind + 1))
        return "{" + ",".join(parts) + "}"
    raise TypeError(v)


def write(path, header, value):
    with open(os.path.join(RB, path), "w", encoding="utf-8") as f:
        if isinstance(value, dict) and "quests" in value:
            body = "{quests={\n" + ",\n".join(lua(q) for q in value["quests"]) + "\n},scenes={\n" + ",\n".join(lua(x) for x in value["scenes"]) + "\n}}"
        else:
            body = "{\n" + ",\n".join(k + "=" + lua(v) for k, v in value.items()) + "\n}"
        body = body.replace("}},{", "}},\n{").replace("},{id=", "},\n{id=").replace("},{name=", "},\n{name=").replace("},{t=", "},\n{t=")
        f.write(header + "return " + body + "\n")


# fixed order (indexes are baked into the data; new rigs go on the end)
MODEL_ORDER = ["d048_basalt_storm_sentinel", "d038_fossil_brush_apprentice", "d004_dr_imogen_vashti", "d017_dune_farmer", "d007_old_dusty",
               "d016_crater_stargazer", "d052_heat_shield_caravan_escort", "d002_sola_reyes", "d024_sand_sail_mechanic",
               "d054_saltstorm_shelter_builder", "d023_cactus_nectar_vendor", "d033_oasis_orchard_tender", "d013_snack_trader",
               "d039_brass_cooling_fan_maker", "d030_clay_cistern_mason", "d043_dune_flute_pupil", "d014_sheepish_kid", "d011_rock_girl",
               "d037_desert_kite_child", "d027_water_token_clerk", "d003_mom", "d005_dx_4", "d012_referee", "n2_story_kit", "n2_story_fenna"]
MODEL_IX = {m: i + 1 for i, m in enumerate(MODEL_ORDER)}


def shrink(v):
    """model names -> index into WorldPeople._models (keeps the data small)"""
    if isinstance(v, list):
        return [shrink(x) for x in v]
    if isinstance(v, dict):
        out = {}
        for k, x in v.items():
            if k == "route":
                continue
            if k == "model" and isinstance(x, str):
                if x not in MODEL_IX:
                    MODEL_IX[x] = len(MODEL_IX) + 1
                out[k] = MODEL_IX[x]
            else:
                out[k] = shrink(x)
        return out
    return v


def main():
    ppl = {}
    for k in WORLDS:
        ppl[k] = {"keeper": keeper_of(k), "trainers": trainers_of(k), "folk": folk_of(k), "legends": legends_of(k),
                  "arrival": arrival_scene(k), "towns": [s["id"] for s in town_scenes(k)]}
        if ppl[k]["keeper"] is None:
            del ppl[k]["keeper"]
    qs = shrink([quest_of(q) for q in quests if q["id"] in IN])
    ppl = shrink(ppl)
    ppl["_models"] = sorted(MODEL_IX, key=MODEL_IX.get)
    write("src/shared/Data/WorldPeople.luau",
          "-- AUTO-GENERATED by roblox/tools/pack_people.py from planets.json, town_people.json and progression.json. Do not hand-edit.\n", ppl)
    write("src/shared/Data/WorldQuests.luau",
          "-- AUTO-GENERATED by roblox/tools/pack_people.py from data/quests.json and data/story.json (story text copied unchanged).\n",
          {"quests": qs, "scenes": scenes_out()})
    # sanity: every species named in a team exists
    known = set(NAME.values())
    bad = set()
    for k, v in ppl.items():
        if k == "_models":
            continue
        for tr in v["trainers"] + ([v["keeper"]] if v.get("keeper") else []):
            bad |= {a for a, _ in tr["team"] if a not in known}
    for q in qs:
        for o in q["objs"]:
            for tr in o.get("trainers", []):
                bad |= {a for a, _ in tr["team"] if a not in known}
            for a, _ in o.get("extra", []):
                if a not in known:
                    bad.add(a)
            if o["t"] in ("catch", "legendary_encounter") and o["target"] not in known:
                bad.add(o["target"])
    print("worlds", len(ppl) - 1, "trainers", sum(len(v["trainers"]) for k, v in ppl.items() if k != "_models"),
          "quests", len(qs), "scenes", len(scenes_out()))
    if bad:
        print("UNKNOWN SPECIES:", sorted(bad))


if __name__ == "__main__":
    main()
