# Phones on Medium (graphics plan step 3) keep the Ferrox phone-memory protections that README 100 gave Low:
# one big f4w_ model at a time with LOWPOLY, and keep at most 3 of them. Each hook must match once.
import sys
p=sys.argv[1];s=open(p,encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
rep('__hvLoad=L=>{if(!/^f4w_/.test(L)||!Ki)return Qf(L);','__hvLoad=L=>{if(!/^f4w_/.test(L)||!(Ki||window.__PHONE))return Qf(L);')
rep('cap=Ki?3:tp?6:12;','cap=Ki||window.__PHONE?3:tp?6:12;')
open(p,'w',encoding='utf-8').write(s);print('ok')
