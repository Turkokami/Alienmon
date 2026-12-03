/* Lighter copies of the big new Alienmon models for phones (README item 100). Only used on Low, which is what
   phones get. The new Tripo models carry far more triangles than a phone screen can show, and each one needs
   tens of MB of memory. LOWPOLY(geometry, grid) merges the points that fall in the same small cube (grid cubes
   across the model's longest side) and have nearly the same spot on the picture, drops the triangles that
   collapse, and returns a new, much lighter geometry (or null when the model is already light or unusual).
   The picture, colours and shape stay; only detail smaller than one cube goes. ?fullmodels turns it off. */
(function () {
  if (/[?&]fullmodels\b/.test(location.search)) return;
  window.LOWPOLY = function (g, grid) {
    if (g.type !== "BufferGeometry") return null;
    var P = g.attributes.position, U = g.attributes.uv;
    if (!P || P.isInterleavedBufferAttribute || P.itemSize !== 3 || (U && (U.isInterleavedBufferAttribute || U.itemSize !== 2))) return null;
    if (g.groups && g.groups.length > 1 || g.morphAttributes && Object.keys(g.morphAttributes).length || g.attributes.skinIndex) return null;
    var n = P.count, ix = g.index ? g.index.array : null, tc = ix ? ix.length : n;
    if (tc / 3 < 40000) return null;
    g.computeBoundingBox();
    var b = g.boundingBox, mx = b.min.x, my = b.min.y, mz = b.min.z;
    var s = Math.max(b.max.x - mx, b.max.y - my, b.max.z - mz) || 1, inv = grid / s, K = grid + 2;
    var map = new Map(), cl = new Int32Array(n), acc = new Float64Array(n * 6), cnt = 0, i, c, key, x, y, z, u = 0, v = 0;
    var pf = P.normalized || !(P.array instanceof Float32Array), uf = U && (U.normalized || !(U.array instanceof Float32Array)), pa = P.array, ua = U && U.array;
    for (i = 0; i < n; i++) {
      if (pf) { x = P.getX(i); y = P.getY(i); z = P.getZ(i) } else { x = pa[i * 3]; y = pa[i * 3 + 1]; z = pa[i * 3 + 2] }
      key = (Math.floor((x - mx) * inv) * K + Math.floor((y - my) * inv)) * K + Math.floor((z - mz) * inv);
      if (U) { if (uf) { u = U.getX(i); v = U.getY(i) } else { u = ua[i * 2]; v = ua[i * 2 + 1] } key = key * 4096 + (Math.floor(u * 64) & 63) * 64 + (Math.floor(v * 64) & 63) }
      c = map.get(key);
      if (c === undefined) { c = cnt++; map.set(key, c) }
      cl[i] = c; c *= 6;
      acc[c] += x; acc[c + 1] += y; acc[c + 2] += z; acc[c + 3] += u; acc[c + 4] += v; acc[c + 5]++;
    }
    if (cnt > n * 0.6) return null;   // barely lighter: keep the original
    var pos = new Float32Array(cnt * 3), uv = U ? new Float32Array(cnt * 2) : null;
    for (i = 0; i < cnt; i++) {
      var k = acc[i * 6 + 5];
      pos[i * 3] = acc[i * 6] / k; pos[i * 3 + 1] = acc[i * 6 + 1] / k; pos[i * 3 + 2] = acc[i * 6 + 2] / k;
      if (uv) { uv[i * 2] = acc[i * 6 + 3] / k; uv[i * 2 + 1] = acc[i * 6 + 4] / k }
    }
    var out = cnt < 65536 ? new Uint16Array(tc) : new Uint32Array(tc), m = 0, a, bb, cc;
    for (i = 0; i < tc; i += 3) {
      a = cl[ix ? ix[i] : i]; bb = cl[ix ? ix[i + 1] : i + 1]; cc = cl[ix ? ix[i + 2] : i + 2];
      if (a !== bb && bb !== cc && a !== cc) { out[m++] = a; out[m++] = bb; out[m++] = cc }
    }
    if (m < 300) return null;
    var A = P.constructor, G = new g.constructor();
    try { if (!(new A(new Uint16Array(3), 1).array instanceof Uint16Array)) A = Object.getPrototypeOf(A) } catch (e) { return null }
    G.setAttribute("position", new A(pos, 3));
    if (uv) G.setAttribute("uv", new A(uv, 2));
    G.setIndex(new A(out.slice(0, m), 1));
    G.computeVertexNormals();
    G.computeBoundingBox(); G.computeBoundingSphere();
    G.userData.lowpoly = [Math.round(tc / 3), m / 3];
    return G;
  };
})();
