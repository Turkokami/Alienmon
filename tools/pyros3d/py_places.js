// ================= PYROS INTERIORS (pack section 6): the Great Lift, Mine Levels B1 to B3 and Teo's Ledge, the Vent Shaft, the Relay Tower (lobby, Trial Floor, Keeper Room), the Helix lab in the Abandoned Smelter =================
// Story route: Ash Run -> Great Lift -> B1 -> B2 (runaway track, Teo's Ledge) -> B3 -> Vent Shaft -> Vent Shaft Ledge -> Crater Rim Path -> Relay Tower -> Trial Floor -> Keeper Room.
// Every room is at true scale (1 tile = 1 metre, the player about 1.7 m, doorways 3 m wide). Furniture goes in the merged detail batches at fixed spots ({abs: true}).
NND.floor = []; NND.plate = [];
PYBIN.floor = () => pyTri("pyBFloor", "tile", 0.5, { vc: true, r: 0.6 });
PYBIN.plate = () => fxM("rivplate", { c: "#b0a8a2", s: 0.5, m: 0.45, r: 0.5 });
FXA.pyLab = () => fxM("rivplate", { c: "#8a8480", s: 0.6, m: 0.35, r: 0.55 });
const PYMINE = { ebase: "#0a0604", floor: ["#4a3c34", "#40342e", "#54453a"], stone: "#5a4a40", wall: "#9a8a84", moss: "#2a1c16", glow: [PYC.ember, PYC.hot], wallH: 4.4, room: 1, flat: 1, rockWall: 1, ribM: "pyFrame", noRib: 1 };
Object.assign(PSTY, {
  pymine: PYMINE,
  pydeep: Object.assign({}, PYMINE, { ebase: "#140604", floor: ["#3a2e2a", "#342824", "#42342e"], wall: "#8a726a", veins: ["rgba(255,110,30,0.9)", "rgba(255,200,90,0.85)"] }),
  pylift: { ebase: "#140c08", floor: ["#5a3428", "#522e24", "#62382c"], stone: "#5a4a42", wall: "#ffffff", moss: "#3a2a22", glow: [PYC.ember, PYC.brass], wallH: 7, room: 1, flat: 1, clean: 1, fxWall: "pyA", ribM: "pyI", noRib: 1 },
  pytower: { ebase: "#100a08", floor: ["#4a4442", "#44403e", "#504a48"], stone: "#5a524e", wall: "#ffffff", moss: "#2a2220", glow: [PYC.ember, PYC.brass], wallH: 5.4, room: 1, flat: 1, clean: 1, fxWall: "pyC", ribM: "pyI", noRib: 1 },
  pylab: { ebase: "#0c0a0a", floor: ["#4a4644", "#44403e", "#504a48"], stone: "#4a4442", wall: "#ffffff", moss: "#2a2626", glow: ["#ff6a2a", "#ffd27a"], wallH: 3.8, room: 1, flat: 1, clean: 1, fxWall: "pyLab", ribM: "pyIr", noRib: 1 } });

// ---------- helpers ----------
const ppRoom = (w, d) => { const g = PLW(w, d); pRect(g, 1, 1, w - 2, d - 2, "."); return g; };
const ppA = (X, Z) => (x, z, ry = 0, y = 0) => ({ abs: true, x: X(x), y, z: Z(z), ry });
// a spot on an inside wall face, facing into the room (local +z points into the room)
// (every spot is noted in PPWI, so the rough-wall pass below keeps the rock flat behind lamps, boards and veins)
const PYRW = [], PPWI = [];
const ppWallAt = (A, W, D, side, u, y = 0) => { const O = side === "n" ? A(u, 1.02, 0, y) : side === "s" ? A(u, D - 1.02, Math.PI, y) : side === "w" ? A(1.02, u, Math.PI / 2, y) : A(W - 1.02, u, -Math.PI / 2, y); PPWI.push(O); return O; };
const ppHash = (x, z, k) => nh(x * 1.7 + k, z * 2.3 - k, k);
const ppSides = (W, D, f) => { for (const side of ["n", "s", "w", "e"]) f(side, side === "n" || side === "s" ? W : D); };
// floor tiles over every floor tile (heat-proof ceramic or riveted plate); runner(x, y) marks a darker strip
const ppTiles = (A, g, cols, runner, bin = "floor", runC = ["#8a5a4a", "#7e5244", "#946252"]) => { for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) { if (!".,So".includes(g[y][x])) continue; const q = ppHash(x, y, 7), run = runner && runner(x, y);
    nnBx(bin, A(x + 0.5, y + 0.5), 0, -0.05, 0, 0.97, 0.08, 0.97, run ? runC[Math.floor(q * 3)] : cols[Math.floor(q * cols.length)]); } };
// gravel, spoil and loose ore along the foot of a mine wall (low, so nothing to trip on)
const ppGravel = (A, g, cols = ["#5a4a42", "#4a3c36", "#6a5850", "#3a302c"]) => { const at = (x, y) => (g[y] && g[y][x]) || "#";
  for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[0].length - 1; x++) { if (at(x, y) !== ".") continue; const nW = at(x - 1, y) === "#", nE = at(x + 1, y) === "#", nN = at(x, y - 1) === "#", nS = at(x, y + 1) === "#"; if (!(nW || nE || nN || nS)) { if (ppHash(x, y, 3) < 0.06) nnP("deco", A(x + ppHash(x, y, 4), y + ppHash(x, y, 5)), "lrock", 0, 0.05, 0, 0.3, 0.12, 0.24, cols[x % 4], 0, ppHash(x, y, 6) * 6, 0); continue; }
    const n = 2 + Math.floor(ppHash(x, y, 9) * 4); for (let k = 0; k < n; k++) { const px = nW ? 0.15 + ppHash(x, y, 10 + k) * 0.35 : nE ? 0.5 + ppHash(x, y, 10 + k) * 0.35 : ppHash(x, y, 10 + k), pz = nN ? 0.15 + ppHash(x, y, 20 + k) * 0.35 : nS ? 0.5 + ppHash(x, y, 20 + k) * 0.35 : ppHash(x, y, 20 + k), s = 0.16 + ppHash(x, y, 30 + k) * 0.34;
      nnP("deco", A(x + px, y + pz), "lrock", 0, s * 0.18, 0, s, s * 0.55, s * 0.85, cols[(x + y + k) % 4], 0, ppHash(x, y, 40 + k) * 6, 0); if (ppHash(x, y, 50 + k) < 0.12) nnP("glow", A(x + px, y + pz), "ico0", 0.05, s * 0.3, 0, 0.09, 0.08, 0.09, PYC.ember); } } };
// a mine timber set against a wall: post, cap, brace and lagging boards either side
const ppSet = (O, h) => { O.post = true; nnBx("wood", O, 0, 0, 0.2, 0.32, h - 0.35, 0.32, "#5a3e2a"); nnBx("wood", O, 0, h - 0.45, 0.45, 0.42, 0.36, 1.05, "#4e3624"); nnP("wood", O, "box", 0, h - 1.05, 0.5, 0.16, 1.15, 0.16, "#5a3e2a", 0.75, 0, 0);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) nnBx("wood", O, s * 0.82, 0.45 + k * 1.15, 0.07, 1.3, 0.22, 0.06, ["#6a4a32", "#5e4230", "#72503a"][(k + (s > 0 ? 1 : 0)) % 3]);
  for (const y of [0.9, h - 0.8]) nnSp("metal", O, 0, y, 0.37, 0.04, "#2a2422"); };
// a caged lamp: on a wall bracket, or hung from a cable
const ppWallLamp = (O, y = 2.7, z = 0.45, col = PYC.hot) => { nnBx("metal", O, 0, y + 0.15, z / 2, 0.06, 0.06, z, "#2e2826"); nnP("metal", O, "cyl6", 0, y + 0.22, z, 0.26, 0.05, 0.26, "#3a3432"); nnP("metal", O, "cyl6", 0, y - 0.2, z, 0.26, 0.05, 0.26, "#3a3432");
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; nnBx("metal", O, Math.cos(a) * 0.12, y - 0.2, z + Math.sin(a) * 0.12, 0.02, 0.42, 0.02, "#3a3432"); } nnP("glow", O, "sph", 0, y, z, 0.17, 0.24, 0.17, col); };
const ppHang = (O, y, top, col = PYC.hot) => { nnBx("deco", O, 0, y + 0.3, 0, 0.025, top - y - 0.3, 0.025, "#2a2422"); nnP("metal", O, "cone", 0, y + 0.3, 0, 0.5, 0.16, 0.5, "#3a3432"); nnP("metal", O, "cyl6", 0, y - 0.18, 0, 0.3, 0.05, 0.3, "#3a3432");
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; nnBx("metal", O, Math.cos(a) * 0.14, y - 0.18, Math.sin(a) * 0.14, 0.02, 0.42, 0.02, "#3a3432"); } nnP("glow", O, "sph", 0, y + 0.02, 0, 0.2, 0.28, 0.2, col); };
// rough rock walls for the mine levels (rooms with rockWall): the wall blocks are cut finer, then pushed back into the rock, and a
// little out, along one smooth noise field in world space, so neighbouring blocks stay joined with no cracks; the top edge goes ragged.
// Doorways stay flat, and so does the rock behind anything fixed to the wall (lamps, boards, veins), so nothing hangs off a hollow;
// a timber post only gets a shallow hollow. Outward bumps stay under 0.12 m, well inside the player's 0.36 m reach from the wall.
// fractured mine rock, painted once: jittered cells (a 6 x 6 grid that wraps, so the picture tiles), each a flat face of its own tone that
// is lit along its top and shaded at its foot, dark cracks between faces, grit and the odd ember-orange fleck (own random, so the map's R() is untouched)
const ppRockT = () => PPROCK.t || (PPROCK.t = tex(256, 256, (g, w, h) => { let sd = 913; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, n = 6, cs = w / n, pts = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.18 + r() * 0.64) * cs, (j + 0.18 + r() * 0.64) * cs, ["#6a5a50", "#5e4e46", "#76645a", "#64544a", "#7e6c60", "#584a42"][Math.floor(r() * 6)], 0.85 + r() * 0.3]);
  const im = g.createImageData(w, h), D = im.data, c = new THREE.Color();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gi = Math.floor(x / cs), gj = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9, b = null, by = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = (gi + di + n) % n, jj = (gj + dj + n) % n, p = pts[jj * n + ii], px = p[0] + (gi + di - ii) * cs, py = p[1] + (gj + dj - jj) * cs, d = Math.hypot(x - px, y - py);
      if (d < d1) { d2 = d1; d1 = d; b = p; by = y - py; } else if (d < d2) d2 = d; }
    const edge = d2 - d1, k = b[3] * (1 + 0.32 * Math.max(-1, Math.min(1, -by / (cs * 0.55)))) * (0.9 + 0.2 * r()) * (edge < 2.2 ? 0.28 : edge < 5 ? 0.65 + 0.07 * edge : 1);
    c.set(b[2]); const o = (y * w + x) * 4, fl = r() < 0.0015; D[o] = Math.min(255, (fl ? 0.95 : c.r * k) * 255); D[o + 1] = Math.min(255, (fl ? 0.5 : c.g * k) * 255); D[o + 2] = Math.min(255, (fl ? 0.18 : c.b * k) * 255); D[o + 3] = 255; }
  g.putImageData(im, 0, 0); }, [1, 1]));
const PPROCK = {};
const ppRough = (P, X, Z, g) => { const walls = PYRW.splice(0), fix = PPWI.splice(0); if (!walls.length) return;
  const W = g[0].length, D = g.length, isW = (x, y) => x < 0 || y < 0 || x >= W || y >= D || g[y][x] === "#" || g[y][x] === " ";
  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // a smooth "into the rock" direction: the pull of the wall tiles round a point, weighted by distance
  const inward = (wx, wz) => { const lx = wx - X(0), lz = wz - Z(0), ix = Math.floor(lx), iz = Math.floor(lz); let nx = 0, nz = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const tx = ix + dx, tz = iz + dy; if (!isW(tx, tz)) continue; const ox = tx + 0.5 - lx, oz = tz + 0.5 - lz, w = Math.exp(-(ox * ox + oz * oz) / 1.2); nx += ox * w; nz += oz * w; }
    const l = Math.hypot(nx, nz); return l > 1e-4 ? [nx / l, nz / l] : [0, 0]; };
  const doors = (P.portals || []).map((q) => [X(q.t[0]), Z(q.t[1])]), cc = new THREE.Color();
  // each face is mapped by its own box side (x faces run along z, z faces along x, tops flat), so the rock picture never smears into streaks
  // one copy of the wall material that takes vertex colours: hollows go darker and bulges catch a little more light, and the map doubles as a bump map
  const mat = walls[0].material.clone(), rt = ppRockT(); mat.vertexColors = true; mat.map = rt; mat.bumpMap = rt; mat.bumpScale = 3; mat.color.set(P.style === "pydeep" ? "#c4b2aa" : "#e0d4cc");
  for (const m of walls) { const geo = m.geometry, Pp = geo.attributes.position, mx = m.position.x, my = m.position.y, mz = m.position.z, C = new Float32Array(Pp.count * 3), UV = new Float32Array(Pp.count * 2); geo.computeBoundingBox(); const top = geo.boundingBox.max.y - 0.05;
    const N0 = geo.attributes.normal;
    for (let i = 0; i < Pp.count; i++) { const ly = Pp.getY(i), wx = Pp.getX(i) + mx, wy = ly + my, wz = Pp.getZ(i) + mz; let k = 1;
      for (const [dx, dz] of doors) k = Math.min(k, ss(1.8, 3.2, Math.hypot(wx - dx, wz - dz)));
      for (const f of fix) { const d = Math.hypot(wx - f.x, wz - f.z); k = Math.min(k, f.post ? 0.45 + 0.55 * ss(0.25, 0.75, d) : ss(0.75, 1.5, d)); }
      const t = 0.7 * fbm(wx * 0.75 + 13.1, wy * 0.6, wz * 0.75 - 7.3) + 0.6 * fbm(wx * 0.32 - 4.4, wy * 0.3 + 2.2, wz * 0.32 + 9.9), into = Math.max(-0.1, t > 0 ? t * 0.62 : t * 0.16) * k, [nx, nz] = inward(wx, wz);
      Pp.setXYZ(i, Pp.getX(i) + nx * into, ly + (ly > top ? k * (0.12 + fbm(wx * 1.3, 4.2, wz * 1.3) * 0.5) : 0), Pp.getZ(i) + nz * into);
      const sh = (into > 0 ? 1 - 0.55 * Math.min(1, into / 0.45) : 1 + 0.3 * Math.min(1, -into / 0.1)) * (0.88 + 0.24 * fbm(wx * 2.1, wy * 2.1, wz * 2.1)) * (0.7 + 0.3 * ss(0, 1.1, wy));
      C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = sh; const fx = Math.abs(N0.getX(i)), fy = Math.abs(N0.getY(i)); UV[i * 2] = (fy > 0.5 ? wx : fx > 0.5 ? wz : wx) / 3.2; UV[i * 2 + 1] = (fy > 0.5 ? wz : wy) / 3.2; }
    Pp.needsUpdate = true; geo.setAttribute("color", new THREE.BufferAttribute(C, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(UV, 2)); geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere(); m.material = mat; } };
// rails and sleepers along a polyline of floor points
const ppRails = (A, pts, col = "#6a625e") => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), O = A((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
    for (const s of [-0.38, 0.38]) nnBx("metal", O, s, 0, 0, 0.07, 0.09, L + 0.08, col); for (let t = -L / 2 + 0.25; t < L / 2; t += 0.7) nnBx("wood", O, 0, 0, t, 1.15, 0.05, 0.22, ["#4a3424", "#3e2c1e", "#54402e"][Math.floor(ppHash(O.x + t, O.z, 3) * 3)]); } };
// an iron I-beam pilaster with brass bands and rivets
const ppIBeam = (O, h) => { nnBx("basalt", O, 0, 0, 0.22, 0.7, 0.4, 0.5, bas(O, 1)); nnBx("metal", O, 0, 0.4, 0.08, 0.5, h - 0.4, 0.08, "#3a3432"); nnBx("metal", O, 0, 0.4, 0.22, 0.08, h - 0.4, 0.24, "#3a3432"); nnBx("metal", O, 0, 0.4, 0.36, 0.5, h - 0.4, 0.06, "#4a4442");
  for (const y of [1.2, h - 0.7]) nnBx("lit", O, 0, y, 0.36, 0.56, 0.12, 0.1, PYC.brass); for (let y = 0.8; y < h - 0.4; y += 0.6) for (const s of [-0.18, 0.18]) nnSp("metal", O, s, y, 0.4, 0.03, "#2a2422"); };
// a ceramic-tile dado round a room and a carved band at the top of the wall (skip(side, u) leaves a gap for a door)
const ppDado = (A, W, D, h, top, skip, cols = ["#f0d8cc", "#e2c8bc", "#e8d0c4"]) => ppSides(W, D, (side, L) => { for (let u = 1; u < L - 1; u++) { if (skip && skip(side, u + 0.5)) continue; const O = ppWallAt(A, W, D, side, u + 0.5);
    nnBx("floor", O, 0, 0, 0.03, 1.0, h, 0.06, cols[Math.floor(ppHash(u, side.charCodeAt(0), 2) * 3)]); nnBx("lit", O, 0, h, 0.06, 1.0, 0.07, 0.1, PYC.brass); if (top) nnBx("carve", O, 0, top, 0.08, 1.0, 0.6, 0.16, "#e8e0dc"); } });
// a fire bowl on three legs
const ppBrazier = (O, s = 1) => { for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; nnBx("metal", O, Math.cos(a) * 0.3 * s, 0, Math.sin(a) * 0.3 * s, 0.07, 0.8 * s, 0.07, "#2e2826"); }
  nnP("metal", O, "dome", 0, 0.98 * s, 0, 0.9 * s, 0.44 * s, 0.9 * s, "#3a3432", Math.PI, 0, 0); nnP("metal", O, "torus", 0, 0.98 * s, 0, 1.05 * s, 1.05 * s, 0.6 * s, PYC.brass, Math.PI / 2, 0, 0);
  for (let k = 0; k < 5; k++) nnP("lit", O, "ico0", Math.cos(k * 1.3) * 0.18 * s, 0.94 * s, Math.sin(k * 1.3) * 0.18 * s, 0.2 * s, 0.14 * s, 0.2 * s, "#2a2220");
  nnP("glow", O, "cone", 0, 1.22 * s, 0, 0.55 * s, 0.6 * s, 0.55 * s, PYC.ember); nnP("glow", O, "cone", 0.06 * s, 1.3 * s, 0.04 * s, 0.3 * s, 0.55 * s, 0.3 * s, PYC.hot); };
// an iron-bound strongbox
const ppChest = (O, col = "#6a4a32") => { nnBx("lit", O, 0, 0, 0, 0.95, 0.55, 0.62, col); nnP("lit", O, "cyl", 0, 0.55, 0, 0.62, 0.95, 0.62, col, 0, 0, Math.PI / 2); for (const s of [-0.32, 0.32]) { nnBx("metal", O, s, 0, 0, 0.08, 0.6, 0.66, "#3a3432"); nnP("metal", O, "cyl", s, 0.55, 0, 0.67, 0.08, 0.67, "#3a3432", 0, 0, Math.PI / 2); } nnBx("lit", O, 0, 0.36, 0.32, 0.16, 0.2, 0.03, PYC.brass); };
// a cluster of ember crystals in a rock seat
const ppCrystals = (O, s = 1, col = PYC.ember) => { nnP("rocky", O, "lrock", 0, 0.1 * s, 0, 1.5 * s, 0.45 * s, 1.3 * s, "#3a302c");
  for (let i = 0; i < 7; i++) { const a = ppHash(O.x, O.z, 40 + i) * TAU, r = i ? (0.2 + ppHash(O.x, O.z, 50 + i) * 0.45) * s : 0, L = (i ? 0.6 + ppHash(O.x, O.z, 60 + i) * 0.9 : 1.9) * s, t = i ? 0.25 + ppHash(O.x, O.z, 70 + i) * 0.45 : 0.05, w = (i ? 0.26 : 0.4) * s;
    nnP("glow", O, "oct", Math.cos(a) * r, 0.2 * s + L * 0.42, Math.sin(a) * r, w, L, w, i % 3 ? col : PYC.hot, Math.sin(a) * t, 0, -Math.cos(a) * t); } };
// a rough rock pillar left to hold the roof, with an iron band and a hook
const ppPillar = (O, h, w = 1.7) => { for (let k = 0; k < 4; k++) nnP("rocky", O, "lrock", (ppHash(O.x, O.z, k) - 0.5) * 0.3, k * (h / 4) + h / 8, (ppHash(O.x, O.z, k + 9) - 0.5) * 0.3, w * (1.2 - k * 0.06), h / 2.6, w * (1.1 - k * 0.05), ["#a48e80", "#98826f", "#ae9a8c", "#9c887a"][k], 0, k * 1.3, 0);
  nnP("metal", O, "cyl12", 0, h * 0.55, 0, w * 0.95, 0.18, w * 0.95, "#3a3432"); nnBx("metal", O, 0, h * 0.55, w * 0.48, 0.06, 0.4, 0.2, "#2e2826"); };
// a painted canvas panel (maps, charts, banners), lit a little so it reads in the gloom
const ppCanvasT = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g2 = c.getContext("2d"); draw(g2, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const ppPanel = (x, y, z, w, h, ry, draw, glow = 0.22) => { const t = ppCanvasT(1024, Math.round((1024 * h) / w), draw); const m = add(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.85, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: glow }), [x, y, z], [0, ry, 0]); m.name = "nocol"; return m; };
const ppPlate = (g2, w, h) => { const gr = g2.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#3a3230"); gr.addColorStop(1, "#2a2422"); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); for (let k = 0; k < 600; k++) { g2.fillStyle = `rgba(${R() < 0.5 ? "10,8,8" : "120,90,70"},${0.05 + R() * 0.08})`; g2.beginPath(); g2.arc(R() * w, R() * h, 2 + R() * 10, 0, TAU); g2.fill(); }
  g2.lineWidth = 16; g2.strokeStyle = "#b8863a"; g2.strokeRect(8, 8, w - 16, h - 16); g2.fillStyle = "#d8a24a"; for (let x = 30; x < w - 20; x += 60) for (const y of [20, h - 20]) { g2.beginPath(); g2.arc(x, y, 5, 0, TAU); g2.fill(); } };
// the map of Pyros on the tower lobby wall: every area, the lava rivers, the towns named
const ppMapDraw = (g2, w, h) => { ppPlate(g2, w, h); const sc = Object.values(TSCN); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const o of sc) { x0 = Math.min(x0, o.gx); y0 = Math.min(y0, o.gy); x1 = Math.max(x1, o.gx + 30); y1 = Math.max(y1, o.gy + 30); }
  const pad = 50, top = 90, k = Math.min((w - pad * 2) / (x1 - x0), (h - pad - top) / (y1 - y0)), ox = (w - (x1 - x0) * k) / 2, px = (x) => ox + (x - x0) * k, py = (y) => top + (y - y0) * k;
  g2.fillStyle = "#e8c070"; g2.font = "bold 46px serif"; g2.textAlign = "center"; g2.fillText("PYROS", w / 2, 62);
  for (const o of sc) { g2.fillStyle = o.wild ? "#3e302a" : "#7a5230"; g2.fillRect(px(o.gx) + 2, py(o.gy) + 2, 30 * k - 4, 30 * k - 4); g2.strokeStyle = "rgba(216,162,74,0.35)"; g2.lineWidth = 1; g2.strokeRect(px(o.gx) + 2, py(o.gy) + 2, 30 * k - 4, 30 * k - 4); }
  g2.lineCap = "round"; g2.lineJoin = "round"; for (const [lw, col] of [[12, "rgba(255,90,20,0.35)"], [5, "#ff7a2a"], [2, "#ffd27a"]]) { g2.lineWidth = lw; g2.strokeStyle = col; for (const r of PYRIVERS) { g2.beginPath(); r.forEach(([x, y], i) => (i ? g2.lineTo(px(x), py(y)) : g2.moveTo(px(x), py(y)))); g2.stroke(); } }
  g2.fillStyle = "#ff8a2a"; for (const o of sc) if (/Lava (Lake|Sea)/.test(o.name)) { g2.beginPath(); g2.ellipse(px(o.gx + 15), py(o.gy + 15), 11 * k, 8 * k, 0, 0, TAU); g2.fill(); }
  g2.font = "15px serif"; for (const o of sc) { g2.fillStyle = o.wild ? "rgba(232,208,180,0.7)" : "#ffe6b0"; const words = o.name.split(" "), mid = Math.ceil(words.length / 2); g2.fillText(words.slice(0, mid).join(" "), px(o.gx + 15), py(o.gy + 14)); if (words.length > 1) g2.fillText(words.slice(mid).join(" "), px(o.gx + 15), py(o.gy + 14) + 16); }
  g2.fillStyle = "#ff4a1a"; g2.beginPath(); g2.arc(px(145), py(-21), 9, 0, TAU); g2.fill(); g2.strokeStyle = "#ffd27a"; g2.lineWidth = 3; g2.stroke(); };
// the flame-and-gear crest of the Relay Tower trials, on a banner
const ppCrestDraw = (bg, fg) => (g2, w, h) => { g2.fillStyle = bg; g2.fillRect(0, 0, w, h); for (let k = 0; k < 400; k++) { g2.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g2.fillRect(R() * w, R() * h, 2 + R() * 30, 1 + R() * 3); } g2.lineWidth = 18; g2.strokeStyle = fg; g2.strokeRect(24, 24, w - 48, h - 48);
  const cx = w / 2, cy = h * 0.42, r = w * 0.3; g2.fillStyle = fg; g2.beginPath(); for (let i = 0; i <= 32; i++) { const a = (i / 32) * TAU, rr = i % 2 ? r : r * 0.84; i ? g2.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : g2.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g2.fill();
  g2.fillStyle = bg; g2.beginPath(); g2.arc(cx, cy, r * 0.62, 0, TAU); g2.fill(); g2.fillStyle = "#ff7a2a"; g2.beginPath(); g2.moveTo(cx, cy + r * 0.5); g2.quadraticCurveTo(cx - r * 0.55, cy + r * 0.1, cx - r * 0.12, cy - r * 0.55); g2.quadraticCurveTo(cx, cy - r * 0.15, cx + r * 0.12, cy - r * 0.42); g2.quadraticCurveTo(cx + r * 0.55, cy + r * 0.05, cx, cy + r * 0.5); g2.fill();
  g2.fillStyle = "#ffd27a"; g2.beginPath(); g2.ellipse(cx, cy + r * 0.22, r * 0.14, r * 0.24, 0, 0, TAU); g2.fill(); g2.fillStyle = fg; g2.font = `bold ${Math.round(w * 0.09)}px serif`; g2.textAlign = "center"; g2.fillText("FERROX", cx, h * 0.86); };
// a stair rising away into a dark opening (decor only: the portal ring sits at its foot), climbing along local -z
const ppStairUp = (O, w = 3, n = 9, rise = 0.4, run = 0.42, H = 5, iron = true) => { const st = iron ? "metal" : "basalt";
  for (let k = 0; k < n; k++) { nnBx(st, O, 0, 0, -k * run - run / 2, w, (k + 1) * rise, run, iron ? (k % 2 ? "#4a4442" : "#544e4a") : k % 2 ? "#3e3430" : "#4a3e38"); nnBx("lit", O, 0, (k + 1) * rise - 0.02, -k * run - 0.05, w * 0.92, 0.03, 0.06, k % 2 ? "#ffd23a" : "#2a2220"); }
  const top = n * rise, back = -n * run, ah = Math.min(2.6, Math.max(1.8, H - top - 0.4));
  for (const s of [-1, 1]) { nnP("metal", O, "box", s * (w / 2 + 0.12), top / 2 + 0.95, back / 2, 0.08, 0.08, Math.hypot(top, back) + 0.3, PYC.brass, Math.atan2(top, -back), 0, 0); for (let k = 0; k <= n; k += 3) nnBx("metal", O, s * (w / 2 + 0.12), k * rise, -k * run - 0.1, 0.06, 1.0, 0.06, "#3a3432"); }
  nnBx("glow", O, 0, top, back - 0.02, w, ah, 0.04, "#0c0806"); for (const s of [-1, 1]) nnBx("metal", O, s * (w / 2 + 0.14), top, back + 0.08, 0.22, ah, 0.24, "#3a3432"); nnBx("metal", O, 0, top + ah, back + 0.08, w + 0.5, 0.3, 0.26, "#3a3432"); nnBx("lit", O, 0, top + ah + 0.05, back + 0.22, w * 0.6, 0.12, 0.03, PYC.brass);
  ppWallLamp({ ...O, ry: O.ry }, top + ah - 0.3, back + 0.55); };
// a stairwell going down: void tiles in the grid, steps sinking along local -z, a railing round three sides
const ppStairDown = (O, w = 3, d = 3) => { for (let k = 0; k < Math.floor((d - 0.3) / 0.36) + 1; k++) nnBx("metal", O, 0, -0.35 - k * 0.35 - 0.3, -0.25 - k * 0.36, w - 0.1, 0.3, 0.38, k % 2 ? "#4a4442" : "#544e4a");
  for (const s of [-1, 1]) { for (let t = 0; t <= d; t += 1) nnBx("metal", O, s * (w / 2 + 0.1), 0, -t, 0.07, 1.0, 0.07, "#3a3432"); nnBx("lit", O, s * (w / 2 + 0.1), 1.0, -d / 2, 0.1, 0.08, d + 0.1, PYC.brass); }
  for (let t = -w / 2; t <= w / 2; t += 1) nnBx("metal", O, t, 0, -d - 0.1, 0.07, 1.0, 0.07, "#3a3432"); nnBx("lit", O, 0, 1.0, -d - 0.1, w + 0.3, 0.08, 0.1, PYC.brass); nnBx("glow", O, 0, -2.4, -d / 2, w, 0.02, d, "#3a1a0a"); };

// ================= THE GREAT LIFT (pack 112): the lift house at Ash Run, the cage down to the mines =================
defPlace("pyLift", { name: "Great Lift House", w: 14, d: 12, style: "pylift", indoor: true, wallH: 7,
  grid() { mk(); const g = ppRoom(14, 12); pRect(g, 6, 11, 8, 11, "S"); pRect(g, 5, 1, 9, 4, "o"); /* the cage */ pRect(g, 1, 1, 3, 4, "o"); /* winding engine */ pRect(g, 10, 2, 12, 3, "o"); /* control stand */
    pRect(g, 12, 6, 12, 9, "o"); /* lockers */ pRect(g, 1, 7, 1, 9, "o"); /* bench */ pRect(g, 11, 10, 12, 10, "o"); /* crates */ return g; },
  arrive: { in: [7.5, 9.2, 0], lift: [7.5, 8.0, Math.PI] },
  portals: [{ t: [7.5, 11.4], to: "out:AR", label: "Leave the Great Lift", flat: true }, { t: [7.5, 5.6], to: "pyB1:in", label: "Ride the Great Lift down to the mines", flat: true }],
  trainers: [], npcs: [["Lift operator", 10.6, 5.2]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 14, D = 12, H = 7;
    ppTiles(A, g, ["#e8d0c8", "#dcc4bc", "#f0dcd2", "#d4bab0"], (x, y) => x >= 6 && x <= 8 && y >= 5);
    ppDado(A, W, D, 1.1, H - 1.0, (s, u) => (s === "s" && u > 5.5 && u < 9.5) || (s === "n" && u > 4.5 && u < 10.5));
    ppSides(W, D, (side, L) => { for (let u = 2.5; u < L - 1.5; u += 3) { if ((side === "s" && u > 5 && u < 10) || (side === "n" && u > 4 && u < 11)) continue; const O = ppWallAt(A, W, D, side, u); ppIBeam(O, H - 0.2); ppWallLamp(O, 3.0); } });
    // the cage: plate floor, corner posts, a grille on three sides, a brass scissor gate folded back on the open front
    { const O = A(7.5, 3.0); nnBx("plate", O, 0, -0.04, 0, 4.8, 0.1, 3.8, "#8a827c"); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnBx("metal", O, a * 2.32, 0, b * 1.82, 0.16, 3.25, 0.16, "#3a3432");
      for (const b of [-1, 1]) nnBx("metal", O, 0, 3.12, b * 1.82, 4.8, 0.14, 0.14, "#3a3432"); for (const a of [-1, 1]) nnBx("metal", O, a * 2.32, 3.12, 0, 0.14, 0.14, 3.78, "#3a3432"); nnBx("metal", O, 0, 3.26, 0, 4.8, 0.06, 3.8, "#4a4442");
      for (let u = -2.1; u <= 2.11; u += 0.3) nnBx("metal", O, u, 0, -1.82, 0.04, 3.12, 0.04, "#4a4442"); for (const a of [-1, 1]) for (let v = -1.6; v <= 1.61; v += 0.3) nnBx("metal", O, a * 2.32, 0, v, 0.04, 3.12, 0.04, "#4a4442");
      for (const y of [1.05, 2.15]) { nnBx("metal", O, 0, y, -1.82, 4.66, 0.06, 0.06, "#4a4442"); for (const a of [-1, 1]) nnBx("metal", O, a * 2.32, y, 0, 0.06, 0.06, 3.66, "#4a4442"); }
      for (let k = 0; k < 4; k++) { const u = -2.15 + k * 0.22; for (const t of [0.3, -0.3]) nnP("lit", O, "box", u, 1.56, 1.86, 0.03, 3.1, 0.03, PYC.brass, 0, 0, t); }
      nnBx("plate", O, 0, -0.02, 1.95, 4.6, 0.06, 0.12, "#c8a040"); for (let k = 0; k < 9; k++) nnP("deco", O, "box", -2.0 + k * 0.5, 0.04, 2.15, 0.22, 0.012, 0.45, k % 2 ? "#1a1614" : "#e8b830", 0, 0.6, 0); // hazard stripes at the gate
      nnBx("metal", O, 0, 3.32, 0, 0.12, H - 3.32 - 0.7, 0.12, "#2a2422"); // the hoist rope up to the sheave
      // the level board over the gate: G, B1, B2, B3 lamps, the ground lamp lit
      nnBx("lit", O, 0, 3.55, 1.7, 2.6, 0.7, 0.12, "#2a2422"); nnBx("lit", O, 0, 3.55, 1.77, 2.7, 0.06, 0.06, PYC.brass); for (let k = 0; k < 4; k++) { nnP(k ? "deco" : "glow", O, "cyl", -0.95 + k * 0.63, 3.9, 1.78, 0.3, 0.04, 0.3, k ? "#5a2a1a" : "#ffb04a", Math.PI / 2, 0, 0); nnBx("lit", O, -0.95 + k * 0.63, 3.62, 1.78, 0.36, 0.1, 0.02, "#d8c8b0"); } }
    // the headframe in the roof: two girders and the sheave wheel the rope runs over
    for (const z of [2.0, 4.0]) nnBx("metal", A(7, z), 0, H - 0.55, 0, 12, 0.32, 0.26, "#3a3432");
    { const O = A(7.5, 3.0); nnP("metal", O, "torus", 0, H - 1.0, 0, 2.6, 2.6, 2.4, "#4a4442"); for (let k = 0; k < 6; k++) nnP("metal", O, "box", 0, H - 1.0, 0, 0.07, 2.1, 0.07, "#3a3432", 0, 0, (k * Math.PI) / 6); nnP("lit", O, "cyl12", 0, H - 1.0, 0, 0.36, 0.5, 0.36, PYC.brass, Math.PI / 2, 0, 0); }
    // the winding engine: firebox and boiler, the rope drum, a flywheel, steam pipes, the drive rope to the sheave
    { const O = A(2.5, 3.0); nnBx("basalt", O, 0, 0, 0, 3.0, 0.45, 4.0, bas(O, 2)); nnP("metal", O, "cyl12", 0.2, 1.55, 0.3, 2.0, 2.4, 2.0, "#4a4442", Math.PI / 2, 0, 0); for (let k = 0; k < 7; k++) nnP("metal", O, "cyl12", 0.2, 1.55, -0.6 + k * 0.3, 2.06, 0.04, 2.06, "#8a6a42", Math.PI / 2, 0, 0);
      nnP("lit", O, "gear", 0.2, 1.55, -1.25, 2.5, 2.5, 0.8, PYC.brass); nnP("metal", O, "torus", 0.2, 1.55, 1.75, 2.8, 2.8, 2.0, "#3a3432"); for (let k = 0; k < 4; k++) nnP("metal", O, "box", 0.2, 1.55, 1.75, 0.08, 2.3, 0.08, "#3a3432", 0, 0, (k * Math.PI) / 4);
      nnBx("metal", O, -0.9, 0.45, -1.4, 1.0, 1.1, 1.0, "#3a3432"); nnBx("glow", O, -0.9, 0.7, -0.89, 0.5, 0.4, 0.02, PYC.ember); nnCy("metal", O, -0.9, 1.55, -1.4, 0.18, H - 2.2, "#4a4442");
      nnXBeam("metal", O, [0.2, 2.75, 0.3], [5.0, H - 1.0 - 1.25, 0], 0.03, "#2a2422"); pyGauge(A(3.6, 4.6, Math.PI)); for (const z of [-0.4, 0.4]) nnP("metal", O, "cyl", 1.2, 2.9, z, 0.14, 1.6, 0.14, "#8a6a42", 0, 0, 0.9); }
    // the control stand: lever quadrant, the big rope-speed dial, the signal bell and its pull
    { const O = A(11.5, 3.0, Math.PI); nnBx("metal", O, 0, 0, 0, 2.6, 0.95, 1.2, "#3a3432"); nnP("lit", O, "box", 0, 1.0, 0.1, 2.6, 0.08, 1.2, "#4a4442", 0.25, 0, 0);
      for (let k = 0; k < 3; k++) { nnP("lit", O, "box", -0.7 + k * 0.7, 1.35, 0.2, 0.06, 0.8, 0.06, PYC.brass, -0.35 + k * 0.3, 0, 0); nnSp("lit", O, -0.7 + k * 0.7, 1.72, 0.08 + k * 0.12, 0.07, ["#c82a1a", "#2a2a2a", "#2a2a2a"][k]); }
      nnCy("metal", O, 0.9, 0, -0.45, 0.08, 2.2, "#3a3432"); nnP("lit", O, "cyl12", 0.9, 2.3, -0.45, 0.9, 0.12, 0.9, PYC.brass, Math.PI / 2, 0, 0); nnP("glow", O, "cyl12", 0.9, 2.3, -0.38, 0.74, 0.02, 0.74, "#fff0d0", Math.PI / 2, 0, 0); nnP("deco", O, "box", 0.95, 2.36, -0.36, 0.03, 0.3, 0.01, "#c82a1a", 0, 0, -0.7);
      nnP("lit", O, "dome", -1.0, 2.15, -0.5, 0.42, 0.34, 0.42, PYC.brass, Math.PI, 0, 0); nnCy("metal", O, -1.0, 2.15, -0.5, 0.03, 0.5, "#3a3432"); nnBx("deco", O, -1.0, 0.9, -0.42, 0.015, 1.25, 0.015, "#8a6a42"); }
    // lockers, the bench with helmets on their pegs, the crates by the door, the notice board
    for (let k = 0; k < 4; k++) { const O = A(12.55, 6.5 + k, -Math.PI / 2); nnBx("metal", O, 0, 0, 0, 0.92, 2.1, 0.55, k % 2 ? "#5a524e" : "#625a56"); for (let j = 0; j < 4; j++) nnBx("deco", O, 0, 1.55 + j * 0.08, 0.28, 0.5, 0.025, 0.01, "#1a1614"); nnBx("lit", O, 0.3, 1.0, 0.28, 0.05, 0.18, 0.03, PYC.brass); nnBx("lit", O, 0, 1.82, 0.28, 0.22, 0.12, 0.01, "#e8dcc0"); }
    { const O = A(1.55, 8.0, Math.PI / 2); pyBench(O); for (let k = 0; k < 3; k++) { nnBx("metal", O, -0.6 + k * 0.6, 1.85, -0.38, 0.05, 0.05, 0.22, "#3a3432"); nnP("lit", O, "dome", -0.6 + k * 0.6, 1.7, -0.2, 0.42, 0.3, 0.42, k === 1 ? "#c8a040" : "#d8b030", -0.5, 0, 0); nnSp("glow", O, -0.6 + k * 0.6, 1.88, -0.02, 0.05, "#fff0c0"); } }
    pyCrates(A(11.6, 10.4), 3); { const O = ppWallAt(A, W, D, "w", 5.0); nnBx("wood", O, 0, 1.3, 0.05, 1.8, 1.2, 0.08, "#6a5242"); for (let i = 0; i < 5; i++) nnBx("deco", O, -0.6 + (i % 3) * 0.6, 1.95 - Math.floor(i / 3) * 0.5, 0.1, 0.42, 0.36, 0.01, ["#e8dcc0", "#f0e4d0", "#d8c8a8"][i % 3], (ppHash(i, 2, 3) - 0.5) * 0.2); }
    ppHang(A(4.5, 7.5), 4.6, H - 0.4); ppHang(A(10.5, 7.5), 4.6, H - 0.4); ppHang(A(7.5, 9.6), 4.8, H - 0.4);
    lite(7.5, 7, "#ffd8a8", 3.2, 14, 5.0); lite(7.5, 3, "#ffe0b0", 1.8, 7, 2.8); lite(2.0, 2.0, "#ff8a3a", 1.8, 7, 1.2); lite(11.5, 5, "#ffd8a8", 1.4, 7, 3); } });

// ================= MINE LEVEL B1 (pack 113): the first working gallery, where the lift comes down =================
defPlace("pyB1", { name: "Mine Level B1", w: 28, d: 22, style: "pymine", indoor: true, wallH: 4.4,
  grid() { mk(); const g = ppRoom(28, 22); pRect(g, 27, 15, 27, 17, "S"); pRect(g, 12, 1, 15, 3, "o"); /* lift cage */ pRect(g, 5, 5, 6, 6, "o"); pRect(g, 21, 4, 22, 5, "o"); pRect(g, 9, 15, 10, 16, "o"); pRect(g, 18, 16, 19, 17, "o"); /* rock pillars */
    pRect(g, 1, 10, 3, 13, "o"); /* ore heap and chute */ pRect(g, 3, 8, 5, 8, "o"); pRect(g, 22, 8, 24, 8, "o"); /* carts on the rails */ pRect(g, 24, 1, 26, 3, "o"); /* drill rig at the face */ pRect(g, 8, 1, 9, 2, "o"); /* foreman's table */
    pRect(g, 4, 1, 4, 1, "o"); pRect(g, 19, 1, 19, 1, "o"); /* tool racks */ pRect(g, 1, 18, 2, 20, "o"); /* crates */ return g; },
  arrive: { in: [13.5, 6.4, Math.PI], up: [24.6, 16.5, Math.PI / 2] },
  portals: [{ t: [13.5, 4.6], to: "pyLift:lift", label: "Ride the Great Lift back up", flat: true }, { t: [27.4, 16.5], to: "pyB2:in", label: "Take the incline down to B2", flat: true }],
  trainers: [[7.5, 11.5], [21, 11.5]], npcs: [["Shift foreman", 10.4, 4.3], ["Miner", 15.5, 19.2]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 28, D = 22, H = 4.4; ppGravel(A, g);
    ppSides(W, D, (side, L) => { for (let u = 2.5; u < L - 1.5; u += 3.5) { if ((side === "n" && u > 10.5 && u < 17) || (side === "e" && u > 14 && u < 19)) continue; ppSet(ppWallAt(A, W, D, side, u), H); if ((u * 2) % 7 < 2) ppWallLamp(ppWallAt(A, W, D, side, u + 1.7), 2.5, 0.25); } });
    // the lift landing: the cage at rest at the shaft foot, a gate and the bell
    { const O = A(13.5, 2.0); nnBx("metal", O, 0, -0.04, 0, 4.0, 0.1, 3.0, "#5a524e"); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnBx("metal", O, a * 1.95, 0, b * 1.45, 0.14, H, 0.14, "#3a3432"); for (let u = -1.8; u <= 1.81; u += 0.3) nnBx("metal", O, u, 0, -1.45, 0.04, 3.0, 0.04, "#4a4442");
      for (const a of [-1, 1]) for (let v = -1.2; v <= 1.21; v += 0.3) nnBx("metal", O, a * 1.95, 0, v, 0.04, 3.0, 0.04, "#4a4442"); nnBx("metal", O, 0, 3.0, 0, 4.0, 0.12, 3.0, "#3a3432"); for (let k = 0; k < 4; k++) for (const t of [0.3, -0.3]) nnP("lit", O, "box", -1.85 + k * 0.2, 1.5, 1.5, 0.03, 3.0, 0.03, PYC.brass, 0, 0, t);
      for (let k = 0; k < 8; k++) nnP("deco", O, "box", -1.75 + k * 0.5, 0.04, 1.75, 0.22, 0.012, 0.42, k % 2 ? "#1a1614" : "#e8b830", 0, 0.6, 0); nnP("lit", O, "dome", 2.3, 2.6, 1.3, 0.4, 0.32, 0.4, PYC.brass, Math.PI, 0, 0); nnBx("deco", O, 2.3, 1.2, 1.3, 0.015, 1.25, 0.015, "#8a6a42"); }
    // rails: the main line west to east, a spur to the lift, the branch down to the incline
    ppRails(A, [[1.3, 8.5], [26.7, 8.5]]); ppRails(A, [[13.5, 8.5], [13.5, 4.3]]); ppRails(A, [[19.5, 8.5], [22.5, 10.5], [24.8, 13.5], [26.7, 16.5]]);
    pyCart(A(4.4, 8.5, Math.PI / 2), true); pyCart(A(23.2, 8.5, Math.PI / 2), true); nnBx("wood", A(1.6, 8.5), 0, 0, 0, 0.5, 0.8, 1.3, "#5a3e2a"); nnBx("deco", A(1.86, 8.5), 0, 0.3, 0, 0.04, 0.3, 1.2, "#e8b830");
    // the ore heap under its timber chute, a pick rack each side, the foreman's table with the shift board
    pyOre(A(2.2, 11.6), 1.2); { const O = A(2.2, 11.6, Math.PI / 2); for (const s of [-1, 1]) nnBx("wood", O, s * 1.1, 0, -0.9, 0.22, 3.6, 0.22, "#5a3e2a"); nnP("wood", O, "box", 0, 2.8, 0.1, 1.6, 0.08, 2.4, "#6a4a32", -0.55, 0, 0); for (const s of [-1, 1]) nnP("wood", O, "box", s * 0.8, 2.95, 0.1, 0.08, 0.32, 2.4, "#5a3e2a", -0.55, 0, 0); }
    pyPickRack(A(4.5, 1.6)); pyPickRack(A(19.5, 1.6)); { const O = A(9, 2.0); pyTable(O, true); nnBx("wood", ppWallAt(A, W, D, "n", 9.0), 0, 1.1, 0.04, 2.2, 1.4, 0.08, "#4a3a30"); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) nnBx("deco", ppWallAt(A, W, D, "n", 9.0), -0.7 + c * 0.7, 1.3 + r * 0.3, 0.09, 0.5, 0.18, 0.01, r === 0 ? "#e8b830" : "#e8dcc0"); }
    // the drill rig chewing at the working face, its bits piled by it
    pyDrillRig(A(25.2, 2.4, Math.PI), 3.6); pyBitPile(A(22.6, 2.2)); for (let k = 0; k < 5; k++) nnP("glow", A(25.2 + (k - 2) * 0.5, 1.08), "box", 0, 1.0 + k * 0.45, 0, 0.5, 0.05, 0.03, PYC.ember, 0, 0, (k - 2) * 0.4);
    // pillars, crates, a ventilation duct of patched canvas along the north wall, a brake post at the incline
    for (const [x, y] of [[6, 6], [22, 5], [10, 16], [19, 17]]) ppPillar(A(x, y), H, 1.8); pyCrates(A(1.9, 19.2), 4); pyBarrel(A(3.0, 20.0));
    for (let x = 2; x < 26; x += 2) if (x < 11 || x > 17) { nnP("fabric", A(x + 1, 1.45), "cyl", 0, 3.75, 0, 0.6, 2.05, 0.6, x % 4 ? "#a8845a" : "#98744e", 0, 0, Math.PI / 2); nnP("metal", A(x, 1.45), "torus", 0, 3.75, 0, 0.75, 0.75, 1.2, "#3a3432", 0, Math.PI / 2, 0); }
    pyWarnPost(A(25.8, 14.0)); pyNotice(A(26.0, 19.6, -Math.PI / 2));
    for (const [x, y] of [[7.5, 8.5], [13.5, 11], [20, 8.5], [8, 18], [22, 14]]) ppHang(A(x, y), 2.6, H + 0.2);
    lite(13.5, 6, "#ffd8a8", 2.6, 12, 3.4); lite(7, 11, "#ffc890", 2.2, 11, 3.0); lite(21, 11, "#ffc890", 2.2, 11, 3.0); lite(25, 3, "#ff8a3a", 2.0, 8, 1.8); lite(15, 18, "#ffc890", 1.8, 10, 3.0);
    // Dec 2: rubble tufts where wild Alienmon live on B1 (encounters 087)
    tallGrass(X(6.5), Z(15.5), 2.2, 1.6, "minegrass", { name: "B1 west rubble", any: true, dens: 40 }); tallGrass(X(16), Z(13.5), 2.4, 1.5, "minegrass", { name: "B1 gallery rubble", any: true, dens: 40 }); tallGrass(X(23.5), Z(19.5), 2.0, 1.3, "minegrass", { name: "B1 incline rubble", any: true, dens: 40 }); } });

// ================= MINE LEVEL B2 (pack 114 to 116): the runaway track, the collapse, the crawl to Teo's Ledge =================
defPlace("pyB2", { name: "Mine Level B2", w: 30, d: 24, style: "pymine", indoor: true, wallH: 4.4,
  grid() { mk(); const g = ppRoom(30, 24); pRect(g, 0, 3, 0, 5, "S"); pRect(g, 29, 18, 29, 20, "S"); pRect(g, 13, 23, 15, 23, "S");
    pRect(g, 28, 9, 28, 10, "o"); /* buffer stop */ pRect(g, 24, 11, 26, 12, "o"); /* the runaway cart, tipped */ pRect(g, 18, 1, 21, 4, "o"); /* the collapse */ pRect(g, 8, 14, 9, 15, "o"); pRect(g, 21, 15, 22, 16, "o"); /* pillars */
    pRect(g, 12, 7, 12, 7, "o"); /* points lever */ pRect(g, 1, 20, 3, 22, "o"); /* ore bins */ pRect(g, 26, 1, 28, 2, "o"); /* timber stack */ return g; },
  arrive: { in: [2.6, 4.5, -Math.PI / 2], teo: [27.0, 19.5, Math.PI / 2], up: [14.5, 21.0, 0] },
  portals: [{ t: [0.4, 4.5], to: "pyB1:up", label: "Climb the incline back to B1", flat: true }, { t: [29.4, 19.5], to: "pyTeo:in", label: "Squeeze through to Teo's Ledge", flat: true }, { t: [14.5, 23.4], to: "pyB3:in", label: "Take the ladderway down to B3", flat: true }],
  trainers: [[7, 5.5], [22.5, 6], [17.5, 19.5]], npcs: [["Miner", 4.5, 14.5]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 30, D = 24, H = 4.4; ppGravel(A, g);
    ppSides(W, D, (side, L) => { for (let u = 2.5; u < L - 1.5; u += 3.5) { if ((side === "w" && u > 2 && u < 7) || (side === "e" && u > 17 && u < 22) || (side === "s" && u > 12 && u < 17) || (side === "n" && u > 17 && u < 23)) continue; ppSet(ppWallAt(A, W, D, side, u), H); if ((u * 3) % 7 < 2.5) ppWallLamp(ppWallAt(A, W, D, side, u + 1.7), 2.5, 0.25); } });
    // the runaway track: a long straight to the buffer stop; the cart jumped the rails at the end and tipped its load
    ppRails(A, [[1.3, 9.5], [27.9, 9.5]]); ppRails(A, [[5.5, 9.5], [5.5, 15.5], [9.5, 19.5], [14.5, 20.5], [14.5, 22.6]]); ppRails(A, [[12.5, 9.5], [16.5, 6.5], [17.5, 4.8]]);
    { const O = A(28.5, 9.5, -Math.PI / 2); nnBx("wood", O, 0, 0, 0, 1.6, 0.9, 0.6, "#5a3e2a"); for (const s of [-1, 1]) { nnBx("metal", O, s * 0.5, 0.45, 0.4, 0.3, 0.3, 0.3, "#3a3432"); nnBx("deco", O, s * 0.5, 0.45, 0.56, 0.32, 0.32, 0.02, s > 0 ? "#e8b830" : "#1a1614"); } nnBx("lit", O, 0, 0.92, 0.1, 1.3, 0.04, 0.4, "#c82a1a"); }
    { const O = A(25.3, 11.8, 0.4); nnP("metal", O, "box", 0, 0.55, 0, 1.4, 0.7, 0.95, "#5a524e", 0, 0, 1.25); nnP("metal", O, "box", -0.3, 0.9, 0, 1.5, 0.06, 1.05, "#7a4a32", 0, 0, 1.25); for (const t of [-1, 1]) nnP("metal", O, "cyl", 0.35, 0.24 + t * 0.1, t * 0.52, 0.42, 0.08, 0.42, "#2a2624", Math.PI / 2, 0, 0); pyOre(A(23.6, 12.2), 0.8); pyOre(A(26.4, 13.4), 0.5); }
    for (let k = 0; k < 6; k++) nnP("deco", A(20 + k * 1.2, 9.5 + (k % 2) * 0.3), "box", 0, 0.03, 0, 0.6, 0.01, 0.12, "#1a1210", 0, 0.2 * k, 0); // scorch marks where the brake shoes burned
    // the points lever and its signal lamp, the brake warning boards along the straight
    { const O = A(12.5, 7.5); nnBx("metal", O, 0, 0, 0, 0.5, 0.3, 0.7, "#3a3432"); nnP("lit", O, "box", 0, 0.75, 0.1, 0.07, 1.0, 0.07, "#c82a1a", 0.4, 0, 0); nnSp("lit", O, 0, 1.2, 0.3, 0.07, "#1a1614"); nnCy("metal", O, 0.5, 0, -0.3, 0.05, 1.8, "#3a3432"); nnP("glow", O, "sph", 0.5, 1.95, -0.3, 0.2, 0.2, 0.2, "#ff3a1a"); }
    for (const x of [8.5, 16.5, 23.5]) { const O = A(x, 8.25, Math.PI); nnCy("wood", O, 0, 0, 0, 0.06, 1.3, "#5a3e2a"); nnBx("wood", O, 0, 1.2, 0, 0.9, 0.4, 0.05, "#e8b830"); nnBx("deco", O, 0, 1.36, 0.03, 0.6, 0.08, 0.01, "#1a1614"); nnBx("deco", O, 0, 1.24, 0.03, 0.4, 0.06, 0.01, "#1a1614"); }
    // the collapse: fallen roof rock and snapped timbers, a hand-painted KEEP OUT on a plank
    { const O = A(19.8, 2.6); for (let k = 0; k < 9; k++) nnP("rocky", O, "lrock", (ppHash(k, 1, 2) - 0.5) * 3.4, 0.3 + ppHash(k, 2, 3) * 1.4, (ppHash(k, 3, 4) - 0.5) * 3.2, 1.0 + ppHash(k, 4, 5) * 1.3, 0.8 + ppHash(k, 5, 6) * 0.9, 1.0 + ppHash(k, 6, 7) * 1.1, ["#5a4840", "#4e3e36", "#62504a"][k % 3], ppHash(k, 7, 8) * 3, ppHash(k, 8, 9) * 6, 0);
      for (const [x, r] of [[-1.2, 0.5], [0.6, -0.7], [1.4, 1.0]]) nnP("wood", O, "box", x, 1.0, 0.8, 0.22, 2.6, 0.22, "#4e3624", r, 0.3, 0.9); nnP("wood", O, "box", 0, 0.9, 2.2, 1.6, 0.4, 0.05, "#7a5a40", 0, 0, 0.08); nnBx("deco", O, 0, 1.0, 2.23, 1.2, 0.12, 0.01, "#c82a1a"); }
    // ore bins on the south loop, the timber stack, pillars, a lunch spot
    for (let k = 0; k < 3; k++) { const O = A(2.0 + k * 0.01, 20.3 + k * 0.9, Math.PI / 2); nnBx("wood", O, 0, 0, 0, 2.2, 0.9, 0.85, "#5a3e2a"); nnP("rocky", O, "blob", 0, 0.85, 0, 1.9, 0.35, 0.7, ["#b8b0aa", "#5a5452", "#8a6a4a"][k]); }
    { const O = A(27.2, 1.6); for (let k = 0; k < 8; k++) nnBx("wood", O, 0, (k % 4) * 0.24, (Math.floor(k / 4) - 0.5) * 0.5, 2.6, 0.22, 0.22, ["#6a4a32", "#5a3e2a"][k % 2]); }
    for (const [x, y] of [[9, 15], [22, 16]]) ppPillar(A(x, y), H, 1.8); { const O = A(5.0, 12.5); pyBarrel(O); nnBx("wood", A(5.9, 12.6), 0, 0, 0, 0.5, 0.45, 0.5, "#6a4a32"); nnP("lit", A(5.0, 12.5), "cyl", 0, 1.05, 0, 0.16, 0.2, 0.16, "#8a8a8a"); }
    // the crawl to Teo's Ledge: a low timbered squeeze with a rope; the ladderway down to B3 lit from below
    { const O = ppWallAt(A, W, D, "e", 19.5); nnBx("wood", O, 0, 2.5, 0.2, 3.6, 0.3, 0.4, "#4e3624"); nnBx("deco", O, 1.6, 1.0, 0.25, 0.03, 1.8, 0.03, "#a8845a"); }
    nnBx("glow", A(14.5, 22.9), 0, 0, 0.0, 2.8, 0.06, 0.6, "#ff9a4a");
    for (const [x, y] of [[6, 9.5], [14, 9.5], [21, 9.5], [10, 18.5], [24, 18], [3.5, 4.5]]) ppHang(A(x, y), 2.6, H + 0.2);
    lite(6, 7, "#ffc890", 2.2, 11, 3.0); lite(21, 7, "#ffc890", 2.2, 11, 3.0); lite(25, 12, "#ff8a3a", 1.6, 7, 1.4); lite(14.5, 19, "#ffc890", 2.0, 10, 3.0); lite(14.5, 22.6, "#ff8a3a", 1.4, 5, 0.4);
    // Dec 2: rubble tufts where wild Alienmon live on B2 (encounters 088)
    tallGrass(X(11), Z(13), 2.2, 1.5, "minegrass", { name: "B2 loop rubble", any: true, dens: 40 }); tallGrass(X(25.5), Z(15.5), 2.0, 1.4, "minegrass", { name: "B2 east rubble", any: true, dens: 40 }); tallGrass(X(6), Z(18.5), 2.0, 1.3, "minegrass", { name: "B2 bin rubble", any: true, dens: 40 }); } });

// ================= TEO'S LEDGE (pack 117): a hidden cache on a shelf over a chasm, lava far below =================
defPlace("pyTeo", { name: "Teo's Ledge", w: 14, d: 12, style: "pymine", indoor: true, wallH: 4.4,
  grid() { mk(); const g = ppRoom(14, 12); pRect(g, 0, 5, 0, 7, "S"); pRect(g, 9, 0, 13, 11, " "); /* the chasm */ pRect(g, 1, 1, 2, 2, "o"); /* supply crates */ pRect(g, 5, 1, 6, 1, "o"); /* the cache chest */ pRect(g, 1, 9, 3, 10, "o"); /* bedroll and lean-to */ return g; },
  arrive: { in: [2.4, 6.5, -Math.PI / 2] },
  portals: [{ t: [0.4, 6.5], to: "pyB2:teo", label: "Squeeze back to B2", flat: true }],
  trainers: [], npcs: [],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 14, D = 12, H = 4.4; ppGravel(A, g);
    for (const [side, u] of [["n", 2.5], ["n", 6.5], ["s", 4.5], ["w", 2.5], ["w", 9.5]]) ppSet(ppWallAt(A, W, D, side, u), H);
    // the chasm: the far wall of the rift rising out of the dark, lava glowing far below, a rope rail along the lip
    { const O = A(13.2, 6); const cliff = ["#c06a40", "#a86048", "#946050", "#865a50", "#7c564c", "#745048", "#6c4c44"]; for (let y = -10, r = 0; y <= H + 0.4; y += 1.45, r++) for (let z = -6.2; z <= 6.2; z += 1.15) nnP("rocky", O, "lrock", (ppHash(r, z, 1) - 0.5) * 0.7, y + (ppHash(r, z, 2) - 0.5) * 0.4, z + (ppHash(r, z, 3) - 0.5) * 0.4, 2.1, 1.9, 1.7, cliff[Math.min(cliff.length - 1, Math.max(0, Math.floor((y + 10) / 2.1)))], 0, r + z, 0); for (let y = -9.5; y < -3; y += 1.2) nnP("glow", O, "box", -0.9, y, (ppHash(y, 4, 4) - 0.5) * 10, 0.04, 0.5 + ppHash(y, 5, 4) * 0.7, 1.6 + ppHash(y, 6, 4) * 2.4, "#ff6a24", 0, 0, 0); }
    nnBx("glow", A(11, 6), 0, -9, 0, 4, 0.1, 13, "#ff5a1a"); nnBx("glow", A(11, 6), 0, -8.6, 0, 2.2, 0.06, 10, "#ffb04a"); for (let k = 0; k < 6; k++) nnP("glow", A(10.2 + ppHash(k, 1, 9) * 1.6, 1.5 + k * 1.8), "box", 0, -4 + ppHash(k, 2, 9) * 3, 0, 0.04, 2.5, 0.04, "#ff7a2a", 0, 0, 0.2);
    for (let z = 1.2; z <= 10.9; z += 1.6) { nnCy("wood", A(8.7, z), 0, 0, 0, 0.07, 1.05, "#5a3e2a"); } for (const y of [0.55, 0.98]) nnBx("deco", A(8.7, 6.05), 0, y, 0, 0.04, 0.04, 9.7, "#a8845a");
    for (let z = 1.5; z < 11; z += 1.4) nnP("rocky", A(8.85, z), "lrock", 0, 0.05, 0, 0.6, 0.25, 0.9, "#4a3a34", 0, z, 0);
    // Teo's cache: the strongbox, a lantern, a bedroll under a tarp lean-to, a map and notes pinned to the rock
    ppChest(A(6.0, 1.6, 0)); { const O = A(4.6, 1.6); nnBx("wood", O, 0, 0, 0, 0.6, 0.5, 0.5, "#6a4a32"); nnP("lit", O, "cyl6", 0, 0.62, 0, 0.26, 0.28, 0.26, "#3a3432"); nnP("glow", O, "sph", 0, 0.66, 0, 0.16, 0.2, 0.16, PYC.hot); }
    pyCrates(A(1.9, 1.9), 3); { const O = A(2.2, 9.8, Math.PI / 2); nnBx("fabric", O, 0, 0, 0, 0.9, 0.18, 2.0, "#7a3a26"); nnP("fabric", O, "cyl", 0, 0.2, -0.85, 0.36, 0.9, 0.36, "#8a5a3a", 0, 0, Math.PI / 2); nnP("fabric", O, "box", 0, 1.0, 0.2, 2.0, 0.04, 2.4, "#6a6a4a", 0.9, 0, 0); for (const s of [-1, 1]) nnBx("wood", O, s * 0.95, 0, -0.55, 0.06, 1.7, 0.06, "#5a3e2a"); }
    { const O = ppWallAt(A, W, D, "n", 3.7); ppPanel(O.x, 1.75, O.z + 0.06, 1.3, 0.95, 0, (g2, w, h) => { g2.fillStyle = "#d8c8a0"; g2.fillRect(0, 0, w, h); for (let k = 0; k < 300; k++) { g2.fillStyle = `rgba(90,60,30,${R() * 0.12})`; g2.beginPath(); g2.arc(R() * w, R() * h, 2 + R() * 18, 0, TAU); g2.fill(); }
        g2.strokeStyle = "#5a3a1a"; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(80, 120); g2.lineTo(420, 120); g2.lineTo(560, 380); g2.lineTo(860, 420); g2.stroke(); g2.setLineDash([14, 12]); g2.beginPath(); g2.moveTo(560, 380); g2.lineTo(620, 650); g2.stroke(); g2.setLineDash([]); g2.strokeStyle = "#c82a1a"; g2.lineWidth = 9; g2.beginPath(); g2.moveTo(590, 610); g2.lineTo(650, 690); g2.moveTo(650, 610); g2.lineTo(590, 690); g2.stroke();
        g2.fillStyle = "#3a2210"; g2.font = "italic 44px serif"; g2.fillText("B2", 90, 100); g2.fillText("vent?", 650, 560); g2.fillText("B3", 860, 400); }, 0.12); nnBx("metal", O, -0.6, 2.18, 0.08, 0.05, 0.05, 0.05, "#3a3432"); nnBx("metal", O, 0.6, 2.18, 0.08, 0.05, 0.05, 0.05, "#3a3432"); }
    lite(4.5, 3, "#ffd090", 1.6, 7, 1.0); lite(11, 6, "#ff6a2a", 3.2, 14, -2.0); lite(11.6, 6, "#ff9a5a", 2.4, 8, 1.6); lite(5, 8, "#ffb070", 1.2, 8, 3.2); } });

// ================= MINE LEVEL B3 (pack 118 to 120): the deep vein, a lava fissure, the vent shaft door =================
defPlace("pyB3", { name: "Mine Level B3", w: 26, d: 22, style: "pydeep", indoor: true, wallH: 4.6, veinC: [13, 11],
  grid() { mk(); const g = ppRoom(26, 22); pRect(g, 12, 0, 14, 0, "S"); pRect(g, 25, 16, 25, 18, "S"); pRect(g, 9, 6, 10, 9, " "); pRect(g, 9, 12, 10, 15, " "); pRect(g, 9, 10, 10, 11, "b"); /* fissure and its plank bridge */
    pRect(g, 3, 3, 4, 4, "o"); pRect(g, 20, 4, 21, 5, "o"); pRect(g, 4, 18, 5, 19, "o"); pRect(g, 17, 12, 18, 13, "o"); /* crystal clusters */ pRect(g, 22, 1, 24, 2, "o"); /* survey camp */ pRect(g, 1, 12, 2, 14, "o"); /* steam vent */ return g; },
  arrive: { in: [13.5, 2.6, Math.PI], vent: [23.0, 17.5, Math.PI / 2] },
  portals: [{ t: [13.5, 0.4], to: "pyB2:up", label: "Climb the ladderway back to B2", flat: true }, { t: [25.4, 17.5], to: "pyVent:in", label: "Enter the vent shaft", flat: true }],
  trainers: [[5, 9.5], [18.5, 8], [15.5, 18]], npcs: [["Surveyor", 21.0, 3.4]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 26, D = 22, H = 4.6; ppGravel(A, g, ["#3a2e2a", "#2e2420", "#4a3a34", "#5a2a1a"]);
    ppSides(W, D, (side, L) => { for (let u = 2.5; u < L - 1.5; u += 4) { if ((side === "n" && u > 11 && u < 16) || (side === "e" && u > 15 && u < 20)) continue; ppSet(ppWallAt(A, W, D, side, u), H); } });
    // ember veins in the rock: glowing seams up the walls between the sets
    ppSides(W, D, (side, L) => { for (let u = 4.4; u < L - 2; u += 4) { const O = ppWallAt(A, W, D, side, u); for (let k = 0; k < 4; k++) nnP("glow", O, "box", (ppHash(u, k, 1) - 0.5) * 1.2, 0.6 + k * 0.85, -0.12, 0.05, 0.9, 0.62, k % 2 ? PYC.ember : PYC.hot, 0, 0, (ppHash(u, k, 2) - 0.5) * 1.4); } });
    // the fissure: a crack of lava glow, its broken lip, the plank bridge with rope rails
    nnBx("glow", A(10, 11), 0, -3.2, 0, 2.0, 0.08, 10, "#ff5a1a"); nnBx("glow", A(10, 11), 0, -2.9, 0, 1.0, 0.06, 9.4, "#ffc04a"); for (let z = 6.3; z < 16; z += 0.9) if (z < 9.8 || z > 12.1) for (const x of [8.85, 11.15]) nnP("rocky", A(x, z), "lrock", 0, 0.02, 0, 0.5, 0.22, 0.8, "#6a564c", 0, z * 3, 0);
    { const O = A(10, 11); for (let k = 0; k < 7; k++) nnBx("wood", O, -1.15 + k * 0.38, -0.06, 0, 0.34, 0.1, 2.2, ["#6a4a32", "#5a3e2a"][k % 2]); for (const s of [-1, 1]) { for (const t of [-1.2, 1.2]) nnCy("wood", O, t, 0, s * 1.12, 0.06, 1.05, "#4e3624"); nnBx("deco", O, 0, 0.95, s * 1.12, 2.5, 0.04, 0.04, "#a8845a"); } }
    // crystal clusters, obsidian, a steam vent hissing out of the west wall
    for (const [x, y, s] of [[4, 4, 1.1], [21, 5, 1.0], [5, 19, 1.0], [18, 13, 0.9]]) ppCrystals(A(x, y), s); for (const [x, y] of [[7.5, 2.2], [16.5, 20.2], [23.5, 9.5], [2.2, 7.5]]) pyObsidian(A(x, y), 0.55);
    pySteam(A(1.9, 13.2), 3.6, 0.9); nnP("rocky", A(1.6, 13), "lrock", 0, 0.4, 0, 1.6, 1.2, 2.4, "#3a2e2a", 0, 0.4, 0);
    // the surveyor's camp: a table of charts and core samples, a theodolite, a lamp
    { const O = A(23, 1.9, Math.PI); pyTable(O, false); for (let k = 0; k < 5; k++) nnCy("rocky", O, -0.6 + k * 0.3, 0.78, 0.1, 0.06, 0.35, ["#5a4a42", "#c8963e", "#3a2e2a", "#8a6a4a", "#5a2a1a"][k]); nnBx("deco", O, 0.5, 0.78, -0.1, 0.6, 0.01, 0.45, "#e8dcc0", 0.2);
      nnP("metal", O, "box", 1.8, 0.7, 0.3, 0.05, 1.4, 0.05, "#3a3432", 0.25, 0, 0.25); nnP("metal", O, "box", 1.8, 0.7, 0.3, 0.05, 1.4, 0.05, "#3a3432", -0.25, 0, -0.25); nnP("lit", O, "cyl12", 1.8, 1.45, 0.3, 0.16, 0.4, 0.16, PYC.brass, 0, 0, Math.PI / 2); nnCy("lit", O, -1.6, 0, 0.4, 0.05, 1.6, "#3a3432"); nnP("glow", O, "sph", -1.6, 1.72, 0.4, 0.2, 0.26, 0.2, PYC.hot); }
    // the vent shaft door: an iron hatch in a timber frame, warm air leaking round it; rails from the ladder foot
    { const O = ppWallAt(A, W, D, "e", 17.5); nnBx("wood", O, 0, 3.0, 0.15, 4.0, 0.4, 0.4, "#4e3624"); for (let k = 0; k < 3; k++) nnBx("glow", O, -1.6 + k * 1.6, 3.5, 0.05, 0.6, 0.05, 0.03, PYC.ember); }
    ppRails(A, [[13.5, 1.4], [13.5, 6.0], [16.5, 9.5], [22.5, 15.0], [24.6, 17.5]]);
    for (const [x, y] of [[13.5, 5], [6, 13], [17, 10], [21, 16], [12, 18]]) ppHang(A(x, y), 2.7, H + 0.2, "#ffb060");
    lite(13.5, 4, "#ffc890", 2.0, 10, 3.0); lite(10, 11, "#ff5a1a", 3.0, 13, 0.4); lite(4, 4, "#ff8a3a", 1.8, 8, 1.4); lite(21, 5, "#ff8a3a", 1.8, 8, 1.4); lite(5, 19, "#ff8a3a", 1.6, 8, 1.4); lite(18, 13, "#ff8a3a", 1.6, 8, 1.4); lite(21, 16.5, "#ffc890", 1.8, 9, 3.0);
    // Dec 2: rubble tufts where wild Alienmon live in the depths (encounters 089)
    tallGrass(X(5), Z(14.5), 2.0, 1.5, "minegrass", { name: "B3 vent-side rubble", any: true, dens: 40 }); tallGrass(X(21.5), Z(10.5), 2.2, 1.5, "minegrass", { name: "B3 crystal rubble", any: true, dens: 40 }); tallGrass(X(15.5), Z(6), 2.0, 1.3, "minegrass", { name: "B3 ladder rubble", any: true, dens: 40 }); } });

// ================= THE VENT SHAFT (pack 121 to 123): the climb from B3 to the ledge high on the crater wall =================
defPlace("pyVent", { name: "Vent Shaft", w: 14, d: 18, style: "pymine", indoor: true, wallH: 7.5,
  grid() { mk(); const g = ppRoom(14, 18); pRect(g, 0, 14, 0, 16, "S"); pRect(g, 5, 1, 9, 4, "o"); /* the stair up */ pRect(g, 10, 6, 12, 7, "o"); pRect(g, 1, 6, 2, 8, "o"); /* rock buttresses */ pRect(g, 11, 13, 12, 16, "o"); /* fan housing */ return g; },
  arrive: { in: [2.4, 15.5, -Math.PI / 2], top: [7.5, 7.6, Math.PI] },
  portals: [{ t: [0.4, 15.5], to: "pyB3:vent", label: "Go back down into B3", flat: true }, { t: [7.5, 5.6], to: "out:VSL", label: "Climb the shaft to the Vent Shaft Ledge", flat: true }],
  trainers: [[5.5, 11]], npcs: [],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 14, D = 18, H = 7.5; ppGravel(A, g);
    for (const [side, u] of [["w", 3.5], ["w", 10.5], ["e", 3.5], ["e", 10.5], ["s", 4.5], ["s", 9.5]]) ppSet(ppWallAt(A, W, D, side, u), 4.2);
    // the stair: iron flights climbing north into the dark of the upper shaft
    ppStairUp(A(7.5, 4.95, 0), 4.2, 10, 0.42, 0.4, H, true);
    // the shaft itself: a grated floor over the vent with steam rising past, iron gantries and ladders up the walls
    { const O = A(7, 11.5); nnBx("metal", O, 0, -0.04, 0, 3.6, 0.08, 3.6, "#2a2422"); for (let k = 0; k < 9; k++) nnBx("metal", O, -1.6 + k * 0.4, 0.04, 0, 0.06, 0.04, 3.4, "#4a4442"); nnBx("glow", O, 0, -0.5, 0, 3.2, 0.04, 3.2, "#ff6a1a");
      for (let k = 0; k < 6; k++) nnP("steam", O, "sph", (ppHash(k, 1, 4) - 0.5) * 2, 1.2 + k * 1.1, (ppHash(k, 2, 4) - 0.5) * 2, 1.6 + k * 0.4, 1.3, 1.6 + k * 0.4, "#f4f0ec"); }
    for (const [side, y] of [["w", 4.6], ["e", 5.6]]) { for (let u = 2; u < 16; u += 1) { const O = ppWallAt(A, W, D, side, u + 0.5); nnBx("metal", O, 0, y, 0.6, 1.0, 0.08, 1.2, "#3a3432"); if (u % 2 === 0) { nnBx("metal", O, 0, y - 1.2, 0.3, 0.06, 1.2, 0.06, "#2a2422"); nnBx("metal", O, 0, y + 0.08, 1.15, 0.05, 1.0, 0.05, "#3a3432"); } } const O = ppWallAt(A, W, D, side, 9); nnBx("lit", O, 0, y + 0.95, 1.15, 0.06, 0.06, 14, PYC.brass, side === "w" ? Math.PI / 2 : -Math.PI / 2); }
    for (const [side, u] of [["w", 12.5], ["e", 4.5]]) { const O = ppWallAt(A, W, D, side, u); for (const s of [-0.25, 0.25]) nnBx("metal", O, s, 0, 0.18, 0.06, side === "w" ? 4.6 : 5.6, 0.06, "#3a3432"); for (let y = 0.3; y < (side === "w" ? 4.6 : 5.6); y += 0.35) nnBx("metal", O, 0, y, 0.18, 0.5, 0.04, 0.04, "#4a4442"); }
    // the old fan housing, rock buttresses, warning boards, the updraft lamp
    { const O = A(12.0, 15.0, -Math.PI / 2); nnBx("metal", O, 0, 0, 0, 3.8, 2.6, 1.6, "#4a4442"); nnP("metal", O, "torus", 0, 1.4, 0.82, 2.4, 2.4, 1.0, "#3a3432"); for (let k = 0; k < 5; k++) nnP("metal", O, "box", 0, 1.4, 0.8, 0.3, 1.1, 0.03, "#5a524e", 0, 0, (k * TAU) / 5); nnBx("deco", O, 0, 2.2, 0.82, 1.6, 0.18, 0.01, "#e8b830"); }
    for (const [x, y] of [[11.5, 7], [1.8, 7.2]]) ppPillar(A(x, y), 5.5, 2.0); { const O = A(3.8, 5.2); nnCy("wood", O, 0, 0, 0, 0.06, 1.4, "#5a3e2a"); nnBx("wood", O, 0, 1.3, 0, 1.2, 0.5, 0.05, "#e8b830"); nnBx("deco", O, 0, 1.45, 0.03, 0.9, 0.08, 0.01, "#1a1614"); nnBx("deco", O, 0, 1.33, 0.03, 0.7, 0.06, 0.01, "#1a1614"); }
    for (const [x, y] of [[4, 13], [10, 9], [7.5, 15.5]]) ppHang(A(x, y), 3.2, H + 0.2); ppWallLamp(ppWallAt(A, W, D, "w", 15.5), 2.6, 0.3);
    lite(7, 11.5, "#ff7a2a", 2.6, 12, 0.6); lite(7.5, 6.5, "#ffc890", 2.0, 10, 3.2); lite(4, 13, "#ffc890", 1.8, 9, 3.0); lite(7.5, 2.5, "#ffd8a8", 1.4, 6, 5.5); } });

// ================= THE RELAY TOWER (pack 140 to 143): the lobby, the Trial Floor, the Keeper Room =================
const ppTowerRoom = (A, g, W, D, H, skip) => { ppTiles(A, g, ["#c8c0ba", "#bcb4ae", "#d0c8c2"], null, "plate");
  ppDado(A, W, D, 1.0, H - 0.8, skip, ["#e8c0a8", "#dcb49c", "#f0c8b0"]);
  ppSides(W, D, (side, L) => { for (let u = 2.5; u < L - 1.5; u += 3) { if (skip && skip(side, u)) continue; const O = ppWallAt(A, W, D, side, u); ppIBeam(O, H - 0.1); ppWallLamp(O, 2.8); } });
  for (const [x, y, L, ry] of [[W / 2, 1.3, W - 2.6, 0], [W / 2, D - 1.3, W - 2.6, 0], [1.3, D / 2, D - 2.6, Math.PI / 2], [W - 1.3, D / 2, D - 2.6, Math.PI / 2]]) { nnP("metal", A(x, y, ry), "box", 0, H - 0.35, 0, L, 0.08, 0.36, "#3a3432"); for (let k = 0; k < 3; k++) nnP("deco", A(x, y, ry), "cyl", 0, H - 0.25, -0.1 + k * 0.1, 0.05, L, 0.05, ["#c82a1a", "#2a2a2a", "#d8a24a"][k], 0, 0, Math.PI / 2); } };
const ppRack = (O, h = 2.4) => { nnBx("metal", O, 0, 0, 0, 1.3, h, 0.8, "#2e2a28"); for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) if (ppHash(O.x + r, O.z + c, 3) < 0.6) nnBx("glow", O, -0.42 + c * 0.28, 0.35 + r * 0.28, 0.41, 0.05, 0.05, 0.02, ppHash(O.x + c, O.z + r, 4) < 0.7 ? "#ffb04a" : "#ff4a1a"); for (let r = 0; r < 3; r++) nnBx("lit", O, 0, 0.3 + r * 0.7, 0.41, 1.1, 0.03, 0.01, PYC.brass); };

defPlace("pyT1", { name: "Volcano Relay Tower", w: 16, d: 16, style: "pytower", indoor: true, wallH: 5.4,
  grid() { const g = ppRoom(16, 16); pRect(g, 7, 15, 9, 15, "S"); pRect(g, 6, 1, 10, 4, "o"); /* stair up */ for (const [x, y] of [[3, 5], [12, 5], [3, 10], [12, 10]]) pRect(g, x, y, x, y, "o"); /* iron columns */
    pRect(g, 11, 12, 13, 13, "o"); /* attendant's desk */ pRect(g, 14, 6, 14, 9, "o"); /* signal racks */ pRect(g, 1, 6, 1, 9, "o"); /* bench */ return g; },
  arrive: { in: [8.5, 13.2, 0], up: [8.5, 7.6, Math.PI] },
  portals: [{ t: [8.5, 15.4], to: "out:VRT", label: "Leave the Relay Tower", flat: true }, { t: [8.5, 5.6], to: "pyTrial:in", label: "Climb to the Trial Floor", flat: true }],
  trainers: [], npcs: [["Tower attendant", 12.4, 11.2], ["Visitor", 4.6, 12.6]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 16, D = 16, H = 5.4;
    ppTowerRoom(A, g, W, D, H, (s, u) => (s === "s" && u > 6 && u < 11) || (s === "n" && u > 5 && u < 12) || (s === "e" && u > 5.5 && u < 10.5));
    for (let y = 5; y < 15; y++) nnBx("floor", A(8.5, y + 0.5), 0, -0.04, 0, 2.6, 0.09, 0.97, ["#9a4a32", "#8e442e", "#a65238"][y % 3]); // a red tile runner from the door to the stair
    ppStairUp(A(8.5, 4.95, 0), 4.2, 10, 0.42, 0.4, H, true);
    for (const [x, y] of [[3, 5], [12, 5], [3, 10], [12, 10]]) { const O = A(x + 0.5, y + 0.5); nnBx("basalt", O, 0, 0, 0, 0.9, 0.4, 0.9, bas(O, 2)); for (const r of [0, Math.PI / 2]) { nnBx("metal", O, 0, 0.4, 0, 0.5, H - 0.4, 0.08, "#3a3432", r); } nnBx("metal", O, 0, 0.4, 0, 0.12, H - 0.4, 0.12, "#4a4442"); for (const y2 of [1.4, H - 0.8]) nnP("lit", O, "cyl12", 0, y2, 0, 0.6, 0.12, 0.6, PYC.brass); }
    for (const x of [3.5, 12.5]) nnBx("metal", A(x, 8), 0, H - 0.45, 0, 0.3, 0.32, 5.4, "#3a3432");
    // the great map of Pyros on the west wall, lit by two lamps
    { const O = ppWallAt(A, W, D, "w", 11.5); ppPanel(O.x + 0.05, 2.7, O.z, 4.6, 3.2, Math.PI / 2, ppMapDraw, 0.3); for (const s of [-1, 1]) nnBx("metal", O, s * 2.45, 1.0, 0.08, 0.12, 3.4, 0.16, "#3a3432"); nnBx("metal", O, 0, 4.35, 0.08, 5.0, 0.14, 0.16, "#3a3432"); nnBx("metal", O, 0, 1.0, 0.08, 5.0, 0.14, 0.16, "#3a3432"); for (const s of [-1, 1]) ppWallLamp({ ...O, x: O.x }, 4.6, 0.5); }
    // the attendant's desk: a brass-topped counter, a ledger, a speaking tube and the radio set
    { const O = A(12.5, 13.0, Math.PI); nnBx("basalt", O, 0, 0, 0, 3.0, 1.0, 1.4, bas(O, 3)); nnBx("lit", O, 0, 1.0, 0, 3.2, 0.08, 1.6, PYC.brass); nnBx("deco", O, 0.6, 1.08, 0.1, 0.6, 0.05, 0.42, "#6a2a1a", 0.15); nnBx("deco", O, 0.6, 1.13, 0.1, 0.56, 0.01, 0.38, "#f0e4c4", 0.15); nnP("lit", O, "dome", -0.9, 1.08, 0.2, 0.22, 0.16, 0.22, PYC.brass);
      nnBx("metal", O, -0.3, 1.08, -0.4, 0.9, 0.55, 0.45, "#3a3432"); nnP("lit", O, "cyl12", -0.5, 1.4, -0.16, 0.16, 0.03, 0.16, PYC.brass, Math.PI / 2, 0, 0); nnBx("glow", O, -0.05, 1.42, -0.17, 0.3, 0.12, 0.01, "#ffb04a"); nnCy("lit", O, 1.3, 1.08, -0.5, 0.04, 1.6, PYC.brass); }
    // the signal racks along the east wall, the bench and a banner of the trials either side of the stair
    for (let k = 0; k < 3; k++) ppRack(A(14.6, 6.4 + k * 1.3, -Math.PI / 2), 2.4); { const O = A(1.6, 7.5, Math.PI / 2); pyBench(O); pyBench(A(1.6, 9.2, Math.PI / 2)); }
    for (const s of [-1, 1]) { const O = ppWallAt(A, W, D, "n", 8.5 + s * 4.0); ppPanel(O.x, 3.0, O.z + 0.05, 1.3, 2.4, 0, ppCrestDraw("#5a1a14", "#d8a24a"), 0.18); nnBx("metal", O, 0, 4.25, 0.08, 1.6, 0.08, 0.08, "#3a3432"); }
    ppBrazier(A(4.0, 14.2)); ppBrazier(A(13.0, 14.6));
    for (const [x, y] of [[5.5, 8], [11.5, 8], [8.5, 11]]) ppHang(A(x, y), 3.4, H + 0.1);
    lite(8.5, 9, "#ffe0b0", 3.0, 14, 4.2); lite(3, 11.5, "#ffd090", 1.8, 9, 3.2); lite(13, 12, "#ffd090", 1.6, 8, 2.6); lite(8.5, 4, "#ffb860", 1.6, 7, 2.0); } });

defPlace("pyTrial", { name: "Relay Tower Trial Floor", w: 16, d: 16, style: "pytower", indoor: true, wallH: 5.4,
  grid() { const g = ppRoom(16, 16); pRect(g, 7, 0, 9, 0, "S"); pRect(g, 7, 12, 9, 14, " "); /* the stairwell down */ for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) pRect(g, x, y, x, y, "o"); /* braziers */ pRect(g, 1, 5, 1, 9, "o"); pRect(g, 14, 5, 14, 9, "o"); /* stands */ return g; },
  arrive: { in: [8.5, 9.6, 0], keeper: [8.5, 2.6, Math.PI] },
  portals: [{ t: [8.5, 11.3], to: "pyT1:up", label: "Go back down to the lobby", flat: true }, { t: [8.5, 0.4], to: "pyKeeper:in", label: "Enter the Keeper Room", flat: true }],
  trainers: [[4.6, 5.5], [12.4, 5.5]], npcs: [["Referee", 8.5, 4.4]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 16, D = 16, H = 5.4;
    ppTowerRoom(A, g, W, D, H, (s, u) => (s === "n" && u > 6 && u < 11) || (s === "w" && u > 4 && u < 11) || (s === "e" && u > 4 && u < 11));
    // the battle floor: a heat-tile oval with a brass ring and a centre line, the trainers' marks either side
    for (let y = 2; y < 11; y++) for (let x = 2; x < 14; x++) { const dx = (x + 0.5 - 8.5) / 6, dy = (y + 0.5 - 6) / 4.2; if (dx * dx + dy * dy < 1) nnBx("floor", A(x + 0.5, y + 0.5), 0, -0.035, 0, 0.98, 0.08, 0.98, ["#e89a7a", "#dc8e70", "#f0a282"][(x + y) % 3]); }
    for (let k = 0; k < 56; k++) { const a0 = (k / 56) * TAU, a1 = ((k + 0.8) / 56) * TAU, x0 = 8.5 + Math.cos(a0) * 6, z0 = 6 + Math.sin(a0) * 4.2, x1 = 8.5 + Math.cos(a1) * 6, z1 = 6 + Math.sin(a1) * 4.2; nnP("lit", A((x0 + x1) / 2, (z0 + z1) / 2), "box", 0, 0.05, 0, 0.1, 0.02, Math.hypot(x1 - x0, z1 - z0), PYC.brass, 0, Math.atan2(x1 - x0, z1 - z0), 0); }
    nnBx("lit", A(8.5, 6), 0, 0.04, 0, 0.1, 0.02, 8.2, PYC.brass); for (const x of [4.6, 12.4]) nnP("glow", A(x, 5.5), "cyl12", 0, 0.05, 0, 1.4, 0.02, 1.4, PYC.ember);
    ppStairDown(A(8.5, 11.95, Math.PI), 3, 3);
    // stands for the watchers along both sides, braziers in the corners, heat lamps on the girders
    for (const [x, ry] of [[1.6, Math.PI / 2], [14.4, -Math.PI / 2]]) for (let t = 0; t < 2; t++) { const O = A(x, 7.5, ry); nnBx("basalt", O, 0, 0, -t * 0.5, 5.0, 0.45 * (t + 1), 0.55, bas(O, 4 + t)); for (let u = -2.1; u < 2.2; u += 0.9) nnBx("deco", O, u, 0.45 * (t + 1), -t * 0.5, 0.7, 0.06, 0.45, (Math.round(u * 2) + t) % 2 ? "#7a2a1a" : "#a8783a"); }
    for (const [x, y] of [[1.5, 1.5], [14.5, 1.5], [1.5, 14.5], [14.5, 14.5]]) ppBrazier(A(x, y), 1.1);
    for (const x of [4.5, 12.5]) { nnBx("metal", A(x, 7), 0, H - 0.45, 0, 0.3, 0.32, 12, "#3a3432"); for (const z of [3, 6, 9]) { const O = A(x, z); nnP("metal", O, "cone", 0, H - 0.9, 0, 0.6, 0.4, 0.6, "#3a3432"); nnP("glow", O, "sph", 0, H - 1.1, 0, 0.3, 0.16, 0.3, "#ff8a3a"); } }
    for (const s of [-1, 1]) { const O = ppWallAt(A, W, D, "n", 8.5 + s * 3.6); ppPanel(O.x, 2.9, O.z + 0.05, 1.4, 2.6, 0, ppCrestDraw("#3a1410", "#ff9a3a"), 0.25); }
    { const O = A(8.5, 4.0); nnBx("metal", O, 0, 0, -0.3, 0.1, 1.9, 0.1, "#3a3432"); nnP("lit", O, "torus", 0, 1.9, -0.3, 0.6, 0.6, 0.6, PYC.brass); }
    lite(8.5, 6, "#ffe0b0", 3.2, 15, 4.6); lite(1.5, 1.5, "#ff9a4a", 1.6, 7, 1.6); lite(14.5, 1.5, "#ff9a4a", 1.6, 7, 1.6); lite(1.5, 14.5, "#ff9a4a", 1.6, 7, 1.6); lite(14.5, 14.5, "#ff9a4a", 1.6, 7, 1.6); } });

defPlace("pyKeeper", { name: "Keeper Room", w: 14, d: 14, style: "pytower", indoor: true, wallH: 5.4,
  grid() { const g = ppRoom(14, 14); pRect(g, 6, 13, 8, 13, "S"); pRect(g, 4, 1, 10, 3, "o"); /* the Keeper's dais */ pRect(g, 1, 5, 1, 8, "o"); pRect(g, 12, 5, 12, 8, "o"); /* lava basins */ pRect(g, 1, 11, 2, 12, "o"); pRect(g, 11, 11, 12, 12, "o"); /* trophy cases */ return g; },
  arrive: { in: [7.5, 11.2, 0] },
  portals: [{ t: [7.5, 13.4], to: "pyTrial:keeper", label: "Back to the Trial Floor", flat: true }],
  trainers: [[7.5, 5.0]], npcs: [],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 14, D = 14, H = 5.4;
    ppTowerRoom(A, g, W, D, H, (s, u) => (s === "s" && u > 5 && u < 10) || (s === "n" && u > 3.5 && u < 11) || ((s === "w" || s === "e") && u > 4.5 && u < 9));
    for (let y = 4; y < 13; y++) nnBx("floor", A(7.5, y + 0.5), 0, -0.04, 0, 2.6, 0.09, 0.97, ["#9a4a32", "#8e442e", "#a65238"][y % 3]);
    // the dais: three basalt steps, the Keeper's seat of riveted iron and brass, the great crest behind
    { const O = A(7.5, 2.0); for (let k = 0; k < 3; k++) nnBx("carve", O, 0, k * 0.22, 1.1 - k * 0.45, 7.0 - k * 0.8, 0.22, 2.0 - k * 0.6, ["#e8e0dc", "#dcd4d0", "#f0e8e4"][k]); nnBx("metal", O, 0, 0.66, 0.2, 1.6, 0.55, 1.0, "#3a3432"); nnBx("metal", O, 0, 1.2, -0.2, 1.6, 1.9, 0.2, "#3a3432"); for (const s of [-1, 1]) { nnBx("lit", O, s * 0.85, 0.66, 0.1, 0.16, 0.95, 1.0, PYC.brass); nnP("lit", O, "gear", s * 0.85, 2.2, -0.2, 0.7, 0.7, 0.4, PYC.brass); }
      nnBx("fabric", O, 0, 1.22, 0.2, 1.4, 0.12, 0.85, "#7a1a12"); }
    { const O = ppWallAt(A, W, D, "n", 7.5); ppPanel(O.x, 3.3, O.z + 0.05, 2.6, 2.9, 0, ppCrestDraw("#2a0e0a", "#e8b04a"), 0.35); for (const s of [-1, 1]) { nnBx("metal", O, s * 1.45, 1.6, 0.1, 0.14, 3.5, 0.18, "#3a3432"); ppWallLamp({ ...O }, 4.2, 0.4); } }
    // lava basins either side: iron troughs of glowing slag behind heat shields
    for (const x of [1.6, 12.4]) { const O = A(x, 6.5, x < 7 ? Math.PI / 2 : -Math.PI / 2); nnBx("metal", O, 0, 0, 0, 3.6, 0.9, 0.9, "#3a3432"); nnBx("glow", O, 0, 0.82, 0, 3.3, 0.04, 0.7, "#ff5a1a"); for (let k = 0; k < 4; k++) nnP("glow", O, "ico0", -1.2 + k * 0.8, 0.86, (ppHash(k, x, 1) - 0.5) * 0.4, 0.3, 0.12, 0.3, PYC.hot); nnBx("lit", O, 0, 0.9, 0.48, 3.7, 0.06, 0.06, PYC.brass); }
    // trophy cases of past challengers' badges, braziers by the dais, banners down the walls
    for (const [x, y, ry] of [[1.9, 11.9, Math.PI / 2], [12.1, 11.9, -Math.PI / 2]]) { const O = A(x, y, ry); nnBx("basalt", O, 0, 0, 0, 1.8, 0.9, 1.0, bas(O, 6)); nnBx("metal", O, 0, 0.9, 0, 1.8, 1.4, 0.9, "#3a3432"); nnBx("glow", O, 0, 0.95, 0.44, 1.6, 1.3, 0.02, "#2a1410"); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) nnP("lit", O, "gear", -0.6 + c * 0.4, 1.15 + r * 0.4, 0.3, 0.24, 0.24, 0.1, r % 2 ? "#c8c0b8" : PYC.brass); }
    for (const s of [-1, 1]) ppBrazier(A(7.5 + s * 4.3, 3.6), 1.15);
    for (const [x, y] of [[4.5, 7], [10.5, 7], [7.5, 10]]) ppHang(A(x, y), 3.4, H + 0.1, "#ffb060");
    lite(7.5, 5, "#ffd8a8", 3.0, 13, 4.2); lite(1.6, 6.5, "#ff5a1a", 2.0, 8, 1.2); lite(12.4, 6.5, "#ff5a1a", 2.0, 8, 1.2); lite(7.5, 2.2, "#ffb860", 2.0, 8, 2.6); } });

// ================= THE HELIX LAB IN THE ABANDONED SMELTER (pack 150 to 152) =================
defPlace("pyHelix", { name: "Abandoned Smelter", w: 20, d: 12, style: "pylab", indoor: true, wallH: 3.8,
  grid() { const g = ppRoom(20, 12); pRect(g, 9, 11, 11, 11, "S"); pRect(g, 8, 1, 11, 3, "o"); /* the old crucible furnace */ pRect(g, 2, 1, 3, 2, "o"); pRect(g, 16, 1, 17, 2, "o"); /* specimen tanks */ pRect(g, 2, 6, 5, 6, "o"); pRect(g, 14, 6, 17, 6, "o"); /* lab benches */
    pRect(g, 18, 4, 18, 9, "o"); /* server racks */ pRect(g, 1, 4, 1, 8, "o"); /* shelves */ pRect(g, 2, 9, 3, 10, "o"); /* ore sacks */ return g; },
  arrive: { in: [10.5, 9.2, 0] },
  portals: [{ t: [10.5, 11.4], to: "out:AS", label: "Leave the smelter", flat: true }],
  trainers: [[6, 8.6], [14.5, 8.6]], npcs: [["Helix scientist", 12.8, 4.8]],
  dress({ X, Z, g, lite }) { const A = ppA(X, Z), W = 20, D = 12, H = 3.8; ppTiles(A, g, ["#a8a09a", "#9e9690", "#b2aaa4"], null, "plate");
    // the old crucible furnace on the north wall, relit by Helix: brick hood, the glowing crucible, a slag channel across the floor
    { const O = A(10, 2.0); nnBx("floor", O, 0, 0, -0.2, 4.0, 1.4, 2.2, "#c8908a"); nnBx("basalt", O, 0, 1.4, -0.4, 4.2, H - 1.4, 1.8, bas(O, 3)); nnBx("glow", O, 0, 0.3, 0.92, 1.6, 0.9, 0.02, PYC.ember); for (let k = 0; k < 6; k++) nnBx("metal", O, -0.75 + k * 0.3, 0.3, 0.95, 0.05, 0.9, 0.04, "#2a2422");
      nnP("metal", O, "cyl12", 1.4, 1.65, 0.6, 0.9, 0.6, 0.9, "#3a3432"); nnP("glow", O, "cyl12", 1.4, 1.96, 0.6, 0.74, 0.02, 0.74, "#ffb04a"); nnBx("deco", O, 0, 2.6, 0.55, 3.0, 0.3, 0.02, "#2a2422"); for (let k = 0; k < 5; k++) nnBx("glow", O, -1.2 + k * 0.6, 2.62, 0.57, 0.3, 0.06, 0.01, k % 2 ? "#3affb0" : "#ffb04a"); }
    for (let x = 10.6; x < 17.5; x += 1) nnBx("glow", A(x, 4.5), 0, 0.02, 0, 1.0, 0.02, 0.36, x < 13 ? "#ff7a2a" : "#ff5a1a"); for (const s of [-1, 1]) nnBx("metal", A(14, 4.5 + s * 0.24), 0, 0, 0, 7.2, 0.08, 0.06, "#3a3432");
    // specimen tanks with something curled in the orange glow, lab benches of glassware, the console
    for (const [x, y, col] of [[2.5, 1.5, "#ff8a3a"], [16.5, 1.5, "#3affb0"]]) { const O = A(x + 0.5, y + 0.5); nnP("metal", O, "cyl12", 0, 0.25, 0, 1.6, 0.5, 1.6, "#3a3432"); nnP("metal", O, "cyl12", 0, 2.85, 0, 1.6, 0.4, 1.6, "#3a3432"); nnP("glow", O, "cyl12", 0, 1.15, 0, 1.25, 1.3, 1.25, col); nnP("lit", O, "blob", 0, 1.55, 0, 0.7, 0.8, 0.6, "#2a1a14", 0.4, 0, 0);
      const m = add(new THREE.CylinderGeometry(0.72, 0.72, 2.1, 20, 1, true), thM("pyTankGlass", () => std({ color: "#ffe0c8", roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide })), [X(x + 0.5), 1.55, Z(y + 0.5)]); m.name = "nocol"; for (const s of [-1, 1]) nnP("metal", O, "cyl", s * 0.5, 3.4, 0, 0.12, 0.8, 0.12, "#4a4442"); }
    for (const [x0, y] of [[2, 6], [14, 6]]) { const O = A(x0 + 2, y + 0.5); nnBx("lit", O, 0, 0.88, 0, 4.0, 0.06, 0.9, "#a8a09a"); for (const s of [-1.8, 1.8]) for (const t of [-0.35, 0.35]) nnBx("metal", O, s, 0, t, 0.06, 0.88, 0.06, "#4a4442"); nnBx("metal", O, 0, 0.25, 0, 3.8, 0.04, 0.8, "#4a4442");
      for (let k = 0; k < 6; k++) { const u = -1.6 + k * 0.64, col = ["#ff8a3a", "#3affb0", "#ffd23a"][k % 3]; if (k % 2 === 0) { nnP("lit", O, "sph", u, 1.06, -0.1, 0.24, 0.22, 0.24, "#f0e0d0"); nnSp("glow", O, u, 1.03, -0.1, 0.08, col); nnCy("lit", O, u, 1.14, -0.1, 0.03, 0.18, "#f0e0d0"); } else { for (let j = 0; j < 3; j++) nnCy("glow", O, u - 0.12 + j * 0.12, 0.91, 0.2, 0.025, 0.12 + j * 0.05, col); nnBx("lit", O, u, 0.91, 0.2, 0.42, 0.04, 0.1, "#3a3432"); } }
      nnBx("deco", O, 1.2, 0.91, -0.25, 0.5, 0.02, 0.36, "#f0f0e8", -0.2); }
    // server racks on the east wall, supply shelves on the west, ore sacks by the door, Helix crates
    for (let k = 0; k < 4; k++) ppRack(A(18.6, 4.5 + k * 1.4, -Math.PI / 2), 2.6);
    for (let k = 0; k < 3; k++) { const O = A(1.4, 4.6 + k * 1.6, Math.PI / 2); for (let r = 0; r < 4; r++) nnBx("metal", O, 0, 0.3 + r * 0.6, 0, 1.5, 0.05, 0.5, "#6a625e"); for (const s of [-0.72, 0.72]) nnBx("metal", O, s, 0, 0, 0.05, 2.3, 0.5, "#4a4442"); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) nnBx("lit", O, -0.45 + c * 0.45, 0.35 + r * 0.6, 0, 0.36, 0.3, 0.38, ["#c8b088", "#5a5250", "#e8e0d0"][(r + c + k) % 3]); }
    for (let k = 0; k < 4; k++) nnP("fabric", A(2.3 + (k % 2) * 0.9, 9.4 + Math.floor(k / 2) * 0.8), "blob", 0, 0.36, 0, 0.8, 0.75, 0.6, "#8a6a4a", 0, k, 0); pyCrates(A(16.8, 10.0), 3);
    // the Helix mark stencilled on the floor, a chalkboard of formulae, the chain they cut off the door
    { const O = A(10.5, 7.2); for (let k = 0; k < 14; k++) { const t = k * 0.45; for (const ph of [0, Math.PI]) nnP("glow", O, "cyl", -1.5 + k * 0.23, 0.04, Math.sin(t + ph) * 0.45, 0.14, 0.01, 0.14, ph ? "#3affb0" : "#ff8a3a"); } }
    { const O = ppWallAt(A, W, D, "s", 15.5); ppPanel(O.x, 2.0, O.z - 0.05, 2.2, 1.1, Math.PI, (g2, w, h) => { g2.fillStyle = "#1e2420"; g2.fillRect(0, 0, w, h); g2.strokeStyle = "#7a5a3a"; g2.lineWidth = 24; g2.strokeRect(0, 0, w, h); g2.fillStyle = "rgba(240,240,230,0.85)"; g2.font = "38px monospace";
        ["Fe + heat -> ?", "core temp 1180 C", "vent B3: yes", "DRILL KEY = gate"].forEach((t, i) => g2.fillText(t, 60, 110 + i * 92)); g2.strokeStyle = "rgba(240,240,230,0.7)"; g2.lineWidth = 4; g2.beginPath(); for (let x = 0; x < 260; x += 4) g2.lineTo(700 + x, 300 - Math.sin(x / 30) * 80); g2.stroke(); }, 0.12); }
    { const O = A(9.4, 10.3); for (let k = 0; k < 7; k++) nnP("metal", O, "torus", (k - 3) * 0.16, 0.04, (k % 2) * 0.08, 0.24, 0.24, 0.5, "#4a4442", Math.PI / 2, 0, k * 0.7); }
    for (const [x, y] of [[5.5, 4.5], [14.5, 4.5], [10.5, 8.5], [5, 9.5], [15, 9.5]]) { nnBx("metal", A(x, y), 0, 3.5, 0, 1.4, 0.08, 0.3, "#4a4442"); nnBx("glow", A(x, y), 0, 3.44, 0, 1.2, 0.04, 0.2, "#fff0e0"); }
    lite(10, 6, "#ffe8d8", 2.6, 14, 3.2); lite(10, 2.6, "#ff7a2a", 2.4, 9, 1.0); lite(3, 2, "#ff8a3a", 1.6, 7, 1.6); lite(17, 2, "#3affb0", 1.6, 7, 1.6); lite(17, 8, "#fff0e0", 1.4, 8, 3.0); lite(3, 8, "#fff0e0", 1.4, 8, 3.0); } });

// ---------- the doors out in the world (world grid coordinates; the game bends them onto the ground) ----------
OUTPORTALS.push(
  { scene: "AR", at: [93.5, 103.4], arrive: [93.5, 106.1], to: "pyLift:in", label: "Enter the Great Lift" },
  { scene: "VSL", at: [211, -17.1], arrive: [211, -14.4], to: "pyVent:top", label: "Climb down into the vent shaft" },
  { scene: "VRT", at: [145, -12.6], arrive: [145, -9.9], to: "pyT1:in", label: "Enter the Volcano Relay Tower" },
  { scene: "AS", at: [235, 74.4], arrive: [235, 77.1], to: "pyHelix:in", label: "Slip into the Abandoned Smelter" });
