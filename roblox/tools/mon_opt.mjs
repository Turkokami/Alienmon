// Cuts Alienmon 3D battle models to Roblox mobile budgets: <=8k triangles (meshopt simplify),
// <=512 px textures, quantization removed. Input: ./mons/*.glb (pulled from Sporeholm_3D_Game's
// assets_mons.js / assets_rpg.js base64 blobs or mon_models/). Output: Roblox_Export/mons/.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, weld, simplify, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import napi from '@napi-rs/canvas';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
const TARGET = 8000;
const dest = process.env.HOME + '/mnt/Alienmon/Roblox_Export/mons/'; fs.mkdirSync(dest, { recursive: true });
for (const f of fs.readdirSync('mons').filter((x) => x.endsWith('.glb'))) {
  const doc = await io.read('mons/' + f);
  await doc.transform(dequantize(), weld());
  const tris = () => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((a, p) => a + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
  const before = tris();
  if (before > TARGET) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TARGET / before, error: 0.01 }));
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === 'KHR_mesh_quantization') ext.dispose();
  for (const t of doc.getRoot().listTextures()) { const im = await napi.loadImage(Buffer.from(t.getImage())); const k = Math.min(1, 512 / Math.max(im.width, im.height)); if (k >= 1) continue;
    const c = napi.createCanvas(Math.round(im.width * k), Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const png = (t.getMimeType() || '').includes('png'); t.setImage(new Uint8Array(png ? c.toBuffer('image/png') : c.toBuffer('image/jpeg', 88))); }
  await doc.transform(dedup(), prune());
  await io.write(dest + f, doc);
  console.log(f, Math.round(before), '->', Math.round(tris()), 'tris', Math.round(fs.statSync(dest + f).size / 1024), 'KB');
}
