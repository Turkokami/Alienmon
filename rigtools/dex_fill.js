// Fills the in-game Xenodex (sporeholm3d/linker-data.js) for every Alienmon the 3D game can show
// that has no entry yet, so no popup says "No. ???" with an empty page.
// Sources, never invented:
//   number, types, lore  -> data/batches/batch01_kessler/alienmon.json (the 322)
//   Holopup world line   -> data/holopup_line.json, numbered exactly like tools/build.js (after the 322 + 14 World Echoes)
//   types                -> the 3D game's own species data (newmons.js) wins where it differs
//   picture              -> art/sprites/<Name>.png, or art/holo/<Name>.png for the Holopup line, copied to sporeholm3d/art/dex/
// Existing entries (and their voice lines) are left exactly as they are.
// Run from the repo root: node rigtools/dex_fill.js        (add --dry to only list what would change)
const fs = require("fs"), vm = require("vm"), path = require("path");
const R = path.join(__dirname, ".."), G = path.join(R, "sporeholm3d"), dry = process.argv.includes("--dry");
const load = f => { const ctx = { window: {}, location: { search: "" }, URLSearchParams, console }; ctx.window.addEventListener = ctx.addEventListener = () => {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(f, "utf8"), ctx); return ctx.window };
const NM = load(path.join(G, "newmons.js")).NEWMONS || {};
const LD = load(path.join(G, "linker-data.js")).LINKER_DATA;
// species the base game knows: the "Name:{t:[" table in game.js
const gsrc = fs.readFileSync(path.join(G, "game.js"), "utf8"), base = new Set(); { const re = /([A-Z][A-Za-z]+):\{t:\[/g; let m; while ((m = re.exec(gsrc))) base.add(m[1]) }
const MAIN = JSON.parse(fs.readFileSync(path.join(R, "data/batches/batch01_kessler/alienmon.json"), "utf8")), by = {};
for (const a of MAIN) by[a.name] = { n: a.n, t: a.t, lore: a.lore, art: "art/sprites/" + a.name + ".png" };
const ECHOES = JSON.parse(fs.readFileSync(path.join(R, "data/echoes.json"), "utf8")).echoes;
const HOLO = JSON.parse(fs.readFileSync(path.join(R, "data/holopup_line.json"), "utf8"));
let n = MAIN.length + ECHOES.length;   // tools/build.js order: 322, then the Echoes, then the Holopup line stage 2, stage 3 per world
for (const e of HOLO.line) for (const st of [2, 3]) { const name = st === 2 ? e.stage2 : e.stage3; n++; if (!by[name]) by[name] = { n, t: [e.type], lore: st === 2 ? e.lore2 : e.lore3, art: "art/holo/" + name + ".png" } }
const want = [...new Set([...base, ...Object.keys(NM)])].filter(s => !LD.species[s]);
const added = [], noSource = [], noArt = [];
for (const s of want) {
  const src = by[s]; if (!src || !src.lore) { noSource.push(s); continue }
  const e = { n: src.n, t: (NM[s] && NM[s].t) || src.t, lore: src.lore };
  const from = path.join(R, src.art);
  if (fs.existsSync(from)) { e.img = 1; if (!dry) fs.copyFileSync(from, path.join(G, "art/dex", s + ".png")) } else noArt.push(s);
  LD.species[s] = e; added.push(s);
}
// keep the file sorted by name like before
const sorted = {}; for (const k of Object.keys(LD.species).sort()) sorted[k] = LD.species[k]; LD.species = sorted;
if (!dry && added.length) fs.writeFileSync(path.join(G, "linker-data.js"), "window.LINKER_DATA=" + JSON.stringify(LD) + ";\n");
const nums = {}; for (const k in LD.species) (nums[LD.species[k].n] = nums[LD.species[k].n] || []).push(k);
const clash = Object.entries(nums).filter(([, v]) => v.length > 1);
console.log("added", added.length, "| no source", noSource.length, noSource.join(", "), "| no picture", noArt.length, noArt.join(", "));
if (clash.length) console.log("NUMBER CLASH", JSON.stringify(clash));
console.log("Xenodex entries now", Object.keys(LD.species).length);
