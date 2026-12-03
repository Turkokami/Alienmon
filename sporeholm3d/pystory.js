// Pyros story (preview, loaded with pyros.js after pydrill.js and pynpc.js).
// M11 "The Light in the Crater": find Old Basalt at the Great Lift in Ash Run, take Teo's lantern, catch an Ashpup to sniff out
// Teo's cache on the hidden ledge past Mine Level B2, beat Basalt's two apprentices on the Relay Tower Trial Floor, then beat
// Keeper Old Basalt for the fifth Signal Shard. After that: S70 Basalt's Lantern (his brass lantern in the Depths), S71 Ember Rain
// (Miner Rusk at the Lava River Bank wants two Kindleflies caught), S72 Deep Drill (Dax in B1 sends you against the deep crew:
// Miner Brick, Driller Ona, Carver Sol, then Crew Chief Tova) and the Helix grunt guarding the lab behind the smelter's hidden door.
// The people are ordinary Pyros townsfolk from pynpc.js with a story id (sid); this file talks for them, starts their battles,
// hides or shows them by story step and keeps the ones on battle marks standing still. Progress is kept in the game save
// (RPG.S.pyStory), so New Game starts it over. The objective bar at the top and its arrow use the same look and routing as the
// other worlds (window.lqRoute walks the arrow through doors). Free roam (playtest) and god mode skip the two story gates.
// The game calls window.STORYTICK every frame, window.STORYTALK on E (true means it used the press) and window.STORYHINT for the
// hint line; pydrill.js shares them, so both chain onto whatever was there before.
(function () {
  "use strict";
  if (typeof window.addEventListener !== "function") return;

  // ---------------- data ----------------
  const RING = "#ffb347", BRASS = "#c8963e";
  const KEEPER_TEAM = [["Ashpup", 29], ["Cinderhound", 29], ["Obsidimp", 29], ["Scorchwyrm", 31]];
  const APPRENTICES = {
    trolo: { name: "Apprentice Trolo", team: [["Rumblet", 27], ["Drillit", 28]], prize: 1700,
      ask: ["Apprentice Trolo: Basalt's apprentices hold this floor. Beat us both and the stairs to the Keeper Room are yours."],
      win: "Apprentice Trolo: Ha! Okay, you can read heat better than I can." },
    rara: { name: "Apprentice Rara", team: [["Lavorb", 27], ["Kindlefly", 27], ["Scorchscale", 28]], prize: 1800,
      ask: ["Apprentice Rara: Trolo's the warm-up. I'm the one who actually reads the vents."],
      win: "Apprentice Rara: The vents said I'd win. The vents were wrong." },
  };
  const CREW = { // S72 Deep Drill, in the order the quest lists them; Tova only fights once the other three are down
    brick: { name: "Miner Brick", team: [["Charsprout", 28], ["Obsidimp", 29]], prize: 1600, intro: "Down here, only the tough survive. Let's go!", lose: "Tougher than you look." },
    ona: { name: "Driller Ona", team: [["Drillit", 29], ["Rumblet", 30]], prize: 1700, intro: "My drill's never lost a fight!", lose: "Huh. My drill just lost a fight." },
    sol: { name: "Carver Sol", team: [["Ashpup", 29], ["Smoglet", 30]], prize: 1800, intro: "Brick and Ona were warm-ups. I'm the real deal.", lose: "Okay. You're the real deal." },
    tova: { name: "Crew Chief Tova", team: [["Cinderhound", 30], ["Lavorb", 30], ["Pyroclast", 31]], prize: 2400, intro: "You beat my whole crew? Then face the chief!", lose: "Ha! The deep crew salutes you." },
  };
  const GRUNT_TEAM = [["Smoglet", 28], ["Venomite", 29]];
  // where things are: [place or scene, x, z] in that room's (or that map scene's) own tiles
  const AT = {
    basalt: ["AR", 20.5, 17.0], keeper: ["pyKeeper", 7.5, 5.0], trolo: ["pyTrial", 4.6, 5.5], rara: ["pyTrial", 12.4, 5.5],
    cache: ["pyTeo", 6.0, 1.6], cacheStand: ["pyTeo", 6.0, 3.0], lantern: ["pyB3", 7.5, 20.0], dax: ["pyB1", 17.5, 6.0],
    brick: ["pyB1", 7.5, 11.5], ona: ["pyB2", 7.0, 5.5], sol: ["pyB2", 22.5, 6.0], tova: ["pyB3", 18.5, 8.0], rusk: ["LRB", 14.5, 14.5],
  };
  const LIFT_DOWN = "pyB1:in", KEEPER_DOOR = "pyKeeper:in";
  const KEY = {
    lantern: ["teo_lantern", "Teo's lantern", "Teo Reyes's old mining lantern. Old Basalt kept it for six years, and it never quite goes out."],
    rec: ["teo_recording", "Teo's recording", "A little crystal recorder from Teo's cache on the hidden ledge. Keep it safe for Sola."],
    page: ["teo_journal_page", "Page from Teo's journal", "One line copied from Imogen Vashti's Codex pages: \"She is scattered so she may live...\" The rest of the line is gone."],
    shard: ["shard_pyros", "Ember Signal Shard (Pyros)", "Your fifth Signal Shard: a piece of the heart of the Volcano Relay Tower, from Keeper Old Basalt. It glows like a coal that never cools."],
    brass: ["basalt_brass_lantern", "Old Basalt's brass lantern", "Forty years old and still burning. Old Basalt wants it back."],
  };

  // ---------------- state (in the game save) ----------------
  const E = () => window.STORYAPI && window.STORYAPI.e, S2 = () => window.STORYAPI && window.STORYAPI.s;
  const G = () => window.GAME, RPG = () => window.RPG;
  let st = null;
  const state = () => {
    const r = RPG() && RPG().S; if (!r) return null;
    if (!r.pyStory) r.pyStory = { step: "meet", beat: {}, f: {} };
    st = r.pyStory; st.beat = st.beat || {}; st.f = st.f || {}; return st;
  };
  const save = () => { try { E().save(); } catch (e) {} };
  const free = () => !!(window.GOD_MODE || (RPG() && RPG().S && RPG().S.free));
  const owns = (sp) => { const r = RPG().S; return (r.party || []).concat(r.box || []).some((m) => m && m.sp === sp); };
  const fighting = () => !!(RPG() && RPG().B);
  const say = (m, ms) => { try { S2().say(m, ms || 3600); } catch (e) {} };
  const banner = (t, c) => { try { E().showBanner(t, c || "#ffb347"); } catch (e) {} };
  const give = (k, n) => { try { E().give(k, n); } catch (e) {} };
  const keyItem = (k, on) => {
    const K = E() && E().KEYITEMS; if (!K) return; const [sid, n, d] = KEY[k], i = K.findIndex((x) => x.sid === sid);
    if (on && i < 0) K.push({ k: "key", sid, n, d }); else if (!on && i >= 0) K.splice(i, 1);
  };
  const keyItems = () => {
    const f = st.f;
    keyItem("lantern", !!f.lantern); keyItem("rec", !!f.cache); keyItem("page", !!f.cache); keyItem("shard", !!f.shard_pyros);
    keyItem("brass", f.s70 === 1 && !!f.brass);
  };
  // Basaltor, Pyros's signature Alienmon, only turns up in the wild once its Keeper has been beaten
  const signature = () => { const A = window.PYAREAS; if (!A || !st.f.shard_pyros) return; for (const a of ["py_high", "py_b3"]) if (A[a] && A[a].pool) A[a].pool.Basaltor = 2; };

  // ---------------- places ----------------
  const spot = (where) => {
    const g = G(), [id, x, z] = where, P = g.PL && g.PL[id];
    if (P) return { x: P.ox + x * (P.scg || 1), z: P.oz + z * (P.scg || 1) };
    const rc = g.res.rects && g.res.rects[id]; if (!rc) return null;
    const [wx, wz] = g.res.unwarp(rc[0] + x, rc[1] + z); return { x: wx, z: wz };
  };
  const P = () => G().P.position;
  const distTo = (p) => (p ? Math.hypot(p.x - P().x, p.z - P().z) : 1e9);
  const here = () => { try { const p = P(); return G().placeAt(p.x, p.z) || null; } catch (e) { return null; } };
  const actor = (sid) => (G().NPCS || []).find((n) => n.sid === sid && !n._pyHid);
  const actorAt = (sid) => { const a = actor(sid); return a ? { x: a.x, z: a.z } : spot(AT[sid === "basalt_keeper" ? "keeper" : sid]); };

  // who is on stage at each step
  const STEPS = ["meet", "cache", "trial", "keeper", "done"];
  const stepAt = (s) => STEPS.indexOf(st.step) >= STEPS.indexOf(s);
  const shown = (sid) => {
    if (sid === "basalt") return !stepAt("trial");           // waits at the Great Lift until you've found Teo's cache
    if (sid === "basalt_keeper") return stepAt("trial");     // then waits in the Keeper Room
    return true;
  };

  // ---------------- the dialogue box (the game's own #dlg) ----------------
  let dlg = null; // { lines, i, actor, after }
  const el = (id) => document.getElementById(id);
  const showLine = () => {
    let L = dlg.lines[dlg.i];
    while (typeof L === "function") { try { L(); } catch (e) { console.error(e); } dlg.i++; if (dlg.i >= dlg.lines.length) return closeDlg(true); L = dlg.lines[dlg.i]; }
    const m = /^([^:]{2,28}): (.*)$/.exec(L);
    el("who").textContent = m ? m[1] : ""; el("txt").textContent = m ? m[2] : L; el("dlg").style.display = "block";
    try { if (dlg.actor && dlg.actor.G && window.GESTURE) window.GESTURE(dlg.actor.G, "talk"); } catch (e) {}
  };
  const play = (lines, actorN, after) => { dlg = { lines: lines.slice(), i: 0, actor: actorN || null, after: after || null }; showLine(); };
  const closeDlg = (finished) => {
    const d = dlg; dlg = null; try { el("dlg").style.display = "none"; } catch (e) {}
    if (finished && d && d.after) { try { d.after(); } catch (e) { console.error(e); } }
  };
  const advance = () => { if (!dlg) return; dlg.i++; if (dlg.i >= dlg.lines.length) return closeDlg(true); showLine(); };

  // ---------------- battles ----------------
  let busy = false;
  const battle = (n, opts) => {
    if (busy || fighting()) return;
    const r = RPG().S; if (!r.party || !r.party.length) { say("You need an Alienmon partner before you can battle."); return; }
    busy = true;
    const done = (fn) => (...a) => { busy = false; refreshHud(); fn && fn(...a); };
    Promise.resolve(RPG().startTrainer(Object.assign({ npc: n && n.G, x: n && n.x, z: n && n.z, canLose: true }, opts, { onWin: done(opts.onWin), onLose: done(opts.onLose) })))
      .then(() => { if (!fighting()) busy = false; }, () => { busy = false; });
  };

  // ---------------- M11 ----------------
  const basaltTalk = (n) => {
    const f = st.f;
    if (st.step === "meet") {
      play(["Old Basalt: Teo Reyes? Sure, I knew him. Six years ago he stood at the crater's edge, smiling, saying he could hear a song.",
        "Old Basalt: Then he walked into the light and didn't come back.",
        "Old Basalt: That badge... R.B. No. 1. Wren's. I knew a man who wore a jacket too big for him, and a woman who wore that badge. Good people.",
        "Old Basalt: Here. Teo left his old mining lantern with me. It never quite goes out. Take it down the Deep Mines.",
        () => { f.lantern = 1; st.step = "cache"; save(); keyItems(); banner("TEO'S LANTERN", RING); },
        "Rook received Teo's lantern!",
        "Old Basalt: And catch yourself an Ashpup. Those sooty pups love lantern light, and they can sniff out a hidden ledge.",
        "Old Basalt: I'll tell Garro to let you ride the Great Lift down. Mind the heat below B2."], n, refreshHud);
      return;
    }
    if (st.step === "cache") {
      play([owns("Ashpup") ? "Old Basalt: Good, you've got an Ashpup. Ride the lift down, past B1 and B2. Teo liked to sit out on the ledge past the narrow squeeze."
        : "Old Basalt: No Ashpup yet? They nap in the ember grass all round Ash Run and the lowlands. Then down the lift with you."], n);
      return;
    }
    play(["Old Basalt: The lift's yours whenever you need it, youngster."], n);
  };
  const cacheTalk = () => {
    const f = st.f;
    if (f.cache) { say("Teo's cache is empty now. The ledge is quiet."); return; }
    if (!f.lantern && !free()) { say("A cold lantern hook hangs on the rock here, as if it's waiting for a lantern."); return; }
    if (!owns("Ashpup") && !free()) { say("The rock smells of old lamp oil, but you can't find a way in. Maybe an Ashpup could sniff it out.", 4600); return; }
    play(["Your Ashpup snuffles along the rock, sneezes soot, then paws at a ledge you'd never have seen.",
      "Behind a hidden ledge, Teo's lantern flares. There's a little crystal recorder wedged in the rock.",
      "Teo (recording): If you find this, Sola, I'm not lost. I'm following them home.",
      "Tucked under the recorder is a page torn from Teo's journal. He copied one line from Imogen Vashti's Codex pages, and the stone it came from was damaged:",
      "\"She is scattered so she may live...\" The rest of the line is gone.",
      "Teo (note): Imogen never told us how it ends. I think it's the most important line in the whole Codex.",
      () => { f.cache = 1; f.lantern = 1; if (STEPS.indexOf(st.step) < 2) st.step = "trial"; save(); keyItems(); sparkleAt(spot(AT.cache)); banner("TEO'S RECORDING", "#9ad4ff"); },
      "You'd better keep the recording safe for Sola.",
      "Old Basalt will want to hear this. He'll be waiting at the Volcano Relay Tower, up past Lava Fork."], null, refreshHud);
  };
  const apprenticeTalk = (sid, n) => {
    const A = APPRENTICES[sid];
    if (st.beat[sid]) { play([A.win.replace(/^[^:]+: /, A.name + ": ")], n); return; }
    if (!stepAt("trial")) { play([A.name + ": The Keeper's away. Old Basalt's down at the Great Lift in Ash Run. No trials till he's back."], n); return; }
    play(A.ask, n, () => battle(n, { name: A.name, team: A.team, prize: A.prize, intro: [A.name + " wants to battle!"],
      loseLines: ["Rook lost.", "Rest up and try again!"],
      onWin: () => { st.beat[sid] = 1; if (st.beat.trolo && st.beat.rara && st.step === "trial") st.step = "keeper"; save();
        say(A.win + (st.step === "keeper" ? "  (The Keeper Room is open.)" : ""), 4600); } }));
  };
  const keeperTalk = (n) => {
    if (st.step === "trial") { play(["Old Basalt: You found Teo's cache? Then you've heard him. Beat my two apprentices out there and come back."], n); return; }
    if (st.step === "keeper") {
      play(["Old Basalt: You heard him, then. Teo's voice, plain as day after six years.",
        "Old Basalt: I'm Keeper of this tower, and the Shard goes to a Linker who earns it. Let's see what you've got."], n,
        () => battle(n, { name: "Keeper Old Basalt", team: KEEPER_TEAM, prize: 3600, intro: ["Keeper Old Basalt wants to battle!"],
          loseLines: ["Rook lost.", "Old Basalt: Rest your team and come back. The tower's not going anywhere."],
          onWin: () => { st.beat.keeper = 1; save(); play([
            "Old Basalt: Tell Sola her pa was the bravest fool I ever met. Here, your fifth Shard.",
            () => { st.f.shard_pyros = 1; st.f.teo_clue = 1; st.step = "done"; save(); keyItems(); signature(); banner("EMBER SIGNAL SHARD", "#ff8a3a"); },
            "Rook received the Ember Signal Shard!",
            "Old Basalt: Basaltor's been hiding up in the high country since the day you walked in. It'll show itself now."], n, refreshHud); } }));
      return;
    }
    s70Talk(n);
  };

  // ---------------- side quests ----------------
  const s70Talk = (n) => { // S70 Basalt's Lantern: talk to Old Basalt (in the Keeper Room) after M11
    const f = st.f;
    if (!f.s70) { play(["Old Basalt: My old lantern's down the deep shaft. Fetch it? These knees won't.",
      () => { f.s70 = 1; save(); refreshHud(); }, "(Find Old Basalt's brass lantern in Mine Level B3.)"], n); return; }
    if (f.s70 === 1 && f.brass) { play(["Old Basalt: Still burning after forty years. Thank you, youngster.",
      () => { f.s70 = 2; f.brass = 0; save(); keyItems(); give("revive", 2); }, "Rook received 2 Revive Sparks."], n, refreshHud); return; }
    if (f.s70 === 1) { play(["Old Basalt: It'll be down in B3, past the plank bridge. Can't miss it, it's the only light that isn't lava."], n); return; }
    play(["Old Basalt: Tell Sola her pa was the bravest fool I ever met. I mean that."], n);
  };
  const lanternTalk = () => { st.f.brass = 1; save(); keyItems(); sparkleAt(spot(AT.lantern)); say("You found Old Basalt's brass lantern. Still burning! Take it up to him in the Keeper Room.", 4600); refreshHud(); };
  const kindleCaught = () => { const L = (S2() && S2().LOG) || (G() && G().LOG) || {}; return L.Kindlefly || 0; };
  const ruskTalk = (n) => { // S71 Ember Rain
    const f = st.f;
    if (!stepAt("done")) { play(["Miner Rusk: The night shift starts when the river glows brightest. Ask Old Basalt if you're looking for work."], n); return; }
    if (!f.s71) { play(["Miner Rusk: Kindleflies light the tunnels for us. Catch two for the night shift?", () => { f.s71 = 1; f.s71base = kindleCaught(); save(); refreshHud(); }], n); return; }
    if (f.s71 === 1) {
      const got = kindleCaught() - (f.s71base || 0);
      if (got >= 2) { play(["Miner Rusk: The tunnels are glowing again. Great work!", () => { f.s71 = 2; RPG().S.dust = (RPG().S.dust || 0) + 500; save(); }, "Rook received 500 Stardust."], n, refreshHud); return; }
      play(["Miner Rusk: Two Kindleflies, that's all. They flit over the ember grass by the river. (" + Math.max(0, got) + " of 2)"], n); return;
    }
    play(["Miner Rusk: See them glow down there? That's your doing."], n);
  };
  const crewLeft = () => ["brick", "ona", "sol", "tova"].filter((k) => !st.beat[k]);
  const daxTalk = (n) => { // S72 Deep Drill
    const f = st.f;
    if (!stepAt("done")) { play(["Dax: Basalt sent you down? Then you're fine by me. Come find me after you've seen the Keeper. I've got a job for a tough Linker."], n); return; }
    if (!f.s72) { play(["Dax: The deep crew thinks they're the toughest Linkers on Pyros. Prove 'em wrong.", () => { f.s72 = 1; save(); refreshHud(); },
      "Dax: Brick's on this level, Ona and Sol are down on B2, and Crew Chief Tova runs B3."], n); return; }
    if (f.s72 === 1 && !crewLeft().length) { play(["Dax: Ha! They'll be talking about this for years.", () => { f.s72 = 2; save(); give("megagel", 3); }, "Rook received 3 Mega Gels."], n, refreshHud); return; }
    if (f.s72 === 1) { play(["Dax: " + crewLeft().length + " of the deep crew still standing. Go on."], n); return; }
    play(["Dax: Hard hat, cool head. That's the rule down here."], n);
  };
  const crewTalk = (sid, n) => {
    const C = CREW[sid];
    if (st.beat[sid]) { play([C.name + ": " + C.lose], n); return; }
    if (st.f.s72 !== 1) { play([C.name + ": " + (sid === "tova" ? "I run the deep crew. If Dax wants a fight, he knows where I am." : "Shift's on. Talk to Dax up by the lift if you want something.")], n); return; }
    if (sid === "tova" && crewLeft().length > 1) { play(["Crew Chief Tova: Beat my crew first. Then we'll talk."], n); return; }
    play([C.name + ": " + C.intro], n, () => battle(n, { name: C.name, team: C.team, prize: C.prize, intro: [C.name + " wants to battle!"],
      loseLines: ["Rook lost.", "Rest up and come back down."],
      onWin: () => { st.beat[sid] = 1; save(); say(C.name + ": " + C.lose + (crewLeft().length ? "" : "  (Tell Dax!)"), 4200); } }));
  };
  const gruntTalk = (n) => {
    if (st.beat.grunt) { play(["Helix Grunt: Look around, see if I care. I just watch the gauges now."], n); return; }
    play(["Helix Grunt: How did you get through the smelter door?! This lab is way too hot already. Don't make it hotter!"], n,
      () => battle(n, { name: "Helix Grunt", team: GRUNT_TEAM, prize: 1500, intro: ["Helix Grunt wants to battle!"],
        loseLines: ["Rook lost.", "Helix Grunt: Ha! Now get out of my lab."],
        onWin: () => { st.beat.grunt = 1; save(); say("Helix Grunt: Ugh. The bosses won't like this.", 3600); } }));
  };
  const TALK = { basalt: basaltTalk, basalt_keeper: keeperTalk, trolo: (n) => apprenticeTalk("trolo", n), rara: (n) => apprenticeTalk("rara", n),
    dax: daxTalk, brick: (n) => crewTalk("brick", n), ona: (n) => crewTalk("ona", n), sol: (n) => crewTalk("sol", n), tova: (n) => crewTalk("tova", n),
    rusk: ruskTalk, grunt: gruntTalk };
  // does this person have something for you right now (the "(!)" on the hint)?
  const news = (sid) => {
    const f = st.f, s = st.step;
    if (sid === "basalt") return s === "meet";
    if (sid === "basalt_keeper") return s === "keeper" || (s === "done" && (!f.s70 || (f.s70 === 1 && f.brass)));
    if (sid === "trolo" || sid === "rara") return s === "trial" && !st.beat[sid];
    if (sid === "dax") return s === "done" && (!f.s72 || (f.s72 === 1 && !crewLeft().length));
    if (CREW[sid]) return f.s72 === 1 && !st.beat[sid] && (sid !== "tova" || crewLeft().length === 1);
    if (sid === "rusk") return s === "done" && (!f.s71 || (f.s71 === 1 && kindleCaught() - (f.s71base || 0) >= 2));
    if (sid === "grunt") return !st.beat.grunt;
    return false;
  };
  const fights = (sid) => (APPRENTICES[sid] && stepAt("trial") && !st.beat[sid]) || (CREW[sid] && news(sid)) || (sid === "grunt" && !st.beat.grunt) || (sid === "basalt_keeper" && st.step === "keeper");

  // ---------------- things on the ground: the cache's glow and the brass lantern ----------------
  const meshes = {};
  let t = 0;
  const sparkleAt = (p) => { try { if (p) S2().sparkle(p.x, G().groundY(p.x, p.z) + 0.8, p.z, RING); } catch (e) {} };
  function ringMesh(T, big) {
    const root = new T.Group(); root.name = "nocol";
    const rg = new T.RingGeometry(big ? 0.7 : 0.45, big ? 0.86 : 0.58, 48, 1); rg.rotateX(-Math.PI / 2);
    const mat = new T.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(rg, mat); ring.position.y = 0.04; ring.renderOrder = 2; root.add(ring); root.userData.ringMat = mat; return root;
  }
  function lanternMesh(T) { // a little brass miner's lantern: base, glass chimney with a flame, cap and bail handle, all touching
    const root = ringMesh(T, false), brass = new T.MeshStandardMaterial({ color: BRASS, metalness: 0.35, roughness: 0.4, emissive: "#5a3a10", emissiveIntensity: 0.6 });
    const base = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.08, 12), brass); base.position.y = 0.04; root.add(base);
    const glass = new T.Mesh(new T.CylinderGeometry(0.1, 0.11, 0.2, 12), new T.MeshStandardMaterial({ color: "#ffe6b0", transparent: true, opacity: 0.55, emissive: "#ffb347", emissiveIntensity: 0.9 }));
    glass.position.y = 0.18; root.add(glass);
    const flame = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), new T.MeshBasicMaterial({ color: "#ffd27a" })); flame.scale.y = 1.6; flame.position.y = 0.17; root.add(flame);
    const cap = new T.Mesh(new T.ConeGeometry(0.13, 0.08, 12), brass); cap.position.y = 0.32; root.add(cap);
    const bail = new T.Mesh(new T.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), brass); bail.position.y = 0.35; root.add(bail);
    for (const a of [0, 1, 2, 3]) { const rod = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.2, 5), brass); rod.position.set(Math.cos(a * 1.57 + 0.78) * 0.1, 0.18, Math.sin(a * 1.57 + 0.78) * 0.1); root.add(rod); }
    root.rotation.y = 0.6; return root;
  }
  const wantMesh = { cache: () => st.step === "cache" && !st.f.cache, lantern: () => st.f.s70 === 1 && !st.f.brass };
  function syncMeshes() {
    const T = window.PYTHREE, g = G(); if (!T || !g || !g.sc) return;
    for (const k of ["cache", "lantern"]) {
      const where = AT[k], loaded = !!(g.CH && g.CH[where[0]]) || !!(g.PL && g.PL[where[0]] && here() === where[0]);
      const want = wantMesh[k]() && loaded;
      if (want && !meshes[k]) { const p = spot(where); if (!p) continue; const m = k === "lantern" ? lanternMesh(T) : ringMesh(T, true); m.position.set(p.x, g.groundY(p.x, p.z), p.z); g.sc.add(m); meshes[k] = m; }
      else if (!want && meshes[k]) { g.sc.remove(meshes[k]); meshes[k] = null; }
    }
  }
  const nearThing = () => {
    if (here() === "pyTeo" && !st.f.cache && distTo(spot(AT.cache)) < 2.4) return "cache";
    if (here() === "pyB3" && st.f.s70 === 1 && !st.f.brass && distTo(spot(AT.lantern)) < 1.7) return "lantern";
    return null;
  };

  // ---------------- the two story gates ----------------
  const gate = () => {
    if (free()) return null;
    let p = null; try { p = G().portalNear(); } catch (e) {}
    if (!p) return null;
    if (p.to === LIFT_DOWN && st.step === "meet") return { p, msg: "Lift Operator Garro: Sorry, the Great Lift only goes down with a miner's say-so. Old Basalt's out front in Ash Run. Have a word with him.", hint: "E  Ride the Great Lift down (Old Basalt has to say so first)" };
    if (p.to === KEEPER_DOOR && !(st.beat.trolo && st.beat.rara)) return { p, msg: "The Keeper Room's door won't open until both of Basalt's apprentices have been beaten.", hint: "E  Enter the Keeper Room (beat both apprentices first)" };
    return null;
  };

  // ---------------- people on stage ----------------
  function syncActors() {
    for (const n of G().NPCS || []) {
      if (!n.sid) continue;
      const want = shown(n.sid);
      if (!want && !n._pyHid) { n._pyHid = 1; n.x = n.hx + 1e5; n.z = n.hz + 1e5; if (n.G) n.G.visible = false; }
      else if (want && n._pyHid) { n._pyHid = 0; n.x = n.hx; n.z = n.hz; n.st = "idle"; if (n.G) { n.G.visible = true; n.G.position.set(n.hx, G().groundY(n.hx, n.hz), n.hz); } }
      if (n._pyHid && n.G) n.G.visible = false;
      if (n.stay && !n._pyHid) { if (n.st === "walk") n.st = "idle"; n.t = Math.max(n.t || 0, 3); }
    }
  }
  const nearest = (maxD) => { let best = null, bd = maxD; for (const n of G().NPCS || []) { if (n._pyHid) continue; const d = Math.hypot(n.x - P().x, n.z - P().z); if (d < bd) { bd = d; best = n; } } return best && { n: best, d: bd }; };
  const storyNear = () => {
    const w = nearest(3.2); if (!w || !w.n.sid || !TALK[w.n.sid]) return null;
    let p = null; try { p = G().portalNear(); } catch (e) {}
    if (p && (p._d < 0.8 || p._d < w.d - 0.3)) return null; // a door closer than the person wins, as in the game
    return w.n;
  };

  // ---------------- the objective bar ----------------
  let hud = null, txt = null, arrow = null, dist = null, target = null;
  function makeHud() {
    if (document.getElementById("objHud")) { hud = document.getElementById("objHud"); }
    else {
      const c = document.createElement("style");
      c.textContent = "#objHud{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:5;font:13px system-ui;color:#eafff4;background:rgba(10,20,30,.7);border:1px solid #c8f06a77;border-radius:12px;padding:6px 14px;display:flex;align-items:center;gap:10px;max-width:72vw}#objHud b{color:#c8f06a}#objArrow{width:22px;height:22px;display:inline-block;transition:transform .15s}#objDist{opacity:.7;font-size:12px}";
      document.head.appendChild(c);
      hud = document.createElement("div"); hud.id = "objHud"; document.body.appendChild(hud);
    }
    hud.innerHTML = "<svg id='objArrow' viewBox='0 0 24 24'><path d='M12 2 L20 20 L12 15 L4 20 Z' fill='#c8f06a'/></svg><span><b>Objective</b> <span id='objTxt'></span></span><span id='objDist'></span>";
    txt = hud.querySelector("#objTxt"); arrow = hud.querySelector("#objArrow"); dist = hud.querySelector("#objDist");
  }
  // the objective: [text, () => world point or null]
  function objective() {
    const f = st.f, s = st.step;
    if (s === "meet") return ["Find Old Basalt at the Great Lift in Ash Run", () => actorAt("basalt")];
    if (s === "cache") return owns("Ashpup") || free()
      ? ["Ride the Great Lift down and find Teo's cache on the ledge past Mine Level B2", () => spot(AT.cacheStand)]
      : ["Catch an Ashpup in the ember grass, then find Teo's cache in the Deep Mines", () => null];
    if (s === "trial") { const n = (st.beat.trolo ? 1 : 0) + (st.beat.rara ? 1 : 0), next = !st.beat.trolo ? "trolo" : "rara";
      return ["Beat Basalt's apprentices on the Volcano Relay Tower's Trial Floor (" + n + " of 2)", () => actorAt(next)]; }
    if (s === "keeper") return ["Battle Keeper Old Basalt in the Keeper Room", () => actorAt("basalt_keeper")];
    // M11 done: the side quests that are under way, the nearest first
    if (f.s70 === 1) return f.brass ? ["Basalt's Lantern: bring the brass lantern to Old Basalt in the Keeper Room", () => actorAt("basalt_keeper")]
      : ["Basalt's Lantern: find Old Basalt's brass lantern in Mine Level B3", () => spot(AT.lantern)];
    if (f.s72 === 1) { const L = crewLeft(); return L.length ? ["Deep Drill: beat the deep crew (" + (4 - L.length) + " of 4)", () => actorAt(L.length > 1 ? L.filter((k) => k !== "tova")[0] : "tova")]
      : ["Deep Drill: tell Dax the deep crew is beaten", () => actorAt("dax")]; }
    if (f.s71 === 1) { const got = Math.max(0, kindleCaught() - (f.s71base || 0));
      return got >= 2 ? ["Ember Rain: tell Miner Rusk at the Lava River Bank", () => actorAt("rusk")] : ["Ember Rain: catch 2 Kindleflies (" + got + " of 2)", () => null]; }
    if (!f.s70 || !f.s71 || !f.s72) return ["Pyros: Old Basalt, Dax and Miner Rusk could use a hand", () => null];
    return null;
  }
  let hudT = 0;
  function refreshHud() {
    if (!hud || !st) return; const o = objective();
    if (!o) { hud.style.display = "none"; target = null; return; }
    hud.style.display = fighting() ? "none" : "flex"; txt.textContent = o[0]; target = o[1];
  }
  function tickHud(dt) {
    hudT -= dt; if (hudT <= 0) { hudT = 0.25; refreshHud(); }
    if (!hud || hud.style.display === "none") return;
    let p = null; try { p = target && target(); } catch (e) {}
    if (p && window.lqRoute) { try { p = window.lqRoute(p) || p; } catch (e) {} }
    if (!p) { arrow.style.opacity = "0"; dist.textContent = ""; return; }
    const g = G(), dx = p.x - P().x, dz = p.z - P().z, d = Math.hypot(dx, dz), yaw = g.getYaw ? g.getYaw() : 0;
    const a = Math.atan2(dx, dz) - Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
    arrow.style.transform = "rotate(" + (-a * 180) / Math.PI + "deg)"; arrow.style.opacity = "1"; dist.textContent = d < 4 ? "here" : Math.round(d) + " m";
  }

  // ---------------- the game's hooks ----------------
  let on = false;
  function tick(dt) {
    if (!on || !state()) return; t += dt || 0.016;
    syncActors(); syncMeshes();
    for (const k in meshes) if (meshes[k]) meshes[k].userData.ringMat.opacity = 0.45 + 0.3 * Math.sin(t * 2.6 + k.length);
    if (dlg && dlg.actor && (dlg.actor._pyHid || Math.hypot(dlg.actor.x - P().x, dlg.actor.z - P().z) > 5)) closeDlg(false);
    if (dlg && fighting()) closeDlg(false);
    tickHud(dt || 0.016);
  }
  function talk() {
    if (!on || !state()) return false;
    if (dlg) { advance(); return true; }
    if (busy || fighting()) return false;
    const n = storyNear();
    if (n) { TALK[n.sid](n); return true; }
    const thing = nearThing();
    if (thing === "cache") { cacheTalk(); return true; }
    if (thing === "lantern") { lanternTalk(); return true; }
    const gt = gate(); if (gt) { say(gt.msg, 4800); return true; }
    return false;
  }
  function hint() {
    if (!on || !state()) return null;
    if (dlg) return "E  Next";
    if (busy || fighting()) return null;
    const n = storyNear();
    if (n) return "E  " + (fights(n.sid) && n.sid !== "basalt_keeper" ? "Battle " + n.name : "Talk to " + n.name) + (news(n.sid) ? "  (!)" : "");
    const thing = nearThing();
    if (thing === "cache") return "E  Search the ledge" + (st.f.lantern && (owns("Ashpup") || free()) ? "  (!)" : "");
    if (thing === "lantern") return "E  Pick up Old Basalt's brass lantern";
    const gt = gate(); if (gt) return gt.hint;
    return null;
  }
  // wait for the game, the story hooks and the map's THREE, and only take part in Pyros
  const wait = setInterval(() => {
    const g = G();
    if (!g || !g.res || !g.res.unwarp || !g.PL || !window.STORYAPI || !window.PYTHREE || !RPG() || !RPG().S) return;
    clearInterval(wait);
    if (!window.PYR) return;
    const pT = window.STORYTICK, pK = window.STORYTALK, pH = window.STORYHINT;
    window.STORYTICK = (dt) => { if (pT) pT(dt); tick(dt); };
    window.STORYTALK = () => talk() || !!(pK && pK());
    window.STORYHINT = () => hint() || (pH ? pH() : null);
    state(); on = true; keyItems(); signature(); makeHud(); refreshHud();
    window.PYSTORY = { get state() { return st; }, set: (step) => { state(); st.step = step; save(); keyItems(); signature(); refreshHud(); }, objective, TALK };
  }, 250);
})();
