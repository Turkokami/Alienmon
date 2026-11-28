// Size, vertex, triangle and texture counts for the new (f4w) Alienmon models, read straight from each GLB.
// node diag/glbstats.js sporeholm3d/newmons.js <name,name,...|all>
const fs = require("fs");
const src = fs.readFileSync(process.argv[2], "utf8"), only = (process.argv[3] || "all").split(",");
const GLB = JSON.parse(src.match(/var GLB=(\{[^}]*\})/)[1]);
const CT = { 5126: 4, 5125: 4, 5123: 2, 5122: 2, 5121: 1, 5120: 1 }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function dims(b) {
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2) }
  return [0, 0];
}
function stats(b) {
  const jl = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + jl).toString()), bin = 20 + jl + 8;
  let verts = 0, tris = 0, geo = 0, prims = 0;
  for (const m of J.meshes || []) for (const p of m.primitives) {
    prims++; const pos = J.accessors[p.attributes.POSITION]; verts += pos.count;
    for (const k in p.attributes) { const a = J.accessors[p.attributes[k]]; geo += a.count * NC[a.type] * CT[a.componentType] }
    if (p.indices != null) { const a = J.accessors[p.indices]; tris += a.count / 3; geo += a.count * CT[a.componentType] } else tris += pos.count / 3;
  }
  const imgs = (J.images || []).map(im => { const bv = J.bufferViews[im.bufferView], o = bin + (bv.byteOffset || 0); const [w, h] = dims(b.slice(o, o + Math.min(bv.byteLength, 65536))); return { mime: im.mimeType, kb: Math.round(bv.byteLength / 1024), w, h } });
  const maps = (J.materials || []).map(m => [m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture ? "base" : "", m.pbrMetallicRoughness && m.pbrMetallicRoughness.metallicRoughnessTexture ? "mr" : "", m.normalTexture ? "normal" : "", m.occlusionTexture ? "ao" : "", m.emissiveTexture ? "emis" : ""].filter(Boolean).join("+"));
  return { mb: +(b.length / 1048576).toFixed(1), prims, verts, tris: Math.round(tris), geoMB: +(geo / 1048576).toFixed(1), imgs, maps, skins: (J.skins || []).length, anims: (J.animations || []).length };
}
(async () => {
  const keys = Object.keys(GLB).filter(k => only[0] === "all" || only.includes(k.replace(/^f4w_/, "")));
  const rows = [];
  for (const k of keys) {
    try { const r = await fetch(GLB[k].replace(/^url:/, "")); if (!r.ok) throw new Error("HTTP " + r.status); const s = stats(Buffer.from(await r.arrayBuffer())); rows.push({ k, ...s }); console.log(k, JSON.stringify(s)) }
    catch (e) { console.log(k, "ERROR", e.message) }
  }
  const sum = f => rows.reduce((a, r) => a + f(r), 0);
  console.log("GLBSUM " + JSON.stringify({ n: rows.length, avgMB: +(sum(r => r.mb) / rows.length).toFixed(1), avgTris: Math.round(sum(r => r.tris) / rows.length), avgVerts: Math.round(sum(r => r.verts) / rows.length), avgGeoMB: +(sum(r => r.geoMB) / rows.length).toFixed(1), maxTris: Math.max(...rows.map(r => r.tris)), minTris: Math.min(...rows.map(r => r.tris)) }));
})();
