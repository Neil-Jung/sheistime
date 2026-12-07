/* Leaderboard uploader: reads each game's saved best score (localStorage arcade.<slug>.best) and sends it with the
   player's initials. No game code needs to change. Silent when the server is not set up. */
(function () {
  'use strict';
  var m = location.pathname.match(/\/games\/([a-z0-9]+)\//);
  if (!m) return;
  var slug = m[1];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  var id = get('arcade.lb.id');
  if (!id) { id = ''; for (var i = 0; i < 20; i++) id += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); set('arcade.lb.id', id); }
  var failures = 0, busy = false;

  function initials() { return get('arcade.lb.initials') || ''; }
  function best() { var v = parseInt(get('arcade.' + slug + '.best'), 10); return isFinite(v) && v > 0 ? v : 0; }
  function sent() { var v = parseInt(get('arcade.lb.sent.' + slug), 10); return isFinite(v) ? v : 0; }

  function send() {
    var b = best();
    if (busy || failures >= 3 || b <= sent()) return;
    if (!initials()) { ask(); return; }
    busy = true;
    try {
      fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ id: id, slug: slug, score: b, initials: initials() }) })
        .then(function (r) { busy = false; if (r.ok) set('arcade.lb.sent.' + slug, String(b)); else failures++; })
        .catch(function () { busy = false; failures++; });
    } catch (e) { busy = false; }
  }

  // one-time, small, dismissible prompt asking for initials (shown at most 3 times in total)
  var asking = false;
  function ask() {
    if (asking || initials()) return;
    var n = parseInt(get('arcade.lb.asked'), 10) || 0;
    if (n >= 3) return;
    asking = true; set('arcade.lb.asked', String(n + 1));
    var bar = document.createElement('div');
    bar.setAttribute('style', 'position:fixed;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);z-index:99999;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(20,24,40,.96);color:#fff;font:700 14px/1.2 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.45);max-width:94vw');
    bar.innerHTML = '<span style="white-space:nowrap">\uD83C\uDFC6 \uC774\uB2C8\uC15C</span>';
    var inp = document.createElement('input');
    inp.maxLength = 3; inp.placeholder = 'ABC'; inp.autocomplete = 'off';
    inp.setAttribute('style', 'width:64px;height:36px;border-radius:10px;border:2px solid #ffd166;background:#fff;color:#111;text-align:center;font:800 18px system-ui,sans-serif;text-transform:uppercase');
    var ok = document.createElement('button'); ok.textContent = '\uC800\uC7A5';
    ok.setAttribute('style', 'height:36px;min-width:54px;border:0;border-radius:10px;background:#ffd166;color:#222;font:800 14px system-ui,sans-serif');
    var x = document.createElement('button'); x.textContent = '\u2715'; x.setAttribute('aria-label', '\uB2EB\uAE30');
    x.setAttribute('style', 'height:36px;width:36px;border:0;border-radius:10px;background:transparent;color:#bbb;font:700 16px system-ui,sans-serif');
    bar.appendChild(inp); bar.appendChild(ok); bar.appendChild(x);
    function close() { if (bar.parentNode) bar.parentNode.removeChild(bar); }
    function save() {
      var v = inp.value.trim().toUpperCase();
      if (!/^[A-Z0-9\uAC00-\uD7A3\u3131-\u314E]{1,3}$/.test(v)) { inp.style.borderColor = '#ff6b6b'; return; }
      set('arcade.lb.initials', v); close(); failures = 0; send();
    }
    ok.addEventListener('click', save); x.addEventListener('click', close);
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') save(); });
    inp.addEventListener('keyup', function (e) { e.stopPropagation(); });
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { bar.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    document.body.appendChild(bar);
    setTimeout(close, 20000);
  }

  setTimeout(send, 2500);
  setInterval(send, 5000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) send(); });
  window.addEventListener('pagehide', send);
})();
