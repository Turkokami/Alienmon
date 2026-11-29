/* Lighter copies of the heaviest models for when they are far from the camera (README item 119).
   The Tripo houses carry 30,000 to 80,000 triangles each and every character about 30,000, far more than a
   model a few metres away can show on screen. For each model over 8,000 triangles this builds up to three
   lighter copies in a background worker, so the game never stalls for it: the points that fall in the same
   small cube become one point, placed where it keeps the model's shape best, and the picture, colours,
   outline and rig stay. Each frame, each model shows the lightest copy whose missing detail would be smaller
   than about two pixels (High), three (Medium) or four (Low and phones) at its distance, so far houses and
   far characters get lighter while anything near the camera stays full.
   Walls and floors still use the full model for bumping into things. ?nolod turns it off. */
(function () {
  "use strict";
  if (/[?&]nolod\b/.test(location.search)) return;
  var MIN_TRIS = 8000, DIVS = [400, 200, 90, 40], KEEP = 0.65, MAX_R = 120, BACK = 0.85;
  var reg = new Set(), state = new WeakMap(), cache = new WeakMap(), loOf = new WeakMap(), queue = [];
  var worker = null, dead = false, job = null, jid = 0, ticks = 0, K = 0, hx = 0, hy = 0, hz = 0;
  var mainCam = null, wiNow = 1, hooked = null;
  var stats = { built: 0, none: 0, failed: 0, ms: 0, rebuilt: 0 };

  // ---- background worker: builds the lighter copies ----
  function WK() {
    self.onmessage = function (e) {
      var d = e.data, r, t0 = Date.now();
      try { r = build(d); } catch (err) { r = { error: String(err && err.message || err) }; }
      r.id = d.id; r.ms = Date.now() - t0;
      var tr = [];
      if (r.lv) r.lv.forEach(function (l) { tr.push(l.pos.buffer, l.idx.buffer); l.at.forEach(function (a) { tr.push(a.arr.buffer); }); });
      self.postMessage(r, tr);
    };
    function build(d) {
      var P = d.pos, n = P.length / 3, ix = d.idx, tc = ix ? ix.length : n, A = d.at, i, q, key, a, b, c;
      var U = null;
      for (i = 0; i < A.length; i++) if (A[i].name === "uv") U = A[i].arr;
      // 1. points with the same spot (and the same spot on the picture) are one point; find the separate pieces
      var PB = new Uint32Array(P.buffer, P.byteOffset, P.length), UB = U ? new Uint32Array(U.buffer, U.byteOffset, U.length) : null;
      var cap = 1; while (cap < n * 2) cap <<= 1;
      var tab = new Int32Array(cap).fill(-1), wid = new Int32Array(n), nw = 0;
      for (i = 0; i < n; i++) {
        var h = Math.imul(PB[i * 3], 73856093) ^ Math.imul(PB[i * 3 + 1], 19349663) ^ Math.imul(PB[i * 3 + 2], 83492791);
        if (UB) h ^= Math.imul(UB[i * 2], 40503) ^ Math.imul(UB[i * 2 + 1], 2654435761 | 0);
        h &= cap - 1;
        for (;;) {
          var t = tab[h];
          if (t < 0) { tab[h] = i; wid[i] = nw++; break; }
          if (PB[t * 3] === PB[i * 3] && PB[t * 3 + 1] === PB[i * 3 + 1] && PB[t * 3 + 2] === PB[i * 3 + 2] && (!UB || UB[t * 2] === UB[i * 2] && UB[t * 2 + 1] === UB[i * 2 + 1])) { wid[i] = wid[t]; break; }
          h = (h + 1) & (cap - 1);
        }
      }
      tab = null;
      var par = new Int32Array(nw);
      for (i = 0; i < nw; i++) par[i] = i;
      var fd = function (x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (i = 0; i < tc; i += 3) {
        a = fd(wid[ix ? ix[i] : i]); b = fd(wid[ix ? ix[i + 1] : i + 1]);
        if (a !== b) par[a] = b;
        c = fd(wid[ix ? ix[i + 2] : i + 2]);
        if (c !== b) par[c] = b;
      }
      var comp = new Int32Array(n);
      for (i = 0; i < n; i++) comp[i] = fd(wid[i]);
      wid = null;
      var mx = Infinity, my = Infinity, mz = Infinity, Mx = -Infinity, My = -Infinity, Mz = -Infinity;
      for (i = 0; i < n; i++) {
        var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        if (x < mx) mx = x; if (x > Mx) Mx = x; if (y < my) my = y; if (y > My) My = y; if (z < mz) mz = z; if (z > Mz) Mz = z;
      }
      var s = Math.max(Mx - mx, My - my, Mz - mz) || 1, out = [], prevT = tc / 3;
      for (var L = 0; L < d.divs.length; L++) {
        var div = d.divs[L], cell = s / div, inv = 1 / cell, KK = div + 3;
        // 2. which small cube each point falls in
        var cmap = new Map(), vc = new Int32Array(n), nc = 0, CI = [];
        for (i = 0; i < n; i++) {
          var fx = Math.floor((P[i * 3] - mx) * inv), fy = Math.floor((P[i * 3 + 1] - my) * inv), fz = Math.floor((P[i * 3 + 2] - mz) * inv);
          key = (fx * KK + fy) * KK + fz;
          q = cmap.get(key);
          if (q === undefined) { q = nc++; cmap.set(key, q); CI.push(fx, fy, fz); }
          vc[i] = q;
        }
        cmap = null;
        var est = 0;
        for (i = 0; i < tc; i += 3) {
          a = vc[ix ? ix[i] : i]; b = vc[ix ? ix[i + 1] : i + 1]; c = vc[ix ? ix[i + 2] : i + 2];
          if (a !== b && b !== c && a !== c) est++;
        }
        if (est > prevT * d.keep) continue;
        if (est < 200) break;
        // 3. the best spot for each cube's point: closest to the surfaces that pass through it, kept inside the cube
        var Q = new Float64Array(nc * 11), M = new Float64Array(nc * 4);
        for (i = 0; i < n; i++) { q = vc[i] * 4; M[q] += P[i * 3]; M[q + 1] += P[i * 3 + 1]; M[q + 2] += P[i * 3 + 2]; M[q + 3]++; }
        for (i = 0; i < tc; i += 3) {
          var ia = ix ? ix[i] : i, ib = ix ? ix[i + 1] : i + 1, ic = ix ? ix[i + 2] : i + 2;
          var ax = P[ia * 3], ay = P[ia * 3 + 1], az = P[ia * 3 + 2];
          var ux = P[ib * 3] - ax, uy = P[ib * 3 + 1] - ay, uz = P[ib * 3 + 2] - az, vx = P[ic * 3] - ax, vy = P[ic * 3 + 1] - ay, vz = P[ic * 3 + 2] - az;
          var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, ln = Math.sqrt(nx * nx + ny * ny + nz * nz);
          if (!(ln > 0)) continue;
          var w = ln * 0.5; nx /= ln; ny /= ln; nz /= ln;
          var dd = -(nx * ax + ny * ay + nz * az);
          var ca = vc[ia], cb = vc[ib], cc = vc[ic];
          for (var k = 0; k < 3; k++) {
            var cq = k === 0 ? ca : k === 1 ? cb : cc;
            if (k === 1 && cb === ca || k === 2 && (cc === ca || cc === cb)) continue;
            q = cq * 11; Q[q + 10] += w;
            Q[q] += w * nx * nx; Q[q + 1] += w * nx * ny; Q[q + 2] += w * nx * nz; Q[q + 3] += w * ny * ny; Q[q + 4] += w * ny * nz;
            Q[q + 5] += w * nz * nz; Q[q + 6] += w * nx * dd; Q[q + 7] += w * ny * dd; Q[q + 8] += w * nz * dd; Q[q + 9] += w * dd * dd;
          }
        }
        var R = new Float32Array(nc * 3), EC = new Float32Array(nc);
        for (c = 0; c < nc; c++) {
          q = c * 11; var m4 = c * 4, cn = M[m4 + 3];
          var px = M[m4] / cn, py = M[m4 + 1] / cn, pz = M[m4 + 2] / cn;
          var a00 = Q[q], a01 = Q[q + 1], a02 = Q[q + 2], a11 = Q[q + 3], a12 = Q[q + 4], a22 = Q[q + 5], tr = a00 + a11 + a22;
          if (tr > 0) {
            var lam = tr * 1e-3; a00 += lam; a11 += lam; a22 += lam;
            var r0 = -(Q[q] * px + Q[q + 1] * py + Q[q + 2] * pz + Q[q + 6]);
            var r1 = -(Q[q + 1] * px + Q[q + 3] * py + Q[q + 4] * pz + Q[q + 7]);
            var r2 = -(Q[q + 2] * px + Q[q + 4] * py + Q[q + 5] * pz + Q[q + 8]);
            var c00 = a11 * a22 - a12 * a12, c01 = a02 * a12 - a01 * a22, c02 = a01 * a12 - a02 * a11;
            var det = a00 * c00 + a01 * c01 + a02 * c02;
            if (Math.abs(det) > 1e-30) {
              var c11 = a00 * a22 - a02 * a02, c12 = a01 * a02 - a00 * a12, c22 = a00 * a11 - a01 * a01;
              px += (c00 * r0 + c01 * r1 + c02 * r2) / det;
              py += (c01 * r0 + c11 * r1 + c12 * r2) / det;
              pz += (c02 * r0 + c12 * r1 + c22 * r2) / det;
            }
          }
          var lx = mx + CI[c * 3] * cell, ly = my + CI[c * 3 + 1] * cell, lz = mz + CI[c * 3 + 2] * cell;
          R[c * 3] = px < lx ? lx : px > lx + cell ? lx + cell : px;
          R[c * 3 + 1] = py < ly ? ly : py > ly + cell ? ly + cell : py;
          R[c * 3 + 2] = pz < lz ? lz : pz > lz + cell ? lz + cell : pz;
          if (Q[q + 10] > 0) {                     // how far the new point sits from the surfaces it stands for
            px = R[c * 3]; py = R[c * 3 + 1]; pz = R[c * 3 + 2];
            var qe = Q[q] * px * px + 2 * Q[q + 1] * px * py + 2 * Q[q + 2] * px * pz + Q[q + 3] * py * py + 2 * Q[q + 4] * py * pz + Q[q + 5] * pz * pz + 2 * (Q[q + 6] * px + Q[q + 7] * py + Q[q + 8] * pz) + Q[q + 9];
            EC[c] = Math.sqrt(Math.max(0, qe) / Q[q + 10]);
          }
        }
        var es = EC.slice().sort(), emax = es[nc - 1], e95 = es[Math.floor(nc * 0.95)], e99 = es[Math.floor(nc * 0.99)];
        Q = M = CI = null;
        // 4. one new point per cube and piece, so pieces with their own patch of picture stay apart without gaps
        var pmap = new Map(), pv = new Int32Array(n), np = 0, pc = [];
        for (i = 0; i < n; i++) {
          key = vc[i] * nw + comp[i];
          q = pmap.get(key);
          if (q === undefined) { q = np++; pmap.set(key, q); pc.push(vc[i]); }
          pv[i] = q;
        }
        pmap = null;
        // 5. triangles that keep three different cubes and still face the same way; no doubles
        var T = new Uint32Array(est * 3), m = 0, seen = new Map(), used = new Uint8Array(np);
        for (i = 0; i < tc; i += 3) {
          ia = ix ? ix[i] : i; ib = ix ? ix[i + 1] : i + 1; ic = ix ? ix[i + 2] : i + 2;
          if (vc[ia] === vc[ib] || vc[ib] === vc[ic] || vc[ia] === vc[ic]) continue;
          ax = P[ia * 3]; ay = P[ia * 3 + 1]; az = P[ia * 3 + 2];
          ux = P[ib * 3] - ax; uy = P[ib * 3 + 1] - ay; uz = P[ib * 3 + 2] - az; vx = P[ic * 3] - ax; vy = P[ic * 3 + 1] - ay; vz = P[ic * 3 + 2] - az;
          nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
          var ra = vc[ia] * 3, rb = vc[ib] * 3, rc = vc[ic] * 3;
          ux = R[rb] - R[ra]; uy = R[rb + 1] - R[ra + 1]; uz = R[rb + 2] - R[ra + 2]; vx = R[rc] - R[ra]; vy = R[rc + 1] - R[ra + 1]; vz = R[rc + 2] - R[ra + 2];
          if (nx * (uy * vz - uz * vy) + ny * (uz * vx - ux * vz) + nz * (ux * vy - uy * vx) <= 0) continue;
          var x0 = pv[ia], x1 = pv[ib], x2 = pv[ic], t0 = x0, t1 = x1, t2 = x2;
          if (x1 < x0 && x1 < x2) { t0 = x1; t1 = x2; t2 = x0; } else if (x2 < x0 && x2 < x1) { t0 = x2; t1 = x0; t2 = x1; }
          key = t0 * np + t1;
          var ls = seen.get(key);
          if (ls === undefined) seen.set(key, t2);
          else if (ls === t2 || typeof ls === "object" && ls.indexOf(t2) >= 0) continue;
          else seen.set(key, typeof ls === "object" ? (ls.push(t2), ls) : [ls, t2]);
          T[m++] = x0; T[m++] = x1; T[m++] = x2; used[x0] = used[x1] = used[x2] = 1;
        }
        seen = null;
        if (m / 3 > prevT * d.keep) continue;
        if (m / 3 < 200) break;
        // 6. new point list (only the points still used), picture spots and colours averaged per point
        var remap = new Int32Array(np), nv = 0;
        for (i = 0; i < np; i++) remap[i] = used[i] ? nv++ : -1;
        var pos = new Float32Array(nv * 3);
        for (i = 0; i < np; i++) if (used[i]) { q = remap[i] * 3; c = pc[i] * 3; pos[q] = R[c]; pos[q + 1] = R[c + 1]; pos[q + 2] = R[c + 2]; }
        var best = null, bestD = null, at = [];
        for (var j = 0; j < A.length; j++) {
          var src = A[j], sz = src.size, arr = src.arr, o2;
          if (src.rep) {
            if (!best) {
              best = new Int32Array(nv).fill(-1); bestD = new Float64Array(nv).fill(Infinity);
              for (i = 0; i < n; i++) {
                var nvx = remap[pv[i]]; if (nvx < 0) continue;
                var dx = P[i * 3] - pos[nvx * 3], dy = P[i * 3 + 1] - pos[nvx * 3 + 1], dz = P[i * 3 + 2] - pos[nvx * 3 + 2], dq = dx * dx + dy * dy + dz * dz;
                if (dq < bestD[nvx]) { bestD[nvx] = dq; best[nvx] = i; }
              }
            }
            o2 = new arr.constructor(nv * sz);
            for (i = 0; i < nv; i++) for (k = 0; k < sz; k++) o2[i * sz + k] = arr[best[i] * sz + k];
          } else {
            var sum = new Float64Array(nv * sz), cnt = new Float32Array(nv);
            for (i = 0; i < n; i++) {
              var t3 = remap[pv[i]]; if (t3 < 0) continue;
              cnt[t3]++;
              for (k = 0; k < sz; k++) sum[t3 * sz + k] += arr[i * sz + k];
            }
            o2 = new Float32Array(nv * sz);
            for (i = 0; i < nv; i++) for (k = 0; k < sz; k++) o2[i * sz + k] = sum[i * sz + k] / cnt[i];
            if (src.name === "normal") for (i = 0; i < nv; i++) {
              var lnn = Math.hypot(o2[i * 3], o2[i * 3 + 1], o2[i * 3 + 2]) || 1;
              o2[i * 3] /= lnn; o2[i * 3 + 1] /= lnn; o2[i * 3 + 2] /= lnn;
            }
          }
          at.push({ name: src.name, arr: o2 });
        }
        var idx = nv < 65536 ? new Uint16Array(m) : new Uint32Array(m);
        for (i = 0; i < m; i++) idx[i] = remap[T[i]];
        out.push({ cell: cell, tris: m / 3, pos: pos, idx: idx, at: at, e95: e95, e99: e99, emax: emax });
        prevT = m / 3;
      }
      return { lv: out };
    }
  }

  function getWorker() {
    if (worker || dead) return worker;
    try {
      var url = URL.createObjectURL(new Blob(["(" + WK.toString() + ")()"], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = onResult;
      worker.onerror = function () { dead = true; if (job) { job.st = 3; job = null; } };
    } catch (e) { dead = true; }
    return worker;
  }

  // ---- what can get lighter copies ----
  function tris(g) { var p = g.attributes.position; return (g.index ? g.index.count : p ? p.count : 0) / 3; }
  function eligible(o) {
    if (!o.isMesh || o.isInstancedMesh || o.isBatchedMesh || o.userData.nolod) return false;
    if (o.name === "ground" || o.name === "water" || o.name === "floor" || o.name === "grass") return false;   // tiles must keep matching edges
    var m = o.material, g = o.geometry;
    if (!m || Array.isArray(m) || m.isShaderMaterial || m.transparent || m.alphaTest > 0 || m.wireframe) return false;
    if (!g || !g.isBufferGeometry || !g.attributes.position) return false;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
    if (g.groups && (g.groups.length > 1 || g.groups.length === 1 && g.groups[0].start > 0)) return false;
    if (g.drawRange && (g.drawRange.start > 0 || g.drawRange.count !== Infinity)) return false;
    for (var k in g.attributes) if (!g.attributes[k].array || !g.attributes[k].getComponent) return false;
    if (tris(g) < MIN_TRIS) return false;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!(g.boundingSphere.radius > 0) || g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > MAX_R) return false;
    return true;
  }
  function ver(g) {                               // packed (interleaved) data keeps its count on the shared buffer
    var v = g.index ? g.index.version : 0, a;
    for (var k in g.attributes) { a = g.attributes[k]; v += (a.isInterleavedBufferAttribute ? a.data.version : a.version) + 1; }
    return v;
  }

  // ---- the copies of one model ----
  function entry(g) {
    var en = cache.get(g);
    if (!en) {
      en = { g: g, st: 0, lv: [], v: ver(g), t: tris(g), tries: 0, d: 1e9, tk: -1 };
      cache.set(g, en);
      g.addEventListener("dispose", function () { if (en.own) return; drop(en); en.st = 4; });
    }
    return en;
  }
  function drop(en) {
    en.own = true;
    for (var i = 0; i < en.lv.length; i++) { loOf.delete(en.lv[i].g); en.lv[i].g.dispose(); }
    en.own = false; en.lv = [];
  }
  function send(en) {
    var w = getWorker(); if (!w) return;
    var g = en.g, P = g.attributes.position, n = P.count, pos, at = [], tr = [], k, a, i;
    var flat = function (at2) {
      if (at2.array instanceof Float32Array && !at2.normalized && at2.array.length === at2.count * at2.itemSize) return at2.array.slice();
      var o = new Float32Array(at2.count * at2.itemSize), sz = at2.itemSize;
      for (var i2 = 0; i2 < at2.count; i2++) for (var c2 = 0; c2 < sz; c2++) o[i2 * sz + c2] = at2.getComponent(i2, c2);
      return o;
    };
    pos = flat(P); tr.push(pos.buffer);
    if (pos.length !== n * 3) { en.st = 3; return; }
    for (k in g.attributes) {
      if (k === "position") continue;
      a = g.attributes[k];
      var rep = k === "skinIndex" || k === "skinWeight" || k === "tangent" || /^(_?joints|_?weights)/i.test(k), arr;
      if (k === "skinIndex") { arr = new Uint16Array(a.count * a.itemSize); for (i = 0; i < a.count; i++) for (var c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c); }
      else arr = flat(a);
      if (arr.length !== n * a.itemSize) { en.st = 3; return; }
      at.push({ name: k, size: a.itemSize, rep: rep, arr: arr }); tr.push(arr.buffer);
    }
    var idx = null;
    if (g.index) { idx = new Uint32Array(g.index.count); var ia = g.index.array; for (i = 0; i < idx.length; i++) idx[i] = ia[i]; tr.push(idx.buffer); }
    en.st = 1; en.id = ++jid; en.v = ver(g); en.t0 = performance.now(); job = en;
    w.postMessage({ id: en.id, pos: pos, idx: idx, at: at, divs: DIVS, keep: KEEP }, tr);
  }
  function onResult(e) {
    var r = e.data, en = job; job = null;
    if (!en || en.id !== r.id) return;
    stats.ms += r.ms || 0;
    if (en.st === 4) return;                      // the model was thrown away while we worked
    if (r.error || !r.lv) { en.st = 3; stats.failed++; return; }
    if (ver(en.g) !== en.v) { en.st = en.tries++ < 2 ? 0 : 3; if (en.st === 0) queue.push(en); return; } // changed meanwhile: do it again
    var T = window.GAME && window.GAME.T, hi = en.g;
    if (!T || !T.BufferGeometry) { en.st = 3; return; }
    hi.boundingSphere || hi.computeBoundingSphere();
    hi.boundingBox || hi.computeBoundingBox();
    en.lv = r.lv.map(function (l) {
      var g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(l.pos, 3));
      l.at.forEach(function (a) { g.setAttribute(a.name, new T.BufferAttribute(a.arr, hi.attributes[a.name].itemSize, a.name !== "skinIndex" && hi.attributes[a.name].normalized && !(a.arr instanceof Float32Array))); });
      g.setIndex(new T.BufferAttribute(l.idx, 1));
      g.boundingSphere = hi.boundingSphere.clone();
      g.boundingBox = hi.boundingBox.clone();
      g.name = (hi.name || "") + "~lod";
      loOf.set(g, hi);
      g.addEventListener("dispose", function () { if (en.own) return; en.own = true; try { hi.disposeBoundsTree && hi.disposeBoundsTree(); hi.dispose(); } finally { en.own = false; } drop(en); en.st = 4; });
      return { g: g, cell: l.cell, tris: l.tris, e95: l.e95, e99: l.e99, emax: l.emax };
    });
    en.st = 2;
    if (en.lv.length) stats.built++; else stats.none++;
    pump();
  }

  // ---- which copy each model shows ----
  function wrapRay(o, st) {
    st.ray = Object.prototype.hasOwnProperty.call(o, "raycast") ? o.raycast : null;
    o.raycast = function (rc, hits) {
      var base = st.ray || Object.getPrototypeOf(this).raycast, g = this.geometry;
      if (g === st.hi) return base.call(this, rc, hits);
      this.geometry = st.hi;
      try { base.call(this, rc, hits); } finally { this.geometry = g; }
    };
  }
  function unreg(o, restore) {
    var st = state.get(o);
    reg.delete(o); state.delete(o);
    if (!st) return;
    if (st.ray) o.raycast = st.ray; else delete o.raycast;
    if (restore && o.geometry === st.cur) o.geometry = st.hi;
  }
  function register(o) {
    var g = o.geometry, hi = loOf.get(g);
    if (hi) { o.geometry = g = hi; }              // a copy of a model that was showing a lighter copy
    if (!eligible(o)) return;
    var en = entry(g);
    if (en.st === 3 || en.st === 4) return;
    var st = { hi: g, cur: g, en: en, li: 0, s: o.matrixWorld.getMaxScaleOnAxis() };
    state.set(o, st); reg.add(o); wrapRay(o, st);
    if (en.st === 0 && queue.indexOf(en) < 0) queue.push(en);
  }
  function discover(scene) {
    var seen = new Set();
    scene.traverse(function (o) {
      if (!o.isMesh) return;
      var st = state.get(o);
      if (st) {
        if (o.geometry !== st.cur) { unreg(o, false); register(o); }   // someone else swapped the model
        if (state.get(o)) seen.add(o);
        return;
      }
      register(o); if (state.get(o)) seen.add(o);
    });
    reg.forEach(function (o) { if (!seen.has(o)) unreg(o, true); });
  }
  function pump() {
    if (job || dead || !queue.length) return;
    var bi = -1, bt = 0;
    for (var i = 0; i < queue.length; i++) { var q = queue[i], sc = q.t * (q.d > 4 ? 1 : 0.25); if (q.st === 0 && sc > bt) { bt = sc; bi = i; } }
    if (bi < 0) { queue.length = 0; return; }
    var en = queue.splice(bi, 1)[0];
    try { send(en); } catch (e) { en.st = 3; stats.failed++; job = null; }
  }

  window.LODHI = function (o) { var st = state.get(o); return st ? st.hi : null; };
  // every frame, just before the world is drawn with the main camera: pick each model's copy for this view,
  // so a camera cut (a talk shot, a door, a teleport) never shows a lighter copy close up, even for a moment
  function select(cam) {
    var r = window.GAME && window.GAME.r, H = r && r.domElement ? r.domElement.height : 0;
    if (!(H > 0) || !reg.size) return;
    var px = [2, 3, 4][wiNow] || 3;                // a copy may move a detail by this many screen pixels
    if (window.__PHONE) px = Math.max(px, 4);
    K = H / (2 * Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1) * px);
    var e = cam.matrixWorld.elements; hx = e[12]; hy = e[13]; hz = e[14];
    reg.forEach(function (o) {
      var st = state.get(o); if (!st || st.en.st !== 2 || o.geometry !== st.cur) return;
      var lv = st.en.lv; if (!lv.length) return;
      var bs = st.hi.boundingSphere, m = o.matrixWorld.elements, c = bs.center;
      var x = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - hx, y = m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13] - hy, z = m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - hz;
      var sc = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), s2 = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]), s3 = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
      if (s2 > sc) sc = s2; if (s3 > sc) sc = s3; st.s = sc;
      var d = Math.max(0, Math.sqrt(x * x + y * y + z * z) - bs.radius * sc), li = 0;
      for (var i = 0; i < lv.length; i++) { var thr = lv[i].cell * sc * K; if (d > (i + 1 <= st.li ? thr * BACK : thr)) li = i + 1; }
      if (li !== st.li) { st.li = li; o.geometry = st.cur = li ? lv[li - 1].g : st.hi; }
    });
  }
  function hookScene(scene) {
    if (hooked === scene) return;
    hooked = scene;
    var prev = scene.onBeforeRender;
    scene.onBeforeRender = function (rr, sc, cam) {
      if (prev) prev.apply(this, arguments);
      if (cam === mainCam && !dead) select(cam);
    };
  }

  // every quarter second, from the game's distance check: find new models, start the next build, notice changes
  window.LODTICK = function (scene, cam, wi) {
    if (dead || !scene || !cam || !cam.isPerspectiveCamera) return;
    mainCam = cam; wiNow = wi; hookScene(scene);
    if (ticks++ % 8 === 0) discover(scene);
    pump();
    var e = cam.matrixWorld.elements; hx = e[12]; hy = e[13]; hz = e[14];
    reg.forEach(function (o) {
      var st = state.get(o); if (!st) return;
      if (o.geometry !== st.cur) return;           // picked up again at the next look-around
      var en = st.en;
      if (en.st === 0) {                           // nearest models are built first
        var bs0 = st.hi.boundingSphere, mm = o.matrixWorld.elements, dx = mm[12] - hx, dy = mm[13] - hy, dz = mm[14] - hz;
        var d0 = Math.sqrt(dx * dx + dy * dy + dz * dz) - bs0.radius * st.s;
        if (en.tk !== ticks || d0 < en.d) { en.d = d0; en.tk = ticks; }
      }
      if (en.st !== 2) { if ((en.st === 4 || en.st === 3) && o.geometry !== st.hi) { o.geometry = st.cur = st.hi; st.li = 0; } return; }
      if (ver(en.g) !== en.v) {                    // the model itself changed: show it whole and rebuild
        drop(en); en.st = en.tries++ < 2 ? 0 : 3; stats.rebuilt++;
        if (en.st === 0 && queue.indexOf(en) < 0) queue.push(en);
        reg.forEach(function (o2) { var s2 = state.get(o2); if (s2 && s2.en === en && o2.geometry === s2.cur) { o2.geometry = s2.cur = s2.hi; s2.li = 0; } });
      }
    });
    select(cam);
  };
  window.LODDBG = function (n) {
    var out = [];
    reg.forEach(function (o) {
      if (out.length >= Math.abs(n || 20)) return;
      var st = state.get(o);
      if (n < 0 && !o.isSkinnedMesh) return;
      var en = st.en, bs = st.hi.boundingSphere, m = o.matrixWorld.elements, c = bs.center;
      var x = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - hx, y = m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13] - hy, z = m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - hz;
      out.push([(o.name || o.type).slice(0, 16), o.isSkinnedMesh ? 1 : 0, Math.round(Math.sqrt(x * x + y * y + z * z) * 10) / 10, Math.round(bs.radius * st.s * 100) / 100, Math.round(st.s * 1000) / 1000, en.st, st.li, o.geometry === st.cur, en.lv.map(function (l) { return Math.round(l.cell * st.s * K * 10) / 10 + "m/" + Math.round(l.tris / 100) / 10 + "k e" + [l.e95, l.e99, l.emax].map(function (v) { return Math.round(v / l.cell * 100) / 100; }).join(","); }).join(" "), Math.round(en.t / 100) / 10 + "k"]);
    });
    return out;
  };
  window.LODSTATS = function () {
    var n = 0, lvl = [0, 0, 0, 0, 0], hiT = 0, curT = 0, ents = new Set();
    reg.forEach(function (o) { var st = state.get(o); if (!st) return; n++; ents.add(st.en); lvl[st.li]++; hiT += st.en.t; curT += tris(o.geometry); });
    var sts = [0, 0, 0, 0, 0]; ents.forEach(function (en) { sts[en.st]++; });
    return { meshes: n, models: ents.size, waiting: sts[0], building: sts[1], ready: sts[2], skipped: sts[3], gone: sts[4], byLevel: lvl, fullK: Math.round(hiT / 1000), nowK: Math.round(curT / 1000), K: Math.round(K), worker: !!worker && !dead, job: job ? [job.id, Math.round(performance.now() - job.t0), job.t, job.st, queue.length] : null, built: stats.built, none: stats.none, failed: stats.failed, workMs: stats.ms };
  };
})();
