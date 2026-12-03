"""Wires Pyros (ASSETS.fn.pmap in sporeholm3d/pyros.js) into the minified sporeholm3d/game.js, index.html and
battlestage.js, the same way tools/glyphos3d/patch_game.py added Glyphos. Every replacement must match exactly once
(count asserted), so a changed game.js shows up as a clear failure. Pyros is reached the same way as the other
preview worlds: the ?world=pyros URL parameter (remembered in localStorage am_world) and the F9 tester-travel list.
PY1 is the Pyros flag. It also sets Ne0X, so Pyros runs on the Neonis map pipeline (scene streaming, detail batches,
stub story, no Dustara NPCs), with its own map function, spawn (Gate Mouth Ledge), ember-dusk sky, ash haze and light.
Run from the repo root:  python3 tools/pyros3d/patch_game.py ."""
import sys, re
root = sys.argv[1] if len(sys.argv) > 1 else "."
p = root + '/sporeholm3d/game.js'; s = open(p, encoding="utf8").read()
def rep(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (c, a[:80])
    s = s.replace(a, b)
if 'PY1=' in s: sys.exit("game.js already has Pyros (PY1)")
# world list in the ?world= / localStorage parser
rep('s==="neonis"||s==="glyphos"', 's==="neonis"||s==="glyphos"||s==="pyros"')
rep('e==="neonis"||e==="glyphos"', 'e==="neonis"||e==="glyphos"||e==="pyros"')
# the flag (only when pyros.js actually loaded), map function, spawn, window flag
rep('Ne0X=np==="neonis"||GY1,', 'PY1=np==="pyros"&&!!(window.ASSETS&&ASSETS.fn&&ASSETS.fn.pmap),Ne0X=np==="neonis"||GY1||PY1,')
rep('Z0=GY1?"gmap"', 'Z0=PY1?"pmap":GY1?"gmap"')
rep('sc=GY1?[55.5,166]', 'sc=PY1?[25.5,47]:GY1?[55.5,166]')
rep('window.GLY=GY1;', 'window.GLY=GY1;window.PYR=PY1;')
# exposure, ash-haze fog colour, no baked Neonis ground pictures
rep('s.toneMappingExposure=gs?1.32:GY1?1.12', 's.toneMappingExposure=gs?1.32:PY1?1.16:GY1?1.12')
rep('e.fog=new xl(GY1?"#d8c49a"', 'e.fog=new xl(PY1?"#6a4a3e":GY1?"#d8c49a"')
rep('c=GY1?null:', 'c=GY1||PY1?null:')
# ember dusk under the ash plume: smoky plum overhead, a furnace-orange horizon; no stars through the ash, a big low red sun
rep('L=D.createLinearGradient(0,0,0,512);GY1?',
    'L=D.createLinearGradient(0,0,0,512);PY1?(L.addColorStop(0,"#1c1014"),L.addColorStop(.26,"#3c1e1c"),L.addColorStop(.4,"#8a3c22"),L.addColorStop(.49,"#ee7a2c"),L.addColorStop(.53,"#c85a26"),L.addColorStop(.6,"#5c2c1e"),L.addColorStop(1,"#2a1a16")):GY1?')
rep('!ts||Ne0X&&!GY1)', '!ts||Ne0X&&!GY1&&!PY1)')
rep('ts&&(!Ne0X||GY1)?[[-210,70,-150,16,"#fff2c8"]]', 'ts&&PY1?[[-210,52,-150,21,"#ff9a5a"]]:ts&&(!Ne0X||GY1)?[[-210,70,-150,16,"#fff2c8"]]')
# day light (fog colour, hemisphere ground colour, sun strength and colour)
rep('gs?"#8a5a44":GY1?"#d8c49a"', 'gs?"#8a5a44":PY1?"#6a4a3e":GY1?"#d8c49a"')
rep('gs?"#605058":GY1?"#6a6040"', 'gs?"#605058":PY1?"#4a2a22":GY1?"#6a6040"')
rep('gs?2.4:GY1?2.3', 'gs?2.4:PY1?2.3:GY1?2.3')
rep('gs?"#ffe0c4":GY1?"#ffd9a0"', 'gs?"#ffe0c4":PY1?"#ffbe8a":GY1?"#ffd9a0"')
# mist, motes, light shafts and colour grade keyed by world: Pyros gets its own "pyr" entries
rep('GY1?"gly":Ne0X?"neo"', 'PY1?"pyr":GY1?"gly":Ne0X?"neo"', 3)
rep('gly:[3,5,.4]}[W]', 'gly:[3,5,.4],pyr:[4,6,.45]}[W]')
rep('gly:["#f0e0b8",.35]}[W]', 'gly:["#f0e0b8",.35],pyr:["#c89880",.32]}[W]')
rep('gly:["#ffd890","#ffe7a8"]}[W]', 'gly:["#ffd890","#ffe7a8"],pyr:["#ff8a3a","#ffc060"]}[W]')
rep('gly:["#ffe4b0",.5]}[W]', 'gly:["#ffe4b0",.5],pyr:["#ffb070",.5]}[W]')
rep('P={gly:[[1.03,1,.95],[.014,.008,0]],', 'P={pyr:[[1.04,.99,.94],[.016,.006,0]],pyrN:[[1,.96,1],[.016,0,.02]],gly:[[1.03,1,.95],[.014,.008,0]],')
# help title and the F9 tester-travel world list
rep('v.textContent=GY1?"Glyphos', 'v.textContent=PY1?"Pyros \\u2014 Gate Mouth Ledge":GY1?"Glyphos')
rep('["glyphos","Glyphos (preview)"]]', '["glyphos","Glyphos (preview)"],["pyros","Pyros (preview)"]]')
# the stub story (Neonis, Glyphos, Pyros) gets three optional hooks and hands its game and RPG objects to an add-on:
# pydrill.js uses them for the Bit by Bit quest and the Drill Key (E to pick up or read, the hint line, a per-frame tick)
rep('function _v(s,e){let t=', 'function _v(s,e){window.STORYAPI={s,e};let t=')
rep('{ST:t,update:n=>{},blocked:(n,i)=>!1,talk:()=>!1,hint:()=>null,key:n=>!1,busy:()=>!1}',
    '{ST:t,update:n=>{window.STORYTICK&&window.STORYTICK(n)},blocked:(n,i)=>!1,talk:()=>!!(window.STORYTALK&&window.STORYTALK()),hint:()=>window.STORYHINT?window.STORYHINT():null,key:n=>!1,busy:()=>!1}')
open(p, 'w', encoding="utf8").write(s)
# index.html: load pyros.js (1.5 MB) only when the game is going to Pyros, beside the Glyphos loader
p = root + '/sporeholm3d/index.html'; s = open(p, encoding="utf8").read()
if 'pyros.js' not in s:
    rep('var W=["sporeholm","dustara","ferrox","thalassa","neonis","glyphos"]', 'var W=["sporeholm","dustara","ferrox","thalassa","neonis","glyphos","pyros"]')
    m = re.search(r"if\(w===\"glyphos\"\)document\.write\('<script src=\"glyphos\.js\?v=[A-Za-z0-9]+\"><\\/script>'\)", s); a = m.group(0)
    rep(a, a + ";if(w===\"pyros\")document.write('<script src=\"pyros.js?v=py2\"><\\/script><script src=\"pydrill.js?v=pd1\"><\\/script>')")
    rep('battlestage.js?v=bs2', 'battlestage.js?v=bs3')
    open(p, 'w', encoding="utf8").write(s)
# battle stage: Pyros battles use their own band and floor cut from art/scenes/pyros_battle.jpg
p = root + '/sporeholm3d/battlestage.js'; s = open(p, encoding="utf8").read()
if 'pyros' not in s:
    rep("|thalassa|neonis|glyphos)$/", "|thalassa|neonis|glyphos|pyros)$/")
    open(p, 'w', encoding="utf8").write(s)
print('patched')
