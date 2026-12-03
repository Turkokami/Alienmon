/* God mode button (Nov 28). Shows only when the address has ?god (for example 3d.alienmon.com/?god).
   Phones have no F keys, so one "God" button opens a small menu with what the tester keys do on a computer:
   - Battle any Alienmon: the F10 list from newmons.js (pick one to start a battle against it)
   - Travel: the F9 tester panel (jump to another world or to an area of this one)
   - Day / night: F7
   On phones the button sits in the right-hand column above the full-screen button (in short landscape screens, above B)
   and only shows while walking around, like Bag and Map. On a computer it sits in the bottom-right corner.
   Both lists get bigger rows, finger scrolling and a round close button on phones. Without ?god this file does nothing. */
(function () {
  var Q = new URLSearchParams(location.search);
  if (!Q.has('god')) return;
  var root = document.documentElement;

  var css = document.createElement('style');
  css.textContent = [
    '#gmBtn{position:fixed;z-index:12;right:calc(14px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));width:52px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;font:800 12px system-ui,sans-serif;letter-spacing:.5px;color:#ffe680;background:rgba(40,30,8,.6);border:1px solid rgba(255,210,63,.75);text-shadow:0 1px 3px #000;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '#gmBtn.dn{background:rgba(255,210,63,.45)}',
    'html.tc #gmBtn{display:none;width:46px;height:30px;font-size:11px;right:calc(8px + env(safe-area-inset-right));bottom:calc(328px + env(safe-area-inset-bottom))}',
    'html.tc.tc-free #gmBtn{display:flex}',
    '@media (orientation:landscape) and (max-height:500px){html.tc #gmBtn{bottom:calc(150px + env(safe-area-inset-bottom))}}',
    '#gmMenu{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;width:min(270px,84vw);box-sizing:border-box;background:rgba(10,16,28,.95);color:#eafff4;font:14px system-ui,sans-serif;padding:12px;border:1px solid #ffd23f;border-radius:12px;box-shadow:0 6px 24px #000a}',
    '#gmMenu b{color:#ffd23f}',
    '#gmMenu .gmI{display:block;width:100%;margin:8px 0 0;padding:11px 10px;border-radius:8px;border:1px solid #345;background:#16202e;color:#fff;font:600 15px system-ui,sans-serif;text-align:left;cursor:pointer}',
    '#gmMenu .gmI small{display:block;font-weight:400;font-size:12px;opacity:.65;margin-top:2px}',
    '.gmX{position:sticky;top:0;float:right;margin:-4px -4px 4px 8px;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#1a2a36;border:2px solid #5af0e0;color:#5af0e0;font:700 15px system-ui;cursor:pointer;z-index:1}',
    '#gmMenu .gmX{position:absolute;top:8px;right:8px;margin:0;border-color:#ffd23f;color:#ffd23f}',
    'html.tc #nmPanel,html.tc #testerPanel{top:calc(8px + env(safe-area-inset-top))!important;right:calc(8px + env(safe-area-inset-right))!important;width:min(280px,80vw)!important;min-width:0!important;box-sizing:border-box;max-height:76vh!important;overflow-y:auto!important;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
    'html.tc #nmPanel button,html.tc #testerPanel button{padding:10px 10px!important;margin:5px 0!important;font-size:15px!important}',
    'html.tc #nmPanel>span:not(.gmX),html.tc #testerPanel>span:not(.gmX){display:none}'
  ].join('\n');
  (document.head || root).appendChild(css);

  var hint = function (t) {
    var h = document.getElementById('hint'); if (!h) return;
    h.textContent = t; h.style.display = 'block';
    clearTimeout(hint.t); hint.t = setTimeout(function () { h.style.display = 'none'; }, 2200);
  };
  var fkey = function (k) {   // newmons.js listens on window for the F10 key
    var o = { key: k, code: k, bubbles: true, cancelable: true };
    window.dispatchEvent(new KeyboardEvent('keydown', o));
    window.dispatchEvent(new KeyboardEvent('keyup', o));
  };
  var drop = function (id) { var e = document.getElementById(id); if (e) { e.remove(); return true; } return false; };
  var inBattle = function () { var R = window.RPG; return !!(R && R.B); };

  var openList = function () {
    drop('testerPanel');
    if (drop('nmPanel')) return;
    if (!window.GOD_MODE) { hint('God mode is off (F8 turns it back on)'); return; }
    if (inBattle()) { hint('Finish this battle first'); return; }
    fkey('F10');
  };
  var openTravel = function () {
    drop('nmPanel');
    if (drop('testerPanel')) return;
    if (!window.GOD_MODE) { hint('God mode is off (F8 turns it back on)'); return; }
    if (window.TESTER) window.TESTER();
  };
  var dayNight = function () {
    if (!window.SETNIGHT || !window.ISNIGHT) { hint('Day and night switch is not ready yet'); return; }
    window.SETNIGHT(!window.ISNIGHT());
  };

  var closeMenu = function () { return drop('gmMenu'); };
  var openMenu = function () {
    if (closeMenu()) return;   // a second tap on the button closes the menu
    var hadList = drop('nmPanel'), hadTravel = drop('testerPanel');
    if (hadList || hadTravel) return;   // and closes an open list
    var m = document.createElement('div'); m.id = 'gmMenu';
    var items = [];
    if (window.NEWMONS) items.push(['list', 'Battle any Alienmon', 'Pick one from the list to fight it']);
    items.push(['travel', 'Travel', 'Jump to another world or an area here']);
    if (window.SETNIGHT) items.push(['night', 'Day / night', 'Switch the time of day']);
    m.innerHTML = '<span class="gmX" role="button" aria-label="Close">✕</span><b>God mode</b><div style="font-size:12px;opacity:.7;margin-top:2px">Your Alienmon take no damage</div>' +
      items.map(function (it) { return '<button class="gmI" data-g="' + it[0] + '">' + it[1] + '<small>' + it[2] + '</small></button>'; }).join('');
    m.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target.closest('.gmX')) { closeMenu(); return; }
      var b = e.target.closest('.gmI'); if (!b) return;
      closeMenu();
      var g = b.dataset.g;
      if (g === 'list') openList(); else if (g === 'travel') openTravel(); else if (g === 'night') dayNight();
    });
    document.body.appendChild(m);
  };

  // a round close button on the two lists (they only close with F10 / F9 on a computer)
  var addX = function (p) {
    if (!p || p.querySelector(':scope > .gmX')) return;
    var x = document.createElement('span'); x.className = 'gmX'; x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Close'); x.textContent = '✕';
    x.addEventListener('click', function (e) { e.stopPropagation(); p.remove(); });
    p.insertBefore(x, p.firstChild);
  };

  var build = function () {
    var b = document.createElement('div'); b.id = 'gmBtn'; b.setAttribute('role', 'button'); b.textContent = 'God';
    b.addEventListener('click', function (e) { e.stopPropagation(); openMenu(); });
    b.addEventListener('touchstart', function () { b.classList.add('dn'); }, { passive: true });
    var up = function () { b.classList.remove('dn'); };
    b.addEventListener('touchend', up, { passive: true }); b.addEventListener('touchcancel', up, { passive: true });
    document.body.appendChild(b);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) {
        var n = ms[i].addedNodes[j];
        if (n.id === 'nmPanel' || n.id === 'testerPanel') addX(n);
      }
    }).observe(document.body, { childList: true });
    // on a computer (no touch controls), hide the button while loading, in battles and in menus
    if (!window.__TOUCH) setInterval(function () {
      var l = document.getElementById('load'), R = window.RPG, L = window.LINKER;
      var hide = (l && l.style.display !== 'none' && l.getClientRects().length) || (R && (R.B || (R.PN && R.PN.open))) || (L && L.mode);
      b.style.display = hide ? 'none' : '';
      if (hide) closeMenu();
    }, 300);
    else setInterval(function () { if (!root.classList.contains('tc-free')) closeMenu(); }, 300);
  };
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
