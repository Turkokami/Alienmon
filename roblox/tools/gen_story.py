#!/usr/bin/env python3
"""Builds src/shared/Data/StoryDustara.luau from the Alienmon 3D Dustara story.

Inputs (roblox/story/, copied from Sporeholm_3D_Game/src):
  cutscenes.json     play([...]) blocks pulled out of dstory.ts by extract.mjs
  dustara_npcs.json  townsfolk: model, global metre x/z, talk lines
  voicemap.json      line text -> recorded voice file

Starter rule (CLAUDE.md, book canon): Rook may take any starter. Lines that name Plazmo use {starter};
Sola's Gloopa becomes {rival}; the capsule nobody picks is {third}. Lines that only make sense for Plazmo's
fire (sparks, Spark Burst) keep the book text on the Plazmo path; other paths get the same line trimmed,
never new story. Voice plays only when the shown line is exactly the recorded one.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
STORY = os.path.join(HERE, '..', 'story')
OUT = os.path.join(HERE, '..', 'src', 'shared', 'Data', 'StoryDustara.luau')

cs = json.load(open(os.path.join(STORY, 'cutscenes.json')))
npcs = json.load(open(os.path.join(STORY, 'dustara_npcs.json')))
voice = json.load(open(os.path.join(STORY, 'voicemap.json')))

CAST = ["Kit", "Rook", "Zib", "Dr. Vashti", "Sola", "Mom", "DX-4", "Old Dusty", "Tamsin", "Pell", "Strand",
        "Nurse Coral", "Forge Miner Dax", "Bram", "Referee"]

# Plazmo-only book lines -> what the other two paths show instead (None = drop the line there)
PLAZMO_ONLY = {
    "The little fireball floats right up to the glass. Its flames shoot up, and its two sparks spin so fast they blur.":
        "{starter} floats right up to the glass.",
    "Plazmo shoots out like a firework, loops three times round Rook's head, and settles in his hands, warm as a mug of cocoa.":
        "{starter} loops three times round Rook's head, and settles in his hands.",
    "A shower of sparks lands right on Dr. Vashti's notes. Fwoomp.": None,
    "Dr. Vashti: My notes!": None,
    "Rook laughs. Dr. Vashti laughs too, covered in glowing purple sand.": "Rook laughs. Dr. Vashti laughs too.",
    "Sola: I'll take this one. Gloopa. Water beats fire. It's the one that beats yours.":
        "Sola: I'll take this one. {rival}. It's the one that beats yours.",
    "Nobody looks at the third capsule. Inside it, little Sporix pulls its cap down over its eyes... and quietly slips out the door.":
        "Nobody looks at the third capsule. Inside it, little {third} quietly slips out the door.",
    "That night Plazmo curls up on Rook's pillow like a night-light. Rook is almost asleep when he hears it.":
        "That night {starter} curls up on Rook's pillow. Rook is almost asleep when he hears it.",
    "Plazmo's sparks go whirrrrr. That's definitely a yes.": "That's definitely a yes.",
    "Rook: I kept yelling the same thing. Spark Burst, Spark Burst, Spark Burst. That's not brave. That's just not thinking.":
        "Rook: I kept yelling the same thing. That's not brave. That's just not thinking.",
}

# lines that name all three starters: no substitution
NO_SUB = {"Dr. Vashti: Plazmo. Gloopa. And Sporix. Plasma, Hydro and Bio. They each came to us from the Starfall."}

# story spots (global Dustara metres, same grid as the Roblox map: studs = 48 - 3.2 * metres)
SPOTS = {
    "home": (34.7, 55.2), "bridge": (75.0, 44.5), "bay": (36.4, 39.0), "observatory": (8.0, 45.0),
}
# story actors placed outdoors (the 3D game's house and lab interiors are not in the Roblox map yet)
ACTORS = [
    # id, name, model, x, z, steps shown (None = always), steps hidden
    ("vashti", "Dr. Vashti", "d004_dr_imogen_vashti", 8.0, 45.0, None, None),
    ("solaLab", "Sola", "d002_sola_reyes", 10.0, 47.2, ["intro", "lab"], None),
    ("mom", "Mom", "d003_mom", 36.4, 55.4, None, None),
    ("bram", "Bram", "d014_sheepish_kid", 38.0, 41.0, None, None),
    ("dx4", "DX-4", "d005_dx_4", 41.0, 56.5, None, ["bridge"]),
    ("dx4n", "DX-4", "d005_dx_4", 63.5, 44.5, ["bridge"], None),
    ("solaTrain", "Sola", "d002_sola_reyes", 99.0, 22.0, ["intro", "lab", "home1", "bridge", "home2", "scan", "mom"], None),
    ("sola", "Sola", "d002_sola_reyes", 105.2, 44.5, ["rival", "rivalB"], None),
    ("referee", "Referee", "d012_referee", 110.6, 38.4, None, None),
    ("dusty", "Old Dusty", "d007_old_dusty", 96.2, 38.8, None, None),
]

STEPS = [
    # id, objective, target (spot name or actor id), trigger, scene, next
    ("intro", "", None, ("auto",), "intro", "lab"),
    ("lab", "Run up to Dr. Vashti's Observatory on Observatory Hill (west of the plaza)", "vashti", ("talk", "vashti"), "starter", "home1"),
    ("home1", "It's been a big day. Head home (your house, by the plaza)", "home", ("near", "home", 4), "nightFalls", "bridge"),
    ("bridge", "Sneak down to the old stone bridge (Dustmere Bridge, east of the plaza)", "bridge", ("near", "bridge", 4), "zibArrives", "home2"),
    ("home2", "Get home before DX-4 wakes your mother!", "home", ("near", "home", 4), "morning2", "scan"),
    ("scan", "Show Zib to Dr. Vashti at the Observatory", "vashti", ("talk", "vashti"), "scanScene", "mom"),
    ("mom", "Go home and show Mom", "mom", ("talk", "mom"), "momScene", "rival"),
    ("rival", "Meet Sola in the Trading Post corral (across the bridge, east)", "sola", ("talk", "sola"), "rivalScene", "rivalB"),
    ("rivalB", "", None, ("battle",), None, "bay"),
    ("bay", "Take {starter} to the Dustmere Recovery Bay (the dome with the blue cross, plaza)", "bay", ("near", "bay", 7), "bayScene", "garden"),
    ("garden", "Head east along the Rimwalk Trail to the Cactus Gardens", None, ("none",), None, None),
]

def L(s): return json.dumps(s, ensure_ascii=False)

def fn_entry(src):
    if "chapterCard(" in src:
        m = re.search(r'chapterCard\((\d+),\s*"([^"]*)"', src); return {"act": "chapter", "n": int(m.group(1)), "t": m.group(2)}
    if "night(true)" in src: return {"act": "night", "on": True}
    if "night(false)" in src: return {"act": "night", "on": False}
    if "fade(" in src: return {"act": "fade"}
    if "zib.hidden = false" in src: return {"act": "zib"}
    if "healAll" in src: return {"act": "heal"}
    if "pods.stasis" in src: return {"act": "linker"}
    if "addPartner" in src: return None  # replaced by the choose point
    return None  # moods, hums and other 3D-only effects

def scene(name, extra_after=None):
    out = []
    for it in cs[name]["lines"]:
        if isinstance(it, dict) and "cam" in it: out.append({"cam": it["cam"]}); continue
        if isinstance(it, dict) and "fn" in it:
            e = fn_entry(it["fn"])
            if e: out.append(e)
            continue
        if not isinstance(it, str): continue
        e = {"line": it}
        who = next((c for c in CAST if it.startswith(c + ": ")), None)
        if who: e["who"] = who; e["text"] = it[len(who) + 2:]
        else: e["text"] = it
        if it in PLAZMO_ONLY:
            e["only"] = "Plazmo"
            alt = PLAZMO_ONLY[it]
            if alt is not None:
                a = {"text": alt.split(": ", 1)[1] if who else alt, "except": "Plazmo"}
                if who: a["who"] = who
                out.append(e); out.append(a)
            else: out.append(e)
        else:
            t = e["text"]
            if it not in NO_SUB: t = t.replace("Plazmo", "{starter}")
            if name == "starter" and (who == "Sola" or it.startswith("Sola tucks")): t = t.replace("Gloopa", "{rival}")
            e["text"] = t
            out.append(e)
        vk = it if it in voice else (it[len(who) + 2:] if who else None)
        if vk in voice and not voice[vk].startswith("v_moor"): e["voice"] = voice[vk]  # another character's recording
        if extra_after and it in extra_after: out.append(extra_after[it])
    return out

SCENES = {
    "intro": scene("intro"),
    "dxMorning": scene("dxMorning"),
    "starter": scene("starter", {"Dr. Vashti: Don't choose with your head. Your head will tell you which one wins the most battles. Choose with your heart.": {"act": "choose"}}),
    "nightFalls": scene("nightFalls"),
    "dxNight": scene("dxNight"),
    "zibArrives": scene("zibArrives"),
    "morning2": scene("morning2"),
    "scanScene": scene("scanScene"),
    "momScene": scene("momScene"),
    "rivalScene": scene("rivalScene"),
    "bayScene": scene("bayScene"),
}
# afterRival is built from `won` in the 3D game; both openings kept, the client picks one
SCENES["afterRivalWon"] = [{"cam": "sola"}, {"text": "{starter} did it. But it took everything he had.", "line": "Plazmo did it. But it took everything he had."}]
SCENES["afterRivalLost"] = [{"cam": "sola"}, {"text": "Rook runs out and scoops {starter} up, barely warm. I'm sorry, buddy. That was my fault.",
                                              "line": "Rook runs out and scoops Plazmo up, barely warm. I'm sorry, buddy. That was my fault."}]
for tail in ["Sola: My dad... would've laughed at you.",
             "She walks out of the corral. For a second Rook sees her face. Her eyes are shining, and she wipes them fast with the sleeve of her father's jacket.",
             "She isn't angry, he realizes. She's sad. So sad it's spilling over."]:
    for k in ("afterRivalWon", "afterRivalLost"):
        e = {"line": tail}
        if tail.startswith("Sola: "): e["who"] = "Sola"; e["text"] = tail[6:]
        else: e["text"] = tail
        vk = tail if tail in voice else (tail[6:] if tail.startswith("Sola: ") else None)
        if vk in voice: e["voice"] = voice[vk]
        SCENES[k].append(e)
for k in ("afterRivalWon", "afterRivalLost"):
    for e in SCENES[k]:
        if "line" in e and e["line"] in voice: e["voice"] = voice[e["line"]]
SCENES["actEnd"] = [{"cam": "rook"}, {"text": "End of Act 1. The Cactus Gardens, Tamsin and the rest of Dustara open in the next update."}]

# side talk for story actors outside their scenes (from the 3D game's talk handler and npcs.json)
TALK = {
    "mom": ["Dr. Vashti's waiting for you at the Observatory. West across the plaza, past the fountain. Go on!"],
    "vashti": ["The Starfall crater glows purple even in the daytime. Hundreds of seedpods are still unaccounted for."],
}
ACTOR_IDS = {a[1]: a[0] for a in ACTORS}  # name -> actor id
TALK_VOICE = {}

# townsfolk in the Act 1 area, outdoors only
ACT1 = {"DA1", "DA2", "DA3", "DA4", "DB1", "DB2", "DB3", "DB4", "DC1", "DC2", "DC3", "DC4"}
STORY_MODELS = {a[2] for a in ACTORS}
TOWN = []
for n in npcs:
    if n["scene"] not in ACT1 or n.get("inside"): continue
    if n.get("story") and n["model"] in STORY_MODELS:
        for a in ACTORS:
            if a[2] == n["model"] and a[0] in TALK and n.get("lines"): pass
        continue
    if n["name"] in ACTOR_IDS:  # already a story actor (Bram, Referee): their lines become idle talk
        TALK.setdefault(ACTOR_IDS[n["name"]], []).extend(n.get("lines", []))
        continue
    lines = n.get("lines", [])
    t = {"name": n["name"], "model": n["model"], "x": n["x"], "z": n["z"], "lines": lines, "trainer": bool(n.get("trainer"))}
    vs = [voice.get(l, "") for l in lines]
    if any(vs): t["voices"] = vs
    TOWN.append(t)

def lua(v, ind=""):
    if isinstance(v, dict):
        items = [f"{k} = {lua(x, ind)}" if re.match(r'^[A-Za-z_]\w*$', k) else f"[{L(k)}] = {lua(x, ind)}" for k, x in v.items()]
        return "{" + ", ".join(items) + "}"
    if isinstance(v, (list, tuple)):
        if v and all(isinstance(x, dict) for x in v):
            return "{\n" + "".join(f"{ind}\t\t{lua(x, ind)},\n" for x in v) + ind + "\t}"
        return "{" + ", ".join(lua(x, ind) for x in v) + "}"
    if isinstance(v, bool): return "true" if v else "false"
    if v is None: return "nil"
    if isinstance(v, (int, float)): return repr(v)
    return L(v)

o = ["-- AUTO-GENERATED by roblox/tools/gen_story.py from the Alienmon 3D Dustara story (dstory.ts,",
     "-- Book 1 chapters 1-3). Do not hand-edit; change the generator and re-run it.",
     "-- Positions are global Dustara metres; studs = 48 - 3.2 * metres (World.toStuds).",
     "return {"]
o.append("\tspots = {" + ", ".join(f"{k} = {{x = {x}, z = {z}}}" for k, (x, z) in SPOTS.items()) + "},")
o.append("\tactors = {")
for a in ACTORS:
    d = {"id": a[0], "name": a[1], "model": a[2], "x": a[3], "z": a[4]}
    if a[5]: d["showAt"] = a[5]
    if a[6]: d["hideAt"] = a[6]
    o.append("\t\t" + lua(d) + ",")
o.append("\t},")
o.append("\tsteps = {")
for s in STEPS:
    d = {"id": s[0], "objective": s[1]}
    if s[2]: d["target"] = s[2]
    t = s[3]
    d["trigger"] = {"kind": t[0]}
    if t[0] == "talk": d["trigger"]["actor"] = t[1]
    if t[0] == "near": d["trigger"]["spot"] = t[1]; d["trigger"]["r"] = t[2]
    if s[4]: d["scene"] = s[4]
    if s[5]: d["next"] = s[5]
    o.append("\t\t" + lua(d) + ",")
o.append("\t},")
o.append("\tscenes = {")
for k, v in SCENES.items():
    o.append(f"\t\t{k} = " + lua(v, "\t") + ",")
o.append("\t},")
TV = {k: [voice.get(l, "") for l in v] for k, v in TALK.items()}
o.append("\ttalk = " + lua(TALK) + ",")
o.append("\ttalkVoice = " + lua(TV) + ",")
o.append("\ttown = {")
for t in TOWN: o.append("\t\t" + lua(t) + ",")
o.append("\t},")
o.append("}")
open(OUT, "w").write("\n".join(o) + "\n")
voiced = sum(1 for v in SCENES.values() for e in v if "voice" in e)
lines = sum(1 for v in SCENES.values() for e in v if "text" in e)
print(f"wrote {OUT}: {len(SCENES)} scenes, {lines} lines ({voiced} voiced), {len(TOWN)} townsfolk")
