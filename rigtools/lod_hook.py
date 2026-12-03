"""README item 119: model levels of detail (sporeholm3d/lod.js).
Two small hooks in game.js:
  1. the quarter-second distance check also lets lod.js pick each heavy model's copy;
  2. the Ferrox model cache never frees a full model whose lighter copy is on screen.
Run from the repo root: python3 rigtools/lod_hook.py"""
import sys
p = "sporeholm3d/game.js"
s = open(p, encoding="utf-8").read()
def rep(a, b):
    global s
    if s.count(b) == 1 and s.count(a) == 0:
        return
    n = s.count(a)
    if n != 1:
        sys.exit("expected one match, found %d: %s" % (n, a[:80]))
    s = s.replace(a, b)
rep('if(jn-=v,jn<=0){jn=.25;', 'if(jn-=v,jn<=0){jn=.25;window.LODTICK&&LODTICK(e,ee,Wi);')
rep('e.traverse(o=>{o.geometry&&used.add(o.geometry)});', 'e.traverse(o=>{o.geometry&&used.add(o.geometry);let h=window.LODHI&&LODHI(o);h&&used.add(h)});')
open(p, "w", encoding="utf-8").write(s)
print("ok")
