// Sporeholm load probe: opens the 3D game, logs every download (bytes over the wire, cache headers, timing)
// until the loading screen goes and for a while after, then a second visit to see what the browser cache keeps.
// usage: node sporeload.mjs <pageUrl> <outJson> <phone|desk> [afterSeconds] [blockOutside=0|1]
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const [pageUrl, out, mode = 'phone', afterS = '60', blockOutside = '0'] = process.argv.slice(2);
const origin = new URL(pageUrl).origin;
// On GitHub's runners use their own Chrome (CHROME=/usr/bin/google-chrome); elsewhere the small Lambda build.
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let launch;
if (process.env.CHROME) launch = { executablePath: process.env.CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', ...GL] };
else { const chromium = (await import('@sparticuz/chromium')).default; launch = { executablePath: await chromium.executablePath(), args: [...chromium.args, ...GL] }; }
const browser = await puppeteer.launch({ ...launch, headless: true, protocolTimeout: 900000 });

async function visit(page, label) {
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  const t0 = Date.now();
  const R = new Map();
  let startedAt = null;
  cdp.on('Network.requestWillBeSent', e => {
    if (!R.has(e.requestId)) R.set(e.requestId, { url: e.request.url, t: (Date.now() - t0) / 1000, phase: startedAt ? 'after' : 'before' });
  });
  cdp.on('Network.responseReceived', e => {
    const r = R.get(e.requestId); if (!r) return;
    const h = e.response.headers || {}; const g = k => h[k] || h[k.toLowerCase()] || h[Object.keys(h).find(x => x.toLowerCase() === k) || ''];
    r.status = e.response.status; r.fromCache = !!(e.response.fromDiskCache || e.response.fromMemoryCache);
    r.cc = g('cache-control'); r.ce = g('content-encoding'); r.len = g('content-length'); r.cf = g('cf-cache-status'); r.xv = g('x-vercel-cache');
  });
  cdp.on('Network.dataReceived', e => { const r = R.get(e.requestId); if (r) r.dec = (r.dec || 0) + e.dataLength; });
  cdp.on('Network.loadingFinished', e => { const r = R.get(e.requestId); if (r) { r.wire = e.encodedDataLength; r.done = (Date.now() - t0) / 1000; } });
  cdp.on('Network.loadingFailed', e => { const r = R.get(e.requestId); if (r) { r.failed = e.errorText; r.wire = 0; } });
  if (blockOutside === '1') {
    await page.setRequestInterception(true);
    page.removeAllListeners('request');
    page.on('request', r => { const u = r.url(); if (/^https?:/.test(u) && !u.startsWith(origin)) r.respond({ status: 404, body: '' }); else r.continue(); });
  }
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 900000 });
  const deadline = Date.now() + 1200000;
  let lastTxt = '', texts = [];
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => { const l = document.getElementById('load'); return { shown: !!l && getComputedStyle(l).display !== 'none', txt: l ? l.textContent : '' }; }).catch(() => null);
    if (st && st.txt !== lastTxt) { lastTxt = st.txt; texts.push([(Date.now() - t0) / 1000, st.txt]); }
    if (st && !st.shown) { startedAt = (Date.now() - t0) / 1000; break; }
    await new Promise(r => setTimeout(r, 500));
  }
  await new Promise(r => setTimeout(r, Number(afterS) * 1000));
  const info = await page.evaluate(() => ({ heap: performance.memory ? performance.memory.usedJSHeapSize : null, world: window.WORLD, phone: !!window.__PHONE, touch: !!window.__TOUCH, kx: window.__KX ? { used: window.__KX.used, bad: window.__KX.bad } : null, q: (window.GAME && window.GAME.STAT && window.GAME.STAT.q) || null })).catch(e => ({ err: String(e) }));
  const list = [...R.values()];
  const sum = (ph, f = 'wire') => list.filter(x => (!ph || x.phase === ph) && x[f] > 0).reduce((a, x) => a + x[f], 0);
  const res = { label, startedAt, lastTxt, texts, info, errs, wireBefore: sum('before'), wireAfter: sum('after'), decBefore: sum('before', 'dec'), decAfter: sum('after', 'dec'), n: list.length, list };
  console.log(`${label}: started ${startedAt}s, wire before start ${(res.wireBefore / 1e6).toFixed(1)} MB, after ${(res.wireAfter / 1e6).toFixed(1)} MB, requests ${list.length}, errors ${errs.length}, ${JSON.stringify(info)}`);
  await cdp.detach().catch(() => {});
  return res;
}

const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
if (mode === 'phone') {
  await page.emulate({ viewport: { width: 412, height: 860, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
} else {
  await page.setViewport({ width: 1280, height: 720 });
}
const first = await visit(page, mode + ' first visit');
let second = null;
if (process.env.SECOND !== '0') {
  const p2 = await ctx.newPage();
  if (mode === 'phone') await p2.emulate({ viewport: { width: 412, height: 860, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  await page.close();
  second = await visit(p2, mode + ' second visit');
}
fs.writeFileSync(out, JSON.stringify({ pageUrl, mode, first, second }, null, 1));
await browser.close();
