// Memory probe for Ferrox on the phone setting (?low, what phones get). Loads Ferrox, then shows each Ferrox
// Alienmon the way the game does when one wanders the map or turns up in a battle (the game's own model loader),
// keeping the last 4 on screen and taking older ones away, and measures memory after each.
// node diag/mem.js <label> <base url>
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const label = process.argv[2], base = process.argv[3];
const SPECIES = (process.env.SPECIES || "").split(",").filter(Boolean);
const rssMB = () => { const o = execSync("ps -eo rss,args | grep -E 'chrom|headless_shell' | grep -v -E 'grep|node ' || true").toString(); let kb = 0; for (const l of o.split("\n")) { const n = parseInt(l); if (n) kb += n } return Math.round(kb / 1024) };
(async () => {
  const browser = await chromium.launch({ args: ["--enable-precise-memory-info", "--js-flags=--expose-gc", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 412, height: 860 } });
  const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200))); page.on("crash", () => errs.push("PAGE CRASHED"));
  const t0 = Date.now();
  await page.goto(base + "/?world=ferrox&low", { timeout: 120000 });
  await page.waitForFunction(() => window.GAME && window.RPG && document.getElementById("load").style.display === "none", null, { timeout: 300000, polling: 1000 });
  const loadS = Math.round((Date.now() - t0) / 1000);
  await page.waitForTimeout(15000);
  const measure = async tag => {
    const m = await page.evaluate(async () => {
      try { window.gc && window.gc() } catch (e) {}
      await new Promise(r => setTimeout(r, 300));
      const G = window.GAME, R = G.r, seen = new Set(); let cacheMB = 0, heavy = 0;
      const bi = G.__bi || new Map();
      for (const [k, o] of bi) { if (/^f4w_/.test(k)) heavy++; o.traverse(x => { const g = x.geometry; if (!g || seen.has(g)) return; seen.add(g); for (const a of Object.values(g.attributes)) cacheMB += a.array ? a.array.byteLength : 0; if (g.index && g.index.array) cacheMB += g.index.array.byteLength }) }
      return { js: Math.round(performance.memory.usedJSHeapSize / 1048576), geos: R.info.memory.geometries, texs: R.info.memory.textures, tris: R.info.render.triangles, cached: bi.size, heavyCached: heavy, cacheGeoMB: Math.round(cacheMB / 1048576), heavyInScene: (window.__diagOn || []).length, hv: G.hvStats ? G.hvStats() : null };
    });
    m.rss = rssMB(); m.tag = tag; console.log("MEM " + label + " " + JSON.stringify(m)); return m;
  };
  const rows = [await measure("after load")];
  const list = await page.evaluate(sp => sp.filter(n => { const S = window.RPG.SP[n]; return S && S.m && String((window.ASSETS.glb || {})[S.m] || "").startsWith("url:") }), SPECIES);
  console.log("HEAVY " + label + " " + list.length + " " + list.join(","));
  for (const n of list) {
    const r = await page.evaluate(async n => {
      const G = window.GAME, S = window.RPG.SP[n], on = window.__diagOn = window.__diagOn || [], t = performance.now();
      const o = await G.__put(S.m, S.h || 1, G.P.position.x + 1.5 * (on.length - 1.5), G.P.position.z - 3, 0);
      on.push(o); if (on.length > 4) { const old = on.shift(); G.sc.remove(old); if (G.__drop) G.__drop(old) }
      const ms = Math.round(performance.now() - t); const f0 = performance.now();
      for (let i = 0; i < 4; i++) { G.render(); await new Promise(r => requestAnimationFrame(r)) }
      return { ms, frameMs: Math.round((performance.now() - f0) / 4) };
    }, n).catch(e => ({ err: String(e).slice(0, 160) }));
    const m = await measure(n); rows.push({ ...m, ...r });
    console.log("STEP " + label + " " + n + " " + JSON.stringify(r));
  }
  // pictures of a few models up close, to compare the phone copy with the full one
  require("fs").mkdirSync("diag/out", { recursive: true });
  // hide the story box, comic pictures and menus so only the 3D view shows
  await page.evaluate(() => { const c = document.querySelector("canvas"); const keep = new Set(); for (let e = c; e; e = e.parentElement) keep.add(e); for (const e of document.querySelectorAll("body *")) if (!keep.has(e) && !e.contains(c) && getComputedStyle(e).position !== "static") e.style.setProperty("display", "none", "important"); document.body.style.filter = "none"; c.style.filter = "none" });
  for (const n of ["Rustadillo", "Corrovore", "Scraptitan", "Clawfort"]) {
    if (!list.includes(n)) continue;
    const ok = await page.evaluate(async n => {
      const G = window.GAME, S = window.RPG.SP[n], on = window.__diagOn || [];
      for (const o of on.splice(0)) G.sc.remove(o);
      if (window.__shot) G.sc.remove(window.__shot);
      const d = new G.V3(); G.cam.getWorldDirection(d); d.y = 0; d.normalize();
      const h = S.h || 1, dist = h * 1.6 + 1.2, x = G.cam.position.x + d.x * dist, z = G.cam.position.z + d.z * dist;
      const o = window.__shot = await G.__put(S.m, h, x, z, Math.atan2(-d.x, -d.z));
      G.render(); await new Promise(r => setTimeout(r, 500)); G.render();
      return o ? G.r.domElement.toDataURL("image/jpeg", 0.9) : "";
    }, n).catch(e => String(e).slice(0, 120));
    if (typeof ok === "string" && ok.startsWith("data:image")) require("fs").writeFileSync("diag/out/" + label + "_" + n + ".jpg", Buffer.from(ok.split(",")[1], "base64"));
    console.log("SHOT " + label + " " + n + " " + (typeof ok === "string" ? ok.slice(0, 40) : ok));
  }
  const peak = rows.reduce((a, r) => Math.max(a, r.rss || 0), 0);
  console.log("RESULT " + label + " " + JSON.stringify({ loadS, first: rows[0], last: rows[rows.length - 1], peakRss: peak, errors: errs.slice(0, 8) }));
  await browser.close();
})().catch(e => { console.log("RESULT " + label + " FAILED " + e.message); process.exit(0) });
