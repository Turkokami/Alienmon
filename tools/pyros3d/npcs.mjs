// Pyros townsfolk: reads py_npcs.json (who stands where, what they say) and py_npc_models.json (the rigged GLB of each,
// filled in as the models come back from the studio), snaps every spot to ground a person can stand on, and writes
// sporeholm3d/pynpc.js. Outdoor spots are scene-local tiles; story places (place: true) use the room's own tiles.
// A spot moves to the nearest tile, within 6 m, that is open ground (no crag, lava or paving blocks) with open ground
// all round it, no solid prop between knee and head height, level enough to stand on, clear of building fronts and
// doors (the same push-out the game uses), 2.5 m from quest steles and 2 m from the other people.
// Usage, from the repo root:  node tools/pyros3d/npcs.mjs [--check]   (--check prints the moves and writes nothing)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import * as THREE from 'three';
const require = createRequire(import.meta.url); const { createCanvas } = require('canvas');
const HERE = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(HERE, '../..'), DIR = ROOT + '/sporeholm3d';
globalThis.window = globalThis; globalThis.self = globalThis; globalThis.requestAnimationFrame = () => 0;
globalThis.document = { createElement: (t) => { if (t === 'canvas') { const c = createCanvas(1, 1); c.style = {}; return c; } return { style: {} }; } };
globalThis.ASSETS = {};
const CHECK = process.argv.includes('--check');
const SRC = JSON.parse(fs.readFileSync(HERE + '/py_npcs.json', 'utf8')).npcs;
const MODELS = fs.existsSync(HERE + '/py_npc_models.json') ? JSON.parse(fs.readFileSync(HERE + '/py_npc_models.json', 'utf8')) : {};
new Function(fs.readFileSync(DIR + '/world.js', 'utf8'))();
let src = fs.readFileSync(DIR + '/pyros.js', 'utf8'); const hook = 'return { patches: TGP, place: placeMeta()[id],';
if (!src.includes(hook)) throw new Error('place return not found'); new Function(src.replace(hook, 'return { PLACE, patches: TGP, place: placeMeta()[id],'))();

// mark tiles a solid mesh crosses between 0.35 and 1.7 m above the ground (the gcheck / pcheck rule)
const solidTiles = (root, ght, toTile, W, H, skipNames) => { const blocked = new Uint8Array(W * H); root.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; let q = o; while (q) { if (skipNames.includes(q.name)) return; q = q.parent; }
    const PA = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : PA.count, m = o.matrixWorld;
    for (let t = 0; t < n; t += 3) { const i0 = I ? I.getX(t) : t, i1 = I ? I.getX(t + 1) : t + 1, i2 = I ? I.getX(t + 2) : t + 2; a.fromBufferAttribute(PA, i0).applyMatrix4(m); b.fromBufferAttribute(PA, i1).applyMatrix4(m); c.fromBufferAttribute(PA, i2).applyMatrix4(m);
      const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), k = Math.min(40, Math.max(1, Math.ceil(L / 0.45)));
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const w = k - u - v; p.set((a.x * u + b.x * v + c.x * w) / k, (a.y * u + b.y * v + c.y * w) / k, (a.z * u + b.z * v + c.z * w) / k);
        const g = ght(p.x, p.z); if (p.y < g + 0.35 || p.y > g + 1.7) continue; const [ix, iy] = toTile(p.x, p.z); if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue; blocked[iy * W + ix] = 1; } } });
  return blocked; };

// pick the nearest good tile centre to (tx, tz); ok(x, z) judges a centre, taken (list of [x, z]) keeps people apart
const snap = (tx, tz, ok, taken) => { let best = null, bd = 1e9;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) { const x = Math.floor(tx) + dx + 0.5, z = Math.floor(tz) + dz + 0.5, d = Math.hypot(x - tx, z - tz);
    if (d > 6.2 || d >= bd || !ok(x, z) || taken.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2)) continue; best = [x, z]; bd = d; }
  return best && { x: best[0], z: best[1], moved: +bd.toFixed(2) }; };

const out = [], report = [], taken = {};
// ---- outdoors: one build of the whole map
const outdoor = SRC.filter((n) => !n.place);
if (outdoor.length) {
  const r = ASSETS.fn.pmap(THREE, { all: true, gres: 8, grass: false, flora: false, walk: true, cache: {}, outer: false, windify: (m) => m });
  const G = r.grid, H = G.length, W = G[0].length, OY = r.oy;
  const toTile = (wx, wz) => { const [gx, gz] = r.warpXY(wx, wz); return [Math.floor(gx), Math.floor(gz) + OY]; };
  const blocked = solidTiles(r.object, r.ght, toTile, W, H, ['nocol', 'ground', 'grass', 'water']);
  const open = (ix, iy) => ix >= 0 && iy >= 0 && ix < W && iy < H && 'pPs.,gf'.includes(G[iy][ix]) && !blocked[iy * W + ix];
  const quests = (r.quests || []).map((q) => r.warpXY(q.x, q.z));
  const walkins = (r.walkins || []).map((w) => ({ ...w })); // world coordinates, as the game uses them
  for (const n of outdoor) { const rc = r.rects[n.scene]; if (!rc) { report.push(`#${n.n} ${n.name}: no scene ${n.scene}`); continue; }
    const inScene = (x, z) => x > rc[0] + 1 && x < rc[0] + 29 && z > rc[1] + 1 && z < rc[1] + 29;
    const ok = (x, z) => { if (!inScene(x, z)) return false; const ix = Math.floor(x), iy = Math.floor(z) + OY;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(ix + dx, iy + dy)) return false;
      const [wx, wz] = r.unwarp(x, z), h0 = r.ght(wx, wz);
      for (const [ox, oz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const [ax, az] = r.unwarp(x + ox, z + oz); if (Math.abs(r.ght(ax, az) - h0) > 0.4) return false; }
      for (const w of walkins) { const d = w.d || 1; if (((wx - w.x) / (w.rx + 0.6)) ** 2 + ((wz - w.z) / (w.rz + 0.6)) ** 2 < 1.3 || (Math.abs(wx - w.x) < 2.2 && (wz - w.z) * d > 0 && (wz - w.z) * d < w.rz + 3.2)) return false; }
      // and clear of the doors out in the world (a lift, a tower, a shaft) and the spot you step out onto
      if ((r.outPortals || []).some((o) => [o.at, o.arrive].some((t) => t && Math.hypot(t[0] - x, t[1] - z) < 2.6))) return false;
      return quests.every(([qx, qz]) => Math.hypot(qx - x, qz - z) > 2.5); };
    const T = taken[n.scene] || (taken[n.scene] = []), want = [rc[0] + n.at[0], rc[1] + n.at[1]], s = n.pin ? { x: want[0], z: want[1], moved: 0 } : snap(want[0], want[1], ok, T);
    if (!s) { report.push(`#${n.n} ${n.name} (${n.scene}): NO GOOD GROUND near ${n.at}`); continue; }
    T.push([s.x, s.z]); out.push({ n, x: s.x, z: s.z }); report.push(`#${n.n} ${n.name} (${n.scene}) at ${(s.x - rc[0]).toFixed(1)},${(s.z - rc[1]).toFixed(1)}${s.moved > 0.8 ? ' moved ' + s.moved + ' m' : ''}`); } }
// ---- story places: each room built on its own, in its own tile coordinates
for (const id of [...new Set(SRC.filter((n) => n.place).map((n) => n.scene))]) {
  const r = ASSETS.fn.pmap(THREE, { place: id, walk: true, cache: {}, gres: 8, grass: false, flora: false, outer: false, windify: (m) => m });
  const P = r.PLACE[id], W = P.w, D = P.d, g = (typeof P.grid === 'function' ? P.grid() : P.grid).map((row) => (typeof row === 'string' ? row.split('') : row));
  const blocked = solidTiles(r.object, () => 0, (wx, wz) => [Math.floor(wx - P.ox), Math.floor(wz - P.oz)], W, D, ['nocol', 'ground', 'water']);
  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < D && '.,gbvS'.includes(g[y][x]) && !blocked[y * W + x];
  const doors = P.portals.map((p) => p.t), arrive = Object.values(P.arrive), trainers = P.trainers || [];
  const ok = (x, z) => { const ix = Math.floor(x), iy = Math.floor(z); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(ix + dx, iy + dy)) return false;
    return doors.every((t) => Math.hypot(t[0] - x, t[1] - z) > 2.2) && arrive.every((t) => Math.hypot(t[0] - x, t[1] - z) > 1.8) && trainers.every((t) => Math.hypot(t[0] - x, t[1] - z) > 1.8); };
  const T = taken[id] = [];
  // pinned story actors stand exactly on their mark (a trainer's spot), so they go first and the others keep clear of them
  for (const n of SRC.filter((q) => q.place && q.scene === id).sort((a, b) => !!b.pin - !!a.pin)) { const s = n.pin || ok(n.at[0], n.at[1]) ? { x: n.at[0], z: n.at[1], moved: 0 } : snap(n.at[0], n.at[1], ok, T);
    if (!s) { report.push(`#${n.n} ${n.name} (${id}): NO GOOD FLOOR near ${n.at}`); continue; }
    T.push([s.x, s.z]); out.push({ n, x: s.x, z: s.z }); report.push(`#${n.n} ${n.name} (${id}) at ${s.x},${s.z}${s.moved > 0.8 ? ' moved ' + s.moved + ' m' : ''}`); } }

console.log(report.join('\n'));
// the model an entry wears: a fixed game model (model), another entry's studio model (modelOf), or its own (key)
const modelKey = (n) => n.model || n.modelOf || n.key, ready = (n) => !!(n.model || MODELS[n.modelOf || n.key]);
const missing = SRC.filter((n) => !ready(n)).map((n) => n.n);
console.log(`${out.length} of ${SRC.length} placed; models ready for ${SRC.length - missing.length}${missing.length ? ' (waiting on ' + missing.join(', ') + ')' : ''}`);
if (CHECK) process.exit(0);
out.sort((a, b) => a.n.n - b.n.n);
const q = (v) => JSON.stringify(v), r2 = (v) => Math.round(v * 100) / 100;
const glb = Object.keys(MODELS).sort().map((k) => `"tr_${k}": ${q('url:' + (/^https:/.test(MODELS[k]) ? MODELS[k] : 'm/rig/' + MODELS[k]))}`).join(',\n');
const list = out.filter((o) => ready(o.n)).map(({ n, x, z }) => `{model:${q(modelKey(n))},h:${n.h},scene:${q(n.scene)},name:${q(n.name)},lines:${q(n.lines)},tag:"fr",x:${r2(x)},z:${r2(z)}${n.place ? ',wr:2.5' : ''}${n.sid ? ',sid:' + q(n.sid) : ''}${n.pin ? ',pin:1' : ''}${n.stay ? ',stay:1' : ''}}`).join(',\n');
const js = `/* Pyros townsfolk (preview, loaded with pyros.js): the 35 people from the Pyros model sheets, rigged on Rook's skeleton
   (idle_v2, walk_v2, run_v2) and placed by trade around Cinder Hollow, the wild areas, the mines and the Relay Tower.
   game.js uses PYNPCS as Pyros's people list. Generated by tools/pyros3d/npcs.mjs from py_npcs.json; edit that, not this. */
(function(){var A={
${glb}
};for(var k in A)window.ASSETS.glb[k]=A[k];
window.PYNPCS=[
${list}
];})();
`;
fs.writeFileSync(DIR + '/pynpc.js', js); console.log('wrote sporeholm3d/pynpc.js', js.length, 'bytes');
