#!/usr/bin/env python3
"""README 115: hook level-up evolutions into the built game.js and load evolve.js.

After the last enemy faints and the win lines play, every party Alienmon that EVOLVE_INTO says is
ready gets the 2D game's prompt ("X's signal is surging... it's changing!", Evolve / Stop). Evolve
reuses evolveMon (ji) and the "EVOLVED" banner the story evolutions use; Stop keeps it as it is
until its next level-up. Safe to run twice. Run from the repo root: python3 rigtools/patch_evolve.py
"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = os.path.join(ROOT, 'sporeholm3d/game.js')
H = os.path.join(ROOT, 'sporeholm3d/index.html')

OLD = 'a(),de(),it(U,()=>Ms("win"))}'
NEW = ('a(),de(),it(U,()=>{/* README 115: level-up evolutions after a win, rules in evolve.js */'
       'let _q=(r.party||[]).slice(),_n=()=>{if(!N)return;let _m;'
       'for(;(_m=_q.shift())&&!(window.EVOLVE_INTO&&window.EVOLVE_INTO(_m,r,Mn)););'
       'if(!_m)return Ms("win");'
       'let _t=window.EVOLVE_INTO(_m,r,Mn),_o=_m.sp,_f=_m.nick||_o;'
       'it([_f+"\'s signal is surging... it\'s changing!"],()=>{if(!N)return;'
       'Vt.log.textContent="Let "+_f+" evolve into "+_t+"?",Ge([{t:"Evolve",s:"into "+_t,c:"#ffb347",f:async()=>{Ge([]);'
       'let _v=_m.moves.slice(),_g=await ji(_m,_t,_m===N.me?N.mG:null);if(!N)return;'
       '_g&&(N.mG=_g),delete _m.evoNo,r.seen[_t]=1,s.LOG[_t]=s.LOG[_t]||1;try{s.saveLog(),s.showLog()}catch{}'
       'a(),de(),he(_o.toUpperCase()+" EVOLVED","#ffb347");'
       'let _L=[_f+" evolved into "+_t+"!"];for(let _k of _m.moves)_v.includes(_k)||_L.push((_m.nick||_t)+" learned "+Fi[_k].n+"!");'
       'it(_L,_n)}},{t:"Stop",s:"keep it as it is",f:()=>{Ge([]),_m.evoNo=_m.lv,a(),'
       'it([_f+"\'s glow fades. It stays just as it is, for now."],_n)}}])})};_n()})}')

g = open(G).read()
if 'README 115: level-up evolutions' in g:
    print('game.js: already patched')
else:
    n = g.count(OLD)
    if n != 1:
        sys.exit('game.js: expected the battle-win line once, found %d' % n)
    g = g.replace(OLD, NEW)
    open(G, 'w').write(g)
    print('game.js: evolution hook added')

h = open(H).read()
if 'evolve.js' in h:
    print('index.html: evolve.js already loaded')
else:
    m = re.search(r'<script src="game\.js\?v=[^"]*"></script>', h)
    if not m:
        sys.exit('index.html: game.js script tag not found')
    h = h[:m.start()] + '<script src="evolve.js?v=ev1"></script>' + h[m.start():]
    open(H, 'w').write(h)
    print('index.html: evolve.js added before game.js')
