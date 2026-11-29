#!/usr/bin/env python3
"""Build sporeholm3d/evolve.js (README 115): the level-up evolution table for the 3D game.

Reads data/progression.json (species[].evolves) and data/holopup_line.json (hound -> final
form at evolveLevel). game.js asks window.EVOLVE_INTO(mon, save, species) after every won
battle. Anything whose evolved form has no 3D species yet is skipped at run time, so adding a
model later turns its evolution on with no code change.

Run from the repo root:  python3 rigtools/build_evolve.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
prog = json.load(open(os.path.join(ROOT, 'data/progression.json')))['species']
hounds = json.load(open(os.path.join(ROOT, 'data/holopup_line.json')))

# Story locks: held until the save says the story moment has happened.
# Plazmo -> Plazmet is Book 1 Ch 14 (the Sporeholm keeper, Dr. Lysa Moor gives the Green Signal Shard).
# Plazmet -> Solarach is Book 3 Ch 24; no 3D world reaches it yet, so it stays held.
# README 116: Rook's own Cactling waits for Book 2 Ch 7 (Spinelord) and Rook's own Ashpup for Book 3 Ch 14
# (Cinderhound), the owner's call ("follow story line"). Other Cactlings and Ashpups evolve by level.
STORY = {
    'Plazmo':   ('sporeholmShard', 'waits for the Sporeholm keeper (Book 1, Ch 14)'),
    'Plazmet':  ('book3', 'waits for Book 3, Ch 24 (not in the 3D game yet)'),
    'Cactling': ('rookBook2', "Rook's own Cactling waits for Book 2, Ch 7"),
    'Ashpup':   ('rookBook3', "Rook's own Ashpup waits for Book 3, Ch 14"),
}

def need_for(method):
    if method.startswith('Level'):
        return None
    if 'Signal Shard 4' in method:
        return 'shards4'
    if 'all 8' in method:
        return 'shards8'
    if 'Halo' in method:
        return 'haloRoof'
    if 'Rift' in method:
        return 'riftExpanse'
    return 'unknown'

table = {}
for name, sp in prog.items():
    ev = sp.get('evolves')
    if not ev or not ev.get('into'):
        continue
    e = {'to': ev['into'], 'lv': int(ev.get('level') or 999)}
    n = need_for(ev.get('method') or '')
    if name in STORY:
        n = STORY[name][0]
    if n:
        e['need'] = n
    table[name] = e

for line in hounds['line']:
    table[line['stage2']] = {'to': line['stage3'], 'lv': int(hounds['evolveLevel'])}

body = json.dumps(table, indent=0, sort_keys=True).replace('\n', '')
js = """/* README 115/116: Alienmon evolve by levelling up during play, as in the 2D game (src/progression.js evoReady).
   Built by rigtools/build_evolve.py from data/progression.json and data/holopup_line.json. Do not edit by hand.
   game.js calls EVOLVE_INTO after every won battle; a "need" holds the evolution until that condition is met. */
window.EVOLVE = %s;
window.EVOLVE_NEED = function (need, save, mon) {
  if (!need) return true;
  /* README 116: Rook's own Cactling (Book 2, Ch 7) and Ashpup (Book 3, Ch 14) wait for their book moment; no 3D world
     reaches Book 2 or 3 yet. Rook's is the one tagged rookOwn, else the first of that species in the party then the box
     (the Dustara story gives Rook a Cactling only if there isn't one already), which gets tagged so it stays the same one. */
  if (need === "rookBook2" || need === "rookBook3") {
    var all = ((save && save.party) || []).concat((save && save.box) || []), mine = null, i;
    for (i = 0; i < all.length; i++) if (all[i] && all[i].rookOwn === mon.sp) { mine = all[i]; break; }
    if (!mine) for (i = 0; i < all.length; i++) if (all[i] && all[i].sp === mon.sp && !all[i].rookOwn) { mine = all[i]; mine.rookOwn = mon.sp; break; }
    return mon !== mine;
  }
  /* Plazmo: the Sporeholm keeper battle (Book 1, Ch 14) sets story.flags.shard when Dr. Lysa Moor hands over the Green Signal Shard */
  if (need === "sporeholmShard") return !!(save && save.story && save.story.flags && save.story.flags.shard);
  /* shards4, shards8, haloRoof, riftExpanse, book3: the 3D game has no way to meet these yet, so they stay held */
  return false;
};
window.EVOLVE_INTO = function (mon, save, species) {
  if (!mon || !(mon.hp > 0)) return null;
  var e = window.EVOLVE[mon.sp];
  if (!e || !species || !species[e.to] || mon.lv < e.lv) return null;
  if (mon.evoNo != null && mon.evoNo >= mon.lv) return null; /* said Stop at this level: ask again after the next level-up */
  return window.EVOLVE_NEED(e.need, save, mon) ? e.to : null;
};
""" % body
open(os.path.join(ROOT, 'sporeholm3d/evolve.js'), 'w').write(js)
print('evolve.js:', len(table), 'evolutions,', sum(1 for v in table.values() if 'need' in v), 'held by a need')
