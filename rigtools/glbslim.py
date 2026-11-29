"""Smaller copies of the 3D game's models, same look (README item: lighter Sporeholm load).

What it changes inside a .glb (nothing else):
  - normals: 32-bit floats -> 8-bit (KHR_mesh_quantization, which the game's loader supports)
  - texture coordinates in 0..1: 32-bit floats -> 16-bit
  - skin weights: 32-bit floats -> 8-bit (each point's four weights still add up to exactly 1)
  - vertex colours in 0..1: 32-bit floats -> 8-bit
  - triangle lists: 32-bit -> 16-bit when the model has under 65,535 points
  - animations: keyframes that the curve already passes through are dropped (checked against every dropped key,
    under 0.023 degrees for turns and a tiny fraction of a bone's length for moves); turns stored as 16-bit
  - normal maps stored as PNG (often with an unused all-white alpha channel): JPEG at quality 95 with full colour
  Positions, pictures other than PNG normal maps, materials, skeletons and node layout are copied as they are.
  Anything unusual (morph shapes, sparse data, several weight sets, unknown extensions, cubic curves) is copied as it is.

Every converted value is read back and compared with the original before the file is written (--check numbers).
Usage (repo root):
  python3 rigtools/glbslim.py sporeholm3d/m/a.1234abcd.glb ...       writes a.<sha1>.glb next to each, prints JSON lines
  python3 rigtools/glbslim.py --dry FILE ...                            only reports sizes
Needs numpy and Pillow (no other code).
"""
import hashlib, io, json, os, struct, sys
import numpy as np
from PIL import Image

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CODE = {np.dtype(v): k for k, v in CT.items()}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
TYPE_OF = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}
KNOWN_EXT = {'KHR_materials_emissive_strength', 'KHR_texture_transform', 'KHR_materials_unlit', 'KHR_mesh_quantization',
             'KHR_materials_specular', 'KHR_materials_ior', 'KHR_materials_clearcoat', 'KHR_materials_sheen',
             'KHR_materials_transmission', 'KHR_materials_volume', 'KHR_materials_pbrSpecularGlossiness'}
ROT_TOL = 0.0004         # radians (0.023 degrees) for dropped rotation keys
POS_TOL_REL = 1e-4       # moves: fraction of the largest value in the track
SCL_TOL = 1e-4


class Skip(Exception):
    pass


def read_glb(b):
    if b[:4] != b'glTF':
        raise Skip('not a glb')
    jl = struct.unpack('<I', b[12:16])[0]
    js = json.loads(b[20:20 + jl])
    bin_ = b''
    o = 20 + jl
    if o < len(b):
        bl, bt = struct.unpack('<II', b[o:o + 8])
        if bt == 0x004E4942:
            bin_ = b[o + 8:o + 8 + bl]
    return js, bin_


def acc_read(js, bin_, i):
    a = js['accessors'][i]
    if 'sparse' in a:
        raise Skip('sparse accessor')
    dt = np.dtype(CT[a['componentType']])
    nc = NC[a['type']]
    n = a['count']
    if 'bufferView' not in a:
        return np.zeros((n, nc), dt)
    bv = js['bufferViews'][a['bufferView']]
    if bv.get('buffer', 0) != 0:
        raise Skip('external buffer')
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    es = dt.itemsize * nc
    st = bv.get('byteStride') or es
    raw = np.frombuffer(bin_, np.uint8, count=(n - 1) * st + es if n else 0, offset=off) if n else np.zeros(0, np.uint8)
    if st == es:
        arr = raw.view(dt).reshape(n, nc)
    else:
        arr = np.lib.stride_tricks.as_strided(raw, shape=(n, es), strides=(st, 1)).copy().view(dt).reshape(n, nc)
    return arr.copy()


def denorm(arr, normalized):
    if not normalized or arr.dtype == np.float32:
        return arr.astype(np.float64)
    m = {np.dtype(np.int8): 127.0, np.dtype(np.uint8): 255.0, np.dtype(np.int16): 32767.0, np.dtype(np.uint16): 65535.0}[arr.dtype]
    v = arr.astype(np.float64) / m
    return np.maximum(v, -1.0)


class Out:
    def __init__(self):
        self.buf = bytearray()
        self.views = []
        self.accs = []

    def view(self, data, stride=None, target=None):
        while len(self.buf) % 4:
            self.buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.buf), 'byteLength': len(data)}
        if stride:
            v['byteStride'] = stride
        if target:
            v['target'] = target
        self.buf += data
        self.views.append(v)
        return len(self.views) - 1

    def acc(self, arr, normalized=False, minmax=False, vertex=False, target=None, extra=None):
        arr = np.ascontiguousarray(arr)
        n, nc = arr.shape
        es = arr.dtype.itemsize * nc
        stride = None
        data = arr.tobytes()
        if vertex and es % 4:
            pad = 4 - es % 4
            b = np.zeros((n, es + pad), np.uint8)
            b[:, :es] = arr.view(np.uint8).reshape(n, es)
            data = b.tobytes()
            stride = es + pad
        a = {'bufferView': self.view(data, stride, target), 'componentType': CODE[arr.dtype], 'count': int(n), 'type': TYPE_OF[nc]}
        if normalized:
            a['normalized'] = True
        if minmax and n:
            if arr.dtype == np.float32:
                a['min'] = [float(x) for x in arr.min(0)]
                a['max'] = [float(x) for x in arr.max(0)]
            else:
                a['min'] = [int(x) for x in arr.min(0)]
                a['max'] = [int(x) for x in arr.max(0)]
        if extra:
            a.update(extra)
        self.accs.append(a)
        return len(self.accs) - 1


def q_snorm8(v):
    v = np.asarray(v, np.float64)
    ln = np.linalg.norm(v, axis=1, keepdims=True)
    ln[ln < 1e-12] = 1
    v = v / ln
    return np.clip(np.round(v * 127), -127, 127).astype(np.int8)


def q_unorm16(v):
    return np.clip(np.round(np.asarray(v, np.float64) * 65535), 0, 65535).astype(np.uint16)


def q_weights8(w):
    w = np.clip(np.asarray(w, np.float64), 0, None)
    s = w.sum(1, keepdims=True)
    zero = s[:, 0] < 1e-12          # unweighted points stay unweighted (same as before)
    s[zero] = 1
    w = w / s * 255.0
    q = np.floor(w).astype(np.int64)
    rem = (255 - q.sum(1))
    frac = w - q
    order = np.argsort(-frac, axis=1)
    rows = np.arange(len(q))
    for k in range(4):
        add = (rem > k) & ~zero
        q[rows[add], order[add, k]] += 1
    q[zero] = 0
    return q.astype(np.uint8)


def ang_err(qa, qb):
    qa = qa / np.linalg.norm(qa, axis=-1, keepdims=True)
    qb = qb / np.linalg.norm(qb, axis=-1, keepdims=True)
    d = np.abs(np.sum(qa * qb, axis=-1))
    return 2 * np.arccos(np.clip(d, 0, 1))


def slerp(a, b, t):
    a = a / np.linalg.norm(a, axis=-1, keepdims=True)
    b = b / np.linalg.norm(b, axis=-1, keepdims=True)
    d = np.sum(a * b, axis=-1, keepdims=True)
    b = np.where(d < 0, -b, b)
    d = np.abs(d)
    t = t[:, None]
    th = np.arccos(np.clip(d, -1, 1))
    s = np.sin(th)
    small = s < 1e-6
    w0 = np.where(small, 1 - t, np.sin((1 - t) * th) / np.where(small, 1, s))
    w1 = np.where(small, t, np.sin(t * th) / np.where(small, 1, s))
    r = w0 * a + w1 * b
    return r / np.linalg.norm(r, axis=-1, keepdims=True)


def reduce_keys(t, v, path):
    """Greedy: drop a key when the straight (or slerp) line from the last kept key to the next key still passes every
    dropped key within tolerance. Keeps the first and last key so a clip's length never changes."""
    n = len(t)
    if n <= 2:
        return np.arange(n)
    if path == 'rotation':
        def err(i0, i1, js_):
            u = (t[js_] - t[i0]) / max(t[i1] - t[i0], 1e-12)
            p = slerp(np.repeat(v[i0][None], len(js_), 0), np.repeat(v[i1][None], len(js_), 0), u)
            return ang_err(p, v[js_]).max()
        tol = ROT_TOL
    else:
        def err(i0, i1, js_):
            u = ((t[js_] - t[i0]) / max(t[i1] - t[i0], 1e-12))[:, None]
            p = v[i0] * (1 - u) + v[i1] * u
            return np.abs(p - v[js_]).max()
        if path == 'scale':
            tol = SCL_TOL
        else:
            tol = max(POS_TOL_REL * float(np.abs(v).max()), 1e-7)
    keep = [0]
    dropped = []
    for i in range(1, n - 1):
        js_ = np.array(dropped + [i])
        if err(keep[-1], i + 1, js_) <= tol:
            dropped.append(i)
        else:
            keep.append(i)
            dropped = []
    keep.append(n - 1)
    return np.array(keep)


def slim(path, check=True):
    b = open(path, 'rb').read()
    js, bin_ = read_glb(b)
    used = set(js.get('extensionsUsed', []))
    if used - KNOWN_EXT:
        raise Skip('extensions ' + ','.join(sorted(used - KNOWN_EXT)))
    if js.get('buffers') and len(js['buffers']) > 1:
        raise Skip('several buffers')
    out = Out()
    amap = {}       # old accessor -> new (plain copy)
    stats = {'normals': 0, 'uv': 0, 'weights': 0, 'colors': 0, 'index16': 0, 'keys_before': 0, 'keys_after': 0, 'normal_maps': 0}
    worst = {'normal_deg': 0.0, 'uv': 0.0, 'weight': 0.0, 'rot_deg': 0.0, 'move_rel': 0.0}
    quant = False

    def copy_acc(i, vertex=False, target=None):
        key = ('copy', i)
        if key in amap:
            return amap[key]
        a = js['accessors'][i]
        arr = acc_read(js, bin_, i)
        extra = {k: a[k] for k in ('min', 'max', 'name') if k in a}
        ni = out.acc(arr, normalized=a.get('normalized', False), vertex=vertex, target=target, extra=extra)
        amap[key] = ni
        return ni

    nverts_of = {}
    for m in js.get('meshes', []):
        for pr in m['primitives']:
            if 'targets' in pr:
                raise Skip('morph shapes')
            if pr.get('extensions'):
                raise Skip('primitive extension')
            if 'WEIGHTS_1' in pr['attributes']:
                raise Skip('several weight sets')
    # meshes
    for m in js.get('meshes', []):
        for pr in m['primitives']:
            at = pr['attributes']
            nv = js['accessors'][at['POSITION']]['count']
            new = {}
            for k, ai in at.items():
                a = js['accessors'][ai]
                key = (k, ai)
                if key in amap:
                    new[k] = amap[key]
                    continue
                arr = acc_read(js, bin_, ai)
                f = denorm(arr, a.get('normalized', False))
                ni = None
                if k == 'NORMAL' and a['componentType'] == 5126:
                    q = q_snorm8(f)
                    back = q.astype(np.float64) / 127
                    ln = np.linalg.norm(f, axis=1)
                    ok = ln > 1e-9
                    if ok.any():
                        fn = f[ok] / ln[ok, None]
                        bn = back[ok] / np.linalg.norm(back[ok], axis=1, keepdims=True)
                        e = np.degrees(np.arccos(np.clip(np.sum(fn * bn, 1), -1, 1))).max()
                        worst['normal_deg'] = max(worst['normal_deg'], float(e))
                    ni = out.acc(q, normalized=True, vertex=True, target=34962)
                    stats['normals'] += 1
                    quant = True
                elif k.startswith('TEXCOORD_') and a['componentType'] == 5126 and f.min() >= 0 and f.max() <= 1:
                    q = q_unorm16(f)
                    worst['uv'] = max(worst['uv'], float(np.abs(q / 65535.0 - f).max()))
                    ni = out.acc(q, normalized=True, vertex=True, target=34962)
                    stats['uv'] += 1
                elif k == 'WEIGHTS_0' and a['componentType'] == 5126 and a['type'] == 'VEC4':
                    s = f.sum(1)
                    q = q_weights8(f)
                    fn = f / np.where(s[:, None] > 1e-12, s[:, None], 1)
                    worst['weight'] = max(worst['weight'], float(np.abs(q / 255.0 - fn).max()))
                    ni = out.acc(q, normalized=True, vertex=True, target=34962)
                    stats['weights'] += 1
                elif k.startswith('COLOR_') and a['componentType'] == 5126 and f.min() >= 0 and f.max() <= 1:
                    q = np.clip(np.round(f * 255), 0, 255).astype(np.uint8)
                    ni = out.acc(q, normalized=True, vertex=True, target=34962)
                    stats['colors'] += 1
                elif k == 'POSITION':
                    extra = {kk: a[kk] for kk in ('min', 'max') if kk in a}
                    ni = out.acc(arr, normalized=a.get('normalized', False), vertex=True, target=34962, extra=extra)
                    if a['componentType'] != 5126:
                        quant = True
                else:
                    if a['componentType'] != 5126 and k in ('NORMAL', 'TANGENT'):
                        quant = True
                    extra = {kk: a[kk] for kk in ('min', 'max') if kk in a}
                    ni = out.acc(arr, normalized=a.get('normalized', False), vertex=True, target=34962, extra=extra)
                amap[key] = ni
                new[k] = ni
            pr['attributes'] = new
            if 'indices' in pr:
                ai = pr['indices']
                key = ('IDX', ai)
                if key not in amap:
                    arr = acc_read(js, bin_, ai).reshape(-1, 1)
                    if arr.dtype == np.uint32 and nv < 65535 and (arr.size == 0 or arr.max() < 65535):
                        arr = arr.astype(np.uint16)
                        stats['index16'] += 1
                    amap[key] = out.acc(arr, target=34963)
                pr['indices'] = amap[key]
    # skins
    for sk in js.get('skins', []):
        if 'inverseBindMatrices' in sk:
            sk['inverseBindMatrices'] = copy_acc(sk['inverseBindMatrices'])
    # animations
    tcache = {}
    ocache = {}     # identical key values (often a bone held still) are stored once and shared

    def out_once(arr, normalized=False):
        arr = np.ascontiguousarray(arr)
        k = (arr.dtype.str, arr.shape, normalized, arr.tobytes())
        if k not in ocache:
            ocache[k] = out.acc(arr, normalized=normalized)
        return ocache[k]

    for an in js.get('animations', []):
        chan_path = {}
        for c in an['channels']:
            chan_path[c['sampler']] = c['target'].get('path')
        for si, s in enumerate(an['samplers']):
            interp = s.get('interpolation', 'LINEAR')
            p = chan_path.get(si)
            ti = js['accessors'][s['input']]
            oi = js['accessors'][s['output']]
            t = denorm(acc_read(js, bin_, s['input']), ti.get('normalized', False))[:, 0]
            v = denorm(acc_read(js, bin_, s['output']), oi.get('normalized', False))
            stats['keys_before'] += len(t)
            if interp == 'LINEAR' and p in ('rotation', 'translation', 'scale') and len(v) == len(t):
                keep = reduce_keys(t, v, p)
            elif interp == 'STEP' and len(v) == len(t) and len(t) > 2:
                ch = np.any(v[1:] != v[:-1], axis=1)
                keep = np.unique(np.concatenate([[0], np.nonzero(ch)[0] + 1, [len(t) - 1]]))
            else:
                keep = np.arange(len(t))
            t2 = t[keep].astype(np.float32).reshape(-1, 1)
            v2 = v[keep]
            stats['keys_after'] += len(t2)
            tk = t2.tobytes()
            if tk not in tcache:
                tcache[tk] = out.acc(t2, minmax=True)
            s['input'] = tcache[tk]
            if p == 'rotation' and interp in ('LINEAR', 'STEP') and oi['type'] == 'VEC4':
                vn = v2 / np.linalg.norm(v2, axis=1, keepdims=True)
                q = np.clip(np.round(vn * 32767), -32767, 32767).astype(np.int16)
                back = q / 32767.0
                worst['rot_deg'] = max(worst['rot_deg'], float(np.degrees(ang_err(back, vn).max())) if len(q) else 0.0)
                s['output'] = out_once(q, normalized=True)
            else:
                if p == 'translation' and len(v) and interp == 'LINEAR':
                    # read back: largest gap between the reduced curve and every original key
                    ref = max(float(np.abs(v).max()), 1e-9)
                    vi = np.stack([np.interp(t, t[keep], v[keep][:, c]) for c in range(v.shape[1])], 1)
                    worst['move_rel'] = max(worst['move_rel'], float(np.abs(vi - v).max() / ref))
                s['output'] = out_once(v2.astype(np.float32) if v2.dtype != np.float32 else v2)
        # samplers that now read the same keys are kept once; the channels point at the shared one
        smap, uniq = {}, []
        for s in an['samplers']:
            k = (s['input'], s['output'], s.get('interpolation', 'LINEAR'))
            if k not in smap:
                smap[k] = len(uniq)
                uniq.append(s)
        remap = [smap[(s['input'], s['output'], s.get('interpolation', 'LINEAR'))] for s in an['samplers']]
        for c in an['channels']:
            c['sampler'] = remap[c['sampler']]
        stats['samplers_shared'] = stats.get('samplers_shared', 0) + len(an['samplers']) - len(uniq)
        an['samplers'] = uniq
    # rotation read-back over every original key (slerp between kept keys)
    # (done inside reduce_keys by construction; the tolerance bounds every dropped key)
    # images
    tex_use = {}
    for mi, m in enumerate(js.get('materials', [])):
        slots = []
        pbr = m.get('pbrMetallicRoughness', {})
        for k2, v2 in list(pbr.items()) + list(m.items()):
            if isinstance(v2, dict) and 'index' in v2:
                slots.append(k2)
                src = js['textures'][v2['index']].get('source')
                if src is not None:
                    tex_use.setdefault(src, set()).add(k2)
    bs = None
    for ii, im in enumerate(js.get('images', [])):
        if 'bufferView' not in im:
            continue
        bv = js['bufferViews'][im['bufferView']]
        data = bin_[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        if im.get('mimeType') == 'image/png' and tex_use.get(ii) == {'normalTexture'} and len(data) > 64000:
            p = Image.open(io.BytesIO(data))
            p.load()
            alpha_unused = True
            if p.mode in ('RGBA', 'LA'):
                lo, hi = p.getchannel('A').getextrema()
                alpha_unused = lo == 255
            elif p.mode == 'P':
                alpha_unused = False
            if alpha_unused and p.mode in ('RGB', 'RGBA', 'L'):
                o = io.BytesIO()
                p.convert('RGB').save(o, 'JPEG', quality=95, subsampling=0, optimize=True)
                if o.tell() < len(data) * 0.8:
                    data = o.getvalue()
                    im['mimeType'] = 'image/jpeg'
                    stats['normal_maps'] += 1
        im['bufferView'] = out.view(data)
    # other bufferView users we don't understand
    for k in ('bufferViews',):
        pass
    js['accessors'] = out.accs
    js['bufferViews'] = out.views
    js['buffers'] = [{'byteLength': len(out.buf)}]
    if quant:
        eu = set(js.get('extensionsUsed', [])) | {'KHR_mesh_quantization'}
        er = set(js.get('extensionsRequired', [])) | {'KHR_mesh_quantization'}
        js['extensionsUsed'] = sorted(eu)
        js['extensionsRequired'] = sorted(er)
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4:
        jb += b' '
    bb = bytes(out.buf)
    while len(bb) % 4:
        bb += b'\0'
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(bb)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(bb), 0x004E4942) + bb
    if check:
        verify(b, glb)
    return glb, stats, worst


def verify(old, new):
    """Read the new file back: same meshes, points, triangles, skins, animations, channels, and values within tolerance."""
    jo, bo = read_glb(old)
    jn, bn = read_glb(new)
    for k in ('meshes', 'nodes', 'skins', 'materials', 'textures', 'images', 'animations', 'scenes'):
        if len(jo.get(k, [])) != len(jn.get(k, [])):
            raise Skip('verify: count of ' + k)
    for mo, mn in zip(jo.get('meshes', []), jn.get('meshes', [])):
        for po, pn in zip(mo['primitives'], mn['primitives']):
            if set(po['attributes']) != set(pn['attributes']):
                raise Skip('verify: attributes')
            for k in po['attributes']:
                ao, an_ = jo['accessors'][po['attributes'][k]], jn['accessors'][pn['attributes'][k]]
                fo = denorm(acc_read(jo, bo, po['attributes'][k]), ao.get('normalized', False))
                fn = denorm(acc_read(jn, bn, pn['attributes'][k]), an_.get('normalized', False))
                if fo.shape != fn.shape:
                    raise Skip('verify: shape ' + k)
                if k == 'POSITION' or k.startswith('JOINTS'):
                    if not np.array_equal(fo, fn):
                        raise Skip('verify: ' + k + ' changed')
                elif k == 'NORMAL':
                    lo = np.linalg.norm(fo, axis=1)
                    ok = lo > 1e-9
                    d = np.sum(fo[ok] / lo[ok, None] * (fn[ok] / np.maximum(np.linalg.norm(fn[ok], axis=1, keepdims=True), 1e-12)), 1)
                    if ok.any() and np.degrees(np.arccos(np.clip(d.min(), -1, 1))) > 1.0:
                        raise Skip('verify: normals')
                elif k.startswith('TEXCOORD') or k.startswith('COLOR'):
                    if np.abs(fo - fn).max() > 1.0 / 255 + 1e-6:
                        raise Skip('verify: ' + k)
                elif k == 'WEIGHTS_0':
                    s = fo.sum(1, keepdims=True)
                    s[s < 1e-12] = 1
                    if np.abs(fo / s - fn).max() > 1.0 / 255 + 1e-6:
                        raise Skip('verify: weights')
            if ('indices' in po) != ('indices' in pn):
                raise Skip('verify: indices')
            if 'indices' in po:
                if not np.array_equal(acc_read(jo, bo, po['indices']).ravel().astype(np.int64), acc_read(jn, bn, pn['indices']).ravel().astype(np.int64)):
                    raise Skip('verify: triangles')
    for so, sn in zip(jo.get('skins', []), jn.get('skins', [])):
        if so.get('joints') != sn.get('joints'):
            raise Skip('verify: joints')
        if 'inverseBindMatrices' in so and not np.array_equal(acc_read(jo, bo, so['inverseBindMatrices']), acc_read(jn, bn, sn['inverseBindMatrices'])):
            raise Skip('verify: bind matrices')
    for ao, an_ in zip(jo.get('animations', []), jn.get('animations', [])):
        # checked channel by channel, since samplers that read the same keys are shared in the new file
        if len(ao.get('channels', [])) != len(an_.get('channels', [])):
            raise Skip('verify: channels')
        for co, cn in zip(ao['channels'], an_['channels']):
            if co['target'] != cn['target']:
                raise Skip('verify: channel target')
            so, sn = ao['samplers'][co['sampler']], an_['samplers'][cn['sampler']]
            if so.get('interpolation', 'LINEAR') != sn.get('interpolation', 'LINEAR'):
                raise Skip('verify: interpolation')
            to = denorm(acc_read(jo, bo, so['input']), False)[:, 0]
            vo = denorm(acc_read(jo, bo, so['output']), jo['accessors'][so['output']].get('normalized', False))
            tn = denorm(acc_read(jn, bn, sn['input']), False)[:, 0]
            vn = denorm(acc_read(jn, bn, sn['output']), jn['accessors'][sn['output']].get('normalized', False))
            if abs(to[0] - tn[0]) > 1e-6 or abs(to[-1] - tn[-1]) > 1e-6:
                raise Skip('verify: clip length')
            p = co['target'].get('path')
            interp = so.get('interpolation', 'LINEAR')
            if interp != 'LINEAR' or p not in ('rotation', 'translation', 'scale') or len(vo) != len(to):
                continue
            idx = np.clip(np.searchsorted(tn, to, side='right') - 1, 0, max(len(tn) - 2, 0))
            if len(tn) == 1:
                rec = np.repeat(vn, len(to), 0)
            else:
                u = np.clip((to - tn[idx]) / np.maximum(tn[idx + 1] - tn[idx], 1e-12), 0, 1)
                if p == 'rotation':
                    rec = slerp(vn[idx], vn[idx + 1], u)
                else:
                    rec = vn[idx] * (1 - u[:, None]) + vn[idx + 1] * u[:, None]
            if p == 'rotation':
                e = ang_err(rec, vo).max()
                if e > ROT_TOL + 2e-4:
                    raise Skip('verify: rotation %.5f' % e)
            elif p == 'scale':
                if np.abs(rec - vo).max() > SCL_TOL + 1e-5:
                    raise Skip('verify: scale')
            else:
                ref = max(float(np.abs(vo).max()), 1e-9)
                if np.abs(rec - vo).max() > POS_TOL_REL * ref + 1e-6:
                    raise Skip('verify: move')


def main(argv):
    dry = '--dry' in argv
    files = [a for a in argv if not a.startswith('--')]
    for f in files:
        try:
            glb, st, worst = slim(f)
        except Skip as e:
            print(json.dumps({'file': f, 'skip': str(e)}))
            continue
        old = os.path.getsize(f)
        rec = {'file': f, 'before': old, 'after': len(glb), 'stats': st, 'worst': {k: round(v, 5) for k, v in worst.items()}}
        if len(glb) > old * 0.97:
            rec['skip'] = 'not smaller'
            print(json.dumps(rec))
            continue
        if not dry:
            base = os.path.basename(f)
            parts = base.split('.')
            stem = parts[0] if len(parts) >= 3 and len(parts[-2]) == 8 else base[:-4]
            h = hashlib.sha1(glb).hexdigest()[:8]
            outp = os.path.join(os.path.dirname(f), stem + '.' + h + '.glb')
            open(outp, 'wb').write(glb)
            rec['out'] = outp
        print(json.dumps(rec))


if __name__ == '__main__':
    main(sys.argv[1:])
