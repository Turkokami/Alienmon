// ================= PYROS KIT: basalt crags, ash and cinder, fire-hardy plants, the mining town's iron and brass; nearly everything goes into a handful of merged batches =================
// extra batch bins: basalt blocks and carved basalt (solid), ember fronds (no collision), charred bark (solid), lava rock (solid), obsidian glass (solid), steam (no collision)
// the Bit by Bit add-on (sporeholm3d/pydrill.js) builds its drill bits with the same three.js the map uses
if (typeof window !== "undefined") window.PYTHREE = THREE;
NND.basalt = []; NND.carve = []; NND.fern = []; NND.bark = []; NND.rocky = []; NND.glass = []; NND.steam = []; NND.ash = [];
const PYBIN = { basalt: () => pyTri("pyBBasalt", "basalt", 0.25, { vc: true, r: 0.9 }), carve: () => pyTri("pyBCarve", "carve", 0.25, { vc: true, r: 0.85, m: 0.08 }), fern: () => pyTri("pyBLeaf", "fern", 0.85, { vc: true, r: 0.78, side: THREE.DoubleSide }),
  bark: () => pyTri("pyBBark", "bark", 0.7, { vc: true, r: 0.95 }), rocky: () => pyTri("pyBRock", "basalt", 0.4, { vc: true, r: 0.95 }), ash: () => pyTri("pyBAsh", "plaster", 0.35, { vc: true, r: 0.97 }),
  glass: () => thM("pyBGlass", () => std({ color: "#ffffff", vertexColors: true, roughness: 0.08, metalness: 0.55 })),
  steam: () => thM("pyBSteam", () => std({ color: "#ffffff", vertexColors: true, roughness: 1, transparent: true, opacity: 0.32, depthWrite: false })) };
const PYSOLID = { lit: 1, basalt: 1, carve: 1, bark: 1, rocky: 1, glass: 1, ash: 1 };
// smooth shading for a non-indexed mesh: average the face normals of every corner that shares a position
const pySmoothN = (g) => { g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, acc = new Map(), key = (i) => Math.round(P.getX(i) * 1e4) + "," + Math.round(P.getY(i) * 1e4) + "," + Math.round(P.getZ(i) * 1e4);
  for (let i = 0; i < P.count; i++) { const k = key(i); const a = acc.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k, a); }
  for (let i = 0; i < P.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } N.needsUpdate = true; return g; };
// extra shapes for the batches
{ const blob = (det, amp, seed, flat = 0.55) => { const g = new THREE.IcosahedronGeometry(0.5, det), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const k = 1 + amp * (Math.sin(v.x * 5.1 + seed) * Math.sin(v.y * 4.3 + seed * 2) * Math.sin(v.z * 4.7 + seed * 3) + 0.5 * Math.sin(v.x * 11 + v.z * 9 + seed)); P.setXYZ(i, v.x * 0.5 * k, v.y * 0.5 * k * (v.y < 0 ? flat : 1), v.z * 0.5 * k); N.setXYZ(i, v.x, v.y, v.z); }
    return g.index ? g.toNonIndexed() : g; };
  NNGEO.ico0 = (() => { const g = new THREE.IcosahedronGeometry(0.5, 0); return g.index ? g.toNonIndexed() : g; })(); NNGEO.limbL = new THREE.CylinderGeometry(0.32, 0.5, 1, 5, 1, true).toNonIndexed(); NNGEO.blob = blob(1, 0.22, 1.3); NNGEO.blobL = blob(0, 0.16, 2.2);
  NNGEO.rock = pySmoothN(blob(2, 0.24, 2.7)); NNGEO.lrock = (() => { const g = blob(1, 0.42, 5.3, 0.4); g.computeVertexNormals(); return g; })(); // a jagged lava rock, faceted
  NNGEO.tcyl = new THREE.CylinderGeometry(0.34, 0.5, 1, 7, 1, true).toNonIndexed(); NNGEO.stem = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1, true).toNonIndexed(); NNGEO.cyl8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).toNonIndexed();
  NNGEO.hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).toNonIndexed(); NNGEO.hexT = new THREE.CylinderGeometry(0.42, 0.5, 1, 6).toNonIndexed(); // basalt columns
  NNGEO.dome = new THREE.SphereGeometry(0.5, 10, 5, 0, TAU, 0, Math.PI / 2).toNonIndexed(); NNGEO.pyr = new THREE.ConeGeometry(0.71, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); NNGEO.spike = new THREE.ConeGeometry(0.5, 1, 5, 1).toNonIndexed();
  NNGEO.shard = (() => { const g = new THREE.OctahedronGeometry(0.5, 0); g.scale(0.55, 1.6, 0.4); return g.index ? g.toNonIndexed() : g; })(); // obsidian
  NNGEO.torus = new THREE.TorusGeometry(0.42, 0.08, 6, 20).toNonIndexed(); NNGEO.gear = (() => { const sh = new THREE.Shape(), n = 12; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, r = i % 2 ? 0.5 : 0.42; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const hole = new THREE.Path(); hole.absarc(0, 0, 0.16, 0, TAU, true); sh.holes.push(hole); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); g.translate(0, 0, -0.06); return g.index ? g.toNonIndexed() : g; })();
  { const g = new THREE.PlaneGeometry(1, 1, 6, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, w = P.getY(i); P.setXYZ(i, u, -0.45 * u * u + Math.abs(w) * 0.12, w * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - u * 0.25)); } g.computeVertexNormals(); NNGEO.frond = g.toNonIndexed(); }
  { const g = new THREE.PlaneGeometry(1, 1, 4, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, w = P.getY(i); P.setXYZ(i, u, 0.35 * u - 0.4 * u * u, w * (1 - u) * 0.9); } g.computeVertexNormals(); NNGEO.blade = g.toNonIndexed(); } // a stiff tapering blade (flame grass, succulents)
}
// Pyros accents: ember orange, brass, lava red, sulfur yellow, steam white
const PYC = { ember: "#ff8a2a", brass: "#d8a24a", lava: "#ff4a1a", sulfur: "#f0d84a", hot: "#ffd27a", steam: "#f4f0ec" };
const pyh = (x, z, s) => nh(x * 1.37 + 0.3, z * 1.91 + 0.7, s);
const pyQ = (O, k) => nnXR(Math.floor(O.x * 61 + k * 7) * 109 + Math.floor(O.z * 89) + k);
const BAS = ["#ffffff", "#ece4e0", "#dcd4d0", "#f4ebe4", "#e4dcd8"];
const bas = (O, k) => BAS[Math.floor(pyh(O.x, O.z, 300 + k) * BAS.length)];
// ---- plants: everything here grows in ash and heat: ember-leaf, charred bark, glowing tips ----
const PYLEAF = [["#a8442a", "#c85a30", "#8a3422", "#e07a3a"], ["#8a4a26", "#b0622e", "#704020", "#d08a40"], ["#7a5a30", "#9a7038", "#5e4826", "#c09a50"], ["#b8382a", "#d8502e", "#902a22", "#ff7a3a"], ["#6a5a3a", "#88723e", "#544830", "#a8904a"]];
const pyLeafC = (q) => PYLEAF[Math.floor(q() * PYLEAF.length)];
// a tuft of ember leaves (on rock ledges, in pots)
const pyTuft = (O, x, y, z, r) => { const q = pyQ(O, 11 + Math.floor((x + z) * 7)), cols = pyLeafC(q); nnXClump(O, q, x, y, z, r * 1.2, cols, [x, y - r * 0.3, z], r * 1.6, 4); };
// the fireoak: a squat black trunk that forks low, twisting limbs, flat crowns of ember-red leaf, a few leaves still glowing at the tips
const pyFireOak = (O, s = 1) => { const q = pyQ(O, 1), cols = pyLeafC(q), S = 2.2 * s, bark = ["#3a302c", "#2e2624", "#463a34"][Math.floor(q() * 3)], bark2 = nnXHex(bark, 0.04);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + q() * 0.8, L = (0.45 + q() * 0.25) * S; nnXBeam("bark", O, [0, 0.45 * S, 0], [Math.cos(a) * L, -0.02, Math.sin(a) * L], 0.09 * S, bark, "limbL"); }
  const H = (1.5 + q() * 0.6) * S, fork = [Math.cos(q() * TAU) * 0.12 * S, H, Math.sin(q() * TAU) * 0.12 * S]; nnXBeam("bark", O, [0, -0.05, 0], fork, 0.17 * S, bark, "limb");
  const crad = 1.5 * S, cen = [fork[0], H + 0.9 * S, fork[2]], nl = 4 + Math.floor(q() * 2);
  for (let k = 0; k < nl; k++) { const a = (k / nl) * TAU + q() * 0.7, L = (0.9 + q() * 0.5) * S, up = 0.35 + q() * 0.3, end = [fork[0] + Math.cos(a) * L, H + up * L, fork[2] + Math.sin(a) * L], mid = [(fork[0] + end[0]) / 2 + (q() - 0.5) * 0.3 * S, (H + end[1]) / 2 + 0.2 * S, (fork[2] + end[2]) / 2];
    nnXBeam("bark", O, fork, mid, 0.09 * S, bark2, "limbL"); nnXBeam("bark", O, mid, end, 0.06 * S, bark2, "limbL"); nnXClump(O, q, end[0], end[1] + 0.15 * S, end[2], 0.62 * S, cols, cen, crad, 9);
    nnXClump(O, q, mid[0], mid[1] + 0.25 * S, mid[2], 0.45 * S, cols, cen, crad, 4); if (q() < 0.5) nnSp("glow", O, end[0], end[1] + 0.5 * S, end[2], 0.07, q() < 0.5 ? PYC.ember : PYC.hot, "ico0"); }
  nnXClump(O, q, cen[0], cen[1], cen[2], 0.75 * S, cols, cen, crad, 10); };
// the ash pine: a tall thin conifer of drooping tiers in dark olive and rust
const pyAshPine = (O, s = 1) => { const q = pyQ(O, 2), H = (5 + q() * 2.5) * s, c0 = ["#5a5a34", "#6a5a30", "#4e4a2e", "#7a5a2e"][Math.floor(q() * 4)]; nnXBeam("bark", O, [0, -0.05, 0], [0, H, 0], 0.16 * s, "#3a302a", "limb");
  const n = 6; for (let i = 0; i < n; i++) { const t = i / n, y = 1.0 * s + t * (H - 1.4 * s), r = (1.5 - t * 1.1) * s; nnP("fern", O, "cone", 0, y + 0.55 * s, 0, r * 2, 1.3 * s, r * 2, nnXHex(c0, (q() - 0.5) * 0.06 + t * 0.04), 0, q() * 3, 0); }
  nnP("fern", O, "cone", 0, H + 0.2 * s, 0, 0.5 * s, 1.0 * s, 0.5 * s, c0); if (q() < 0.4) for (let k = 0; k < 3; k++) nnSp("glow", O, Math.cos(k * 2.1) * 0.6 * s, 2 * s + k * s, Math.sin(k * 2.1) * 0.6 * s, 0.05, PYC.ember, "ico0"); };
// the cinder shrub: a low round bush of ember leaves, a few glowing berries
const pyEmberBush = (O, s = 1) => { const q = pyQ(O, 3), cols = pyLeafC(q), r = 0.85 * s, cen = [0, r * 0.35, 0];
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + q() * 0.6, rr = r * (0.3 + q() * 0.4); nnXClump(O, q, Math.cos(a) * rr, r * (0.2 + q() * 0.4), Math.sin(a) * rr, r * 0.6, cols, cen, r * 1.1, 3); }
  nnXClump(O, q, 0, r * 0.65, 0, r * 0.6, cols, cen, r * 1.1, 3);
  if (pyh(O.x, O.z, 28) < 0.45) for (let i = 0; i < 5; i++) nnSp("glow", O, (pyh(O.x, O.z, 130 + i) - 0.5) * 1.2 * s, (0.4 + pyh(O.x, O.z, 134 + i) * 0.6) * s, (pyh(O.x, O.z, 138 + i) - 0.5) * 1.2 * s, 0.06, ["#ff6a2a", "#ffb03a", "#ff3a1a", "#ffd27a"][Math.floor(pyh(O.x, O.z, 29) * 4)], "ico0"); };
// fire fern: low arching fronds in red and copper
const pyFireFern = (O, s = 1) => { const n = 4 + Math.floor(pyh(O.x, O.z, 21) * 3); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + pyh(O.x, O.z, 22) * 3, L = (0.8 + pyh(O.x, O.z, 90 + i) * 0.6) * s; nnP("fern", O, "frond", 0, 0.02, 0, L, L * 1.2, 0.32 * s, i % 2 ? "#ffd0b0" : "#ffb890", 0, a, 0.75 + pyh(O.x, O.z, 100 + i) * 0.35); } };
// flame grass: stiff blades that fade from rust at the root to a glowing tip
const pyFlameGrass = (O, s = 1) => { const n = 7 + Math.floor(pyh(O.x, O.z, 23) * 5); for (let i = 0; i < n; i++) { const a = pyh(O.x, O.z, 140 + i) * TAU, L = (0.5 + pyh(O.x, O.z, 150 + i) * 0.6) * s; nnP("fern", O, "blade", Math.cos(a) * 0.08, 0.02, Math.sin(a) * 0.08, L, L * 1.6, 0.12 * s, i % 3 ? "#ffc090" : "#ffe0a0", 0, a, 1.1 + pyh(O.x, O.z, 160 + i) * 0.3); }
  for (let i = 0; i < 3; i++) { const a = pyh(O.x, O.z, 170 + i) * TAU, r = 0.2 + pyh(O.x, O.z, 175 + i) * 0.2; nnSp("glow", O, Math.cos(a) * r, (0.55 + pyh(O.x, O.z, 180 + i) * 0.3) * s, Math.sin(a) * r, 0.035, PYC.ember, "ico0"); } };
// flamecap: a fat succulent rosette, thick blades, a lit bud in the middle
const pyFlamecap = (O, s = 1) => { const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + pyh(O.x, O.z, 24), L = (0.55 + pyh(O.x, O.z, 190 + i) * 0.2) * s; nnP("fern", O, "blade", 0, 0.02, 0, L, L * 1.1, 0.32 * s, i % 2 ? "#e8c8a0" : "#f0b080", 0, a, 0.55); }
  nnP("lit", O, "spike", 0, 0.22 * s, 0, 0.16 * s, 0.4 * s, 0.16 * s, "#6a3a2a"); nnSp("glow", O, 0, 0.44 * s, 0, 0.09 * s, PYC.ember, "ico0"); };
// rockroot: the staple crop: a squat dark tuber half out of the soil with a tuft of stubby red leaves
const pyRockroot = (O, s = 1) => { nnP("rocky", O, "blob", 0, 0.12 * s, 0, 0.42 * s, 0.34 * s, 0.42 * s, "#a89a90"); for (let i = 0; i < 4; i++) nnP("fern", O, "blade", 0, 0.25 * s, 0, 0.32 * s, 0.4 * s, 0.14 * s, "#ff9a7a", 0, (i / 4) * TAU + pyh(O.x, O.z, 26), 1.2); };
// sulfur crystals: a crust of yellow crystals round a vent mouth, faintly lit
const pySulfur = (O, s = 1) => { for (let i = 0; i < 6; i++) { const a = pyh(O.x, O.z, 40 + i) * TAU, r = (0.1 + pyh(O.x, O.z, 46 + i) * 0.45) * s, h = (0.25 + pyh(O.x, O.z, 52 + i) * 0.45) * s; nnP("glow", O, "shard", Math.cos(a) * r, h * 0.45, Math.sin(a) * r, h * 0.6, h, h * 0.6, ["#f0d84a", "#e8c83a", "#fff08a"][i % 3], (pyh(O.x, O.z, 58 + i) - 0.5) * 0.7, a, (pyh(O.x, O.z, 64 + i) - 0.5) * 0.7); }
  nnP("ash", O, "blob", 0, 0.04, 0, 1.3 * s, 0.18, 1.3 * s, "#d8d0a0"); };
// a steam vent: a ring of crusted rock, puffs of steam stacked above it (they read as a plume from any side)
const pySteam = (O, h = 3.2, s = 1) => { for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; nnP("rocky", O, "lrock", Math.cos(a) * 0.55 * s, 0.03, Math.sin(a) * 0.55 * s, 0.5 * s, 0.32 * s, 0.4 * s, "#c8bcb4", 0, a, 0); }
  nnP("glow", O, "cyl", 0, 0.03, 0, 0.6 * s, 0.04, 0.6 * s, "#ffb050"); for (let k = 0; k < 5; k++) { const t = k / 5, r = (0.35 + t * 0.9) * s, y = 0.4 + t * h; nnSp("steam", O, (pyh(O.x, O.z, 70 + k) - 0.5) * t * 1.2, y, (pyh(O.x, O.z, 75 + k) - 0.5) * t * 1.2, r, "#f4f0ec", "ico"); } };
// obsidian shards: glossy black glass standing out of the ash
const pyObsidian = (O, s = 1) => { const n = 3 + Math.floor(pyh(O.x, O.z, 31) * 3); for (let i = 0; i < n; i++) { const a = pyh(O.x, O.z, 80 + i) * TAU, r = i ? (0.3 + pyh(O.x, O.z, 85 + i) * 0.5) * s : 0, h = (i ? 0.7 + pyh(O.x, O.z, 90 + i) * 0.9 : 1.6 + pyh(O.x, O.z, 95) * 0.8) * s;
    nnP("glass", O, "shard", Math.cos(a) * r, h * 0.42, Math.sin(a) * r, h * 0.5, h, h * 0.5, ["#2a2630", "#1e1a24", "#3a3044"][i % 3], (pyh(O.x, O.z, 100 + i) - 0.5) * 0.5, a, (pyh(O.x, O.z, 105 + i) - 0.5) * 0.5); }
  if (pyh(O.x, O.z, 33) < 0.4) nnP("glow", O, "box", 0.1 * s, 0.9 * s, 0.12 * s, 0.03, 0.9 * s, 0.03, "#b06aff"); };
// basalt columns: a cluster of hexagonal columns of different heights, the tallest at the back
const pyColumns = (O, s = 1, hMax = 4) => { const n = 5 + Math.floor(pyh(O.x, O.z, 34) * 5); for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 1.6 + pyh(O.x, O.z, 110 + i), r = i ? (0.55 + (i % 3) * 0.45) * s : 0, h = Math.max(0.4, hMax * s * (1 - r / (2.2 * s)) * (0.6 + pyh(O.x, O.z, 115 + i) * 0.5));
    nnP("basalt", O, "hex", Math.cos(a) * r, h / 2, Math.sin(a) * r, 0.86 * s, h, 0.86 * s, bas(O, i), 0, pyh(O.x, O.z, 120 + i), 0); if (h > 1.2 && pyh(O.x, O.z, 125 + i) < 0.25) nnP("ash", O, "hex", Math.cos(a) * r, h + 0.03, Math.sin(a) * r, 0.82 * s, 0.06, 0.82 * s, "#d8d0c8"); } };
// a lava rock: dark faceted boulder, sometimes a crack still glowing
const pyRock = (O, s = 1, col) => { nnP("rocky", O, pyh(O.x, O.z, 36) < 0.5 ? "lrock" : "rock", 0, (pyh(O.x, O.z, 36) < 0.5 ? 0.12 : 0.22) * s, 0, 1.3 * s, 0.9 * s, 1.1 * s, col || ["#ffffff", "#e0d8d4", "#c8c0bc", "#f0e8e0"][Math.floor(pyh(O.x, O.z, 37) * 4)], 0, pyh(O.x, O.z, 38) * 6, 0);
  if (s > 0.9 && pyh(O.x, O.z, 39) < 0.3) nnP("glow", O, "box", 0, 0.5 * s, 0.3 * s, 0.9 * s, 0.04, 0.04, PYC.lava, 0.3, pyh(O.x, O.z, 38) * 6, 0.2); };
// a cinder heap: loose black cinders
const pyCinders = (O, s = 1) => { for (let i = 0; i < 6; i++) { const a = pyh(O.x, O.z, 200 + i) * TAU, r = pyh(O.x, O.z, 206 + i) * 0.5 * s; nnP("rocky", O, "blobL", Math.cos(a) * r, 0.03, Math.sin(a) * r, 0.28 * s, 0.18 * s, 0.24 * s, "#9a908a", 0, a, 0); } };
const pyEmber = (O, y) => nnSp("glow", O, 0, y, 0, 0.04, ["#ff9a3a", "#ffd27a", "#ff6a2a"][Math.floor(nh(O.x, O.z, 61) * 3)], "ico0");

// ---- the crag: black basalt walls that close every area in (the "x" tiles); a rough block, a spire, a ledge of columns ----
const pyCragBlock = (O, h, s = 1) => { const q = pyQ(O, 5), w = (1.3 + q() * 0.6) * s; nnP("basalt", O, "lrock", 0, h * 0.2, 0, w * 1.4, h * 1.5, w * 1.25, bas(O, 3), 0, q() * 6, 0); if (q() < 0.35) nnP("ash", O, "blob", 0, h * 0.84, 0, w * 1.1, 0.2, w * 0.9, "#cfc6be"); };
const pySpire = (O, h, s = 1) => { const q = pyQ(O, 6), n = 3; let y = 0, w = (1.4 + q() * 0.5) * s; for (let i = 0; i < n; i++) { const hh = h / n * (1.1 - i * 0.1); nnP("basalt", O, "lrock", (q() - 0.5) * 0.3, y + hh * 0.2, (q() - 0.5) * 0.3, w * 1.4, hh * 1.4, w * 1.3, bas(O, 10 + i), 0, q() * 6, 0); y += hh * 0.78; w *= 0.7; }
  nnP("basalt", O, "spike", 0, y + 0.5 * s, 0, w * 1.1, 1.4 * s, w, bas(O, 14)); if (q() < 0.3) nnP("glow", O, "box", 0.2, h * 0.3, 0.55 * s, 0.05, h * 0.4, 0.04, PYC.lava, 0.1, 0, 0.15); };

// ---- town props ----
const pyLamp = (O, h = 3.4) => { nnCy("metal", O, 0, 0, 0, 0.26, 0.25, "#3a3634", "hex"); nnCy("metal", O, 0, 0.25, 0, 0.07, h - 0.25, "#4a4442"); nnBx("metal", O, 0.3, h - 0.12, 0, 0.7, 0.06, 0.06, "#4a4442");
  nnP("lit", O, "pyr", 0.6, h - 0.06, 0, 0.42, 0.22, 0.42, "#c8963e"); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnBx("metal", O, 0.6 + a * 0.14, h - 0.66, b * 0.14, 0.025, 0.5, 0.025, "#2a2624"); nnSp("glow", O, 0.6, h - 0.42, 0, 0.16, PYC.hot); nnCy("lit", O, 0.6, h - 0.72, 0, 0.17, 0.06, "#c8963e"); };
const pyFireBowl = (O) => { nnCy("basalt", O, 0, 0, 0, 0.42, 0.7, bas(O, 1), "hex"); nnP("lit", O, "dome", 0, 0.98, 0, 1.2, 0.32, 1.2, "#5a4a42", Math.PI, 0, 0); nnCy("lit", O, 0, 0.7, 0, 0.12, 0.12, "#3a3230"); nnCy("lit", O, 0, 0.94, 0, 0.62, 0.05, "#c8963e");
  nnP("glow", O, "cone", 0, 1.3, 0, 0.7, 0.7, 0.7, "#ff8a2a"); nnP("glow", O, "cone", 0.1, 1.42, 0.05, 0.36, 0.6, 0.36, "#ffd27a"); for (let i = 0; i < 4; i++) pyEmber({ x: O.x + Math.cos(i * 1.7) * 0.3, z: O.z + Math.sin(i * 1.7) * 0.3 }, 1.9 + i * 0.35); };
// a lava warning post: a black and orange striped post with a triangle plate
const pyWarnPost = (O) => { for (let k = 0; k < 5; k++) nnBx("lit", O, 0, k * 0.3, 0, 0.14, 0.3, 0.14, k % 2 ? "#1e1a1a" : "#e86a1a"); nnP("lit", O, "box", 0, 1.75, 0.08, 0.6, 0.55, 0.04, "#e8b82a", 0, 0, 0); nnP("lit", O, "box", 0, 1.72, 0.105, 0.08, 0.28, 0.02, "#1a1414"); nnP("lit", O, "box", 0, 1.54, 0.105, 0.08, 0.06, 0.02, "#1a1414"); };
// a heat gauge on a post: a brass dial, the needle near the red
const pyGauge = (O) => { nnCy("metal", O, 0, 0, 0, 0.06, 1.3, "#4a4442"); nnP("lit", O, "cyl", 0, 1.45, 0, 0.5, 0.1, 0.5, "#c8963e", Math.PI / 2, 0, 0); nnP("glow", O, "cyl", 0, 1.45, 0.055, 0.4, 0.02, 0.4, "#fff0d0", Math.PI / 2, 0, 0); nnP("deco", O, "box", 0.05, 1.5, 0.07, 0.02, 0.18, 0.01, "#c82a1a", 0, 0, -0.6); nnP("deco", O, "box", 0.12, 1.55, 0.068, 0.14, 0.04, 0.01, "#e84a2a", 0, 0, 0.6); };
// a signpost: a timber post with arrow boards pointing different ways
const pySignpost = (O, n = 3) => { nnBx("wood", O, 0, 0, 0, 0.14, 2.5, 0.14, "#5a4436"); for (let i = 0; i < n; i++) { const a = pyh(O.x, O.z, 210 + i) * TAU, y = 2.1 - i * 0.42; nnP("wood", O, "box", Math.cos(a) * 0.45, y, -Math.sin(a) * 0.45, 0.9, 0.24, 0.05, "#7a5a40", 0, a, 0); nnP("lit", O, "box", Math.cos(a) * 0.45, y, -Math.sin(a) * 0.45, 0.6, 0.04, 0.06, "#c8963e", 0, a, 0); } nnP("lit", O, "pyr", 0, 2.6, 0, 0.24, 0.16, 0.24, "#c8963e"); };
// a notice board under a little slate roof
const pyNotice = (O) => { for (const s of [-1, 1]) nnBx("wood", O, s * 0.8, 0, 0, 0.12, 2.3, 0.12, "#4a3a30"); nnBx("wood", O, 0, 0.9, 0.02, 1.7, 1.1, 0.08, "#6a5242"); for (let i = 0; i < 5; i++) nnBx("deco", O, -0.55 + (i % 3) * 0.55, 1.25 - Math.floor(i / 3) * 0.48, 0.07, 0.4, 0.34, 0.01, ["#e8dcc0", "#f0e4d0", "#d8c8a8"][i % 3], (pyh(O.x, O.z, 220 + i) - 0.5) * 0.2);
  nnP("lit", O, "box", 0, 2.35, 0, 2.0, 0.08, 0.5, "#3a3434", 0.2, 0, 0); };
// mine rails: two iron rails on timber sleepers between two points (lying on the ground)
const pyRails = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), O = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: Math.atan2(-(z1 - z0), x1 - x0) };
  for (let u = -L / 2 + 0.3; u < L / 2; u += 0.7) nnBx("deco", O, u, 0.0, 0, 0.22, 0.07, 1.6, "#4a3a2e"); for (const s of [-0.55, 0.55]) nnBx("deco", O, 0, 0.07, s, L, 0.07, 0.07, "#7a706a"); };
// a mine cart: a riveted iron tub on four wheels, sometimes heaped with ore
const pyCart = (O, ore = true) => { nnP("metal", O, "box", 0, 0.75, 0, 1.4, 0.7, 0.95, "#5a524e"); nnBx("metal", O, 0, 1.08, 0, 1.5, 0.06, 1.05, "#7a4a32"); for (const s of [-1, 1]) { nnBx("metal", O, s * 0.72, 0.42, 0, 0.04, 0.72, 0.98, "#3a3432"); for (const t of [-1, 1]) nnP("metal", O, "cyl", s * 0.45, 0.24, t * 0.52, 0.42, 0.08, 0.42, "#2a2624", Math.PI / 2, 0, 0); }
  if (ore) { nnP("rocky", O, "blob", 0, 1.12, 0, 1.2, 0.5, 0.8, "#b0a8a4"); for (let i = 0; i < 4; i++) nnSp("glow", O, -0.4 + i * 0.27, 1.3, (i % 2 - 0.5) * 0.3, 0.06, i % 2 ? PYC.ember : PYC.brass, "ico0"); } };
const pyCrates = (O, n = 4) => { for (let i = 0; i < n; i++) { const s = 0.5 + pyh(O.x, O.z, 400 + i) * 0.3, a = i * 1.7, r = i ? 0.7 : 0; nnBx("wood", O, Math.cos(a) * r, i === n - 1 && n > 2 ? 0.55 : 0, Math.sin(a) * r, s, s, s, ["#7a5a40", "#6a4a34", "#8a6a4a"][i % 3], pyh(O.x, O.z, 410 + i)); } };
const pyBarrel = (O) => { nnCy("wood", O, 0, 0, 0, 0.32, 0.9, "#6a4a34", "cyl8"); for (const y of [0.15, 0.75]) nnCy("metal", O, 0, y, 0, 0.335, 0.06, "#3a3432", "cyl8"); };
// a heap of ore: grey rock with brass-bright and ember-bright nuggets in it
const pyOre = (O, s = 1) => { nnP("rocky", O, "blob", 0, 0.2 * s, 0, 2.2 * s, 0.9 * s, 1.8 * s, "#b8b0aa"); for (let i = 0; i < 7; i++) { const a = pyh(O.x, O.z, 230 + i) * TAU, r = pyh(O.x, O.z, 237 + i) * 0.8 * s; nnP(i % 3 ? "lit" : "glow", O, "ico0", Math.cos(a) * r, 0.4 * s + (0.8 * s - r) * 0.3, Math.sin(a) * r, 0.2, 0.18, 0.2, i % 3 ? "#c8963e" : PYC.ember, a, a, 0); } };
const pyCoal = (O, s = 1) => { nnP("rocky", O, "blob", 0, 0.15 * s, 0, 1.8 * s, 0.7 * s, 1.5 * s, "#5a5452"); pyCinders(O, s); };
// a rack of picks and shovels
const pyPickRack = (O) => { nnBx("wood", O, 0, 1.1, 0, 1.6, 0.08, 0.08, "#5a4436"); for (const s of [-0.75, 0.75]) nnBx("wood", O, s, 0, 0, 0.08, 1.4, 0.08, "#5a4436"); for (let i = 0; i < 4; i++) { const x = -0.5 + i * 0.33; nnBx("wood", O, x, 0.1, 0.06, 0.04, 1.3, 0.04, "#7a5a40", 0, 0.08);
  if (i % 2) nnBx("metal", O, x, 1.32, 0.08, 0.5, 0.06, 0.04, "#6a6260", 0, 0.08); else nnBx("metal", O, x, 0.05, 0.08, 0.24, 0.3, 0.03, "#6a6260", 0, 0.08); } };
const pyAnvil = (O) => { nnBx("wood", O, 0, 0, 0, 0.6, 0.55, 0.6, "#4a3a30"); nnBx("metal", O, 0, 0.55, 0, 0.36, 0.25, 0.3, "#3a3634"); nnBx("metal", O, 0, 0.8, 0, 0.75, 0.16, 0.32, "#4a4644"); nnP("metal", O, "spike", 0.5, 0.88, 0, 0.16, 0.36, 0.16, "#4a4644", 0, 0, -Math.PI / 2); nnBx("metal", O, -0.1, 0.96, 0.05, 0.4, 0.05, 0.05, "#6a6260", 0.5); };
// a chimney stack: basalt base, an iron flue, a puff of smoke
const pyChimney = (O, h = 6, x = 0, z = 0, y0 = 0) => { nnBx("basalt", O, x, y0, z, 1.0, 1.4, 1.0, bas(O, 2)); nnCy("metal", O, x, y0 + 1.4, z, 0.3, h - 1.4, "#4a4240", "cyl8"); for (let y = y0 + 2.4; y < y0 + h; y += 1.6) nnCy("metal", O, x, y, z, 0.34, 0.08, "#7a4a32", "cyl8");
  nnCy("lit", O, x, y0 + h - 0.1, z, 0.38, 0.2, "#2a2422", "cyl8"); nnSp("glow", O, x, y0 + h + 0.05, z, 0.2, "#ff9a3a", "ico0"); for (let k = 0; k < 3; k++) nnSp("steam", O, x + k * 0.3, y0 + h + 0.6 + k * 0.8, z + k * 0.15, 0.4 + k * 0.25, "#b8b0aa", "ico"); };
// pipes along a wall or the ground, with a brass valve wheel
const pyPipes = (O, L = 4, h = 0.6) => { for (const [dz, r, c] of [[0, 0.18, "#5a524e"], [0.45, 0.12, "#7a4a32"]]) { nnP("metal", O, "cyl8", 0, h + dz * 0.3, dz, r * 2, L, r * 2, c, 0, 0, Math.PI / 2); for (const u of [-L / 2 + 0.4, L / 2 - 0.4]) nnBx("metal", O, u, 0, dz, 0.12, h + dz * 0.3, 0.12, "#3a3432"); }
  nnP("lit", O, "torus", 0.3, h + 0.5, 0, 0.5, 0.5, 0.5, "#c8963e", 0, 0, 0); nnCy("metal", O, 0.3, h, 0, 0.05, 0.5, "#3a3432"); };
// a drill rig: an iron A-frame derrick over a bore hole, the drill string and a big bit hanging, a winch at its foot
const pyDrillRig = (O, h = 8) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnXBeam("metal", O, [a * 1.6, 0, b * 1.6], [a * 0.3, h, b * 0.3], 0.1, "#6a4a36", "cyl8"); for (let y = 1.6; y < h - 0.5; y += 1.6) { const w = 1.6 - (y / h) * 1.3; for (const s of [-1, 1]) { nnBx("metal", O, 0, y, s * w, w * 2, 0.07, 0.07, "#5a3e30"); nnBx("metal", O, s * w, y, 0, 0.07, 0.07, w * 2, "#5a3e30"); } }
  nnBx("metal", O, 0, h, 0, 1.0, 0.25, 1.0, "#3a3432"); nnP("metal", O, "cyl", 0, h + 0.4, 0, 0.8, 0.12, 0.8, "#c8963e", Math.PI / 2, 0, 0); nnCy("metal", O, 0, 1.2, 0, 0.06, h - 1.2, "#8a8280"); nnP("metal", O, "spike", 0, 0.75, 0, 0.36, 0.8, 0.36, "#c8963e", Math.PI, 0, 0);
  nnCy("lit", O, 0, 0, 0, 0.7, 0.12, "#2a2422", "cyl8"); nnCy("glow", O, 0, 0.1, 0, 0.45, 0.02, "#ff7a2a", "cyl8"); nnBx("metal", O, 1.9, 0, 0.9, 1.0, 0.8, 0.7, "#5a524e"); nnP("metal", O, "cyl8", 1.9, 0.95, 0.9, 0.6, 0.9, 0.6, "#7a4a32", Math.PI / 2, 0, 0); nnSp("glow", O, -0.3, h + 0.2, 0.52, 0.1, "#ff3a1a"); };
const pyBitPile = (O) => { for (let i = 0; i < 4; i++) nnP("metal", O, i % 2 ? "spike" : "cyl8", (i - 1.5) * 0.4, 0.18, (i % 2) * 0.2, 0.32, 1.3, 0.32, i % 2 ? "#c8963e" : "#6a6260", 0, pyh(O.x, O.z, 240 + i) * 0.4, Math.PI / 2); };
// a signal gong in a timber frame
const pyGong = (O) => { for (const s of [-1, 1]) nnBx("wood", O, s * 0.9, 0, 0, 0.16, 2.4, 0.16, "#4a3a30"); nnBx("wood", O, 0, 2.3, 0, 2.1, 0.16, 0.18, "#4a3a30"); nnP("lit", O, "cyl", 0, 1.35, 0, 1.4, 0.08, 1.4, "#c8963e", Math.PI / 2, 0, 0); nnP("glow", O, "cyl", 0, 1.35, 0.05, 0.4, 0.02, 0.4, PYC.hot, Math.PI / 2, 0, 0);
  for (const s of [-1, 1]) nnBx("deco", O, s * 0.5, 2.0, 0, 0.02, 0.3, 0.02, "#2a2422"); nnBx("wood", O, 0.95, 0, 0.35, 0.06, 1.1, 0.06, "#6a5040", 0, 0.3); };
// a heat shield: tall riveted panels on legs, glowing on the side that faces the lava
const pyHeatShield = (O, L = 4) => { for (let u = -L / 2 + 0.6; u < L / 2; u += 1.2) { nnBx("metal", O, u, 0.1, 0, 1.15, 2.2, 0.08, "#6a625e"); nnBx("metal", O, u - 0.55, 0, 0.2, 0.08, 2.3, 0.08, "#3a3432", 0, 0.4); nnBx("glow", O, u, 0.3, -0.05, 1.0, 0.04, 0.02, "#ff6a2a"); } };
const pyBench = (O) => { nnBx("basalt", O, 0, 0.36, 0, 1.8, 0.16, 0.55, bas(O, 4)); for (const s of [-0.65, 0.65]) nnBx("basalt", O, s, 0, 0, 0.32, 0.36, 0.5, bas(O, 5), 0, 0); nnBx("lit", O, 0, 0.52, 0, 1.75, 0.03, 0.5, "#7a5a40"); };
const pyAwning = (O, w = 5, d = 3, h = 2.4, col = "#c8783a") => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnCy("metal", O, a * w / 2, 0, b * d / 2, 0.06, h + (b < 0 ? 0.3 : 0), "#3a3432"); nnP("deco", O, "box", 0, h + 0.15, 0, w + 0.4, 0.04, d + 0.4, col, -0.1, 0, 0);
  nnP("deco", O, "box", 0, h - 0.05, d / 2 + 0.2, w + 0.4, 0.3, 0.03, nnXHex(col, -0.08)); };
const pyTable = (O, stuff = true) => { nnBx("wood", O, 0, 0.74, 0, 1.6, 0.06, 0.9, "#6a5040"); for (const [a, b] of [[-0.7, -0.38], [0.7, -0.38], [-0.7, 0.38], [0.7, 0.38]]) nnBx("metal", O, a, 0, b, 0.06, 0.74, 0.06, "#3a3432"); if (stuff) { nnBx("deco", O, -0.2, 0.8, 0, 0.7, 0.01, 0.5, "#e8dcb0", 0.2); nnCy("lit", O, 0.5, 0.8, -0.2, 0.08, 0.16, "#c8963e"); nnSp("glow", O, 0.5, 1.02, -0.2, 0.06, PYC.hot, "ico0"); } };
const pyForgeFire = (O) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; nnP("basalt", O, "rock", Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6, 0.35, 0.22, 0.3, bas(O, k)); } for (let k = 0; k < 3; k++) nnP("lit", O, "cyl", 0, 0.15, 0, 0.12, 0.9, 0.12, "#2a1a14", Math.PI / 2, k * 1.05, 0); nnP("glow", O, "cone", 0, 0.45, 0, 0.5, 0.7, 0.5, "#ff7a2a"); nnSp("glow", O, 0, 0.3, 0, 0.2, "#ffd090"); };
// a banner on a pole: a dark red cloth with a brass flame
const pyBanner = (O, h = 4, col = PYC.ember) => { const cloth = col === PYC.brass ? "#3a2a22" : "#7a1e14"; nnCy("metal", O, 0, 0, 0, 0.06, h, "#3a3432"); nnSp("lit", O, 0, h + 0.08, 0, 0.1, "#c8963e"); nnBx("metal", O, 0.5, h - 0.3, 0, 1.15, 0.06, 0.06, "#3a3432");
  nnBx("deco", O, 0.55, h - 1.75, 0, 0.9, 1.4, 0.03, cloth); nnP("deco", O, "pyr", 0.55, h - 2.0, 0, 0.9, 0.5, 0.03, cloth, Math.PI, 0, 0);
  for (const z of [0.025, -0.025]) { nnP("glow", O, "spike", 0.55, h - 1.05, z, 0.32, 0.55, 0.01, col); nnP("glow", O, "spike", 0.55, h - 1.1, z * 1.2, 0.16, 0.3, 0.01, PYC.hot); } nnBx("glow", O, 0.55, h - 0.5, 0.02, 0.9, 0.05, 0.03, col); };
// a hot spring pool: a ring of stone round a pool of steaming turquoise water (stands on lot or crag tiles, never on a path)
const pyPool = (x, z, r = 2.2, ry = 0) => { const O = { x, z, ry }, n = Math.max(8, Math.round(r * 5)); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; nnP("basalt", O, "lrock", Math.cos(a) * r, 0.1, Math.sin(a) * r, 1.0, 0.6, 0.8, bas(O, k), 0, a, 0); }
  const G = grp(x, 0, z, ry), m = add(new THREE.CircleGeometry(r * 0.98, 28), thM("pyPoolW", () => std({ color: "#5ad8d0", emissive: "#1a6a6a", emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 })), [0, 0.32, 0], [-Math.PI / 2, 0, 0], "nocol", G); m.castShadow = false; m.userData.pool = 1;
  for (let k = 0; k < 4; k++) nnSp("steam", O, (pyh(x, z, 250 + k) - 0.5) * r, 0.9 + k * 0.7, (pyh(x, z, 255 + k) - 0.5) * r, 0.5 + k * 0.25, "#f4f0ec", "ico"); return G; };
// a quest spot: a basalt marker with a floating gold diamond over it
const pyQuest = (x, z, id, label, ry = 0) => { NNQ.push({ id, label, x, z }); const O = { x, z, ry }; nnBx("basalt", O, 0, 0, 0, 1.2, 0.3, 0.8, bas(O, 13)); nnBx("carve", O, 0, 0.3, 0, 0.8, 1.5, 0.34, bas(O, 14)); nnP("basalt", O, "pyr", 0, 2.0, 0, 0.85, 0.4, 0.38, bas(O, 15));
  nnP("glow", O, "spike", 0, 1.3, 0.18, 0.3, 0.5, 0.02, PYC.ember); nnP("glow", O, "sph", 0, 3.0, 0, 0.45, 0.6, 0.45, "#ffe23a"); nnP("glow", O, "ring", 0, 0.06, 0, 1.0, 1, 1.0, "#ffe23a"); };
// a sign over a walk-in door: a riveted iron board with a brass emblem and two caged lamps
const pySign = (key, x0, y0, w, d) => { const S2 = SHACK[key]; if (!S2) return; const ST = FXSTY[S2.st] || {}, hd = Math.min(d / 2 - 0.15, 3.2), cx = x0 + w / 2, cz = y0 + d / 2 - 0.35, O = { abs: true, x: cx, y: GHT(cx, cz), z: cz };
  nnBx("metal", O, 0, 2.62, hd + 0.33, 1.7, 0.5, 0.08, "#4a4240"); nnBx("lit", O, 0, 2.62, hd + 0.375, 1.5, 0.04, 0.02, "#c8963e"); nnBx("lit", O, 0, 3.08, hd + 0.375, 1.5, 0.04, 0.02, "#c8963e");
  const em = ST.clinic ? "#5ad8d0" : ST.store ? PYC.brass : PYC.ember; nnP("glow", O, "spike", 0, 2.88, hd + 0.39, 0.22, 0.34, 0.02, em);
  for (const s of [-1, 1]) { nnBx("metal", O, s * 1.25, 2.2, hd + 0.45, 0.05, 0.05, 0.4, "#2a2422"); nnBx("glow", O, s * 1.25, 1.88, hd + 0.62, 0.16, 0.24, 0.16, PYC.hot); } };
Object.assign(TGK, {
  cinder: { lo: "#3a1a10", hi: "#ff9a4a", seed: "#ffd27a", mons: ["lo_ashpup", "lo_kindlefly", "lo_charsprout", "lo_cindermole"] },
  ashfield: { lo: "#3a3430", hi: "#c8a890", seed: "#ffb070", mons: ["lo_cindermole", "lo_ashpup", "lo_pebblet", "lo_smeltpup"] },
  sulfur: { lo: "#4a4a1a", hi: "#f0e070", seed: "#fff4a0", mons: ["lo_fizzle", "lo_kindlefly", "lo_magnub", "lo_drippit"] },
  minegrass: { lo: "#2e2a26", hi: "#a8907a", seed: "#e8c890", mons: ["lo_pebblet", "lo_drillit", "lo_bouldron", "lo_anvilox"] },
  glassweed: { lo: "#1e1a2a", hi: "#a07ad8", seed: "#e8c8ff", mons: ["lo_kilnback", "lo_gleamgrub", "lo_magnub", "lo_pebblet"] },
  forge: { lo: "#3a2418", hi: "#e8a060", seed: "#ffe0a0", mons: ["lo_smeltpup", "lo_kilnback", "lo_anvilox", "lo_cogglet"] },
  steam: { lo: "#2a3a3a", hi: "#c8e0d8", seed: "#f4fff8", mons: ["lo_drippit", "lo_fizzle", "lo_hoistant", "lo_kindlefly"] } });
// ---- big pieces ----
// a Pyros ship on the Iron Landing Pad: a riveted brass and iron hull, ember-orange bands, glowing engines, a smoked canopy
const pyShip = (x, z, ry = 0, s = 1) => { const G = grp(x, 0, z, ry), hull = thM("pyShipHull", () => std({ color: "#8a7a6e", roughness: 0.45, metalness: 0.55 })), brass = thM("pyShipBrass", () => std({ color: "#c8963e", roughness: 0.35, metalness: 0.8 })),
    band = thM("pyShipBand", () => std({ color: "#ff7a2a", emissive: "#c84a10", emissiveIntensity: 0.8, roughness: 0.3 })), glow = thM("pyShipGlow", () => new THREE.MeshBasicMaterial({ color: "#ffb060" })),
    glass = thM("pyShipGlass", () => std({ color: "#ffb890", roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.6 }));
  const b = add(new THREE.CapsuleGeometry(1.25 * s, 6.5 * s, 8, 20), hull, [0, 2.1 * s, 0], [0, 0, Math.PI / 2], null, G); b.scale.set(1, 1, 0.85);
  for (const u of [-1.6, 0.4, 2.2]) add(new THREE.TorusGeometry(1.24 * s, 0.07 * s, 6, 28), u === 0.4 ? band : brass, [u * s, 2.1 * s, 0], [0, Math.PI / 2, 0], "nocol", G);
  add(new THREE.SphereGeometry(1.0 * s, 16, 10, 0, TAU, 0, Math.PI / 2), glass, [3.6 * s, 2.6 * s, 0], [0, 0, -0.5], "nocol", G);
  for (const sd of [-1, 1]) { add(new THREE.BoxGeometry(3.4 * s, 0.18 * s, 3.2 * s), hull, [-0.6 * s, 1.8 * s, sd * 2.4 * s], [0, sd * -0.35, 0], "nocol", G); add(new THREE.BoxGeometry(3.0 * s, 0.07 * s, 0.14 * s), band, [-0.6 * s, 1.93 * s, sd * 3.6 * s], [0, sd * -0.35, 0], "nocol", G);
    add(new THREE.CylinderGeometry(0.5 * s, 0.6 * s, 2.4 * s, 14), brass, [-3.4 * s, 2.0 * s, sd * 1.2 * s], [0, 0, Math.PI / 2], "nocol", G); add(new THREE.CircleGeometry(0.45 * s, 14), glow, [-4.62 * s, 2.0 * s, sd * 1.2 * s], [0, -Math.PI / 2, 0], "nocol", G); }
  add(new THREE.BoxGeometry(2.0 * s, 2.2 * s, 0.16 * s), hull, [-3.0 * s, 3.6 * s, 0], [0, 0, 0.35], "nocol", G); add(new THREE.BoxGeometry(1.6 * s, 0.12 * s, 0.2 * s), band, [-3.2 * s, 4.45 * s, 0], [0, 0, 0.35], "nocol", G);
  for (const [lx, lz] of [[2.2, 0.9], [2.2, -0.9], [-2.4, 1.0], [-2.4, -1.0]]) { nnBeam([lx * s, 1.4 * s, lz * s], [lx * s * 1.1, 0.16, lz * s * 1.5], 0.08 * s, brass, G); add(new THREE.CylinderGeometry(0.22 * s, 0.26 * s, 0.1, 10), brass, [lx * s * 1.1, 0.2, lz * s * 1.5], [0, 0, 0], "nocol", G); }
  add(new THREE.BoxGeometry(1.2 * s, 0.1, 1.6 * s), hull, [1.0 * s, 0.55 * s, 1.6 * s], [0.5, 0, 0], "nocol", G); return G; };
