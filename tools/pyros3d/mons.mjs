// Writes sporeholm3d/pymons.js: the 23 Pyros Alienmon (Tripo models with the studio's in-house battle rig) and,
// in the Pyros world only, their wild areas. Species data from data/batches/batch01_kessler/alienmon.json
// (Emberhound from data/holopup_line.json); wild tables from data/encounters.json 087-089, 673-684.
// Models: tools/pyros3d/py_mon_models.json maps a species key to its battle-rigged GLB url (or {url, yaw}).
// Run from the repo root: node tools/pyros3d/mons.mjs [--check]
import fs from 'fs';
const HERE = new URL('.', import.meta.url).pathname, ROOT = HERE + '../../';
const SP = {
  Ashpup: { t: ['Magma'], s: [45, 72, 53, 44, 37, 49], r: 'normal', st: 1, h: 0.7 },
  Kindlefly: { t: ['Magma', 'Swarm'], s: [38, 75, 58, 33, 38, 68], r: 'normal', st: 1, h: 0.6 },
  Obsidimp: { t: ['Magma', 'Crystal'], s: [40, 64, 56, 61, 49, 40], r: 'normal', st: 1, h: 0.7 },
  Smoglet: { t: ['Magma', 'Void'], s: [42, 67, 47, 58, 35, 61], r: 'normal', st: 1, h: 0.65 },
  Drillit: { t: ['Magma', 'Alloy'], s: [49, 68, 71, 43, 40, 39], r: 'normal', st: 1, h: 0.7 },
  Rumblet: { t: ['Magma', 'Sonic'], s: [43, 61, 41, 61, 37, 67], r: 'normal', st: 1, h: 0.75 },
  Lavorb: { t: ['Magma', 'Gravity'], s: [65, 75, 65, 39, 36, 30], r: 'normal', st: 1, h: 0.8 },
  Scorchscale: { t: ['Magma'], s: [47, 74, 54, 56, 35, 44], r: 'normal', st: 1, h: 0.8 },
  Charsprout: { t: ['Magma', 'Bio'], s: [53, 59, 61, 49, 51, 37], r: 'normal', st: 1, h: 0.6 },
  Pyroclast: { t: ['Magma'], s: [72, 112, 104, 90, 70, 82], r: 'normal', st: 3, h: 1.7 },
  Basaltor: { t: ['Magma', 'Gravity'], s: [110, 119, 94, 69, 60, 48], r: 'signature', st: 1, h: 1.9 },
  Cinderhound: { t: ['Magma'], s: [56, 88, 77, 69, 47, 68], r: 'normal', st: 2, h: 1.15 },
  Coremantle: { t: ['Magma', 'Gravity'], s: [108, 110, 97, 53, 53, 49], r: 'normal', st: 2, h: 1.5 },
  Blazewing: { t: ['Magma', 'Swarm'], s: [57, 106, 84, 61, 54, 108], r: 'normal', st: 2, h: 1.3 },
  Smogshade: { t: ['Magma', 'Void'], s: [77, 111, 66, 81, 56, 79], r: 'normal', st: 2, h: 1.3 },
  Scorchwyrm: { t: ['Magma'], s: [81, 92, 92, 73, 62, 70], r: 'normal', st: 2, h: 1.5 },
  Mosaik: { t: ['Gravity', 'Crystal'], s: [95, 76, 98, 84, 84, 33], r: 'normal', st: 1, h: 1.0 },
  Drillcrag: { t: ['Magma', 'Alloy'], s: [75, 124, 106, 52, 61, 52], r: 'normal', st: 2, h: 1.4 },
  Tremoroar: { t: ['Magma', 'Sonic'], s: [76, 95, 64, 78, 64, 93], r: 'normal', st: 2, h: 1.5 },
  Venomite: { t: ['Crystal', 'Toxin'], s: [40, 46, 57, 65, 75, 27], r: 'normal', st: 1, h: 0.55 },
  Venomineral: { t: ['Crystal', 'Toxin'], s: [60, 68, 82, 106, 108, 46], r: 'normal', st: 2, h: 1.2 },
  Emberhound: { t: ['Magma'], s: [84, 97, 66, 81, 71, 71], r: 'rare', st: 2, h: 1.15 },
  Riftling: { t: ['Gravity', 'Psi'], s: [52, 46, 55, 58, 55, 44], r: 'normal', st: 1, h: 0.7 },
};
// wild areas (Pyros scene ids and mine places). Basaltor is a one-time story Alienmon, never wild. Evolved forms that the
// tables list at full weight are capped so the lowlands still feel like first-stage country.
const AREAS = {
  py_low: { name: 'Pyros lowlands', ids: 'BC LF LLS GML QC LS FY LH MR RY RF AR LRT OQ LRB', lv: [23, 25], pool: { Ashpup: 5, Lavorb: 5, Kindlefly: 5, Smoglet: 5, Scorchscale: 5, Charsprout: 5, Rumbler: 2 } },
  py_mid: { name: 'Pyros slopes', ids: 'CS MSH MFB DME SVF DS7 AS BCS ASW VSL VRT CRP SP UST CL ILP MJ', lv: [24, 28], pool: { Pyroclast: 3, Obsidimp: 5, Drillit: 5, Rumblet: 5, Phoenixia: 3, Rumbler: 2 } },
  py_high: { name: 'Pyros highlands', ids: 'AF FRO EHG LI LSL OGF HST GSM SC MPA CFP IBS IC', lv: [29, 31], pool: { Cinderhound: 5, Coremantle: 10, Blazewing: 10, Smogshade: 10, Scorchwyrm: 1, Phoenixia: 6, Rumbler: 2, Emberhound: 2 } },
  py_b1: { name: 'Deep Mines B1', ids: 'pyB1', lv: [25, 29], pool: { Mosaik: 10, Obsidrake: 10, Drillcrag: 10, Tremoroar: 10, Ashpup: 5, Rumbler: 5 } },
  py_b2: { name: 'Deep Mines B2', ids: 'pyB2 pyTeo', lv: [26, 30], pool: { Mosaik: 10, Obsidrake: 10, Drillcrag: 10, Tremoroar: 10, Venomite: 5, Venomineral: 10, Rumbler: 5, Riftling: 2 } },
  py_b3: { name: 'Deep Mines Depths', ids: 'pyB3 pyVent', lv: [29, 31], pool: { Pyroclast: 10, Coremantle: 10, Blazewing: 10, Smogshade: 10, Venomineral: 10, Rumbler: 5, Riftling: 2 } },
};
const MODELS = JSON.parse(fs.readFileSync(HERE + 'py_mon_models.json', 'utf8'));
const key = (n) => n.toLowerCase();
const nm = {}, url = {}, yaw = {}; let missing = [];
for (const n in SP) { const k = key(n), m = MODELS[k]; nm[n] = { t: SP[n].t, s: SP[n].s, r: SP[n].r, st: SP[n].st, m: 'lo_' + k, h: SP[n].h };
  const u = m && (typeof m === 'string' ? m : m.url); if (u) { if (!/^https:\/\/[a-z0-9.-]+\/[\w./-]+\.glb$/.test(u)) throw new Error('bad url for ' + n + ': ' + u); url[k] = u; if (m.yaw != null) yaw['br_py_' + k] = m.yaw; } else missing.push(n); }
const areas = {}; for (const a in AREAS) areas[a] = { ...AREAS[a], ids: AREAS[a].ids.split(' ') };
for (const a in areas) for (const s in areas[a].pool) if (!SP[s] && !['Rumbler', 'Obsidrake', 'Phoenixia', 'Calderion'].includes(s)) throw new Error('unknown species ' + s);
const J = (o) => JSON.stringify(o);
const out = `/* Pyros Alienmon (World 7): 23 Tripo models with the studio's in-house battle rig. Generated by tools/pyros3d/mons.mjs; do not edit by hand.
   Every world knows the species (so a saved party from Pyros battles anywhere); only the Pyros world puts them in the wild. ?pm=0 turns them off. */
(function(){
if(new URLSearchParams(location.search).get("pm")==="0")return;
var SP=${J(nm)};
var U=${J(url)};
var YAW=${J(yaw)};
var AREAS=${J(areas)};
var W=["sporeholm","dustara","ferrox","thalassa","neonis","glyphos","pyros"],w=null;try{w=new URLSearchParams(location.search).get("world");if(W.indexOf(w)<0)w=localStorage.getItem("am_world")}catch(e){}
var PY=w==="pyros",A=window.ASSETS=window.ASSETS||{};A.glb=A.glb||{};
var NM=window.NEWMONS=window.NEWMONS||{},RG=window.RIGGED=window.RIGGED||{},RM=window.RIGMAP=window.RIGMAP||{};
for(var n in SP){var k=n.toLowerCase();if(!NM[n])NM[n]=SP[n];if(!U[k])continue;A.glb["br_py_"+k]="url:"+U[k];RG[n]="br_py_"+k;
  /* the world key only in Pyros, so other worlds' grass that names lo_ashpup and friends stays as it was */
  if(PY){A.glb["lo_"+k]="url:"+U[k];RM["lo_"+k]="br_py_"+k}}
window.YAWFIX=Object.assign(window.YAWFIX||{},YAW);
if(PY){window.PYAREAS=AREAS;var prev=window.NM_AO;window.NM_AO=function(Ao){prev&&prev(Ao);for(var a in AREAS)Ao[a]=AREAS[a]};}
window.PYMONS=SP;
})();
`;
if (process.argv.includes('--check')) { console.log('species', Object.keys(nm).length, 'with models', Object.keys(url).length, 'missing', missing.join(', ') || 'none'); process.exit(0); }
fs.writeFileSync(ROOT + 'sporeholm3d/pymons.js', out);
console.log('wrote sporeholm3d/pymons.js:', Object.keys(nm).length, 'species,', Object.keys(url).length, 'with models; missing:', missing.join(', ') || 'none');
