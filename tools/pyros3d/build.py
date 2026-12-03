#!/usr/bin/env python3
"""Builds sporeholm3d/pyros.js (ASSETS.fn.pmap) from the Neonis map function in sporeholm3d/world.js
plus the Pyros pieces in this folder, the same way tools/glyphos3d/build.py makes Glyphos. Every replacement
must match exactly once, so a change to the Neonis source shows up here as a clear failure instead of a
silently broken Pyros map.  Run from the repo root:  python3 tools/pyros3d/build.py"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WORLD = os.path.join(ROOT, "sporeholm3d", "world.js")
OUT = os.path.join(ROOT, "sporeholm3d", "pyros.js")

def piece(name):
    with open(os.path.join(HERE, name), encoding="utf8") as f:
        return f.read()

src = open(WORLD, encoding="utf8").read()
a = src.rindex(",nmap:function(THREE,H){")
start = a + len(",nmap:function(THREE,H){")
ends = [i for i in (src.find(",tmap:function(THREE,H){", start), src.find("\n}};", start)) if i > 0]
body = src[start:min(ends)]

def rep(old, new, count=1):
    global body
    n = body.count(old)
    if n != count:
        sys.exit("build.py: expected %d match(es), found %d for: %r" % (count, n, old[:90]))
    body = body.replace(old, new)

def cut(a_mark, b_mark, new=""):
    global body
    i = body.find(a_mark)
    j = body.find(b_mark, i + 1)
    if i < 0 or j < 0 or body.count(a_mark) != 1:
        sys.exit("build.py: section not found: %r .. %r" % (a_mark[:60], b_mark[:60]))
    body = body[:i] + new + body[j:]

# grid: Pyros runs from the Volcano Relay Tower (y -30) down to the lower settlements (y 210)
rep("const GW = 290, GH = 210, GOY = 30,", "const GW = 290, GH = 240, GOY = 30,")
# (a) ground palette: ash, cinders, ember grass, hex basalt pavers, iron decks, lava crust
cut('  const F = (t, d) => P("NN" + t, d);', "\n// ---- materials (the walk-in builder", piece("py_ground.js").rstrip("\n"))
# (b) shared walk-in materials in Pyros tones
cut("const thTex = {", "// Neonis walk-ins:", piece("py_thmat.js"))
# (c) Pyros walk-in styles
rep("SHACK.n_arcade.wide = true; SHACK.n_court.wide = true; SHACK.n_lounge.wide = true; SHACK.n_helix.wide = true;",
    "SHACK.n_arcade.wide = true; SHACK.n_court.wide = true; SHACK.n_lounge.wide = true; SHACK.n_helix.wide = true;\n" + piece("py_mats.js"))
# (d) accent colours: ember orange, brass, molten yellow, furnace red
rep('const NC = ["#ff3ad0", "#2af0ff", "#ffe23a", "#9a5aff"];', 'const NC = ["#ff7a2a", "#d6a448", "#ffd060", "#e8402a"];')
# (d2) night glow: warm ember halos on braziers and lamps, ember motes rising off the ash, no paper lanterns
rep('halo: "#ffe2b0", pool: "#ffd090", haloS: 3.2, poolS: 6, haloI: 0.9, poolI: 0.42, mote: "#ff4ad8", mote2: "#3af0ff", motes: 220, rise: true, moteS: 0.16, sky: null, fill: null }',
    'halo: "#ffb060", pool: "#ff8a30", haloS: 3.4, poolS: 6.2, haloI: 1.05, poolI: 0.52, mote: "#ff7a2a", mote2: "#ffd060", motes: 260, rise: true, moteS: 0.18, sky: null, fill: null }')
# (e) ground pass: winding links across the ash, no city sidewalks
rep("tLinks(o.id); if (o.after) o.after(X, Y); nnWalks(X, Y);", "pyLinks(o.id); if (o.after) o.after(X, Y); if (o.walks) nnWalks(X, Y);")
# (f) build pass: Pyros door signs and the crag / settlement dressing instead of city blocks
rep("nnSign(b[0], X + b[1], Y + b[2], b[3], b[4]); }", "pySign(b[0], X + b[1], Y + b[2], b[3], b[4]); }")
rep("if (o.build) o.build(X, Y); nnBlocks(X, Y, o); nnDress(X, Y, o); if (o.wild) nnWildDetail(X, Y, o); else nnDetail(X, Y, o); };", "if (o.build) o.build(X, Y); pyBuild(X, Y, o); };")
# (g) links are pushed by the Pyros scenes
i = body.index("const TLINK = [")
j = body.index("]];", i) + 3
body = body[:i] + "const TLINK = [];" + body[j:]
# (h) drop the Neonis scenes, Mount Lumen, the parks and districts
cut("// ================= NEONIS SCENES =================", "// ================= NEONIS EXPANSION")
cut("// ================= MOUNT LUMEN", "// ================= WILD DETAIL PASS")
# (i2) drop the Neonis story places and their detail pass
cut("// ================= NEONIS STORY PLACES", "// small helpers for the new scenes", "const NNSTORY = [];\n")
# (j) the Pyros kit, crag and settlement dressing, scenes and story interiors go in just before the assembly
rep("// ================= assemble =================",
    piece("py_kit.js") + "\n" + piece("py_wild.js") + "\n" + piece("py_scenes.js") + "\n" + piece("py_places.js") + "\n// ================= assemble =================")
# (j1) the canal water becomes lava: a glowing crust with bright seams; the canal colours go molten
rep('nnWaterM("canal", { vc: true, op: 0.66, e: "#0a3a4a", ws: 0.16 })', "pyLavaM()")
rep('"#0e7fa0"', '"#ff7a1a"'); rep('"#5ee6dc"', '"#7a2408"')
# (c2) ground cover in the fire palette: the shared micro grass, flowers and pebbles come from the Neonis body in green, pink and blue-grey
rep('cc.setHSL(sp < 0.06 ? 0.85 + R() * 0.1 : sp < 0.1 ? 0.12 : 0.27 + hv * 0.2 + (R() - 0.5) * 0.08, 0.5 + R() * 0.2, 0.36 + R() * 0.2)', 'cc.setHSL(sp < 0.06 ? 0.0 + R() * 0.03 : sp < 0.12 ? 0.11 : 0.05 + hv * 0.06 + (R() - 0.5) * 0.03, 0.42 + R() * 0.2, 0.24 + R() * 0.14)')
rep('cc.set(["#ff6ab0", "#ffb84a", "#f4f0ff", "#c86aff", "#ff8a4a"][Math.floor(R() * 5)]); F.setColorAt(i, cc);', 'cc.set(["#ff5a1e", "#ffb84a", "#ffd870", "#e8402a", "#ff8a4a"][Math.floor(R() * 5)]); F.setColorAt(i, cc);')
rep('std({ color: "#6a8a4a" }), FLW.length)', 'std({ color: "#4a3a2c" }), FLW.length)')
rep('cc.setHSL(0.66 + R() * 0.12, 0.08 + R() * 0.12, 0.2 + R() * 0.16); IM.setColorAt(i, cc); }); IM.name = "grass";', 'cc.setHSL(0.03 + R() * 0.05, 0.08 + R() * 0.12, 0.12 + R() * 0.12); IM.setColorAt(i, cc); }); IM.name = "grass";')
# (j3) mine rooms (rockWall): finer wall blocks noted in PYRW, then roughened by ppRough once the room is dressed (py_places.js)
rep('if (room) { const b = add(soft(new THREE.BoxGeometry(1.04, h, 1.04, 2, 4, 2), { warp: P.style === "bunker" ? 0.005 : 0.03 }), wallM, [cx, h / 2, cz]);',
    'if (room) { const b = add(S.rockWall ? new THREE.BoxGeometry(1.04, h, 1.04, 5, Math.ceil(h * 3), 5) : soft(new THREE.BoxGeometry(1.04, h, 1.04, 2, 4, 2), { warp: P.style === "bunker" ? 0.005 : 0.03 }), wallM, [cx, h / 2, cz]); if (S.rockWall) PYRW.push(b);')
rep("PLACEDRESS[id] && PLACEDRESS[id]({ P, X, Z, S, g, lite, at });", "PLACEDRESS[id] && PLACEDRESS[id]({ P, X, Z, S, g, lite, at }); if (S.room && S.rockWall) ppRough(P, X, Z, g); else { PYRW.length = 0; PPWI.length = 0; }")
# (j2) interiors: a room may set its own wall height; mine rooms get timber ribs or none; a place flushes its merged furniture batches
rep("h = S.flat ? S.wallH : S.wallH * (0.85 + R() * 0.3);", "h = P.wallH || (S.flat ? S.wallH : S.wallH * (0.85 + R() * 0.3));")
rep("const ribM = S.fxWall ? FXA.frame() :", "const ribM = S.ribM ? FXA[S.ribM]() : S.fxWall ? FXA.frame() :")
rep('if ((x + y) % 4 === 0 && P.style !== "bunker") limb(', 'if ((x + y) % 4 === 0 && P.style !== "bunker" && !S.noRib) limb(')
rep("const placeWorld = (id) => { const { P, g } = buildPlace(id); if (H && H.windify) {} buildAll(); buildFlora();", "const placeWorld = (id) => { const { P, g } = buildPlace(id); if (H && H.windify) {} buildAll(); buildFlora(); nnDetailFlush();")
# (k) spawn scene (Gate Mouth Ledge) and the land beyond
rep('const want = (H && H.scene) || "NA"', 'const want = (H && H.scene) || "GML"')
rep("nnOuter(ORECT.map((id) => SCN[id].rect));", "pyOuter(ORECT.map((id) => SCN[id].rect));")
# (k2) small glow beads use the light ico shape
rep('const nnSp = (bin, O, x, y, z, r, col, gk = "sph") =>', 'const nnSp = (bin, O, x, y, z, r, col, gk = bin === "glow" ? "ico0" : "sph") =>')
# (l) one merged mesh per detail bin with its own Pyros material; basalt, carving, bark, glass, ash, rock and lit are solid
rep('for (const bin of ["lit", "deco", "glow", "leaf", "wood", "metal", "chrome", "fabric"]) { const isL = bin === "leaf",', "for (const bin of Object.keys(NND)) { const isL = bin === \"leaf\" || bin === \"needle\",")
rep('const mat = isL ? nnXLeafM() : bin === "glow" ?', "const mat = bin === \"needle\" ? pyNeedleM() : isL ? nnXLeafM() : PYBIN[bin] ? PYBIN[bin]() : bin === \"glow\" ?")
# (l2) the ash pines' needle batch casts shadows through its own cut-out atlas
rep('if (isL) m.customDepthMaterial = thM("nnDFd"', 'if (bin === "needle") m.customDepthMaterial = thM("pyNeedleD", () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pyNeedleM().map, alphaTest: 0.42 })); else if (isL) m.customDepthMaterial = thM("nnDFd"')
rep('const m = add(g, mat, [0, 0, 0], [0, 0, 0], bin === "lit" || bin === "wood" || bin === "metal" ? null : "nocol"); m.userData.noLift = true; m.castShadow = bin !== "glow" && bin !== "deco" && bin !== "chrome";',
    'const m = add(g, mat, [0, 0, 0], [0, 0, 0], PYSOLID[bin] || bin === "wood" || bin === "metal" ? null : "nocol"); m.userData.noLift = true; m.castShadow = bin !== "glow" && bin !== "deco" && bin !== "chrome" && bin !== "floor";')

out = "ASSETS.fn.pmap=function(THREE,H){\n// Pyros (planet 07): generated by tools/pyros3d/build.py from the Neonis map kit in world.js; edit the pieces in tools/pyros3d, not this file\n" + body + "\n};\n"
open(OUT, "w", encoding="utf8").write(out)
print("wrote", OUT, len(out), "bytes")
