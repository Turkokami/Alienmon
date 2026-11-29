/* Alienmon 3D: Sporeholm lead-in (README item 111).
   The Sporeholm opening used to start on Kit's "They had cages, Rook" with nothing before it. This plays a short,
   cut-down story reel from Book 1 while Sporeholm loads: Hank gives launch clearance on Ferrox, the Dandelion takes
   off, Pell's Helix shuttle grabs it with a tractor beam (with a row of empty cages inside), and it slips free and
   drops toward Sporeholm. Then the game's own opening cutscene picks up at the landing.
   It only plays while the Sporeholm story is still on its first step ("intro"). Tap the caption for the next line,
   Skip to end it. game.js waits for it (window.__REEL.on()) before starting the opening cutscene.
   Pictures: Book 1 panels in art/gn/ and the game's stills in art/cs/. Voices: the game's own voice files through
   window.VPLAY (so lines matched to the audiobook play the book's audio). Two lines have no recording yet and show
   as text only. Add ?noleadin (or ?nocomic) to the address to turn it off. */
(function () {
  "use strict";
  if (/[?&#](noleadin|nocomic)/.test(location.search + location.hash)) return;

  const STEPS = [
    { p: "art/cs/cs_title_ch10.jpg", t: "", ms: 2600 },
    { p: "art/gn/E10_P13.webp", who: "Hank", t: "You've got launch clearance. Go see the stars.", v: "v3d_fer_0170_hank.mp3" },
    { p: "art/gn/E10_P07.webp", who: "Kit", pt: "pt_kit_alt", t: "ROOK! Dad says the launch window closes in five minutes! If we're going, we have to go NOW!", v: "v3d_fer_0171_kit.mp3" },
    { p: "art/gn/E10_P06.webp", who: "Hank", t: "Go see the stars, kiddo. Fix everything that breaks. And come home and tell me about it.", v: "v3d_fer_0088_hank.mp3" },
    { p: "art/gn/E10_P06.webp", who: "Hank", t: "I'll keep the light on.", v: "v3d_fer_0089_hank.mp3" },
    { p: "art/gn/E10_P04.webp", t: "Launch clearance granted. Next stop: Sporeholm!", v: "v3d_fer_0094_narrator.mp3" },
    { p: "art/cs/cut_14.jpg", t: "High above Ferrox, a white Helix shuttle swings in front of them, and a tractor beam locks onto the Dandelion. Inside the shuttle sits a row of empty cages." },
    { p: "art/cs/cut_14.jpg", who: "Pell", pt: "pt_pell", t: "Hello again, Rook. Cut your engines, and nobody gets hurt." },
    { p: "art/cs/cut_14.jpg", t: "The Dandelion, Nana Wren's old cream-colored ship, slips out of Pell's tractor beam and down through the mist.", v: "v_intro_02.mp3" },
  ];
  const SILENT = "data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";

  const wantReel = () => {
    if (window.WORLD !== "sporeholm") return false;
    try {
      const s = JSON.parse(localStorage.getItem("sporeholm_rpg") || "null");
      return !s || !s.story || !s.story.step || s.story.step === "intro";
    } catch (e) { return true; }
  };

  let on = false;
  window.__REEL = { on: () => on };

  const css = document.createElement("style");
  css.textContent = `
#gnReel{position:fixed;inset:0;z-index:70;background:#05070b;overflow:hidden;opacity:0;transition:opacity .5s;touch-action:manipulation;-webkit-user-select:none;user-select:none;font-family:system-ui,Segoe UI,sans-serif}
#gnReel.on{opacity:1}
#gnReel .rp{position:absolute;inset:0;opacity:0;transition:opacity .7s}
#gnReel .rp.in{opacity:1}
#gnReel .rb{position:absolute;inset:-6%;background:center/cover no-repeat;filter:blur(26px) brightness(.42) saturate(1.15)}
#gnReel .rw{position:absolute;top:calc(max(12px,env(safe-area-inset-top)) + 40px);left:max(12px,3%);right:max(12px,3%);bottom:calc(var(--capH,110px) + 22px)}
#gnReel .rw img{display:block;width:100%;height:100%;object-fit:contain;animation:rlZ 9s ease-in-out both}
#gnReel .rc{position:absolute;z-index:2;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));width:min(860px,calc(100% - 24px));box-sizing:border-box;display:flex;align-items:center;gap:12px;background:rgba(10,18,28,.93);border:2px solid #c8f06a;border-radius:14px;padding:12px 16px;color:#f2fff6;font-size:17px;line-height:1.35;cursor:pointer;min-height:64px}
#gnReel .rc.empty{visibility:hidden}
#gnReel .rc .pt{width:64px;height:64px;flex:none;background:center bottom/contain no-repeat;display:none}
#gnReel .rc .who{font-weight:800;color:#c8f06a;font-size:15px;letter-spacing:.5px;margin-bottom:3px}
#gnReel .rc .nx{position:absolute;right:10px;bottom:4px;font-size:11px;opacity:.55}
#gnReel .rs{position:absolute;z-index:3;top:max(12px,env(safe-area-inset-top));right:12px;padding:7px 14px;border-radius:20px;border:1px solid #c8f06a88;background:rgba(10,18,28,.75);color:#eafff4;font-size:14px;cursor:pointer}
#gnReel .rl{position:absolute;z-index:3;top:calc(max(12px,env(safe-area-inset-top)) + 8px);left:14px;right:110px;font-size:12px;color:#eafff4;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gnReel .go{position:absolute;z-index:4;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,7,11,.55)}
#gnReel .go b{padding:16px 26px;border-radius:30px;border:2px solid #c8f06a;background:rgba(10,18,28,.9);color:#f2fff6;font-size:19px;cursor:pointer}
@media (max-width:520px){#gnReel .rc{font-size:15px;padding:10px 12px;gap:10px}#gnReel .rc .pt{width:52px;height:52px}}
@keyframes rlZ{from{transform:scale(1)}to{transform:scale(1.035)}}
@media (prefers-reduced-motion:reduce){#gnReel .rw img{animation:none}}`;

  let root, cap, ptEl, whoEl, txtEl, loadEl, curPic = null, curSrc = "", idx = -1, timer = 0, voice = null, advance = null, loadTick = 0;

  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };

  const showPic = (src) => {
    if (src === curSrc) return;
    curSrc = src;
    const p = el("div", "rp", root);
    const b = el("div", "rb", p); b.style.backgroundImage = "url(" + src + ")";
    const w = el("div", "rw", p);
    const im = el("img", "", w); im.alt = ""; im.decoding = "async"; im.src = src;
    root.insertBefore(p, cap);
    requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("in")));
    const old = curPic; curPic = p;
    if (old) setTimeout(() => old.remove(), 800);
  };

  const sizeCap = () => { if (root && cap) root.style.setProperty("--capH", (cap.classList.contains("empty") ? 0 : cap.offsetHeight) + "px"); };

  const setCap = (s) => {
    if (!s.t) { cap.classList.add("empty"); sizeCap(); return; }
    cap.classList.remove("empty");
    whoEl.textContent = s.who || "";
    whoEl.style.display = s.who ? "" : "none";
    txtEl.textContent = s.t;
    if (s.pt) { ptEl.style.backgroundImage = "url(art/cs/" + s.pt + ".webp)"; ptEl.style.display = "block"; }
    else ptEl.style.display = "none";
    sizeCap();
  };

  const stopVoice = () => { if (voice) { try { voice.pause(); } catch (e) {} voice = null; } };

  const play = (i) => {
    clearTimeout(timer);
    if (!on) return;
    if (i >= STEPS.length) { finish(); return; }
    idx = i;
    const s = STEPS[i];
    showPic(s.p);
    setCap(s);
    stopVoice();
    let done = false;
    const next = () => { if (done || idx !== i) return; done = true; clearTimeout(timer); timer = setTimeout(() => play(i + 1), 650); };
    advance = next;
    const words = s.t ? s.t.split(/\s+/).length : 0;
    const est = s.ms || 1800 + words * 400;
    if (s.v && typeof window.VPLAY === "function") {
      try {
        const a = window.VPLAY(s.v);
        voice = a;
        if (a && a.addEventListener) {
          a.addEventListener("ended", next, { once: true });
          a.addEventListener("durationchange", () => {
            if (!done && isFinite(a.duration) && a.duration > 0) { clearTimeout(timer); timer = setTimeout(next, a.duration * 1000 + 1500); }
          });
        }
      } catch (e) {}
      timer = setTimeout(next, est + 1500);
    } else timer = setTimeout(next, est);
    const nx = STEPS[i + 1]; if (nx) { const im = new Image(); im.src = nx.p; }
  };

  const finish = () => {
    if (!on) return;
    on = false;
    clearTimeout(timer); clearInterval(loadTick);
    stopVoice();
    if (root) { root.classList.remove("on"); const r = root; setTimeout(() => r.remove(), 600); }
  };

  const loadText = () => {
    const L = document.getElementById("load");
    if (!loadEl) return;
    if (!L || L.style.display === "none") loadEl.textContent = "Sporeholm is ready";
    else loadEl.textContent = (L.textContent || "").trim();
  };

  const start = () => {
    if (!wantReel()) return;
    on = true;
    document.head.appendChild(css);
    root = el("div", "", document.body); root.id = "gnReel";
    loadEl = el("div", "rl", root);
    const skip = el("div", "rs", root); skip.textContent = "Skip ▸▸";
    skip.addEventListener("click", (e) => { e.stopPropagation(); finish(); });
    cap = el("div", "rc empty", root);
    ptEl = el("div", "pt", cap);
    const body = el("div", "", cap);
    whoEl = el("div", "who", body);
    txtEl = el("div", "", body);
    el("div", "nx", cap).textContent = "tap ▸";
    cap.addEventListener("click", () => { if (advance) advance(); });
    window.addEventListener("resize", sizeCap);
    STEPS.forEach((s) => { if (s.pt) { const im = new Image(); im.src = "art/cs/" + s.pt + ".webp"; } });
    loadText(); loadTick = setInterval(loadText, 400);
    showPic(STEPS[0].p);
    requestAnimationFrame(() => root.classList.add("on"));
    /* Phones and Safari block sound until the page has been tapped. Check with a silent clip; if it's blocked,
       show one Start button so the voices can play. */
    const go = () => play(0);
    let probe;
    try { probe = new Audio(SILENT); probe.volume = 0; } catch (e) {}
    const pr = probe && probe.play && probe.play();
    if (pr && pr.then) {
      pr.then(go, () => {
        const g = el("div", "go", root);
        const b = el("b", "", g); b.textContent = "▶  Start the story";
        g.addEventListener("click", () => { g.remove(); go(); }, { once: true });
      });
    } else go();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
