// Pyros interiors check: builds each story place on its own, marks tiles that solid furniture blocks (0.35 to 1.7 m up,
// the same rule as gcheck), then walks from every arrival point and reports any door, ring, trainer or NPC it can't reach.
// Usage: node pcheck.mjs <sporeholm3d dir> [placeId ...] [--map]
import { createRequire } from 'module'; import fs from 'fs'; import * as THREE from 'three';
const require = createRequire(import.meta.url); const { createCanvas } = require('canvas');
globalThis.window = globalThis; globalThis.self = globalThis; globalThis.requestAnimationFrame = () => 0;
globalThis.document = { createElement: (t) => { if (t === 'canvas') { const c = createCanvas(1, 1); c.style = {}; return c; } return { style: {} }; } };
globalThis.ASSETS = {};
const DIR = process.argv[2];
new Function(fs.readFileSync(DIR + '/world.js', 'utf8'))();
let src = fs.readFileSync(DIR + '/pyros.js', 'utf8'); const hook = 'return { patches: TGP, place: placeMeta()[id],';
if (!src.includes(hook)) throw new Error('place return not found'); new Function(src.replace(hook, 'return { PLACE, patches: TGP, place: placeMeta()[id],'))();
const ids = process.argv.slice(3).filter((a, i, A) => !a.startsWith('--') && A[i - 1] !== '--who'), showMap = process.argv.includes('--map');
let bad = 0; const wi = process.argv.indexOf('--who'), WHO = wi > 0 ? process.argv[wi + 1].split(',').map(Number) : null, whoSeen = new Set();
for (const id of ids.length ? ids : ['pyLift', 'pyB1', 'pyB2', 'pyTeo', 'pyB3', 'pyVent', 'pyT1', 'pyTrial', 'pyKeeper', 'pyHelix']) {
  let r; try { r = ASSETS.fn.pmap(THREE, { place: id, walk: true, cache: {}, gres: 8, grass: false, flora: false, outer: false, windify: (m) => m }); } catch (e) { console.log(id, 'BUILD ERROR', e.stack.split('\n').slice(0, 3).join(' | ')); bad++; continue; }
  const P = r.PLACE[id], W = P.w, D = P.d, g = (typeof P.grid === 'function' ? P.grid() : P.grid).map((row) => (typeof row === 'string' ? row.split('') : row)), blocked = new Uint8Array(W * D);
  r.object.updateMatrixWorld(true); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(); let tris = 0, meshes = 0;
  r.object.traverse((o) => { if (!o.isMesh) return; meshes++; let q = o, skip = false; while (q) { if (q.name === 'nocol' || q.name === 'ground' || q.name === 'water') { skip = true; break; } q = q.parent; } if (skip || o.isInstancedMesh) return;
    const PA = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : PA.count, m = o.matrixWorld; tris += n / 3;
    for (let t = 0; t < n; t += 3) { const i0 = I ? I.getX(t) : t, i1 = I ? I.getX(t + 1) : t + 1, i2 = I ? I.getX(t + 2) : t + 2; a.fromBufferAttribute(PA, i0).applyMatrix4(m); b.fromBufferAttribute(PA, i1).applyMatrix4(m); c.fromBufferAttribute(PA, i2).applyMatrix4(m);
      const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), k = Math.min(40, Math.max(1, Math.ceil(L / 0.45)));
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const w = k - u - v; p.set((a.x * u + b.x * v + c.x * w) / k, (a.y * u + b.y * v + c.y * w) / k, (a.z * u + b.z * v + c.z * w) / k); if (p.y < 0.35 || p.y > 1.7) continue; const tx = Math.floor(p.x - P.ox), tz = Math.floor(p.z - P.oz); if (tx < 0 || tz < 0 || tx >= W || tz >= D) continue; blocked[tz * W + tx] = 1; if (WHO && WHO[0] === tx && WHO[1] === tz && !whoSeen.has(o)) { whoSeen.add(o); console.log('  WHO', tx, tz, 'mesh', o.name || '(no name)', 'parent', o.parent && o.parent.name, 'mat', (o.material && (o.material.name || o.material.type)), 'color', o.material && o.material.color && o.material.color.getHexString(), 'tris', n / 3, 'y', p.y.toFixed(2), 'at', p.x.toFixed(2), p.z.toFixed(2)); } } } });
  const floor = (x, y) => x >= 0 && y >= 0 && x < W && y < D && '.,gbvS'.includes(g[y][x]);
  const walk = (x, y) => floor(x, y) && !blocked[y * W + x];
  const seen = new Uint8Array(W * D), arrive = Object.entries(P.arrive), out = [];
  for (const [k, [ax, ay]] of arrive) { const x0 = Math.floor(ax), y0 = Math.floor(ay); if (!walk(x0, y0)) out.push(`arrive ${k} lands on a blocked tile (${x0},${y0}) '${g[y0] && g[y0][x0]}'${blocked[y0 * W + x0] ? ' furniture' : ''}`); }
  const [k0, [sx, sy]] = arrive[0], q = [[Math.floor(sx), Math.floor(sy)]]; seen[Math.floor(sy) * W + Math.floor(sx)] = 1;
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (walk(nx, ny) && !seen[ny * W + nx]) { seen[ny * W + nx] = 1; q.push([nx, ny]); } } }
  const near = (x, y, rr = 1) => { const fx = Math.floor(x), fy = Math.floor(y); for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const nx = fx + dx, ny = fy + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < D && seen[ny * W + nx]) return true; } return false; };
  for (const [k, [ax, ay]] of arrive) if (!near(ax, ay, 0)) out.push(`arrive ${k} (${ax},${ay}) not connected to ${k0}`);
  for (const pt of P.portals) if (!near(pt.t[0], pt.t[1], 1)) out.push(`door/ring to ${pt.to} at (${pt.t}) unreachable`);
  for (const t of P.trainers || []) if (!near(t[0], t[1], 1)) out.push(`trainer at (${t[0]},${t[1]}) unreachable`);
  for (const n of P.npcs || []) if (!near(n[1], n[2], 1)) out.push(`${n[0]} at (${n[1]},${n[2]}) unreachable`);
  let fl = 0, bl = 0; for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) if (floor(x, y)) { fl++; if (blocked[y * W + x]) bl++; }
  let reach = 0; for (let i = 0; i < W * D; i++) reach += seen[i];
  console.log(`${id} "${P.name}" ${W}x${D}: floor ${fl}, furniture-blocked ${bl}, reachable ${reach}, meshes ${meshes}, solid tris ${Math.round(tris)} ${out.length ? '\n   ' + out.join('\n   ') : 'OK'}`);
  bad += out.length;
  if (showMap) for (let y = 0; y < D; y++) { let row = '   '; for (let x = 0; x < W; x++) { const tr = (P.trainers || []).some((t) => Math.floor(t[0]) === x && Math.floor(t[1]) === y), np = (P.npcs || []).some((n) => Math.floor(n[1]) === x && Math.floor(n[2]) === y), ar = arrive.some(([, [ax, ay]]) => Math.floor(ax) === x && Math.floor(ay) === y); row += ar ? 'A' : tr ? 'T' : np ? 'N' : floor(x, y) ? (blocked[y * W + x] ? '#' : seen[y * W + x] ? '.' : '?') : g[y][x] === ' ' ? '_' : g[y][x] === 'o' ? 'o' : 'X'; } console.log(row); }
}
console.log(bad ? `PROBLEMS: ${bad}` : 'all places OK');
