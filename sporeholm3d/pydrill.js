// Pyros side quest "Bit by Bit" and the Drill Key.
// Three brass drill bits went missing from Drill Site Seven. Each one stands stuck in the ground with a soft orange ring round it,
// in Mine Shaft Hollows, Cinder Slope and Steam Vent Fields. E picks one up. With all three, E at the Bit by Bit board
// at Drill Site Seven gives the Drill Key, and only the Drill Key opens the hidden door into the Abandoned Smelter (the Helix lab).
// Free roam (playtest) and god mode skip the lock, like the other story gates. Progress is kept in localStorage "am_pyros_drill".
// The game calls window.STORYTICK every frame, window.STORYTALK on E (true means it used the press) and window.STORYHINT for the hint line.
(function () {
  "use strict";
  // map coordinates (the same ones the Pyros scene layout uses); each spot was checked as open ground, clear of props and paths' edges
  const BITS = [
    { id: "msh", scene: "MSH", at: [205.5, 14.5], tilt: [0.1, 0.05] },
    { id: "cs", scene: "CS", at: [175.5, 47.5], tilt: [-0.08, 0.1] },
    { id: "svf", scene: "SVF", at: [233.5, 50.5], tilt: [0.06, -0.11] },
  ];
  const BOARD = { scene: "DS7", at: [207, 73.5] }; // the Bit by Bit stele
  const DOOR_TO = "pyHelix:in"; // the hidden door in the Abandoned Smelter
  const SAVE = "am_pyros_drill";
  const BRASS = "#c8963e", RING = "#ffb347";

  // One lost bit: a brass drill bit stuck tip-down in a little mound of grit, leaning a touch, with a glowing ring on the ground.
  // Every part touches the next: the fluted cone runs 0.2 m into the ground, the collar overlaps the cone's top, the shank sits on
  // the collar and the nut on the shank. The mound and the ring are bent to the ground under them, so nothing floats on a slope.
  function bitMesh(T, groundAt) {
    const root = new T.Group(), body = new T.Group();
    root.name = "nocol";
    const brass = new T.MeshStandardMaterial({ color: BRASS, metalness: 0.35, roughness: 0.38, emissive: "#6a4010", emissiveIntensity: 0.7 }); // low metalness: the map has no reflections to show, so a high one turns brass brown
    const steel = new T.MeshStandardMaterial({ color: "#4a3e36", metalness: 0.6, roughness: 0.45 });
    const cone = new T.Mesh(new T.ConeGeometry(0.17, 0.95, 10), brass); cone.rotation.x = Math.PI; cone.position.y = 0.275; body.add(cone); // tip at -0.2, top at 0.75
    for (let k = 0; k < 3; k++) { // three spiral flutes wound round the cone, half sunk into its face
      const pts = [];
      for (let i = 0; i <= 24; i++) { const t = i / 24, y = -0.02 + t * 0.74, r = (0.17 * (y + 0.2)) / 0.95, a = k * (Math.PI * 2 / 3) + t * Math.PI * 2.4; pts.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
      body.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.022, 5, false), brass));
    }
    const collar = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.08, 12), steel); collar.position.y = 0.77; body.add(collar); // 0.73 to 0.81
    const shank = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.34, 10), brass); shank.position.y = 0.97; body.add(shank); // 0.80 to 1.14
    const nut = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.07, 6), steel); nut.position.y = 1.17; body.add(nut); // 1.135 to 1.205
    root.add(body);
    // mound and ring, bent to the ground: groundAt(dx, dz) gives the ground height at that offset from the bit, relative to its foot
    const bend = (geo, lift) => { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + groundAt(P.getX(i), P.getZ(i)) + lift); P.needsUpdate = true; geo.computeVertexNormals(); return geo; };
    const mg = new T.CylinderGeometry(0.16, 0.36, 0.1, 12, 1); mg.translate(0, 0.02, 0); // its foot sits 0.03 under the ground
    root.add(new T.Mesh(bend(mg, 0), new T.MeshStandardMaterial({ color: "#3a2c26", roughness: 1 })));
    const rg = new T.RingGeometry(0.52, 0.66, 48, 1); rg.rotateX(-Math.PI / 2);
    const ringMat = new T.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(bend(rg, 0.04), ringMat); ring.renderOrder = 2; root.add(ring);
    root.userData = { body, ringMat };
    return root;
  }
  // put a bit at its spot: unwarp turns map coordinates into world ones, groundY gives the ground height there
  function place(T, parent, unwarp, groundY, bit) {
    const [x, z] = unwarp(bit.at[0], bit.at[1]), y0 = groundY(x, z), m = bitMesh(T, (dx, dz) => groundY(x + dx, z + dz) - y0);
    m.position.set(x, y0, z); m.userData.body.rotation.set(bit.tilt[0], 0, bit.tilt[1]); parent.add(m); return m;
  }
  window.PYDRILL = { BITS, BOARD, DOOR_TO, bitMesh, place };

  // ---- the live game only from here ----
  if (typeof window.addEventListener !== "function") return;
  let S = {};
  try { S = JSON.parse(window.localStorage.getItem(SAVE) || "{}") || {}; } catch (e) { S = {}; }
  S.got = S.got || {};
  const save = () => { try { window.localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
  const nGot = () => BITS.filter((b) => S.got[b.id]).length;
  const meshes = {};
  let on = false, t = 0;
  const G = () => window.GAME, A = () => window.STORYAPI, P = () => G().P.position;
  const W = (at) => G().res.unwarp(at[0], at[1]);
  const dist = (at) => { const [x, z] = W(at), p = P(); return Math.hypot(x - p.x, z - p.z); };
  const loaded = (scene) => !!(G().CH && G().CH[scene]);
  const indoors = () => { try { const p = P(); return !!G().placeAt(p.x, p.z); } catch (e) { return false; } };
  const say = (m, ms) => { try { A().s.say(m, ms || 3600); } catch (e) {} };
  const sparkle = (at, col) => { try { const [x, z] = W(at); A().s.sparkle(x, G().groundY(x, z) + 0.8, z, col || RING); } catch (e) {} };
  const free = () => !!(window.GOD_MODE || (window.RPG && window.RPG.S && window.RPG.S.free));
  const nearBit = () => { if (indoors()) return null; let best = null, bd = 1.6; for (const b of BITS) { if (S.got[b.id] || !meshes[b.id]) continue; const d = dist(b.at); if (d < bd) { bd = d; best = b; } } return best; };
  const nearBoard = () => !indoors() && loaded(BOARD.scene) && dist(BOARD.at) < 2.0;
  const nearLockedDoor = () => { if (S.key || free() || indoors()) return false; try { const p = G().portalNear(); return !!(p && p.to === DOOR_TO); } catch (e) { return false; } };

  // the key items list: a "Lost drill bits" line while you look, then the Drill Key
  function keyItems() {
    const K = A() && A().e && A().e.KEYITEMS; if (!K) return;
    const i = K.findIndex((k) => k.sid === "pydrillbits"), n = nGot();
    if (S.key) { if (i >= 0) K.splice(i, 1); if (!K.some((k) => k.sid === "pydrillkey")) K.push({ k: "key", sid: "pydrillkey", n: "Drill Key", d: "A brass key shaped like a drill bit, from the Bit by Bit board at Drill Site Seven. It opens the hidden door in the Abandoned Smelter." }); return; }
    if (!S.board && !n) { if (i >= 0) K.splice(i, 1); return; }
    const it = { k: "key", sid: "pydrillbits", n: "Lost drill bits (" + n + " of 3)", d: "Three brass bits went missing from Drill Site Seven: one in Mine Shaft Hollows, one on Cinder Slope and one in Steam Vent Fields. Bring all three to the Bit by Bit board." };
    if (i >= 0) K[i] = it; else K.push(it);
  }
  function sync() {
    const T = window.PYTHREE, g = G(); if (!T || !g || !g.sc) return;
    const inside = indoors();
    for (const b of BITS) {
      const want = !S.got[b.id] && loaded(b.scene);
      if (want && !meshes[b.id]) meshes[b.id] = place(T, g.sc, g.res.unwarp, (x, z) => g.groundY(x, z), b);
      else if (!want && meshes[b.id]) { g.sc.remove(meshes[b.id]); meshes[b.id] = null; }
      if (meshes[b.id]) meshes[b.id].visible = !inside;
    }
  }
  function tick(dt) {
    if (!on) return; t += dt || 0.016;
    sync();
    for (const id in meshes) { const m = meshes[id]; if (m) m.userData.ringMat.opacity = 0.5 + 0.3 * Math.sin(t * 2.6 + id.length); }
  }
  function talk() {
    if (!on) return false;
    const b = nearBit();
    if (b) {
      S.got[b.id] = 1; save(); sparkle(b.at); const g = G(); if (meshes[b.id]) { g.sc.remove(meshes[b.id]); meshes[b.id] = null; }
      const n = nGot(); keyItems();
      say(n < 3 ? "You found a lost drill bit! (" + n + " of 3)" : "That's all three drill bits! Take them to the Bit by Bit board at Drill Site Seven.");
      return true;
    }
    if (nearBoard()) {
      if (S.key) { say("Bit by Bit: all three bits are back where they belong. The miners say thank you!"); return true; }
      if (nGot() === 3) { S.key = 1; save(); keyItems(); sparkle(BOARD.at, BRASS); say("Clunk! The three bits slot into the board and a brass Drill Key drops out. It fits the hidden door in the Abandoned Smelter.", 5200); return true; }
      S.board = 1; save(); keyItems();
      say("Bit by Bit: three drill bits went missing. Found " + nGot() + " of 3. Look in Mine Shaft Hollows, on Cinder Slope and in Steam Vent Fields.", 5200);
      return true;
    }
    if (nearLockedDoor()) { say("The hidden door is locked. Its keyhole is shaped like a drill bit. (Bit by Bit, at Drill Site Seven)", 4200); return true; }
    return false;
  }
  function hint() {
    if (!on) return null;
    if (nearBit()) return "E  Pick up the lost drill bit";
    if (nearBoard()) return S.key ? null : nGot() === 3 ? "E  Fit the three drill bits into the board" : "E  Read the Bit by Bit board (" + nGot() + " of 3 bits)";
    if (nearLockedDoor()) return "E  Try the hidden door (locked: needs the Drill Key)";
    return null;
  }
  // wait for the game, the story hooks and the map's THREE, and only take part in Pyros
  const wait = setInterval(() => {
    const g = G();
    if (!g || !g.res || !g.res.unwarp || !A() || !window.PYTHREE) return;
    clearInterval(wait);
    if (!window.PYR) return;
    // chain onto whatever is already hooked (pystory.js may have got here first)
    const pT = window.STORYTICK, pK = window.STORYTALK, pH = window.STORYHINT;
    window.STORYTICK = (dt) => { if (pT) pT(dt); tick(dt); };
    window.STORYTALK = () => talk() || !!(pK && pK());
    window.STORYHINT = () => hint() || (pH ? pH() : null);
    on = true; keyItems();
  }, 250);
})();
