// ================= PYROS SCENES (world 7: Cinder Hollow, the Old Basalt mines and the Volcano Tower) =================
// 45 areas on the same 30 x 30 grid as the other worlds (1 tile = 1 m), x 10..249, z -30..209 (row r at z = -30 + 30r):
// r0  UST Upper Spring Terraces - CL Crater Lookout - VRT Volcano Relay Tower - CRP Crater Rim Path - VSL Vent Shaft Ledge
// r1  EHG Ember Hollow Grove - HST Hot Spring Terraces - ASW Ashen Switchbacks - BCS Basalt Column Steps - MSH Mine Shaft Hollows - DME Deep Mines Entrance
// r2  GML Gate Mouth Ledge (spawn) - QC Quiet Court - LS Lift Square - FY Forge Yard - LF Lava Fork - CS Cinder Slope - MFB Magma Flow Bend - SVF Steam Vent Fields
// r3  ILP Iron Landing Pad - LH Lane Homes - MR Market Row - RY Railyard - BC Basalt Crossroads - MJ Mine Junction - DS7 Drill Site Seven - AS Abandoned Smelter
// r4  RF Rockroot Farmstead - AR Ash Run (the Great Lift) - LRT Lava Rail Trestles - LLS Lava Lake Shore - FRO Furnace Ridge Overlook - SP Sulfur Pits
// r5  OQ Obsidian Quarry - LRB Lava River Bank - AF Ashfall Flats - OGF Obsidian Glass Fields - GSM Glass Spire Maze
// r6  SC Scorch Canyon - MPA Magma Pit Arena - CFP Cooled Flow Plain
// r7  LSL Lava Sea Lookout - IBS Iron Bridge Span - LI Lava Islands - IC Islet Chain
const pyO = (X, Y, x, z, ry = 0) => ({ x: X + x, z: Y + z, ry });
// door paths: a short walk from each building's south door down to a row that is already walkable
const pyDoors = (X, Y, bld, t = ",") => { for (const b of bld) { const dx = X + b[1] + Math.floor(b[3] / 2), dy = Y + b[2] + b[4]; let y = dy; while (y < dy + 6 && !"pPs,.gkf".includes(at(dx, y))) y++; tLine(dx, dy, dx + 0.5, y + 0.5, 3, t); } };
// the lava rivers, in world tiles: each scene paints the part that runs through it
const PYRIVERS = [
  [[156, 33], [150, 40], [147, 49], [139, 53], [130, 54], [125, 53]], // Lava Fork west into the Forge Yard basin
  [[147, 49], [150, 56], [151, 60], [153, 70], [152, 80], [149, 90], [146, 97]], // Lava Fork south through Basalt Crossroads to the lake
  [[139, 108], [130, 110], [120, 108], [113, 112], [110, 120], [106, 131], [109, 142], [110, 150], [113, 159], [114, 165]] ]; // the lake's outflow past the trestles and the river bank into Scorch Canyon
const pyLava = (X, Y, pts, w = 4) => { for (let i = 0; i + 1 < pts.length; i++) tLineIn(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, "w", null, X, Y); };
// a scene: crag all round, a hub of ember grass or ash, extra blobs, the rivers, then the scene's own ground; tall-grass patches, a quest stele and landmarks on top
const pyW = (id, gx, gy, name, o = {}) => { const hub = o.hub || [15, 15];
  TS({ id, gx, gy, name, hub, wild: !o.town, bld: o.bld, ...(o.opt || {}),
    ground(X, Y) { if (o.base) fillT(X, Y, X + 29, Y + 29, o.base); if (o.r !== 0) tBlob(X + hub[0], Y + hub[1], (o.r ?? 10) + (o.town ? 0 : 1.6), o.hubT || "g", 0.32, gx * 0.13 + gy * 0.07);
      for (const [x, y, r, t, amp] of o.blobs || []) tBlob(X + x, Y + y, r, t || "g", amp ?? 0.3, x * 0.7 + y * 0.3 + gx * 0.01);
      if (!o.base) for (const rv of PYRIVERS) pyLava(X, Y, rv); if (o.ground) o.ground(X, Y); },
    after(X, Y) { if (o.after) o.after(X, Y); if (o.bld) pyDoors(X, Y, o.bld, o.town ? "p" : ","); },
    build(X, Y) { for (const [x, y, rx, rz, k, n] of o.grass || []) tgW(X + x, Y + y, rx, rz, k, { name: n }); if (o.quest) pyQuest(X + o.quest[0], Y + o.quest[1], o.quest[2], o.quest[3], o.quest[4] || 0); if (o.build) o.build(X, Y); } }); };
// standard town roads: a main street east-west and one north-south, a plaza where they cross, a back lane
const pyTown = (X, Y, o = {}) => { const ry = o.ry ?? 13, rx = o.rx ?? 15; tLine(X, Y + ry, X + 29, Y + ry, 5, "p"); tLine(X + rx, Y, X + rx, Y + 29, 5, "p"); ellT(X + rx, Y + ry, o.pr ?? 5, o.pz ?? 3.6, "P"); if (o.lane !== false) tLine(X + 1, Y + (o.lane ?? 26), X + 28, Y + (o.lane ?? 26), 3.4, "p"); };

// ================= landmark builders =================
// a framed doorway on a south face (local z = zf): the dark opening the game rings with light, an iron frame, a brass lintel and two caged lamps
const pyDoorway = (O, zf, w = 3, h = 3.3) => { nnBx("glow", O, 0, 0, zf + 0.03, w, h, 0.05, "#14100a");
  for (const s of [-1, 1]) { nnBx("metal", O, s * (w / 2 + 0.2), 0, zf + 0.12, 0.4, h + 0.15, 0.3, "#3a3432"); nnBx("metal", O, s * (w / 2 + 0.62), h - 0.55, zf + 0.25, 0.06, 0.06, 0.4, "#2a2422"); nnBx("glow", O, s * (w / 2 + 0.62), h - 0.95, zf + 0.42, 0.2, 0.3, 0.2, PYC.hot); }
  nnBx("lit", O, 0, h + 0.05, zf + 0.15, w + 1.0, 0.42, 0.36, PYC.brass); for (let k = -2; k <= 2; k++) nnSp("glow", O, k * (w / 5), h + 0.26, zf + 0.35, 0.05, PYC.ember); };
// a riveted iron-and-basalt block: plinth, walls, brass bands, corner piers, glowing windows on the faces, a plated roof
const pyBlock = (O, w, d, h, o = {}) => { const wall = o.wall || "#a49490";
  nnBx("basalt", O, 0, 0, 0, w + 0.5, 0.9, d + 0.5, bas(O, 1)); nnBx("carve", O, 0, 0.9, 0, w, h - 0.9, d, wall);
  for (let y = 2.4; y < h - 0.6; y += 2.6) nnBx("lit", O, 0, y, 0, w + 0.1, 0.16, d + 0.1, "#8a6a3a");
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { nnBx("basalt", O, a * w / 2, 0, b * d / 2, 0.95, h + 0.35, 0.95, bas(O, 2 + a + b)); nnBx("lit", O, a * w / 2, h + 0.35, b * d / 2, 1.1, 0.22, 1.1, PYC.brass); }
  nnBx("metal", O, 0, h, 0, w + 0.7, 0.4, d + 0.7, "#3a3230"); nnBx("metal", O, 0, h + 0.4, 0, w - 0.6, 0.3, d - 0.6, "#2e2826");
  const win = (lx, lz, ry) => { const P = { x: 0, z: 0 }; nnP("glow", O, "box", lx, o.winY ?? 3.4, lz, 0.9, 1.3, 0.05, o.winC || "#ffb060", 0, ry, 0); nnP("metal", O, "box", lx, (o.winY ?? 3.4) - 0.75, lz, 1.2, 0.14, 0.24, "#3a3432", 0, ry, 0); nnP("metal", O, "box", lx, (o.winY ?? 3.4) + 0.72, lz, 1.2, 0.14, 0.24, "#3a3432", 0, ry, 0); };
  for (let u = -w / 2 + 2; u <= w / 2 - 2; u += 2.6) { if (Math.abs(u) > (o.doorW ?? 2.4)) win(u, d / 2 + 0.03, 0); win(u, -d / 2 - 0.03, Math.PI); }
  for (let u = -d / 2 + 2; u <= d / 2 - 2; u += 2.6) { win(w / 2 + 0.03, u, Math.PI / 2); win(-w / 2 - 0.03, u, -Math.PI / 2); } };
// a steel headframe over a shaft: two A-legs, cross bracing, the sheave wheel on top with its spokes and a glowing hub
const pyHeadframe = (O, h = 14, x = 0, z = 0, y0 = 0) => { const st = "#4a3e38";
  for (const s of [-1, 1]) for (const t of [-1, 1]) nnXBeam("metal", O, [x + s * 2.2, y0, z + t * 1.4], [x + s * 0.5, y0 + h, z + t * 0.4], 0.16, st);
  for (let y = y0 + 2.5; y < y0 + h - 1; y += 2.8) { const f = (y - y0) / h, sx = 2.2 - 1.7 * f, sz = 1.4 - 1.0 * f; for (const t of [-1, 1]) nnXBeam("metal", O, [x - sx, y, z + t * sz], [x + sx, y, z + t * sz], 0.09, st); for (const s of [-1, 1]) nnXBeam("metal", O, [x + s * sx, y, z - sz], [x + s * sx, y, z + sz], 0.08, st); }
  nnBx("metal", O, x, y0 + h, z, 1.6, 0.3, 1.4, "#3a3230"); nnP("metal", O, "ring", x, y0 + h + 1.5, z, 3.0, 2.0, 3.0, "#6a5a4a", Math.PI / 2, 0, 0);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; nnXBeam("metal", O, [x + Math.cos(a) * 1.45, y0 + h + 1.5 + Math.sin(a) * 1.45, z], [x - Math.cos(a) * 1.45, y0 + h + 1.5 - Math.sin(a) * 1.45, z], 0.05, "#5a4a3e"); }
  nnSp("glow", O, x, y0 + h + 1.5, z, 0.22, PYC.ember); nnBx("glow", O, x, y0 + h + 3.15, z, 0.3, 0.3, 0.3, "#ff5a2a"); };
// the Great Lift house on Ash Run: an 11 x 10 iron hall with the lift's tall headframe rising out of its roof, the door facing the run
const pyLiftHouse = (x, z) => { const O = { x, z, ry: 0 }, w = 11, d = 10, h = 7.2; pyBlock(O, w, d, h, { doorW: 2.6 }); pyDoorway(O, d / 2, 3.2, 3.5);
  nnBx("lit", O, 0, 4.4, d / 2 + 0.06, 5.2, 1.1, 0.12, "#3a2a22"); for (let k = -2; k <= 2; k++) nnBx("glow", O, k * 0.95, 4.72, d / 2 + 0.14, 0.62, 0.44, 0.03, PYC.ember);
  pyHeadframe(O, 13, 0, -1, h + 0.7); for (const s of [-1, 1]) { pyChimney(O, 4.2, s * 4.0, -3.4, h + 0.7); nnXBeam("metal", O, [s * 5.6, 0.5, d / 2 - 1], [s * 5.6, h, d / 2 - 1], 0.14, "#5a4a3e"); }
  pyPipes({ x: x - w / 2 - 0.5, z: z + 1, ry: Math.PI / 2 }, 6, 1.2); pyGauge({ x: x + w / 2 + 0.7, z: z + 3.5, ry: -Math.PI / 2 }); };
// the Vent Shaft house on the ledge: a 10 x 8 hall over the top of the Vent Shaft Climb, a small headframe and a steam stack
const pyShaftHouse = (x, z) => { const O = { x, z, ry: 0 }, w = 10, d = 8, h = 6.2; pyBlock(O, w, d, h, { doorW: 2.4, wall: "#a8968e" }); pyDoorway(O, d / 2, 3.0, 3.3);
  pyHeadframe(O, 8, 0, -0.5, h + 0.7); pyChimney(O, 3.6, 3.4, -2.4, h + 0.7); pySteam({ x: x + 3.4, z: z - 2.4 }, 9, 0.8); pyNotice({ x: x - 3.2, z: z + d / 2 + 0.6, ry: 0 }); };
// the Volcano Relay Tower: a 16 x 16 basalt base, four storeys of iron stepping in, a lattice mast with the relay dish and a red beacon
const pyRelayTower = (x, z) => { const O = { x, z, ry: 0 }; pyBlock(O, 16, 16, 7.5, { doorW: 2.6, wall: "#a09092" }); pyDoorway(O, 8, 3.4, 3.8);
  let y = 7.9; for (const [s, h] of [[14, 5.4], [12.5, 5.4], [11, 5.4], [9.5, 5.0]]) { nnBx("carve", O, 0, y, 0, s, h - 0.4, s, "#a8949a"); nnBx("lit", O, 0, y + h - 0.4, 0, s + 0.4, 0.3, s + 0.4, PYC.brass);
    for (const [a, b, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) for (const u of [-s / 4, s / 4]) nnP("glow", O, "box", a ? a * (s / 2 + 0.03) : u, y + h * 0.5, b ? b * (s / 2 + 0.03) : u, 1.1, 1.8, 0.05, "#ffa050", 0, ry, 0);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnBx("basalt", O, a * s / 2, y, b * s / 2, 0.8, h, 0.8, bas(O, 7)); y += h; }
  for (const s of [-1, 1]) for (const t of [-1, 1]) nnXBeam("metal", O, [s * 3.5, y, t * 3.5], [s * 0.6, y + 12, t * 0.6], 0.14, "#4a3e38");
  for (let k = 1; k < 5; k++) { const yy = y + k * 2.4, f = 3.5 - 2.9 * (k * 2.4) / 12; for (const t of [-1, 1]) { nnXBeam("metal", O, [-f, yy, t * f], [f, yy, t * f], 0.07, "#4a3e38"); nnXBeam("metal", O, [t * f, yy, -f], [t * f, yy, f], 0.07, "#4a3e38"); } }
  nnP("metal", O, "dome", 0, y + 7, 2.2, 3.4, 1.0, 3.4, "#8a7a6e", -Math.PI / 2 + 0.3, 0, 0); nnXBeam("metal", O, [0, y + 7, 0], [0, y + 7, 1.9], 0.1, "#5a4a3e");
  nnCy("metal", O, 0, y + 12, 0, 0.12, 4, "#5a4a3e"); nnSp("glow", O, 0, y + 16.3, 0, 0.45, "#ff3a2a"); nnP("glow", O, "ring", 0, y + 12.2, 0, 1.6, 2, 1.6, PYC.ember);
  for (const s of [-1, 1]) pyBanner({ x: x + s * 4.2, z: z + 8.9, ry: 0 }, 5, s < 0 ? PYC.ember : PYC.brass); };
// the Abandoned Smelter: a 20 x 12 furnace hall, two tall stacks, a cold furnace dome, a broken conveyor and a chained door
const pySmelter = (x, z) => { const O = { x, z, ry: 0 }; pyBlock(O, 20, 12, 8.4, { doorW: 2.6, wall: "#988884", winC: "#6a3a22" }); pyDoorway(O, 6, 3.4, 3.8);
  for (const s of [-1, 1]) nnXBeam("metal", O, [s * 1.9, 1.3, 6.38], [-s * 1.9, 2.6, 6.38], 0.05, "#7a6a5a"); nnBx("lit", O, 0, 1.6, 6.45, 0.5, 0.6, 0.2, "#8a6a3a");
  for (const [sx, h] of [[-6.5, 16], [6.5, 13]]) { nnCy("basalt", O, sx, 8.8, -2.5, 1.2, h, "#3a3030", "cyl8"); nnCy("metal", O, sx, 8.8 + h, -2.5, 1.35, 0.5, "#2a2422", "cyl8"); for (let k = 1; k < 4; k++) nnCy("metal", O, sx, 8.8 + k * h / 4, -2.5, 1.28, 0.2, "#5a4a3e", "cyl8"); }
  nnP("basalt", O, "dome", 0, 8.8, -1, 7, 3.4, 6, "#3a3232"); nnBx("metal", O, -11.2, 0, 2, 2.4, 4.6, 3, "#3a3230");
  for (let k = 0; k < 6; k++) nnXBeam("metal", O, [10 + k * 1.6, 4.2 - k * 0.55, -4], [10 + (k + 1) * 1.6, 4.2 - (k + 1) * 0.55, -4], 0.32, "#4a3e38", "box");
  for (const k of [0, 2, 4]) nnXBeam("metal", O, [10.8 + k * 1.6, 0, -4], [10.8 + k * 1.6, 3.8 - k * 0.55, -4], 0.1, "#3a3230"); };
// a mine portal cut into the crag: timber-and-iron frame, a dark tunnel mouth, rails running in; sealed ones get an iron gate and boards
const pyMinePortal = (O, sealed = false, w = 4.4, h = 4.2) => { nnBx("basalt", O, 0, 0, -1.6, w + 5, h + 2.8, 2.6, bas(O, 3)); nnBx("glow", O, 0, 0, -0.27, w, h, 0.05, "#0c0a08");
  for (const s of [-1, 1]) { nnBx("wood", O, s * (w / 2 + 0.25), 0, 0, 0.5, h, 0.5, "#4a3a2e"); nnBx("metal", O, s * (w / 2 + 0.25), 0, 0.22, 0.56, 0.3, 0.12, "#3a3432"); nnBx("metal", O, s * (w / 2 + 0.25), h - 0.8, 0.22, 0.56, 0.3, 0.12, "#3a3432"); }
  nnBx("wood", O, 0, h, 0, w + 1.4, 0.55, 0.62, "#4a3a2e"); nnBx("lit", O, 0, h + 0.62, 0.1, 2.6, 0.7, 0.12, "#3a2a22"); nnBx("glow", O, 0, h + 0.82, 0.18, 2.2, 0.3, 0.02, sealed ? "#ff5a2a" : PYC.ember); nnBx("glow", O, 0.9, h - 0.6, 0.5, 0.2, 0.3, 0.2, PYC.hot);
  if (sealed) { for (let k = -3; k <= 3; k++) nnBx("metal", O, k * (w / 7), 0, 0.05, 0.1, h - 0.05, 0.1, "#3a3230"); for (const y of [0.9, 2.4, 3.6]) nnBx("metal", O, 0, y, 0.12, w, 0.14, 0.1, "#3a3230"); nnBx("lit", O, 0.3, 1.8, 0.22, 0.5, 0.6, 0.18, PYC.brass);
    nnBx("wood", O, 0, 2.6, 0.32, w + 0.4, 0.35, 0.08, "#6a4a30", 0, 0); nnP("wood", O, "box", 0, 1.6, 0.36, w + 0.6, 0.32, 0.08, "#5a3e2a", 0, 0, 0.32); } };
// an old shaft hole: a square timber collar round a black pit, a little winch and a rope fence
const pyShaftHole = (O, s = 2.2) => { nnBx("glow", O, 0, -0.02, 0, s, 0.05, s, "#060404"); for (const [a, b, r] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) nnP("wood", O, "box", a * s / 2, 0.25, b * s / 2, r ? 0.36 : s + 0.72, 0.5, r ? s + 0.72 : 0.36, "#4a3a2e");
  for (const s2 of [-1, 1]) nnBx("wood", O, s2 * (s / 2 + 0.2), 0.5, 0, 0.18, 1.4, 0.18, "#3e3026"); nnP("wood", O, "cyl", 0, 1.8, 0, 0.36, s + 0.4, 0.36, "#5a4a3a", 0, 0, Math.PI / 2); nnBx("metal", O, 0, 0, 0, 0.04, 1.75, 0.04, "#2a2422"); };
// a rope-and-post fence from a to b (world), posts every two metres
const pyFence = (x0, z0, x1, z1, col = "#4a3a2e") => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2));
  for (let i = 0; i <= n; i++) nnBx("wood", { x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n }, 0, 0, 0, 0.16, 1.05, 0.16, col);
  for (const y of [0.55, 0.95]) nnXBeam("deco", { x: x0, z: z0 }, [0, y, 0], [x1 - x0, y, z1 - z0], 0.025, "#8a6a4a"); };
// a riveted ash-water tank on four legs with a ladder and a spout
const pyTank = (O, r = 2.4, h = 4, leg = 4.5) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnXBeam("metal", O, [a * r * 0.75, 0, b * r * 0.75], [a * r * 0.62, leg, b * r * 0.62], 0.13, "#3a3230");
  nnCy("metal", O, 0, leg, 0, r, h, "#6a5a4e", "cyl12"); for (let k = 0; k < 4; k++) nnCy("lit", O, 0, leg + 0.3 + k * (h - 0.6) / 3, 0, r + 0.04, 0.12, PYC.brass, "cyl12"); nnP("metal", O, "cone", 0, leg + h + 0.6, 0, r * 2.2, 1.2, r * 2.2, "#3a3230");
  for (let y = 0.4; y < leg + h; y += 0.45) nnBx("metal", O, 0, y, r + 0.1, 0.6, 0.05, 0.05, "#2a2422"); for (const s of [-1, 1]) nnBx("metal", O, s * 0.3, 0, r + 0.1, 0.05, leg + h, 0.05, "#2a2422");
  nnXBeam("metal", O, [r, leg + 0.6, 0], [r + 1.8, leg - 0.3, 0], 0.16, "#4a3e38"); };
// a jib crane over the quarry: a basalt-weighted base, a lattice mast, a long boom with a hook and a hanging block
const pyCrane = (O, h = 9, L = 9) => { nnBx("basalt", O, 0, 0, 0, 3, 1.2, 3, bas(O, 4)); for (const s of [-1, 1]) for (const t of [-1, 1]) nnXBeam("metal", O, [s * 0.6, 1.2, t * 0.6], [s * 0.5, h, t * 0.5], 0.08, "#c87a2a");
  for (let y = 2.4; y < h; y += 1.6) for (const t of [-1, 1]) { nnXBeam("metal", O, [-0.55, y, t * 0.55], [0.55, y + 0.8, t * 0.55], 0.05, "#c87a2a"); nnXBeam("metal", O, [t * 0.55, y, -0.55], [t * 0.55, y + 0.8, 0.55], 0.05, "#c87a2a"); }
  nnBx("metal", O, -0.2, h, 0, 1.6, 1.2, 1.4, "#4a3e38"); nnBx("glow", O, 0.62, h + 0.4, 0, 0.04, 0.5, 0.9, "#ffb060"); nnXBeam("metal", O, [0, h + 1.2, 0], [L, h + 0.9, 0], 0.18, "#c87a2a"); nnXBeam("metal", O, [0, h + 2.6, 0], [L, h + 1.1, 0], 0.06, "#4a3e38"); nnXBeam("metal", O, [0, h + 1.2, 0], [0, h + 2.6, 0], 0.12, "#c87a2a");
  nnBx("basalt", O, -2.2, h - 0.2, 0, 1.6, 1.6, 1.4, "#2a2626"); nnXBeam("deco", O, [L - 0.5, h + 0.9, 0], [L - 0.5, 3.0, 0], 0.025, "#2a2422"); nnP("metal", O, "ring", L - 0.5, 2.8, 0, 0.5, 2, 0.5, "#3a3230", Math.PI / 2, 0, 0); nnBx("glass", O, L - 0.5, 1.2, 0, 1.3, 1.3, 1.1, "#1a1424"); };
// a brass telescope on a basalt pedestal, aimed north at the crater
const pyTelescope = (O) => { nnBx("basalt", O, 0, 0, 0, 1.4, 0.4, 1.4, bas(O, 5)); nnCy("basalt", O, 0, 0.4, 0, 0.3, 0.9, bas(O, 6)); nnCy("metal", O, 0, 1.3, 0, 0.12, 0.25, "#3a3230");
  nnP("lit", O, "cyl", 0, 1.9, -0.4, 0.34, 2.4, 0.34, PYC.brass, -1.15, 0, 0); nnP("lit", O, "cyl", 0, 2.38, -1.42, 0.46, 0.4, 0.46, "#a87a3a", -1.15, 0, 0); nnP("glow", O, "cyl", 0, 2.5, -1.62, 0.36, 0.02, 0.36, "#ffd8a0", -1.15, 0, 0); };
// a market stall: four posts, a counter, a striped awning and wares
const pyStall = (O, col = "#c8783a", wares = "ore") => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nnBx("wood", O, a * 1.25, 0, b * 0.75, 0.14, 2.4, 0.14, "#4a3a2e");
  nnBx("wood", O, 0, 0, 0.55, 2.6, 0.95, 0.5, "#5a4232"); nnBx("wood", O, 0, 0.95, 0.55, 2.8, 0.08, 0.62, "#6a5040"); for (let k = 0; k < 4; k++) nnP("fabric", O, "box", -1.05 + k * 0.7, 2.5, 0.1, 0.7, 0.08, 2.1, k % 2 ? "#e8d0a0" : col, 0.22, 0, 0);
  for (let k = 0; k < 5; k++) { const lx = -1 + k * 0.5; if (wares === "ore") nnP("glass", O, "ico0", lx, 1.12, 0.55, 0.26, 0.3, 0.26, ["#ff7a3a", "#3a2a4a", "#d8a24a", "#7a2a1a"][k % 4]); else if (wares === "food") nnSp("lit", O, lx, 1.1, 0.55, 0.14, ["#c84a2a", "#e8a03a", "#8a5a2a"][k % 3]); else nnBx("lit", O, lx, 1.03, 0.55, 0.3, 0.2, 0.3, ["#8a6a3a", "#5a4a3e", "#c8963e"][k % 3]); }
  nnBx("glow", O, 0, 2.1, 0.86, 0.22, 0.28, 0.22, PYC.hot); };
// stepped stone stands round the arena: three tiers of basalt seats on an arc, iron rails and fire bowls on the top tier
const pyStands = (cx, cz, r, a0, a1, n = 14) => { for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * (k + 0.5) / n, da = (a1 - a0) / n; for (let t = 0; t < 3; t++) { const rr = r + t * 1.1 + 0.55, O = { x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr, ry: Math.PI / 2 - a };
      nnBx("basalt", O, 0, 0, 0, Math.abs(da) * rr + 0.06, 0.55 + t * 0.55, 1.1, t % 2 ? "#3a3232" : "#443a38"); nnBx("lit", O, 0, 0.55 + t * 0.55, -0.4, Math.abs(da) * rr, 0.06, 0.3, "#8a6a3a"); }
    const ro = r + 3.5, O = { x: cx + Math.cos(a) * ro, z: cz + Math.sin(a) * ro, ry: Math.PI / 2 - a }; nnBx("metal", O, 0, 1.65, 0, Math.abs(da) * ro, 0.08, 0.08, "#3a3230"); nnBx("metal", O, 0, 2.6, 0, Math.abs(da) * ro, 0.06, 0.06, "#3a3230"); if (k % 3 === 1) pyFireBowl({ x: O.x, z: O.z }); } };
// a sulfur pit: a crusted yellow rim round a bubbling pool of hot yellow-green water, sulfur crystals and a vent
const pySulfurPit = (x, z, r = 2.4) => { const O = { x, z, ry: 0 }, n = Math.max(8, Math.round(r * 5)); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; nnP("rocky", { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, ry: a }, "lrock", 0, 0.06, 0, 0.9, 0.5, 0.7, k % 3 ? "#c8b040" : "#8a7a30"); }
  nnP("glow", O, "cyl", 0, 0.06, 0, r * 2 - 0.4, 0.04, r * 2 - 0.4, "#d8e05a"); for (let k = 0; k < 4; k++) nnSp("glow", O, Math.cos(k * 2.1) * r * 0.45, 0.12, Math.sin(k * 2.1) * r * 0.45, 0.1 + 0.05 * k, "#f4ff9a"); pySulfur({ x: x + r + 0.8, z: z - 0.5 }, 0.8); pySteam({ x, z }, 4.5, 0.7); };
// an iron arch over the bridge deck: two riveted posts in the lava and a curved truss between them with ember lamps
const pyIronArch = (x, z0, z1, h = 6.5) => { const O = { x, z: (z0 + z1) / 2, ry: 0 }, half = (z1 - z0) / 2; for (const s of [-1, 1]) { nnBx("basalt", O, 0, -0.7, s * half, 1.4, 1.4, 1.4, "#2a2424"); nnBx("metal", O, 0, 0.7, s * half, 0.7, h - 1.2, 0.7, "#4a3e38"); nnBx("lit", O, 0, h - 0.6, s * half, 0.9, 0.24, 0.9, PYC.brass); }
  let px = 0, py = h - 0.5, pz = -half; for (let k = 1; k <= 10; k++) { const t = k / 10, nz = -half + t * half * 2, ny = h - 0.5 + Math.sin(t * Math.PI) * 2.0; nnXBeam("metal", O, [0, py, pz], [0, ny, nz], 0.16, "#4a3e38"); nnXBeam("metal", O, [0, py - 0.7, pz], [0, ny - 0.7, nz], 0.08, "#4a3e38"); if (k % 2 === 0) nnXBeam("metal", O, [0, ny - 0.7, nz], [0, ny, nz], 0.06, "#4a3e38"); px = 0; py = ny; pz = nz; }
  nnBx("glow", O, 0, h + 1.2, 0, 0.3, 0.4, 0.3, PYC.hot); for (const s of [-1, 1]) nnBx("glow", O, 0, h - 1.2, s * (half - 0.45), 0.2, 0.3, 0.2, PYC.ember); };
// the Lift Wheel monument in Lift Square: a stepped basalt plinth carrying an old lift sheave on its edge, with a brass plaque and ember lamps
const pyLiftWheel = (O) => { nnCy("basalt", O, 0, 0, 0, 2.6, 0.45, bas(O, 8), "cyl12"); nnCy("basalt", O, 0, 0.45, 0, 2.0, 0.45, bas(O, 9), "cyl12"); nnBx("carve", O, 0, 0.9, 0, 1.8, 1.4, 1.2, "#4a3e3a"); nnBx("lit", O, 0, 1.3, 0.62, 1.1, 0.6, 0.05, PYC.brass);
  nnP("metal", O, "ring", 0, 4.6, 0, 4.4, 5, 4.4, "#6a5a4a", Math.PI / 2, 0, 0); nnP("metal", O, "ring", 0, 4.6, 0, 3.6, 3, 3.6, "#5a4a3e", Math.PI / 2, 0, 0); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI; nnXBeam("metal", O, [Math.cos(a) * 1.8, 4.6 + Math.sin(a) * 1.8, 0], [-Math.cos(a) * 1.8, 4.6 - Math.sin(a) * 1.8, 0], 0.07, "#5a4a3e"); }
  nnCy("lit", O, 0, 4.35, -0.4, 0.4, 0.8, PYC.brass); for (const s of [-1, 1]) { nnXBeam("metal", O, [s * 0.7, 2.3, 0], [s * 0.25, 4.6, 0], 0.16, "#3a3230"); pyFireBowl({ x: O.x + s * 3.4, z: O.z + 0.5 }); } };
// the gate at Gate Mouth Ledge: two basalt pylons bound in brass, a riveted lintel with the town name glowing in ember, hanging chains
const pyGateArch = (O, span = 8, h = 7) => { for (const s of [-1, 1]) { nnBx("basalt", O, s * span / 2, 0, 0, 1.8, h, 1.8, bas(O, 10 + s)); for (const y of [1.2, h * 0.5, h - 0.8]) nnBx("lit", O, s * span / 2, y, 0, 1.95, 0.22, 1.95, PYC.brass); nnP("basalt", O, "pyr", s * span / 2, h + 0.6, 0, 2.2, 1.2, 2.2, "#2a2424", 0, Math.PI / 4, 0); nnBx("glow", O, s * span / 2, 2.6, 0.95, 0.2, 0.3, 0.2, PYC.hot); }
  nnBx("metal", O, 0, h - 1.4, 0, span + 1.8, 1.1, 0.7, "#3a3230"); nnBx("lit", O, 0, h - 1.15, 0.37, span - 0.4, 0.6, 0.04, "#2a1e18"); for (let k = -5; k <= 5; k++) nnBx("glow", O, k * 0.62, h - 1.0, 0.4, 0.38, 0.3, 0.02, PYC.ember);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) nnP("metal", O, "ring", s * 2.2, h - 1.6 - k * 0.22, 0.1, 0.16, 1.2, 0.24, "#5a4a3e", Math.PI / 2, 0, k % 2 ? Math.PI / 2 : 0); };
// a rail trestle across the lava: timber bents in iron shoes every three metres, a deck, sleepers and two rails on top
const pyTrestle = (x0, z0, x1, z1, h = 3.6) => { const L = Math.hypot(x1 - x0, z1 - z0), O = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0) }, n = Math.round(L / 3);
  for (let i = 0; i <= n; i++) { const u = -L / 2 + (L * i) / n; for (const s of [-1, 1]) { nnXBeam("wood", O, [s * 1.6, -0.6, u], [s * 0.9, h, u], 0.16, "#3e3026"); } nnXBeam("wood", O, [-1.3, h * 0.45, u], [1.3, h * 0.45, u], 0.09, "#3e3026"); nnXBeam("wood", O, [-1.5, 0, u], [1.1, h * 0.85, u], 0.06, "#3e3026"); nnBx("metal", O, 0, -0.7, u, 3.6, 0.5, 0.6, "#2a2422"); }
  nnBx("wood", O, 0, h, 0, 2.6, 0.3, L, "#4a3a2e"); for (let u = -L / 2 + 0.3; u < L / 2; u += 0.7) nnBx("wood", O, 0, h + 0.3, u, 2.2, 0.1, 0.22, "#3a2c22"); for (const s of [-0.72, 0.72]) nnBx("metal", O, s, h + 0.4, 0, 0.1, 0.12, L, "#8a8078"); for (const s of [-1, 1]) nnBx("metal", O, s * 1.3, h + 0.3, 0, 0.06, 0.9, L, "#3a3230"); };
// a stack of cut obsidian blocks
const pyBlocks = (O, n = 4) => { for (let k = 0; k < n; k++) nnBx("glass", O, (k % 2) * 1.1 - 0.5, Math.floor(k / 2) * 0.9, (k % 3) * 0.2, 1.0, 0.85, 1.4, k % 2 ? "#1e1828" : "#2a2034", 0.05 * k); };
// a turntable for mine carts at a rail junction
const pyTurntable = (O) => { nnCy("metal", O, 0, 0, 0, 2.0, 0.12, "#3a3230", "cyl12"); nnP("metal", O, "ring", 0, 0.14, 0, 4.0, 1.5, 4.0, "#8a8078"); nnBx("metal", O, 0, 0.12, 0, 0.1, 0.06, 3.8, "#8a8078"); nnBx("metal", O, 0.72, 0.12, 0, 0.1, 0.06, 3.8, "#8a8078"); nnCy("lit", O, 0, 0.12, 0, 0.3, 0.12, PYC.brass); };

// ---------------- row 0: the crater country under the volcano ----------------
pyW("UST", 70, -30, "Upper Spring Terraces", { hub: [15, 18], r: 9, hubT: ".", blobs: [[9, 11, 5, "."], [21, 12, 5, "."], [15, 7, 4, "."], [7, 22, 3.5, "g"]], opt: { plants: 0.8 },
  grass: [[22, 22, 3, 2.4, "steam", "Terrace steam grass"], [8, 21, 2.6, 2, "steam", "Spring edge grass"]], quest: [15, 13, "spring-sample", "Sample the upper spring", 0],
  build(X, Y) { pyPool(X + 9, Y + 10, 2.4, 0.3); pyPool(X + 21, Y + 11, 2.2, 1.1); pyPool(X + 15, Y + 5.5, 1.9, 2.0); pyPool(X + 20, Y + 23.5, 1.5, 0.6); for (const [x, z] of [[5, 15], [25, 17], [12, 25]]) pySteam(pyO(X, Y, x, z), 6, 0.9);
    pyBench(pyO(X, Y, 12, 17.5, 0)); pyBench(pyO(X, Y, 18.5, 17.5, 0)); pyLamp(pyO(X, Y, 11.5, 12, 0), 3); pyLamp(pyO(X, Y, 18.5, 12, 0), 3); pyNotice(pyO(X, Y, 15, 21.5, Math.PI)); } });
pyW("CL", 100, -30, "Crater Lookout", { hub: [15, 18], r: 9, hubT: ".", blobs: [[15, 9, 4.6, "."]], opt: { plants: 0.7 },
  ground(X, Y) { ellT(X + 15, Y + 9, 3.6, 3, "P"); },
  grass: [[8, 21, 3, 2.4, "ashfield", "Lookout ash grass"], [22, 22, 2.8, 2.2, "cinder", "Lookout ember grass"]], quest: [10.5, 14, "crater-survey", "Survey the crater from the lookout", 0.3],
  build(X, Y) { pyTelescope(pyO(X, Y, 15, 8.2, 0)); pyFence(X + 10.5, Y + 5.6, X + 19.5, Y + 5.6);
    pyBench(pyO(X, Y, 12.5, 11.6, 0)); pyBench(pyO(X, Y, 17.5, 11.6, 0)); pyLamp(pyO(X, Y, 11, 12.5), 3); pyLamp(pyO(X, Y, 19, 12.5), 3); pySignpost(pyO(X, Y, 20, 17), 2); } });
pyW("VRT", 130, -30, "Volcano Relay Tower", { town: true, hub: [15, 23], r: 12, hubT: ".",
  ground(X, Y) { fillT(X + 3, Y + 18, X + 26, Y + 28, "P"); tLine(X, Y + 23, X + 29, Y + 23, 5, "p"); tLine(X + 15, Y + 18, X + 15, Y + 29, 5, "p"); fillT(X + 6, Y + 0, X + 24, Y + 16, "b"); },
  grass: [[4, 15, 2.4, 2, "ashfield", "Tower yard grass"]],
  build(X, Y) { pyRelayTower(X + 15, Y + 9); for (const x of [6, 24]) pyFireBowl(pyO(X, Y, x, 19.2)); for (const x of [8, 22]) pyBanner(pyO(X, Y, x, 27.6, Math.PI), 4.5, x < 15 ? PYC.ember : PYC.brass);
    pyNotice(pyO(X, Y, 10.5, 18.6, 0)); pyGauge(pyO(X, Y, 20, 18.6, 0)); pyGong(pyO(X, Y, 25, 25, -Math.PI / 2)); } });
pyW("CRP", 160, -30, "Crater Rim Path", { hub: [15, 16], r: 6, hubT: ",", blobs: [[7, 22, 4, "."], [23, 21, 4, "."]], opt: { plants: 0.6 },
  ground(X, Y) { tBlob(X + 15, Y + 4, 6, "w", 0.25, 3); tLine(X + 1, Y + 23, X + 8, Y + 19, 4, ","); tLine(X + 8, Y + 19, X + 15, Y + 16, 4, ","); tLine(X + 15, Y + 16, X + 22, Y + 19, 4, ","); tLine(X + 22, Y + 19, X + 29, Y + 16, 4, ","); },
  grass: [[7, 23, 3, 2.2, "cinder", "Rim cinder grass"], [23, 22, 3, 2.2, "cinder", "Rim ember tufts"]], quest: [16, 12.6, "rim-marker", "Read the rim survey marker", Math.PI],
  build(X, Y) { for (const x of [11, 15, 19]) pyWarnPost(pyO(X, Y, x, 12.3, Math.PI)); pySteam(pyO(X, Y, 15, 4), 12, 1.2); pySteam(pyO(X, Y, 10, 6), 8, 0.9); pyLamp(pyO(X, Y, 5, 20), 3); pyLamp(pyO(X, Y, 25, 19), 3); } });
pyW("VSL", 190, -30, "Vent Shaft Ledge", { hub: [12, 18], r: 8, hubT: ".", blobs: [[21, 16, 4, "."]],
  ground(X, Y) { fillT(X + 15, Y + 4, X + 26, Y + 12, "b"); fillT(X + 17, Y + 13, X + 25, Y + 17, "P"); },
  grass: [[7, 21, 3, 2.4, "steam", "Ledge steam grass"]], quest: [6, 14, "vent-ledge", "Check the old vent gauge", 0.4],
  build(X, Y) { pyShaftHouse(X + 21, Y + 8.5); pyLamp(pyO(X, Y, 17.3, 16), 3.2); pyLamp(pyO(X, Y, 24.7, 16), 3.2); pyCrates(pyO(X, Y, 15.5, 13.5, 0.4), 3); pyBarrel(pyO(X, Y, 26, 14)); pySteam(pyO(X, Y, 8, 8), 7, 0.9); } });

// ---------------- row 1: groves, springs and the mine hills ----------------
pyW("EHG", 40, 0, "Ember Hollow Grove", { hub: [15, 15], r: 10, hubT: "g", blobs: [[9, 20, 4, "g"], [21, 9, 4, "g"]], opt: { wood: 0.45, trees: 0.07, pines: 0.35 },
  grass: [[10, 19, 3.6, 2.8, "cinder", "Grove ember grass"], [21, 10, 3, 2.4, "cinder", "Fireoak hollow grass"]], quest: [18, 18, "ashpup-den", "Find the Ashpup den", 0.5],
  build(X, Y) { pyFireOak(pyO(X, Y, 14, 11, 0.4), 1.5); pyFireOak(pyO(X, Y, 20.5, 21, 1.4), 1.3); pyFireOak(pyO(X, Y, 8.5, 13, 2.2), 1.2); const L = pyO(X, Y, 17.2, 19.6, 0.9); nnP("bark", L, "cyl", 0, 0.45, 0, 0.9, 3.2, 0.9, "#3a2a22", 0, 0, Math.PI / 2); nnP("glow", L, "cyl", 1.62, 0.45, 0, 0.7, 0.02, 0.7, "#ff7a2a", 0, 0, Math.PI / 2); pyFireBowl(pyO(X, Y, 12, 18.5)); } });
pyW("HST", 70, 0, "Hot Spring Terraces", { hub: [12, 17], r: 10, hubT: ".", blobs: [[22, 13, 3.4, "."], [6, 9, 3.6, "."]], opt: { plants: 0.8 },
  bld: [["p_lodge", 17, 3, 10, 7, "Spring Lodge"]],
  grass: [[7, 23, 3, 2.4, "steam", "Spring grass"], [4, 13, 2.4, 2, "steam", "Mist grass"]], quest: [12, 25, "hot-spring-ring", "Find the ring lost in the springs", 0],
  build(X, Y) { pyPool(X + 6, Y + 8.5, 2.2, 0.4); pyPool(X + 18, Y + 23.5, 2.4, 1.2); pyPool(X + 11, Y + 12, 1.6, 2.1); for (const [x, z] of [[8, 4], [25, 20], [3, 19]]) pySteam(pyO(X, Y, x, z), 6, 0.9);
    pyBench(pyO(X, Y, 15, 19.5, 0)); pyLamp(pyO(X, Y, 20, 13.2), 3); pyLamp(pyO(X, Y, 25, 13.2), 3); pyBarrel(pyO(X, Y, 16.6, 10.8)); } });
pyW("ASW", 130, 0, "Ashen Switchbacks", { hub: [15, 15], r: 5, hubT: ",", opt: { plants: 0.7 },
  ground(X, Y) { const zz = [[15, 0], [15, 3], [7, 6], [23, 11], [7, 17], [23, 22], [15, 26], [15, 29]]; for (let i = 0; i + 1 < zz.length; i++) tLine(X + zz[i][0], Y + zz[i][1], X + zz[i + 1][0], Y + zz[i + 1][1], 4, ","); tBlob(X + 25, Y + 5, 3, ".", 0.25, 2); tBlob(X + 5, Y + 24, 3, ".", 0.25, 4); },
  grass: [[25, 5, 2.4, 2, "ashfield", "Switchback ash grass"], [5, 24, 2.4, 2, "ashfield", "Lower bend grass"]], quest: [24.5, 7.6, "switchback-cairn", "Rebuild the switchback cairn", -0.6],
  build(X, Y) { for (const [x, z, ry] of [[4.5, 6, 0.3], [25.5, 11, -0.3], [4.5, 17, 0.3], [25.5, 22, -0.3]]) { pyLamp(pyO(X, Y, x, z, ry), 3); pyWarnPost(pyO(X, Y, x + (x < 15 ? 0.2 : -0.2), z + 1.6, ry)); } } });
pyW("BCS", 160, 0, "Basalt Column Steps", { hub: [15, 15], r: 9, hubT: ".", blobs: [[8, 8, 3.6, "."], [22, 22, 3.6, "."]], opt: { columns: true, rocks: 0.05 },
  grass: [[8, 9, 2.8, 2.2, "ashfield", "Column step grass"], [21, 22, 3, 2.2, "ashfield", "Lower steps grass"]], quest: [19, 10, "column-steps", "Count the singing columns", 0.2],
  build(X, Y) { for (const [x, z, s, hm] of [[11, 11, 1.1, 4], [20, 18, 1.0, 3.4], [9, 21, 0.9, 2.6], [23, 7, 1.0, 4.4], [15, 4, 0.8, 3]]) pyColumns(pyO(X, Y, x, z), s, hm); pyLamp(pyO(X, Y, 15, 19.5), 3); } });
pyW("MSH", 190, 0, "Mine Shaft Hollows", { hub: [14, 14], r: 9, hubT: ".", blobs: [[8, 22, 4, "."], [22, 7, 3.5, "."]], opt: { plants: 0.8 },
  grass: [[8, 22, 3, 2.4, "minegrass", "Hollow rubble grass"], [22, 8, 2.6, 2, "minegrass", "Shaft-side grass"]], quest: [10, 9, "lost-lantern", "Find the lost miner's lantern", 0.6],
  build(X, Y) { pyShaftHole(pyO(X, Y, 19, 13, 0.2), 2.2); pyShaftHole(pyO(X, Y, 9, 17, -0.3), 1.8); pyShaftHole(pyO(X, Y, 16, 21, 0.5), 2.0); pyCart(pyO(X, Y, 12.5, 12, 0.6), true); pyOre(pyO(X, Y, 22, 16), 0.9); pyPickRack(pyO(X, Y, 5.5, 13, Math.PI / 2)); pyLamp(pyO(X, Y, 15.5, 9.5), 3); } });
pyW("DME", 220, 0, "Deep Mines Entrance", { hub: [15, 18], r: 9, hubT: ".", blobs: [[15, 8, 4, "."]],
  bld: [["p_office", 3, 9, 9, 7, "Mine Office"]],
  ground(X, Y) { fillT(X + 11, Y + 1, X + 19, Y + 4, "b"); tLine(X + 15, Y + 5.5, X + 15, Y + 16, 3.4, ","); },
  grass: [[24, 21, 3, 2.4, "minegrass", "Mine yard grass"], [6, 23, 2.6, 2, "minegrass", "Office path grass"]], quest: [22, 12, "sealed-mine", "Ask about the sealed mine", -0.4],
  build(X, Y) { pyMinePortal(pyO(X, Y, 15, 5.2, 0), true, 4.4, 4.2); pyRails(X + 15 - 0.36, Y + 6, X + 15 - 0.36, Y + 17); pyRails(X + 15 + 0.36, Y + 6, X + 15 + 0.36, Y + 17); pyCart(pyO(X, Y, 19, 10, 1.3), false);
    pyOre(pyO(X, Y, 20.5, 7.5), 1.1); pyCoal(pyO(X, Y, 10, 6.8), 0.9); pyPickRack(pyO(X, Y, 23, 15, -Math.PI / 2)); pyNotice(pyO(X, Y, 12.6, 7, 0)); pyLamp(pyO(X, Y, 12.6, 9), 3.2); pyLamp(pyO(X, Y, 17.4, 9), 3.2); } });

// ---------------- row 2: the Gate Mouth, Cinder Hollow town and the Lava Fork ----------------
pyW("GML", 10, 30, "Gate Mouth Ledge", { hub: [15, 15], r: 10, hubT: "g", blobs: [[23, 22, 3.6, "."]], opt: { trees: 0.04 },
  ground(X, Y) { tLine(X + 1, Y + 15, X + 15, Y + 15, 5, ","); fillT(X + 2, Y + 9, X + 5, Y + 10, "b"); fillT(X + 2, Y + 19, X + 5, Y + 20, "b"); },
  grass: [[9, 22, 3.4, 2.4, "cinder", "Ledge ember grass"], [22, 8, 3, 2.2, "cinder", "Gate grass"]], quest: [20, 19, "first-steps", "Read the Cinder Hollow welcome stone", 0],
  build(X, Y) { pyGateArch(pyO(X, Y, 3.6, 15, Math.PI / 2), 10, 7.2); pySignpost(pyO(X, Y, 9.6, 21.6), 3); pyLamp(pyO(X, Y, 8.5, 12), 3.2); pyLamp(pyO(X, Y, 8.5, 18), 3.2); pyBench(pyO(X, Y, 7, 20.5, Math.PI)); pyFireBowl(pyO(X, Y, 14, 10.5)); } });
pyW("QC", 40, 30, "Quiet Court", { town: true, hub: [15, 14], r: 13, hubT: ".",
  bld: [["p_home", 1, 3, 8, 7, "Ember Home"], ["p_cottage", 21, 3, 8, 7, "Cinder Cottage"], ["p_home2", 1, 18, 8, 7, "Warden's Home"], ["p_home", 21, 18, 8, 7, "Ashworth Home"]],
  ground(X, Y) { pyTown(X, Y, { ry: 14, pr: 4.5, pz: 3.5 }); ellT(X + 15, Y + 14, 2.1, 2.1, "b"); tBlob(X + 15, Y + 22, 3, "g", 0.2, 3); tBlob(X + 15, Y + 6, 3, "g", 0.2, 5); },
  build(X, Y) { const O = pyO(X, Y, 15, 14); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; nnBx("basalt", O, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5, 0.7, 0.55, 0.7, bas(O, k)); } nnP("glow", O, "cyl", 0, 0.42, 0, 2.2, 0.05, 2.2, PYC.ember); pyFireBowl(pyO(X, Y, 15, 14.0));
    for (const [x, z] of [[11, 10.5], [19, 10.5], [11, 17.5], [19, 17.5]]) pyBench(pyO(X, Y, x, z, z < 14 ? 0 : Math.PI)); pyEmberBush(pyO(X, Y, 15, 22), 1); pyEmberBush(pyO(X, Y, 15, 6), 1); } });
pyW("LS", 70, 30, "Lift Square", { town: true, hub: [15, 13], r: 13, hubT: ".",
  bld: [["p_store", 1, 2, 10, 7, "Lift Square Store"], ["p_clinic", 19, 2, 10, 7, "Ember Clinic"], ["p_hall", 1, 17, 11, 7, "Miners' Hall"], ["p_home", 20, 17, 9, 7, "Wheelwright's Home"]],
  ground(X, Y) { pyTown(X, Y, { ry: 13, pr: 6, pz: 4.2 }); ellT(X + 15, Y + 13, 2.7, 2.7, "b"); },
  build(X, Y) { pyLiftWheel(pyO(X, Y, 15, 13, 0)); for (const [x, z] of [[8, 9.7], [22, 9.7], [8, 16.4], [22, 16.4]]) pyLamp(pyO(X, Y, x, z), 3.6); pyBanner(pyO(X, Y, 11, 9.5), 4.5, PYC.ember); pyBanner(pyO(X, Y, 19, 9.5), 4.5, PYC.brass); pyNotice(pyO(X, Y, 11.4, 16.4, 0)); } });
pyW("FY", 100, 30, "Forge Yard", { town: true, hub: [15, 12], r: 13, hubT: ".",
  bld: [["p_forge", 2, 2, 10, 7, "Forge Hall"], ["p_works", 18, 2, 10, 7, "Smithworks"], ["p_shop", 2, 17, 9, 7, "Tool Shop"]],
  ground(X, Y) { pyTown(X, Y, { ry: 12, rx: 14, pr: 5, pz: 3.4, lane: false }); tLine(X + 1, Y + 25.5, X + 18, Y + 25.5, 3.4, "p"); fillT(X + 16, Y + 16, X + 20, Y + 21, "P"); ellT(X + 24.5, Y + 23, 3.2, 3.2, "w"); },
  build(X, Y) { for (const [x, z, ry] of [[19.5, 18.5, 0.3], [20.5, 23, -0.2]]) { pyAnvil(pyO(X, Y, x, z, ry)); } pyForgeFire(pyO(X, Y, 17, 20.5)); pyHeatShield(pyO(X, Y, 20.2, 27.5, 0), 4); pyChimney(pyO(X, Y, 27, 18), 7);
    pyPickRack(pyO(X, Y, 13, 18.5, 0)); pyBitPile(pyO(X, Y, 13, 22)); for (const x of [6, 22]) pyLamp(pyO(X, Y, x, 9.2), 3.6); pyBanner(pyO(X, Y, 17.2, 9.2), 4.5, PYC.ember); pyCrates(pyO(X, Y, 11.5, 26.6, 0), 3); } });
pyW("LF", 130, 30, "Lava Fork", { hub: [9, 12], r: 8, hubT: "g", blobs: [[20, 8, 4, "."], [8, 25, 4, "."]], opt: { plants: 0.8 },
  grass: [[7, 16, 3, 2.2, "cinder", "Fork ember grass"], [20, 7, 2.8, 2.2, "ashfield", "Fork ash grass"], [8, 25, 3, 2, "cinder", "South bank grass"]], quest: [14, 15.5, "fork-gauge", "Read the lava fork gauge", 0.6],
  build(X, Y) { pyGauge(pyO(X, Y, 16, 16.4, 0.6)); pySteam(pyO(X, Y, 18, 19), 7, 1); pySteam(pyO(X, Y, 23, 9.5), 6, 0.9); pySignpost(pyO(X, Y, 4.5, 9), 2); } });
pyW("CS", 160, 30, "Cinder Slope", { hub: [15, 15], r: 10, hubT: ".", blobs: [[8, 8, 4, ","], [22, 22, 4, ","]], opt: { rocks: 0.06 },
  grass: [[9, 9, 3.4, 2.6, "cinder", "Slope cinder grass"], [21, 21, 3.4, 2.6, "cinder", "Scree ember grass"], [21, 9, 2.6, 2, "ashfield", "Upper slope grass"]], quest: [10, 20, "cinder-slide", "Follow the cinder slide", 0.5],
  build(X, Y) { for (const [x, z] of [[13, 7], [24, 14], [6, 17], [17, 24]]) pyCinders(pyO(X, Y, x, z), 1.4); pyRock(pyO(X, Y, 17, 12), 1.2); pyRock(pyO(X, Y, 11, 15), 1.0); } });
pyW("MFB", 190, 30, "Magma Flow Bend", { hub: [20, 17], r: 8, hubT: "g", blobs: [[6, 6, 3.5, "."], [6, 25, 3.5, "."]],
  ground(X, Y) { pyLava(X, Y, [[X + 25, Y + 1], [X + 25, Y + 4], [X + 20, Y + 8], [X + 12, Y + 12], [X + 9, Y + 20], [X + 14, Y + 26], [X + 21, Y + 26.5]], 4); tBlob(X + 24, Y + 26.5, 2.6, "w", 0.2, 2); tBlob(X + 25.5, Y + 2, 2.2, "w", 0.2, 5); },
  grass: [[22, 15, 3, 2.4, "cinder", "Bend ember grass"], [6, 6, 2.6, 2, "ashfield", "Bend ash grass"]], quest: [16, 20, "flow-bend", "Mark the magma flow line", 0.3],
  build(X, Y) { pySteam(pyO(X, Y, 25.5, 2), 9, 1.1); pySteam(pyO(X, Y, 24, 26.5), 7, 1); for (const [x, z] of [[17, 11.5], [12.5, 18], [17, 23.5]]) pyWarnPost(pyO(X, Y, x, z, -0.8)); pyGauge(pyO(X, Y, 23, 12)); } });
pyW("SVF", 220, 30, "Steam Vent Fields", { hub: [12, 15], r: 11, hubT: ".", blobs: [[23, 22, 4, "."], [23, 8, 3.6, "."]], opt: { sulfur: true },
  grass: [[8, 20, 3.4, 2.6, "steam", "Vent field grass"], [22, 9, 3, 2.2, "steam", "Fumarole grass"], [18, 22, 2.6, 2, "sulfur", "Sulfur crust grass"]], quest: [16, 12, "vent-reading", "Take the vent field readings", 0.2],
  build(X, Y) { for (const [x, z, h] of [[6, 9, 8], [14, 6, 10], [20, 14, 7], [10, 25, 9], [25, 18, 8], [5, 16, 6]]) { const O = pyO(X, Y, x, z); nnP("rocky", O, "lrock", 0, 0.05, 0, 1.6, 0.7, 1.6, "#5a4a36"); nnP("glow", O, "cyl", 0, 0.32, 0, 0.5, 0.03, 0.5, "#ffe0a0"); pySteam(O, h, 1); }
    pySulfur(pyO(X, Y, 18, 23), 1); pyGauge(pyO(X, Y, 16, 14.5)); pyNotice(pyO(X, Y, 10, 13)); } });

// ---------------- row 3: the landing pad, the town's south streets, the railyard and the mine country ----------------
pyW("ILP", 10, 60, "Iron Landing Pad", { town: true, hub: [14, 10], r: 13, hubT: ".",
  bld: [["p_office", 2, 1, 9, 7, "Pad Control"]],
  ground(X, Y) { tLine(X, Y + 10, X + 29, Y + 10, 5, "p"); tLine(X + 14, Y, X + 14, Y + 12, 5, "p"); ellT(X + 14.5, Y + 20, 11, 8.6, "s"); fillT(X + 8, Y + 16, X + 21, Y + 24, "b"); },
  build(X, Y) { pyShip(X + 14.5, Y + 20, 0, 1); for (const [x, z] of [[5, 14], [24, 14], [4.5, 24], [24.5, 24], [14.5, 28]]) { const O = pyO(X, Y, x, z); nnCy("metal", O, 0, 0, 0, 0.3, 0.28, "#3a3230", "hex"); nnSp("glow", O, 0, 0.38, 0, 0.16, "#ff6a2a"); }
    pyGauge(pyO(X, Y, 23, 6.6)); pyCrates(pyO(X, Y, 25, 3.5, 0.3), 4); pyBarrel(pyO(X, Y, 27, 6)); for (const x of [6, 22]) pyLamp(pyO(X, Y, x, 7.4), 3.6); pyBanner(pyO(X, Y, 17.5, 7.6), 5, PYC.brass); } });
pyW("LH", 40, 60, "Lane Homes", { town: true, hub: [15, 13], r: 13, hubT: ".",
  bld: [["p_home", 1, 2, 8, 7, "Forger's Home"], ["p_cottage", 21, 2, 8, 7, "Lane Cottage"], ["p_home2", 1, 17, 8, 7, "Brann's Home"], ["p_cottage", 21, 17, 8, 7, "Tamsin's Cottage"]],
  ground(X, Y) { pyTown(X, Y, { ry: 13, pr: 3.6, pz: 3 }); tBlob(X + 15, Y + 6, 2.6, "g", 0.2, 2); tBlob(X + 15, Y + 21, 2.6, "g", 0.2, 3); },
  build(X, Y) { pyEmberBush(pyO(X, Y, 15, 6), 1.1); pyEmberBush(pyO(X, Y, 15, 21), 1.1); for (const [x, z] of [[11, 9.8], [19, 9.8]]) pyBench(pyO(X, Y, x, z, 0)); pyFireBowl(pyO(X, Y, 15, 13)); pyBarrel(pyO(X, Y, 10.4, 10.4)); } });
pyW("MR", 70, 60, "Market Row", { town: true, hub: [15, 12], r: 13, hubT: ".",
  bld: [["p_store", 1, 2, 10, 7, "Market Row Supply"], ["p_shop", 19, 2, 10, 7, "Gem and Ore Shop"]],
  ground(X, Y) { pyTown(X, Y, { ry: 12, pr: 4, pz: 3, lane: false }); fillT(X + 2, Y + 16, X + 27, Y + 27, "P"); for (const x of [3, 8, 19, 24]) fillT(X + x, Y + 19, X + x + 2, Y + 20, "b"); },
  build(X, Y) { const C = ["#c8783a", "#7a2a1a", "#d8a24a", "#5a3a2a"], W = ["ore", "food", "tools", "ore"]; [4.5, 9.5, 20.5, 25.5].forEach((x, k) => pyStall(pyO(X, Y, x, 19.8, Math.PI), C[k], W[k]));
    for (const [x, z] of [[9.2, 24.2], [10.8, 24.2]]) pyTable(pyO(X, Y, x, z, 0)); pyAwning(pyO(X, Y, 10, 24.2, 0), 5, 3, 2.6, "#c8783a"); for (const x of [3, 27]) pyLamp(pyO(X, Y, x, 26.6), 3.4); pyCrates(pyO(X, Y, 4.5, 26.4, 0.2), 3); pyBarrel(pyO(X, Y, 20.5, 26.4)); } });
pyW("RY", 100, 60, "Railyard", { town: true, hub: [15, 12], r: 13, hubT: ".",
  bld: [["p_works", 2, 2, 10, 7, "Rail Depot"], ["p_shed", 20, 3, 8, 6, "Signal Shed"]],
  ground(X, Y) { pyTown(X, Y, { ry: 12, rx: 13, pr: 3.6, pz: 3, lane: false }); fillT(X + 1, Y + 19, X + 28, Y + 24, "."); fillT(X + 22, Y + 25, X + 27, Y + 28, "b"); },
  build(X, Y) { for (const z of [20.2, 23.2]) { pyRails(X + 1, Y + z - 0.36, X + 29, Y + z - 0.36); pyRails(X + 1, Y + z + 0.36, X + 29, Y + z + 0.36); for (let x = 1.5; x < 29; x += 0.9) nnBx("wood", { x: X + x, z: Y + z }, 0, 0, 0, 0.22, 0.06, 1.3, "#3a2c22"); }
    pyCart(pyO(X, Y, 6, 20.2, Math.PI / 2), true); pyCart(pyO(X, Y, 8.2, 20.2, Math.PI / 2), true); pyCart(pyO(X, Y, 24, 23.2, Math.PI / 2), false); pyTank(pyO(X, Y, 24.5, 26.5), 1.9, 3.2, 3.8); pyCrates(pyO(X, Y, 3, 26, 0), 4); pyGauge(pyO(X, Y, 18.5, 17)); pyLamp(pyO(X, Y, 9, 16.5), 3.6); pyLamp(pyO(X, Y, 21, 16.5), 3.6); } });
pyW("BC", 130, 60, "Basalt Crossroads", { hub: [10, 14], r: 9, hubT: ".", blobs: [[10, 25, 3.6, "."]], opt: { columns: true },
  grass: [[6, 21, 3, 2.4, "ashfield", "Crossroads ash grass"], [16, 7, 2.6, 2, "ashfield", "North road grass"]], quest: [15.5, 20.5, "crossroads-post", "Fix the crossroads signpost", 0],
  build(X, Y) { pySignpost(pyO(X, Y, 13.6, 9.2), 4); pyColumns(pyO(X, Y, 4, 8), 1.0, 3.6); pyColumns(pyO(X, Y, 16, 25), 0.9, 3); pyBench(pyO(X, Y, 4.4, 17.6, Math.PI / 2)); } });
pyW("MJ", 160, 60, "Mine Junction", { hub: [15, 15], r: 9, hubT: ".", blobs: [[24, 6, 3.4, "."]],
  ground(X, Y) { fillT(X + 21, Y + 1, X + 28, Y + 3, "b"); },
  grass: [[7, 21, 3, 2.4, "minegrass", "Junction rubble grass"], [22, 22, 2.8, 2.2, "minegrass", "Rail-side grass"]], quest: [19, 19, "junction-switch", "Throw the junction switch", 0.4],
  build(X, Y) { pyTurntable(pyO(X, Y, 15, 15)); pyRails(X + 15, Y + 14.64, X + 4, Y + 14.64); pyRails(X + 15, Y + 15.36, X + 4, Y + 15.36); pyRails(X + 14.64, Y + 15, X + 14.64, Y + 25); pyRails(X + 15.36, Y + 15, X + 15.36, Y + 25); pyRails(X + 15.5, Y + 14.5, X + 24.2, Y + 5.6); pyRails(X + 16, Y + 15, X + 24.7, Y + 6.1);
    pyMinePortal(pyO(X, Y, 24.5, 4.4, -0.2), true, 3.8, 3.8); pyCart(pyO(X, Y, 6, 10, 0.3), true); pyOre(pyO(X, Y, 10, 9.5), 1); pyPickRack(pyO(X, Y, 19.5, 11, 0)); pyLamp(pyO(X, Y, 11, 18.5), 3.2); } });
pyW("DS7", 190, 60, "Drill Site Seven", { hub: [12, 17], r: 9, hubT: ".", blobs: [[22, 13, 3.6, "."]],
  bld: [["p_shed", 3, 4, 8, 6, "Site Seven Office"]],
  ground(X, Y) { fillT(X + 19, Y + 5, X + 25, Y + 11, "b"); },
  grass: [[7, 24, 3, 2.2, "minegrass", "Drill yard grass"], [22, 22, 2.6, 2, "minegrass", "Bit pile grass"]], quest: [17, 13.5, "bit-by-bit", "Bit by Bit: find the lost drill bits", 0.4],
  build(X, Y) { pyDrillRig(pyO(X, Y, 22, 8, 0), 11); pyBitPile(pyO(X, Y, 17.5, 9)); pyBitPile(pyO(X, Y, 15, 22)); pyPipes(pyO(X, Y, 26.5, 15, Math.PI / 2), 6, 0.6); pyCrates(pyO(X, Y, 8.5, 12.8, 0.2), 3); pyBarrel(pyO(X, Y, 10, 12.4)); pyNotice(pyO(X, Y, 6, 11.4, 0)); } });
pyW("AS", 220, 60, "Abandoned Smelter", { hub: [15, 22], r: 8, hubT: ".", blobs: [[24, 22, 3, "."]],
  ground(X, Y) { fillT(X + 4, Y + 1, X + 25, Y + 13, "b"); fillT(X + 10, Y + 14, X + 20, Y + 19, "P"); },
  grass: [[8, 24, 3, 2.2, "forge", "Slag yard grass"], [23, 23, 2.4, 2, "forge", "Smelter edge grass"]], quest: [21, 18, "smelter-ledger", "Read the smelter's last ledger", 0],
  build(X, Y) { pySmelter(X + 15, Y + 8); for (const [x, z] of [[6.5, 18.5], [24.5, 18.5]]) pyCoal(pyO(X, Y, x, z), 1.1); pyCart(pyO(X, Y, 8, 21, 0.9), true); pyWarnPost(pyO(X, Y, 11, 19.5, 0)); pyWarnPost(pyO(X, Y, 19, 19.5, 0)); pyBarrel(pyO(X, Y, 21.5, 16)); } });

// ---------------- row 4: farms, the Great Lift, the trestles and the lake ----------------
pyW("RF", 40, 90, "Rockroot Farmstead", { hub: [15, 10], r: 8, hubT: ".", blobs: [[15, 20, 4, "."]],
  bld: [["p_home2", 3, 2, 8, 7, "Farmhouse"], ["p_shed", 20, 2, 7, 6, "Root Cellar Shed"]],
  ground(X, Y) { fillT(X + 3, Y + 15, X + 12, Y + 26, "f"); fillT(X + 17, Y + 15, X + 27, Y + 26, "f"); tLine(X + 14.5, Y + 10, X + 14.5, Y + 28, 3.4, ","); },
  grass: [[22, 11, 2.6, 2, "ashfield", "Farm yard grass"], [8, 11.5, 2.2, 1.6, "ashfield", "Farmhouse grass"]], quest: [14.5, 13, "rockroot-harvest", "Help bring in the rockroot harvest", 0],
  build(X, Y) { for (const [x0, x1] of [[3, 12], [17, 27]]) for (let z = 15.6; z < 26.5; z += 1.6) for (let x = x0 + 0.6; x < x1 + 0.6; x += 1.4) pyRockroot({ x: X + x + (nh(x, z, 3) - 0.5) * 0.3, z: Y + z, ry: nh(x, z, 4) * TAU }, 0.7);
    pyFence(X + 3, Y + 14.6, X + 12.9, Y + 14.6); pyFence(X + 17, Y + 14.6, X + 27.9, Y + 14.6); pyCart(pyO(X, Y, 18.5, 12.5, 0.4), false); pyBarrel(pyO(X, Y, 12, 8.5)); pyCrates(pyO(X, Y, 26, 9.5, 0.2), 2); pyLamp(pyO(X, Y, 13, 12.5), 3); } });
pyW("AR", 70, 90, "Ash Run", { town: true, hub: [12, 20], r: 13, hubT: ".",
  bld: [["p_office", 2, 3, 9, 7, "Lift Office"]],
  ground(X, Y) { tLine(X, Y + 20, X + 29, Y + 20, 5, "p"); tLine(X + 12, Y, X + 12, Y + 29, 5, "p"); ellT(X + 12, Y + 20, 4.4, 3.4, "P"); fillT(X + 17, Y + 2, X + 29, Y + 12, "b"); fillT(X + 18, Y + 13, X + 28, Y + 18, "P"); },
  build(X, Y) { pyLiftHouse(X + 23.5, Y + 8); for (const x of [18.6, 28.4]) pyLamp(pyO(X, Y, x, 15), 3.6); pyNotice(pyO(X, Y, 19.5, 14.4, 0)); pyCrates(pyO(X, Y, 27, 17, 0.2), 3); pyCart(pyO(X, Y, 20, 17.2, Math.PI / 2), true);
    pyBanner(pyO(X, Y, 16.8, 15.4), 5, PYC.ember); pyBench(pyO(X, Y, 6, 17.4, 0)); pyFireBowl(pyO(X, Y, 12, 20)); } });
pyW("LRT", 100, 90, "Lava Rail Trestles", { hub: [12, 8], r: 7, hubT: ".", blobs: [[25, 8, 3, "."], [24, 27, 3, "."], [6, 24, 3, "."]],
  ground(X, Y) { fillT(X + 24, Y + 12, X + 26, Y + 13, "b"); fillT(X + 24, Y + 26, X + 26, Y + 27, "b"); },
  grass: [[6, 24, 2.6, 2, "cinder", "Trestle-side grass"], [7, 5, 2.6, 2, "ashfield", "Upper yard grass"]], quest: [19, 4, "trestle-bolt", "Replace the trestle's missing bolt", 0.5],
  build(X, Y) { pyTrestle(X + 25, Y + 12.6, X + 25, Y + 27.2, 3.6); for (const z of [12.2, 27.6]) { pyBarrel(pyO(X, Y, 23, z)); } pyRails(X + 24.64, Y + 3, X + 24.64, Y + 12); pyRails(X + 25.36, Y + 3, X + 25.36, Y + 12); pyCart(pyO(X, Y, 25, 6.5, 0), true); pyLamp(pyO(X, Y, 16, 10), 3.2); pyWarnPost(pyO(X, Y, 22.5, 14, 0.4)); } });
pyW("LLS", 130, 90, "Lava Lake Shore", { hub: [6, 8], r: 6, hubT: ".", blobs: [[12, 8, 5, "."], [6, 20, 4.6, "."], [24, 26, 3, "."]],
  ground(X, Y) { ellT(X + 17, Y + 16, 8.5, 6, "w"); },
  after(X, Y) { tLine(X + 6, Y + 16, X + 11.5, Y + 16, 3.4, "k", "w"); },
  grass: [[5, 21, 3, 2.4, "cinder", "Lakeside ember grass"], [12, 7, 3, 2, "ashfield", "Shore ash grass"]], quest: [5.5, 13.5, "lake-shore-glass", "Collect glass from the lake shore", 0.3],
  build(X, Y) { pySteam(pyO(X, Y, 18, 16), 12, 1.4); pySteam(pyO(X, Y, 21, 19), 8, 1); pyLamp(pyO(X, Y, 7.4, 13.6), 3); pyBench(pyO(X, Y, 3.5, 17, Math.PI / 2)); pyObsidian(pyO(X, Y, 4, 25), 1.1); } });
pyW("FRO", 160, 90, "Furnace Ridge Overlook", { hub: [14, 14], r: 8, hubT: "g", blobs: [[14, 5, 3.8, "."]], opt: { wood: 0.3, trees: 0.05 },
  ground(X, Y) { ellT(X + 14, Y + 5, 3.4, 2.4, "P"); },
  grass: [[8, 18, 3, 2.4, "cinder", "Ridge ember grass"], [21, 19, 3, 2.2, "cinder", "Overlook grass"]], quest: [18, 10, "furnace-overlook", "Spot the Furnace Ridge vents", 0.4],
  build(X, Y) { pyTelescope(pyO(X, Y, 14, 4.2, 0)); pyFence(X + 10.5, Y + 2.3, X + 17.5, Y + 2.3); pyBench(pyO(X, Y, 11.5, 7, 0)); pyBench(pyO(X, Y, 16.5, 7, 0)); pyFireOak(pyO(X, Y, 9, 11, 0.6), 1.3); pyLamp(pyO(X, Y, 18, 7.5), 3); } });
pyW("SP", 190, 90, "Sulfur Pits", { hub: [12, 14], r: 9, hubT: ".", blobs: [[23, 20, 4, "."]], opt: { sulfur: true },
  ground(X, Y) { for (const [x, z, r] of [[8, 8, 2.6], [17, 9, 2.2], [20, 20, 2.6], [7, 21, 2.2]]) ellT(X + x, Y + z, r + 0.6, r + 0.6, "b"); },
  grass: [[13, 22, 3, 2.2, "sulfur", "Sulfur pit grass"], [24, 13, 2.6, 2, "sulfur", "Yellow crust grass"]], quest: [13, 16, "sulfur-sample", "Bottle a sulfur sample", 0.2],
  build(X, Y) { for (const [x, z, r] of [[8, 8, 2.6], [17, 9, 2.2], [20, 20, 2.6], [7, 21, 2.2]]) pySulfurPit(X + x, Y + z, r); pyWarnPost(pyO(X, Y, 12, 9.5, 0)); pyWarnPost(pyO(X, Y, 15.5, 19, 0)); pyLamp(pyO(X, Y, 11, 13), 3); } });

// ---------------- row 5: the quarry, the river bank, the ash flats and the glass country ----------------
pyW("OQ", 70, 120, "Obsidian Quarry", { hub: [15, 8], r: 7, hubT: ".", blobs: [[15, 18, 7, "."]], opt: { obsidian: true, glass: true },
  ground(X, Y) { fillT(X + 6, Y + 24, X + 24, Y + 27, "b"); },
  grass: [[7, 16, 2.6, 2, "glassweed", "Quarry glassweed"], [23, 15, 2.6, 2, "glassweed", "Spoil heap glassweed"]], quest: [10, 21, "quarry-crane", "Get the quarry crane working", 0.3],
  build(X, Y) { for (let k = 0; k < 7; k++) pyObsidian(pyO(X, Y, 7 + k * 2.6, 25.5 + (k % 2) * 0.8, k), 1.6 + (k % 3) * 0.4); pyCrane(pyO(X, Y, 21, 19, -2.2), 9, 8); pyBlocks(pyO(X, Y, 11, 13, 0.2), 4); pyBlocks(pyO(X, Y, 19, 12, -0.3), 3); pyCart(pyO(X, Y, 15, 16, 0.4), false);
    pyPickRack(pyO(X, Y, 8.5, 10, Math.PI / 2)); pyLamp(pyO(X, Y, 12, 5.5), 3.2); pyLamp(pyO(X, Y, 18, 5.5), 3.2); } });
pyW("LRB", 100, 120, "Lava River Bank", { hub: [20, 14], r: 8, hubT: "g", blobs: [[19, 24, 4, "g"]], opt: { wood: 0.28, trees: 0.05 },
  grass: [[22, 9, 3, 2.4, "cinder", "River bank ember grass"], [20, 23, 3, 2.4, "cinder", "Lower bank grass"]],
  build(X, Y) { pyFireOak(pyO(X, Y, 25, 18, 0.2), 1.3); pyAshPine(pyO(X, Y, 15, 7, 1.1), 1.2); for (const [x, z] of [[11.6, 11], [12.6, 21]]) pyWarnPost(pyO(X, Y, x, z, Math.PI / 2)); pySteam(pyO(X, Y, 8, 16), 7, 1); pyBench(pyO(X, Y, 17, 15.5, -Math.PI / 2)); } });
pyW("AF", 130, 120, "Ashfall Flats", { hub: [15, 15], r: 11, hubT: ".", blobs: [[6, 6, 3.6, "."], [24, 24, 3.6, "."]], opt: { rocks: 0.05, columns: true },
  grass: [[9, 20, 4, 3, "ashfield", "Ashfall drift grass"], [21, 9, 4, 3, "ashfield", "Flats ash grass"], [22, 21, 3, 2.2, "cinder", "Ember drift"]], quest: [15, 12, "ashfall-cache", "Dig up the ashfall cache", 0],
  build(X, Y) { for (const [x, z] of [[11, 10], [19, 18], [7, 15], [24, 13]]) pyCinders(pyO(X, Y, x, z), 1.3); pyColumns(pyO(X, Y, 18, 7), 1, 3.4); pySteam(pyO(X, Y, 10, 24), 6, 0.9); pyLamp(pyO(X, Y, 15, 17), 3); } });
pyW("OGF", 160, 120, "Obsidian Glass Fields", { hub: [15, 15], r: 10, hubT: ".", blobs: [[24, 24, 3.4, "."]], opt: { obsidian: true, glass: true, rocks: 0.02 },
  grass: [[9, 9, 3.4, 2.6, "glassweed", "Glass field weed"], [21, 21, 3.4, 2.6, "glassweed", "Shard field weed"]], quest: [19, 12, "glass-shard", "Find the singing glass shard", 0.2],
  build(X, Y) { for (const [x, z, s] of [[12, 12, 1.6], [19, 17, 1.4], [9, 20, 1.2], [22, 8, 1.3], [15, 23, 1.0]]) pyObsidian(pyO(X, Y, x, z, x * 0.3), s); pyLamp(pyO(X, Y, 15, 15), 3); } });
pyW("GSM", 190, 120, "Glass Spire Maze", { hub: [5, 15], r: 4, hubT: ",", opt: { obsidian: true, spires: true, plants: 0.4 },
  ground(X, Y) { const M = [[[2, 15], [9, 15]], [[9, 15], [9, 6]], [[9, 6], [16, 6]], [[16, 6], [16, 12]], [[16, 12], [23, 12]], [[23, 12], [23, 4]], [[9, 15], [9, 24]], [[9, 24], [16, 24]], [[16, 24], [16, 18]], [[16, 18], [24, 18]], [[24, 18], [24, 25]], [[16, 6], [16, 2]], [[23, 12], [27, 12]]];
    for (const [a, b] of M) tLine(X + a[0], Y + a[1], X + b[0], Y + b[1], 3.4, ","); tBlob(X + 24, Y + 25, 2.6, ".", 0.2, 3); tBlob(X + 23, Y + 4, 2.2, ".", 0.2, 5); tBlob(X + 16, Y + 2.5, 2, ".", 0.2, 6); },
  grass: [[24, 25, 2, 1.6, "glassweed", "Maze heart glassweed"], [23, 4, 1.8, 1.4, "glassweed", "Maze nook glassweed"]], quest: [24.5, 26.6, "maze-heart", "Reach the heart of the spire maze", Math.PI],
  build(X, Y) { pyObsidian(pyO(X, Y, 26.6, 27.2, 0.4), 1.2); } });

// ---------------- row 6: the canyon, the arena and the cooled flow ----------------
pyW("SC", 100, 150, "Scorch Canyon", { hub: [20, 12], r: 5, hubT: ",", blobs: [[22, 22, 3.4, "."]], opt: { plants: 0.6 },
  ground(X, Y) { const C = [[20, 0], [20, 6], [17, 10], [20, 12], [25, 15], [24, 20], [29, 18]]; for (let i = 0; i + 1 < C.length; i++) tLine(X + C[i][0], Y + C[i][1], X + C[i + 1][0], Y + C[i + 1][1], 4.4, ","); ellT(X + 14, Y + 16.5, 3.5, 3.5, "w"); },
  grass: [[22, 22, 2.6, 2, "cinder", "Canyon floor grass"], [16, 6, 2, 1.6, "cinder", "Canyon wall tufts"]], quest: [22.5, 24.5, "scorch-canyon", "Find the scorched survey flag", 0],
  build(X, Y) { pySteam(pyO(X, Y, 14, 16.5), 8, 1); pySteam(pyO(X, Y, 9, 6), 6, 0.9); } });
pyW("MPA", 130, 150, "Magma Pit Arena", { hub: [13, 26], r: 3, hubT: ".", blobs: [[7, 23, 3, "."]],
  ground(X, Y) { ellT(X + 16, Y + 13, 8, 8, "P"); ellT(X + 16, Y + 13, 3.2, 3.2, "w"); tLine(X + 16, Y + 20, X + 13, Y + 26, 4, "p"); },
  grass: [[7, 23, 2.4, 1.8, "forge", "Arena yard grass"]], quest: [9.5, 24.5, "arena-challenge", "Sign up for the Magma Pit challenge", 0.5],
  build(X, Y) { pyStands(X + 16, Y + 13, 8.2, -Math.PI * 0.75, Math.PI * 0.05, 14); pyGong(pyO(X, Y, 23.2, 19.2, -0.8)); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.5; pyFireBowl({ x: X + 16 + Math.cos(a) * 3.9, z: Y + 13 + Math.sin(a) * 3.9 }); }
    pyBanner(pyO(X, Y, 12.4, 21.2), 5, PYC.ember); pyBanner(pyO(X, Y, 19.6, 21.2), 5, PYC.brass); pySteam(pyO(X, Y, 16, 13), 10, 1.2); } });
pyW("CFP", 160, 150, "Cooled Flow Plain", { hub: [15, 14], r: 11, hubT: ".", blobs: [[15, 25, 3.6, "."]], opt: { rocks: 0.04, columns: false },
  grass: [[9, 9, 3.4, 2.6, "ashfield", "Cooled flow grass"], [22, 18, 3.4, 2.6, "cinder", "Flow crack embers"]], quest: [18, 22, "cooled-flow", "Trace the old lava flow", 0.3],
  build(X, Y) { for (let k = 0; k < 9; k++) { const O = pyO(X, Y, 6 + (k * 7.3) % 19, 6 + (k * 11.7) % 18, k); nnP("glow", O, "box", 0, 0.03, 0, 0.12, 0.01, 2.4 + (k % 3), "#ff6a2a", 0, k * 0.7, 0); } pyRock(pyO(X, Y, 11, 18), 1.1); pyRock(pyO(X, Y, 20, 9), 0.9); pyLamp(pyO(X, Y, 15, 18), 3); } });

// ---------------- row 7: the lava sea ----------------
pyW("LSL", 130, 180, "Lava Sea Lookout", { hub: [15, 8], r: 7, hubT: ".", blobs: [[8, 14, 4, "."], [22, 13, 4, "."]],
  ground(X, Y) { fillT(X, Y + 18, X + 29, Y + 29, "w"); },
  after(X, Y) { tLine(X + 15, Y + 14, X + 15, Y + 25, 3.4, "k", "w"); fillT(X + 13, Y + 24, X + 17, Y + 27, "k"); },
  grass: [[8, 13, 3, 2.2, "cinder", "Lookout ember grass"], [22, 12, 3, 2.2, "ashfield", "Sea cliff grass"]], quest: [10, 5, "lava-sea", "Watch the lava tide come in", 0.3],
  build(X, Y) { pyTelescope(pyO(X, Y, 15, 26.4, Math.PI)); pySteam(pyO(X, Y, 7, 23), 10, 1.2); pySteam(pyO(X, Y, 24, 22), 8, 1); pyLamp(pyO(X, Y, 13, 16), 3); pyLamp(pyO(X, Y, 17, 16), 3); pyBench(pyO(X, Y, 15, 10.5, Math.PI)); } });
pyW("IBS", 160, 180, "Iron Bridge Span", { town: true, hub: [15, 16], r: 0, base: "w",
  ground(X, Y) { fillT(X, Y, X + 29, Y + 5, "."); tBlob(X + 15, Y + 4, 5, ".", 0.2, 2); ellT(X + 15, Y + 16, 3.4, 3.4, "P"); },
  build(X, Y) { for (const x of [3, 8, 22, 27]) pyIronArch(X + x, Y + 12.4, Y + 19.6, 6.5); for (const [x, z] of [[13, 14], [17, 14], [13, 18], [17, 18]]) pyLamp(pyO(X, Y, x, z), 3.4); pyBanner(pyO(X, Y, 11, 4), 5, PYC.ember); pyBanner(pyO(X, Y, 19, 4), 5, PYC.brass);
    pyNotice(pyO(X, Y, 18, 6, 0)); pySteam(pyO(X, Y, 6, 25), 10, 1.2); pySteam(pyO(X, Y, 24, 8), 8, 1); } });
pyW("LI", 190, 180, "Lava Islands", { hub: [14, 15], r: 6, hubT: ".", base: "w", blobs: [[22, 9, 3, "g"], [8, 23, 2.6, "."]],
  after(X, Y) { tLine(X + 17, Y + 13, X + 21, Y + 10, 3.4, "k", "w"); tLine(X + 11, Y + 18, X + 9, Y + 22, 3.4, "k", "w"); },
  grass: [[13, 13, 3, 2.4, "cinder", "Island ember grass"], [22, 9, 2, 1.6, "cinder", "Islet grass"]], quest: [8, 23, "island-ember", "Light the island ember beacon", 0],
  build(X, Y) { pyFireOak(pyO(X, Y, 16, 17, 0.8), 1.2); pyFireOak(pyO(X, Y, 22.5, 8, 2), 1); pyRock(pyO(X, Y, 11, 12), 0.9); pySteam(pyO(X, Y, 4, 6), 9, 1.1); pySteam(pyO(X, Y, 25, 25), 9, 1.1); pyLamp(pyO(X, Y, 13, 18.5), 3); } });
pyW("IC", 220, 180, "Islet Chain", { hub: [5, 16], r: 3, hubT: ".", base: "w", blobs: [[12, 10, 2.6, "."], [19, 18, 2.8, "g"], [25, 9, 3, "."]],
  after(X, Y) { for (const [a, b] of [[[6, 15], [11, 11]], [[13, 11], [18, 17]], [[20, 16], [24, 11]]]) tLine(X + a[0], Y + a[1], X + b[0], Y + b[1], 3.4, "k", "w"); },
  grass: [[19, 18, 2, 1.6, "cinder", "Islet ember grass"]], quest: [25.5, 8.5, "islet-chain", "Reach the last islet", 0],
  build(X, Y) { pyFireBowl(pyO(X, Y, 12, 10)); pyAshPine(pyO(X, Y, 20.5, 19.5, 0.4), 1); pyLamp(pyO(X, Y, 24, 10.5), 3); pySteam(pyO(X, Y, 16, 26), 10, 1.2); pySteam(pyO(X, Y, 8, 4), 8, 1); } });

// ---------------- the links between areas (pyLinks paints them; a link over lava becomes an iron deck) ----------------
for (const [a, b, t, c0] of [["UST", "HST"], ["CL", "VRT"], ["VRT", "CRP"], ["CRP", "VSL"], ["VRT", "ASW"], ["EHG", "HST"], ["EHG", "QC"], ["ASW", "BCS"], ["ASW", "LF"], ["BCS", "MSH"], ["MSH", "DME"], ["MSH", "MFB"], ["DME", "SVF"],
  ["GML", "QC"], ["GML", "ILP"], ["QC", "LS"], ["QC", "LH"], ["LS", "FY"], ["LS", "MR"], ["FY", "LF"], ["FY", "RY", "p", 113], ["LF", "CS"], ["LF", "BC"], ["CS", "MFB"], ["CS", "MJ"], ["MFB", "SVF"], ["MFB", "DS7"],
  ["ILP", "LH"], ["LH", "MR"], ["LH", "RF"], ["MR", "RY"], ["MR", "AR"], ["RY", "BC"], ["RY", "LRT"], ["BC", "MJ"], ["BC", "LLS"], ["MJ", "DS7"], ["MJ", "FRO"], ["DS7", "AS"], ["DS7", "SP"],
  ["RF", "AR", "p", 103], ["AR", "LRT", "p", 112], ["AR", "OQ"], ["LRT", "LLS", "p", 98], ["LRT", "LRB", "p", 116], ["LLS", "AF", "p", 134], ["LLS", "FRO", "p", 96], ["FRO", "SP"], ["FRO", "OGF"],
  ["LRB", "AF"], ["LRB", "SC", "p", 120], ["AF", "OGF"], ["AF", "MPA", "p", 134], ["OGF", "GSM"], ["OGF", "CFP"], ["MPA", "CFP"], ["MPA", "LSL"], ["CFP", "IBS", "p", 175], ["LSL", "IBS", "p", 196], ["IBS", "LI", "p", 196], ["LI", "IC"], ["SC", "MPA", "p", 168]]) {
  const A = TSCN[a], B = TSCN[b]; if (!A || !B) throw new Error("pyros link " + a + "-" + b); const horiz = A.gy === B.gy; if (!(horiz ? Math.abs(A.gx - B.gx) === 30 : A.gx === B.gx && Math.abs(A.gy - B.gy) === 30)) throw new Error("pyros link not adjacent " + a + "-" + b);
  const s0 = horiz ? A.gy : A.gx; let c = c0; if (c === undefined) { const ha = horiz ? A.gy + A.hub[1] : A.gx + A.hub[0], hb = horiz ? B.gy + B.hub[1] : B.gx + B.hub[0], ta = !A.wild, tb = !B.wild; c = ta && tb ? Math.round((ha + hb) / 2) : ta ? ha : tb ? hb : Math.round((ha + hb) / 2 + (nh(A.gx + B.gx, A.gy + B.gy, 77) - 0.5) * 6); }
  c = Math.max(s0 + 4, Math.min(s0 + 25, c)); TLINK.push([a, b, t || "p", c]); }
