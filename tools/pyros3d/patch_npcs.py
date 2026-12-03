#!/usr/bin/env python3
"""Pyros townsfolk: make game.js use window.PYNPCS (written by tools/pyros3d/npcs.mjs into sporeholm3d/pynpc.js)
as the people list when the world is Pyros, and load pynpc.js from index.html for ?world=pyros only.
Run after patch_game.py. Safe to run twice."""
import re, sys, pathlib
D = pathlib.Path(__file__).resolve().parents[2] / 'sporeholm3d'
g = (D / 'game.js').read_text()
OLD = 'ts?$n.npcs=(rr||Ne0X?[]:gs?K0:X0)'
NEW = 'ts?$n.npcs=(PY1&&window.PYNPCS?PYNPCS:rr||Ne0X?[]:gs?K0:X0)'
if NEW in g:
    print('game.js already uses PYNPCS')
else:
    if g.count(OLD) != 1:
        sys.exit('game.js: people list not found once (%d)' % g.count(OLD))
    g = g.replace(OLD, NEW)
    (D / 'game.js').write_text(g)
    print('game.js: Pyros people list -> PYNPCS')
h = (D / 'index.html').read_text()
if 'pynpc.js' not in h:
    a = '<script src="pydrill.js?v=pd1"><\\/script>'
    if h.count(a) != 1:
        sys.exit('index.html: pydrill tag not found once')
    h = h.replace(a, a + '<script src="pynpc.js?v=pn1"><\\/script>')
    print('index.html: loads pynpc.js for pyros')
h2 = re.sub(r'game\.js\?v=bt32gl"', 'game.js?v=bt32py"', h)
if h2 != h:
    print('index.html: game.js version bt32py')
(D / 'index.html').write_text(h2)
