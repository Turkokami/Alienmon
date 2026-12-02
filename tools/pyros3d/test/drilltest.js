// Runs inside the started Pyros game (start.mjs with AFTER=drilltest.js): walks the Bit by Bit quest end to end by moving
// the player next to each spot, and checks the smelter door is locked before the Drill Key and open after it.
(async () => {
  const out = [], g = GAME, D = PYDRILL, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ok = (c, m) => out.push((c ? "ok   " : "FAIL ") + m);
  const go = async (at, scene, dx = 0, dz = 0) => { const [x, z] = g.res.unwarp(at[0] + dx, at[1] + dz); g.P.position.set(x, g.groundY(x, z), z);
    for (let i = 0; i < 120 && !(g.CH && g.CH[scene]); i++) await sleep(250); await sleep(600); const [x2, z2] = g.res.unwarp(at[0] + dx, at[1] + dz); g.P.position.set(x2, g.groundY(x2, z2), z2); await sleep(300); return !!(g.CH && g.CH[scene]); };
  const keys = () => STORYAPI.e.KEYITEMS.filter((k) => /^pydrill/.test(k.sid || "")).map((k) => k.n).join(", ") || "none";
  ok(typeof STORYTALK === "function" && typeof STORYHINT === "function" && typeof STORYTICK === "function", "story hooks are set");
  // 1. the hidden door is locked
  ok(await go([235, 75.5], "AS"), "Abandoned Smelter loads");
  const pn = g.portalNear(); ok(pn && pn.to === D.DOOR_TO, "standing at the smelter door (" + (pn && pn.label) + ")");
  ok(/locked/.test(STORYHINT() || ""), "door hint: " + STORYHINT());
  ok(STORYTALK() === true, "E at the door is stopped while locked");
  // 2. the board before any bits
  ok(await go(D.BOARD.at, D.BOARD.scene, 1.2, 0), "Drill Site Seven loads");
  ok(/0 of 3/.test(STORYHINT() || ""), "board hint: " + STORYHINT());
  ok(STORYTALK() === true, "board E explains the quest; key items: " + keys());
  // 3. the three bits
  for (const b of D.BITS) {
    ok(await go(b.at, b.scene, 0.9, 0.3), b.scene + " loads");
    const [x, z] = g.res.unwarp(b.at[0], b.at[1]);
    ok(g.canStand(x + 0.9, z + 0.3), b.scene + " the player can stand beside the bit");
    let mesh = null; g.sc.traverse((o) => { if (o.userData && o.userData.ringMat && Math.hypot(o.position.x - x, o.position.z - z) < 0.01) mesh = o; });
    ok(!!mesh, b.scene + " bit is in the scene at y " + (mesh ? mesh.position.y.toFixed(2) + " (ground " + g.groundY(x, z).toFixed(2) + ")" : "-"));
    ok(STORYHINT() === "E  Pick up the lost drill bit", b.scene + " hint: " + STORYHINT());
    ok(STORYTALK() === true, b.scene + " picked up; key items: " + keys());
    ok(STORYHINT() !== "E  Pick up the lost drill bit", b.scene + " bit is gone after pickup");
  }
  // 4. the board gives the key
  ok(await go(D.BOARD.at, D.BOARD.scene, 1.2, 0), "back at Drill Site Seven");
  ok(/Fit the three/.test(STORYHINT() || ""), "board hint: " + STORYHINT());
  ok(STORYTALK() === true && /Drill Key/.test(keys()), "board gives the Drill Key; key items: " + keys());
  // 5. the door opens: the story no longer takes E there, so the game's own door travel runs
  ok(await go([235, 75.5], "AS"), "back at the smelter");
  const pn2 = g.portalNear(); ok(pn2 && pn2.to === D.DOOR_TO && !/locked/.test(STORYHINT() || ""), "at the door after the key, hint: " + STORYHINT() + " (game shows: E  " + (pn2 && pn2.label) + ")");
  ok(STORYTALK() === false, "E at the door now goes to the door");
  g.travel(D.DOOR_TO); await sleep(2500); const p = g.P.position; ok(!!g.placeAt(p.x, p.z), "door travel lands inside: " + g.placeAt(p.x, p.z));
  ok(JSON.parse(localStorage.getItem("am_pyros_drill") || "{}").key === 1, "progress saved");
  return out;
})()
