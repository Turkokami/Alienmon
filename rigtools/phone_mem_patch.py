"""phone_mem_patch.py <game.js> : README item 100, the Ferrox phone crash fix. Each hook must match once.

The new Tripo Alienmon (f4w_ models, about 45 MB each) were loaded once and kept for the whole session, with
three full-size pictures decoded for each even though the game only uses one. Walking around Ferrox loads a new
one for almost every wild Alienmon, so a phone tab ran out of memory. This:
  1. skips decoding the pictures the game throws away anyway (bumps, shine, shadow maps) for f4w_ models,
  2. frees each big decoded picture right after it is shrunk to the 512 px copy the game keeps,
  3. on Low (phones) loads one f4w_ model at a time instead of several at once, and makes a lighter copy of its
     shape with lowpoly.js (LOWPOLY, grid 90) before it is kept,
  4. lets go of f4w_ models nothing on screen is using once more are kept than the tier allows
     (Low 3, Medium 6, High 12), most recently used kept first. A model let go of is simply loaded again if needed.
"""
import sys
p = sys.argv[1]; g = open(p, encoding="utf-8").read()
LITE = ('__glbLite=b=>{try{let d=new DataView(b);if(d.getUint32(0,!0)!==1179937895)return b;let jl=d.getUint32(12,!0),'
        'J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,jl))),ch=0;for(let m of J.materials||[]){for(let k of["normalTexture","occlusionTexture"])m[k]&&(delete m[k],ch=1);'
        'let q=m.pbrMetallicRoughness;q&&q.metallicRoughnessTexture&&(delete q.metallicRoughnessTexture,ch=1)}if(!ch)return b;'
        'let s=new TextEncoder().encode(JSON.stringify(J)),pl=s.length+3&-4,rs=b.byteLength-20-jl,o=new Uint8Array(20+pl+rs),od=new DataView(o.buffer);'
        'o.set(new Uint8Array(b,0,12)),od.setUint32(8,o.length,!0),od.setUint32(12,pl,!0),od.setUint32(16,1313821514,!0),o.set(s,20),o.fill(32,20+s.length,20+pl),'
        'o.set(new Uint8Array(b,20+jl,rs),20+pl);return o.buffer}catch(x){return b}}')
HV = ('let __hv={t:{},q:Promise.resolve(),n:0,grid:90,lp:[]},'
      '__hvLoad=L=>{if(!/^f4w_/.test(L)||!Ki)return Qf(L);let p=__hv.q.then(()=>Qf(L)).then(H=>(window.LOWPOLY&&H.scene.traverse(I=>{if(I.isMesh&&!I.isSkinnedMesh){let G=window.LOWPOLY(I.geometry,__hv.grid);'
      'G&&(I.geometry.dispose(),I.geometry=G,__hv.lp.push(G.userData.lowpoly))}}),H));return __hv.q=p.catch(()=>{}),p},'
      '__hvEvict=keep=>{let ks=[...bi.keys()].filter(k=>/^f4w_/.test(k)),cap=Ki?3:tp?6:12;if(ks.length<=cap)return;let used=new Set;'
      'e.traverse(o=>{o.geometry&&used.add(o.geometry)});ks.sort((a,b)=>(__hv.t[a]||0)-(__hv.t[b]||0));let n=ks.length;'
      'for(let k of ks){if(n<=cap)break;if(k===keep)continue;let sc=bi.get(k),busy=!1;sc.traverse(o=>{o.geometry&&used.has(o.geometry)&&(busy=!0)});if(busy)continue;'
      'sc.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(let m of[].concat(o.material)){for(let t of["map","emissiveMap","alphaMap"])m[t]&&m[t].dispose();m.dispose()}});'
      'bi.delete(k),n--,__hv.n++}},'
      'ki=async v=>{')
R = [
    # 1. f4w_ models: drop the unused picture slots from the file before it is read, so they are never decoded
    (',Qf=s=>$3($n.glb[s]).then(e=>new Promise((t,n)=>new vf().parse(e,"",t,n)))',
     ',' + LITE + ',Qf=s=>$3($n.glb[s]).then(e=>new Promise((t,n)=>new vf().parse(/^f4w_/.test(s)?__glbLite(e):e,"",t,n)))'),
    # 3. and 4. helpers next to the model cache
    ('let ki=async v=>{', HV),
    ('{let L=v;if(!bi.has(L)){let H=await Qf(L);L.startsWith("br_")',
     '{let L=v;/^f4w_/.test(L)&&(__hv.t[L]=performance.now());if(!bi.has(L)){let H=await __hvLoad(L),__ik=new Set,__id=[];L.startsWith("br_")'),
    # 2. free the full-size decoded pictures once the 512 px copy exists (and the ones whose slot is emptied)
    ('for(let oe of["normalMap","roughnessMap","metalnessMap","aoMap"])B[oe]=null;if(B.metalness=0,B.roughness=.85,B.map&&B.map.image&&B.map.image.width>512){let oe=document.createElement("canvas");oe.width=oe.height=512,oe.getContext("2d").drawImage(B.map.image,0,0,512,512),B.map.image=oe,B.map.needsUpdate=!0}B.needsUpdate=!0}})',
     'for(let oe of["normalMap","roughnessMap","metalnessMap","aoMap"])B[oe]&&B[oe].image&&__id.push(B[oe].image),B[oe]=null;if(B.metalness=0,B.roughness=.85,B.map&&B.map.image&&B.map.image.width>512){let oe=document.createElement("canvas");oe.width=oe.height=512,oe.getContext("2d").drawImage(B.map.image,0,0,512,512),__id.push(B.map.image),B.map.image=oe,B.map.needsUpdate=!0}for(let oe of["map","emissiveMap","alphaMap","lightMap"])B[oe]&&B[oe].image&&__ik.add(B[oe].image);B.needsUpdate=!0}})'),
    ('Di[L]!=null&&(H.scene.rotation.y=Di[L]),bi.set(L,H.scene)}return m0(bi.get(L))}}',
     'Di[L]!=null&&(H.scene.rotation.y=Di[L]),bi.set(L,H.scene),/^f4w_/.test(L)&&__hvEvict(L);for(let im of new Set(__id))!__ik.has(im)&&im&&im.close&&im.close()}return m0(bi.get(L))}}'),
]
for a, b in R:
    c = g.count(a)
    if c != 1:
        sys.exit("hook matched %d times: %s" % (c, a[:70]))
    g = g.replace(a, b)
if "window.GAME={" in g and "hvStats" not in g:
    g = g.replace("window.GAME={", "window.GAME={hvStats:()=>({cached:[...bi.keys()].filter(k=>/^f4w_/.test(k)).length,released:__hv.n,lowpoly:__hv.lp}),", 1)
open(p, "w", encoding="utf-8").write(g)
print("phone memory hooks added")
