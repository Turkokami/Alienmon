#!/usr/bin/env node
// Makes compressed-texture copies of the 3D game's models on Cloudflare R2 (bucket alienmon-assets, folder ktx2/).
//
// Run by .github/workflows/r2-ktx2.yml. Reads every model listed in sporeholm3d/assets.js, newmons.js and rigged.js
// (the m/ files in this repo and the models already on R2), and for each one that R2 does not already have a copy of:
//   - re-encodes its pictures as KTX2 / Basis Universal (ETC1S for colour and roughness maps, UASTC for normal maps),
//     with mipmaps, at most 2048 pixels wide,
//   - uploads the copy to ktx2/<same path, with a short id of the source in the name>,
//   - checks it downloads from R2 with the right size and a CORS header for the game.
// Last it writes ktx2/index.json, the list the game reads. Only checked copies go in the list, so anything that failed
// just keeps loading its original file. The originals (in this repo, on Vercel and on R2) are never changed or deleted.
//
// The game uses these copies on Medium, Low and phones; High keeps the originals. Compressed pictures stay compressed
// on the graphics card, about a sixth to an eighth of the memory, which is what lets phones hold a whole world.
//
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID (for wrangler) and the npm packages the workflow installs.
// Usage: node tools/r2/ktx2.mjs            convert and upload what is missing
//        node tools/r2/ktx2.mjs --dry      list what would be converted
//        node tools/r2/ktx2.mjs --one IN OUT   convert one file (used by the script itself, one process per model)
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn, execFile } from 'child_process';

const R2 = 'https://pub-063f2fb795ac41dc9415351f92dfbbcc.r2.dev/';
const SOURCES = ['sporeholm3d/assets.js', 'sporeholm3d/newmons.js', 'sporeholm3d/rigged.js'];
const BUCKET = process.env.R2_BUCKET || 'alienmon-assets';
const MAX = 2048;
const ORIGIN = 'https://3d.alienmon.com';
const CACHE_MODEL = 'public, max-age=31536000, immutable';
const CACHE_LIST = 'public, max-age=300';
const SUMMARY = process.env.GITHUB_STEP_SUMMARY;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- one model (child process) ----------
async function convertOne(src, dst) {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS, KHRTextureBasisu } = await import('@gltf-transform/extensions');
  const { encodeToKTX2 } = await import('ktx2-encoder');
  const sharp = (await import('sharp')).default;
  const SRGB = new Set(['baseColorTexture', 'emissiveTexture', 'sheenColorTexture', 'specularColorTexture', 'diffuseTexture']);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(src);
  const rep = [];
  for (const tex of doc.getRoot().listTextures()) {
    const mime = tex.getMimeType();
    if (!/image\/(png|jpeg|webp)/.test(mime)) { rep.push('kept ' + mime); continue; }
    const slots = [...new Set(tex.getGraph().listParentEdges(tex).map(e => e.getName()))];
    const srgb = slots.some(s => SRGB.has(s));
    const normal = slots.includes('normalTexture');
    let img = sharp(tex.getImage());
    const meta = await img.metadata();
    let w = meta.width, h = meta.height;
    if (Math.max(w, h) > MAX) { const k = MAX / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); img = img.resize(w, h, { kernel: 'lanczos3' }); }
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const raw = new Uint8Array(data);
    const out = await encodeToKTX2(new Uint8Array(1), {
      isUASTC: normal, generateMipmap: true, isKTX2File: true,
      isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb, isNormalMap: normal,
      needSupercompression: normal, enableRDO: false,
      qualityLevel: 200, compressionLevel: 2,
      imageDecoder: async () => ({ data: raw, width: info.width, height: info.height }),
    });
    tex.setImage(out); tex.setMimeType('image/ktx2');
    rep.push(`${slots.join('+')} ${meta.width}->${info.width} ${normal ? 'UASTC' : 'ETC1S'}`);
  }
  const changed = rep.some(r => /ETC1S|UASTC/.test(r));
  if (changed) {
    doc.createExtension(KHRTextureBasisu).setRequired(true);
    await io.write(dst, doc);
  }
  return { changed, out: changed ? fs.statSync(dst).size : 0, rep };
}

if (process.argv[2] === '--one') {
  try {
    const r = await convertOne(process.argv[3], process.argv[4]);
    console.log('KX_RESULT ' + JSON.stringify(r));
  } catch (e) {
    console.log('KX_RESULT ' + JSON.stringify({ error: String(e && e.message || e).slice(0, 300) }));
  }
  process.exit(0);
}

// ---------- main ----------
const DRY = process.argv.includes('--dry');

function listModels() {
  const keys = new Map();   // key -> where to read the original
  for (const f of SOURCES) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/url:([^"'`\s\\)<>]+?\.glb)/g)) {
      const u = m[1];
      if (u.startsWith(R2)) keys.set(u.slice(R2.length), { url: u });
      else if (/^(\.\/)?m\//.test(u)) { const k = u.replace(/^\.\//, ''); keys.set(k, { file: 'sporeholm3d/' + k }); }
    }
  }
  return keys;
}

async function head(url, origin) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { method: 'HEAD', headers: origin ? { Origin: origin } : {}, signal: AbortSignal.timeout(60000) });
      return { status: r.status, size: +(r.headers.get('content-length') || -1), etag: (r.headers.get('etag') || '').replace(/"/g, ''), cors: !!r.headers.get('access-control-allow-origin') };
    } catch (e) { await sleep(3000 * (i + 1)); }
  }
  return { status: 0, size: -1, etag: '', cors: false };
}

function wrangler(args) {
  return new Promise((res, rej) => execFile('wrangler', args, { maxBuffer: 1 << 24 }, (err, so, se) => err ? rej(new Error(((so || '') + (se || '')).slice(-600))) : res(so)));
}

async function put(key, file, type, cache) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { await wrangler(['r2', 'object', 'put', `${BUCKET}/${key}`, '--file', file, '--remote', '--cache-control', cache, '--content-type', type]); return; }
    catch (e) { last = e; await sleep(5000 * (i + 1)); }
  }
  throw last;
}

async function check(url, size) {
  let h;
  for (let i = 0; i < 6; i++) {
    h = await head(url, ORIGIN);
    if (h.status === 200 && h.size === size && h.cors) return null;
    await sleep(8000);
  }
  return `R2 answered ${h.status}, ${h.size} bytes (want ${size}), CORS header ${h.cors ? 'present' : 'missing'}`;
}

function runOne(src, dst) {
  return new Promise(res => {
    const p = spawn(process.execPath, ['--max-old-space-size=3072', path.resolve(new URL(import.meta.url).pathname), '--one', src, dst], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => { out += d; if (out.length > 1e6) out = out.slice(-2e5); });
    p.stderr.on('data', () => {});
    const t = setTimeout(() => p.kill('SIGKILL'), 15 * 60 * 1000);
    p.on('close', () => {
      clearTimeout(t);
      const line = out.split('\n').reverse().find(l => l.startsWith('KX_RESULT '));
      res(line ? JSON.parse(line.slice(10)) : { error: 'converter stopped without a result' });
    });
  });
}

async function sourceId(src, k) {
  if (src.file) {
    if (!fs.existsSync(src.file)) return { error: 'file is not in the repo' };
    const b = fs.readFileSync(src.file);
    return { id: 'sha256:' + crypto.createHash('sha256').update(b).digest('hex').slice(0, 16), size: b.length };
  }
  const h = await head(src.url);
  if (h.status !== 200) return { error: `R2 answered ${h.status}` };
  return { id: `etag:${h.etag}:${h.size}`, size: h.size };
}

async function download(url, dest) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(600000) });
      if (!r.ok) throw new Error('status ' + r.status);
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      return;
    } catch (e) { if (i === 2) throw e; await sleep(4000 * (i + 1)); }
  }
}

async function main() {
  const models = listModels();
  console.log(`${models.size} models listed in the game`);
  let man = {};
  const r = await fetch(R2 + 'ktx2/index.json', { cache: 'no-store', signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (r && r.ok) { try { man = (await r.json()).files || {}; } catch (e) {} }
  console.log(`${Object.keys(man).length} already in ktx2/index.json`);

  const todo = [];
  const keep = {};
  for (const [k, src] of models) {
    const s = await sourceId(src, k);
    if (s.error) { console.log(`skip ${k}: ${s.error}`); continue; }
    if (man[k] && man[k].id === s.id) { keep[k] = man[k]; continue; }
    todo.push({ k, src, ...s });
  }
  console.log(`${Object.keys(keep).length} up to date, ${todo.length} to convert`);
  if (DRY) { for (const t of todo) console.log('  ' + t.k); return; }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kx-'));
  const files = { ...keep };
  const failed = [];
  let done = 0, inBytes = 0, outBytes = 0, sinceSave = 0;
  const saveList = async () => {
    const f = path.join(tmp, 'index.json');
    fs.writeFileSync(f, JSON.stringify({ v: 1, made: new Date().toISOString(), files }));
    await put('ktx2/index.json', f, 'application/json', CACHE_LIST);
  };

  const work = async t => {
    const tag = crypto.createHash('sha256').update(t.id).digest('hex').slice(0, 8);
    const src = path.join(tmp, tag + '-in.glb'), dst = path.join(tmp, tag + '-out.glb');
    try {
      if (t.src.file) fs.copyFileSync(t.src.file, src); else await download(t.src.url, src);
      const r = await runOne(src, dst);
      if (r.error) { if (!/stopped without/.test(r.error)) files[t.k] = { id: t.id, skip: r.error }; failed.push(`${t.k}: ${r.error}`); return; }
      if (!r.changed) { files[t.k] = { id: t.id, skip: 'no pictures to compress' }; return; }
      const p = t.k.replace(/\.glb$/, `.k${tag}.glb`);
      await put('ktx2/' + p, dst, 'model/gltf-binary', CACHE_MODEL);
      const bad = await check(R2 + 'ktx2/' + p, r.out);
      if (bad) { failed.push(`${t.k}: ${bad}`); return; }
      files[t.k] = { id: t.id, p, in: t.size, out: r.out };
      inBytes += t.size; outBytes += r.out;
    } catch (e) {
      failed.push(`${t.k}: ${String(e.message || e).slice(0, 200)}`);
    } finally {
      for (const f of [src, dst]) fs.rmSync(f, { force: true });
      done++; sinceSave++;
      console.log(`[${done}/${todo.length}] ${t.k}${files[t.k] && files[t.k].p ? ' ok' : files[t.k] && files[t.k].skip ? ' (' + files[t.k].skip + ')' : ' FAILED'}`);
      if (sinceSave >= 40) { sinceSave = 0; await saveList().catch(e => console.log('could not save the list yet: ' + e.message)); }
    }
  };

  const N = Math.max(1, Math.min(os.cpus().length, 6));
  let next = 0;
  await Promise.all(Array.from({ length: N }, async () => { while (next < todo.length) await work(todo[next++]); }));

  // Drop list entries for models the game no longer lists, then write the final list and check it.
  for (const k of Object.keys(files)) if (!models.has(k)) delete files[k];
  await saveList();
  const lf = fs.statSync(path.join(tmp, 'index.json')).size;
  const bad = await check(R2 + 'ktx2/index.json', lf);
  if (bad) failed.push('ktx2/index.json: ' + bad);

  const n = Object.values(files).filter(f => f.p).length;
  const lines = [
    '## Compressed game art on R2',
    `${n} of ${models.size} models have a compressed copy (${todo.length} tried this run, ${failed.length} failed).`,
    `This run: ${(inBytes / 1e6).toFixed(0)} MB of originals became ${(outBytes / 1e6).toFixed(0)} MB.`,
    ...(failed.length ? ['', 'Failed (the game keeps using the original for these):', ...failed.map(f => '- ' + f)] : []),
  ];
  console.log(lines.join('\n'));
  if (SUMMARY) fs.appendFileSync(SUMMARY, lines.join('\n') + '\n');
  console.log('KTX2_REPORT ' + JSON.stringify({ models: models.size, compressed: n, converted: todo.length, failed }));
  fs.rmSync(tmp, { recursive: true, force: true });
  if (failed.length) process.exitCode = 1;
}

await main();
