#!/usr/bin/env python3
"""The finished Unreal game's story (unreal_data/Story/*.json) -> src/shared/Data/UnrealStory.luau.

One main quest per world, in the WorldQuests format WorldLife already runs (tracker, markers, scenes):
  start trigger          -> auto cutscene when Rook reaches the world
  actor trigger          -> talk to that person
  point / place trigger  -> walk to the spot (a cutscene marker)
  caught trigger         -> catch that species
  battle step            -> battle_trainer (prize, can lose and retry, ally, yieldLast),
                            defeat_keeper for the world's Keeper (team, prize and lines replace the old Keeper),
                            legendary_encounter for Novaryx, the Ystra Guardians and Oblivane
  choice beat            -> a choice objective; each option plays its own scene
Unreal positions are mapped onto the Roblox world's Build Pack scene grid (same shape, scaled), so each
marker lands in the matching part of the world. Story text is copied unchanged.
"""
import csv, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, "..")
U = os.path.join(R, "unreal_data")
ORDER = [("Ferrox", "ferrox"), ("Sporeholm", "sporeholm"), ("Thalassa", "thalassa"), ("Neonis", "neonis"), ("Glyphos", "glyphos"),
         ("Pyros", "pyros"), ("Glacia", "glacia"), ("HelixStation", "helix"), ("Halo", "halo"), ("Umbra", "umbra"),
         ("StarfallRift", "starfall"), ("ApexArray", "apex"), ("Ystra", "ystra")]
TITLES = {"ferrox": "The Iron Wall", "sporeholm": "The Spore Choir", "thalassa": "Harbor of Lanterns", "neonis": "Static on the Line",
          "glyphos": "Murals of Ystra", "pyros": "The Light in the Crater", "glacia": "Teeth in the Ice", "helix": "Helix Station",
          "halo": "Twin Visions", "umbra": "Voices in the Dark", "starfall": "Seal the Rift", "apex": "The Prime Linker",
          "ystra": "The Alienmon Chronicles"}

portals = list(csv.DictReader(open(os.path.join(U, "Portals.csv"), encoding="utf-8")))
PBY = {p["---"]: p for p in portals}
npcs = list(csv.DictReader(open(os.path.join(U, "NPCs.csv"), encoding="utf-8")))
OUT_Y = -150000  # rooms (interiors) sit far south at y ~ -208000


def outdoor(x, y):
    return y > OUT_Y


def room_pos(room, depth=0):
    """Where a room's entrance is in the open world."""
    if depth > 4:
        return None
    for p in portals:
        if p["To"] == room + ".in" or p["To"] == room:
            x, y = float(p["X"]), float(p["Y"])
            if outdoor(x, y):
                return x, y
            return room_pos(p["---"].split("#")[0].split(".")[0], depth + 1)
    return None


def lua(v):
    if v is None:
        return "nil"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, str):
        return '"' + v.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ") + '"'
    if isinstance(v, list):
        return "{" + ",".join(lua(x) for x in v) + "}"
    if isinstance(v, dict):
        parts = []
        for k, x in v.items():
            if x is None:
                continue
            key = k if re.match(r"^[A-Za-z_]\w*$", k) and k not in ("end", "until", "if") else "[" + lua(k) + "]"
            parts.append(key + "=" + lua(x))
        return "{" + ",".join(parts) + "}"
    raise TypeError(v)


def team_of(s):
    out = []
    for t in (s or "").split("|"):
        if ":" in t:
            sp, lv = t.split(":")
            out.append([sp.strip(), int(lv)])
    return out


def model_name(who):
    return None  # WorldLife.castFor picks story models by name; others fall back to the shared pool


# ---------- keepers already in the Roblox data ----------
people_src = open(os.path.join(R, "src", "shared", "Data", "WorldPeople.luau"), encoding="utf-8").read()
KEEPER = {}
for m in re.finditer(r'^(\w+)=\{keeper=\{name="([^"]+)",model=(\d+)(.*?)scene="(\w+)"', people_src, re.M):
    if "shard=true" in m.group(4):  # only the eight Signal Shard Keepers
        KEEPER[m.group(1)] = {"name": m.group(2), "scene": m.group(5)}


def same(a, b):
    a, b = (a or "").lower(), (b or "").lower()
    return a == b or a.split()[-1:] == b.split()[-1:]


quests, keepers, prev = [], {}, None
for ufile, key in ORDER:
    d = json.load(open(os.path.join(U, "Story", ufile + ".json"), encoding="utf-8"))
    mapn = d["maps"][0]
    world = json.load(open(os.path.join(R, "worlds", key + ".json"), encoding="utf-8"))
    scenes = world["scenes"]
    # Unreal bounds from the outdoor people on the main map
    pts = [(float(n["X"]), float(n["Y"])) for n in npcs if n["Map"] == mapn and outdoor(float(n["X"]), float(n["Y"]))]
    pts += [(float(t["x"]), float(t["y"])) for t in d["triggers"].values() if "x" in t and outdoor(t["x"], t["y"])]
    xs, ys = sorted(p[0] for p in pts), sorted(p[1] for p in pts)
    ux0, ux1, uy0, uy1 = xs[len(xs) // 20], xs[-len(xs) // 20 - 1], ys[len(ys) // 20], ys[-len(ys) // 20 - 1]
    sx = [v["x"] for v in scenes.values()]
    sy = [v["y"] for v in scenes.values()]
    rx0, rx1, ry0, ry1 = min(sx), max(sx) + 30, min(sy), max(sy) + 30
    arrival = KEEPER.get(key, {}).get("scene") or list(scenes)[0]
    wp = re.search(r'^' + key + r'=.*?arrival="(\w+)"', people_src, re.M | re.S)
    if wp:
        arrival = wp.group(1)

    def scene_at(x, y, who=None):
        k = KEEPER.get(key)
        if who and k and same(who, k["name"]):
            return k["scene"]
        if x is None or not outdoor(x, y):
            return arrival
        fx = min(1, max(0, (x - ux0) / max(1, ux1 - ux0)))
        fy = min(1, max(0, (y - uy0) / max(1, uy1 - uy0)))
        tx, ty = rx0 + fx * (rx1 - rx0), ry0 + fy * (ry1 - ry0)
        return min(scenes, key=lambda s: (scenes[s]["x"] + 15 - tx) ** 2 + (scenes[s]["y"] + 15 - ty) ** 2)

    actors = {}
    for a in d.get("actors", []):
        actors.setdefault(a["name"], a)

    def pos_of(trig):
        if trig.get("place"):
            p = room_pos(trig["place"])
            if p:
                return p
        if "x" in trig:
            return trig["x"], trig["y"]
        a = actors.get(trig.get("actor"))
        if a and "x" in a:
            if outdoor(a["x"], a["y"]):
                return a["x"], a["y"]
        return None, None

    def beats(scene_id):
        """lines, rewards, choice (if any) of a scene"""
        sc = d["scenes"].get(scene_id) or {}
        lines, rew, choice, shard = [], {}, None, False
        for b in sc.get("beats", []):
            t = b["t"]
            if t == "line" and b.get("text"):
                who = b.get("who") or ""
                lines.append((who + ": " if who else "") + b["text"])
            elif t == "give":
                if b.get("item") == "dust":
                    rew["dust"] = rew.get("dust", 0) + int(b.get("n", 0))
                elif b.get("item"):
                    rew.setdefault("items", {})[b["item"]] = rew.get("items", {}).get(b["item"], 0) + int(b.get("n", 1))
            elif t == "flag" and b.get("id") == "shard":
                shard = True
            elif t == "banner" and b.get("text"):
                lines.append(b["text"])
            elif t == "choice":
                choice = b
                break  # what follows is the chosen option's scene
        return lines, rew, choice, shard

    objs, rew, hint = [{"t": "visit", "target": "planet:" + key, "world": key}], {}, None
    kdef = None

    def add_rew(r):
        for k2, v in r.items():
            if k2 == "dust":
                rew["dust"] = rew.get("dust", 0) + v
            else:
                for i, n in v.items():
                    rew.setdefault("items", {})[i] = rew["items"].get(i, 0) + n if "items" in rew else n

    # a battle step that is only the retry point after a loss (a loseStep nobody's scene leads to) is not its own objective
    reached = {(sc.get("next") or {}).get("step") for sc in d["scenes"].values()} | {d.get("firstStep")}
    retry_only = {b.get("loseStep") for b in d["battleSteps"].values()} - reached
    last_keeper = None
    for st2 in d["steps"]:
        b2 = d["battleSteps"].get(st2)
        if b2 and KEEPER.get(key) and same(b2.get("who"), KEEPER[key]["name"]):
            last_keeper = st2
    for step in d["steps"]:
        if step == d.get("doneStep"):
            continue
        trig = d["triggers"].get(step)
        bat = d["battleSteps"].get(step)
        if bat and step in retry_only and step not in d["triggers"]:
            continue
        if bat:
            after = bat.get("after") or d.get("afterBattle", {}).get(bat.get("who", ""))
            alines, arew, achoice, ashard = beats(after) if after else ([], {}, None, False)
            add_rew(arew)
            x, y = (bat["arena"]["x"], bat["arena"]["y"]) if bat.get("arena") else (None, None)
            if bat.get("place") and not (x is not None and outdoor(x, y)):
                x, y = room_pos(bat["place"]) or (None, None)
            sc = scene_at(x, y, bat.get("who"))
            if bat.get("legendary"):
                lg = bat["legendary"]
                clines = beats(bat.get("afterCaught"))[0] if bat.get("afterCaught") else alines
                objs.append({"t": "legendary_encounter", "target": lg["species"], "lv": lg["level"], "scene": sc,
                             "hint": bat.get("objective"), "lines": alines, "caughtLines": clines, "loseToast": bat.get("loseToast"),
                             "legendary": {"syncs": lg.get("syncs", 0), "immortal": bat.get("immortal"), "listen": bat.get("listen")}})
            elif KEEPER.get(key) and same(bat.get("who"), KEEPER[key]["name"]) and step == last_keeper:
                kdef = {"name": bat["who"], "team": team_of(bat["team"]), "prize": bat.get("prize", 0), "lose": alines,
                        "intro": (d["scenes"].get(d["triggers"].get(step, {}).get("scene", ""), {}) and None) or bat.get("loseToast")}
                objs.append({"t": "defeat_keeper", "target": key, "scene": KEEPER.get(key, {}).get("scene", sc), "hint": bat.get("objective")})
            else:
                tr = {"name": bat["who"], "team": team_of(bat["team"]), "lose": alines, "loseToast": bat.get("loseToast")}
                o = {"t": "battle_trainer", "target": step, "scene": sc, "hint": bat.get("objective"), "trainers": [tr],
                     "prize": bat.get("prize", 0), "canLose": bool(bat.get("loseStep")) or None, "yieldLast": bat.get("yieldLast")}
                if bat.get("ally"):
                    o["ally"] = {"species": bat["ally"]["species"], "level": bat["ally"]["level"], "who": bat["ally"].get("who")}
                objs.append(o)
            if achoice:
                objs.append({"t": "choice", "target": achoice.get("flag", step), "hint": achoice.get("text"), "scene": sc,
                             "options": achoice["options"], "optLines": [beats(s)[0] for s in achoice.get("scenes", [])]})
            continue
        if not trig:
            continue
        kind = trig["kind"]
        if kind == "talks":
            for part in trig.get("parts", []):
                l2, r2, _, _ = beats(part["scene"])
                add_rew(r2)
                a = actors.get(part["actor"]) or {}
                objs.append({"t": "talk", "target": part["actor"], "npc": {"name": part["actor"]}, "scene": scene_at(a.get("x"), a.get("y"), part["actor"]),
                             "lines": l2, "hint": "Talk to " + part["actor"]})
            continue
        if kind == "none" and trig.get("pre"):
            trig = dict(trig["pre"], kind="actor")
        lines, r2, choice, _ = beats(trig.get("scene"))
        add_rew(r2)
        nxt = (d["scenes"].get(trig.get("scene")) or {}).get("next") or {}
        x, y = pos_of(trig)
        if kind == "start":
            o = {"t": "cutscene", "target": step, "auto": True, "lines": lines}
        elif kind == "actor":
            o = {"t": "talk", "target": trig["actor"], "npc": {"name": trig["actor"]}, "scene": scene_at(x, y, trig["actor"]), "lines": lines}
        elif kind == "caught":
            o = {"t": "catch", "target": trig.get("species") or "Ashpup", "lines": lines}
        else:
            o = {"t": "cutscene", "target": step, "scene": scene_at(x, y), "lines": lines}
        if hint:
            o["hint"] = hint
        objs.append(o)
        if choice:
            objs.append({"t": "choice", "target": choice.get("flag", step), "hint": choice.get("text"), "scene": o.get("scene") or arrival,
                         "options": choice["options"], "optLines": [beats(s)[0] for s in choice.get("scenes", [])]})
        hint = re.sub(r"\s*\(\{done\}[^)]*\)", "", nxt.get("objective") or "") or hint
    # the next trigger's objective text becomes the hint of the objective after it (it names where to go)
    qid = "U_" + key
    q = {"id": qid, "type": "main", "title": TITLES[key], "world": key, "prereq": [prev] if prev else [], "start": [], "done": [d.get("doneBanner") or ""],
         "objs": objs, "rew": rew or None, "unreal": True}
    quests.append(q)
    if kdef:
        keepers[key] = kdef
    prev = qid

L = ["-- AUTO-GENERATED by roblox/tools/gen_unreal_story.py from the Unreal game's Data/Story/*.json. Do not hand-edit.",
     "-- quests: the Unreal story as one main quest per world (WorldQuests format). keepers: the Unreal Keeper battles.",
     "return {quests={"]
for q in quests:
    L.append(lua(q) + ",")
L.append("},keepers=" + lua(keepers) + "}")
p = os.path.join(R, "src", "shared", "Data", "UnrealStory.luau")
open(p, "w", encoding="utf-8").write("\n".join(L) + "\n")
print(p, os.path.getsize(p))
for q in quests:
    from collections import Counter
    print(q["world"], len(q["objs"]), dict(Counter(o["t"] for o in q["objs"])), "keeper" if q["world"] in keepers else "")
