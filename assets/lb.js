/* Leaderboard: when a game ends with a new personal best, ask whether to leave it on the ranking.
   Reads the best score each game already saves (localStorage arcade.<slug>.best). No game code changes needed. */
(function () {
  'use strict';
  var m = location.pathname.match(/\/games\/([a-z0-9]+)\//);
  if (!m) return;
  var slug = m[1];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function num(k) { var v = parseInt(get(k), 10); return isFinite(v) ? v : 0; }
  var id = get('arcade.lb.id');
  if (!id) { id = ''; for (var i = 0; i < 20; i++) id += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); set('arcade.lb.id', id); }

  function best() { return num('arcade.' + slug + '.best'); }
  function threshold() { return Math.max(num('arcade.lb.sent.' + slug), num('arcade.lb.skip.' + slug), num('arcade.lb.ok.' + slug)); }
  var NAME_RE = /^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]{1,6}$/;

  var seen = best(), changedAt = 0, changed = false, lastInput = 0, asking = false;
  ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (t) { addEventListener(t, function () { lastInput = Date.now(); }, true); });

  function post(score, name) {
    return fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ id: id, slug: slug, score: score, initials: name }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  function ask(score) {
    asking = true;
    var shade = document.createElement('div');
    shade.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:rgba(8,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif');
    var box = document.createElement('div');
    box.setAttribute('style', 'width:min(340px,100%);background:#1d2340;color:#fff;border:2px solid #ffd166;border-radius:18px;padding:18px 16px 16px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.5)');
    box.innerHTML = '<div style="font-size:22px;font-weight:800;margin-bottom:4px">🏆 랭킹에 기록을 남길까요?</div>' +
      '<div style="color:#ffd166;font-weight:800;font-size:15px;margin-bottom:12px">새 최고 기록 ' + score.toLocaleString('ko-KR') + '</div>';
    var inp = document.createElement('input');
    inp.maxLength = 6; inp.placeholder = '이니셜 또는 별명 (최대 6글자)'; inp.autocomplete = 'off'; inp.value = get('arcade.lb.initials') || '';
    inp.setAttribute('style', 'width:100%;height:46px;border-radius:12px;border:2px solid #ffd166;background:#fff;color:#111;text-align:center;font:800 20px system-ui,sans-serif');
    var msg = document.createElement('div'); msg.setAttribute('style', 'min-height:20px;margin:8px 0 6px;font-size:14px;color:#ff9aa2;font-weight:700');
    var ok = document.createElement('button'); ok.textContent = '기록 남기기';
    ok.setAttribute('style', 'width:100%;height:46px;border:0;border-radius:12px;background:#ffd166;color:#222;font:800 17px system-ui,sans-serif;margin-bottom:8px');
    var no = document.createElement('button'); no.textContent = '기록 남기지 않기';
    no.setAttribute('style', 'width:100%;height:42px;border:0;border-radius:12px;background:transparent;color:#aab;font:700 15px system-ui,sans-serif');
    box.appendChild(inp); box.appendChild(msg); box.appendChild(ok); box.appendChild(no); shade.appendChild(box);
    function close() { if (shade.parentNode) shade.parentNode.removeChild(shade); asking = false; }
    function skip() { set('arcade.lb.skip.' + slug, String(score)); close(); }
    function save() {
      var v = inp.value.trim().toUpperCase();
      if (!NAME_RE.test(v)) { msg.textContent = '1~6글자(영문·숫자·한글)로 써 주세요'; return; }
      set('arcade.lb.initials', v); set('arcade.lb.ok.' + slug, String(score));
      ok.disabled = true; msg.style.color = '#cfd8ff'; msg.textContent = '올리는 중…';
      post(score, v).then(function (d) {
        set('arcade.lb.sent.' + slug, String(score));
        msg.style.color = '#8ef0a8'; msg.textContent = d && d.rank ? '🎉 ' + d.rank + '위에 올랐어요!' : '기록했어요!';
        setTimeout(close, 1400);
      }).catch(function () {
        msg.style.color = '#ff9aa2'; msg.textContent = '지금은 올릴 수 없어요. 랭킹 페이지에 들어가면 다시 시도해요';
        ok.disabled = false; setTimeout(close, 2600);
      });
    }
    ok.addEventListener('click', save); no.addEventListener('click', skip);
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') save(); });
    inp.addEventListener('keyup', function (e) { e.stopPropagation(); });
    ['pointerdown', 'touchstart', 'mousedown', 'click', 'pointerup', 'touchend', 'mouseup'].forEach(function (t) { shade.addEventListener(t, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(shade);
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } }, 50);
  }

  setInterval(function () {
    var cur = best(), now = Date.now();
    if (cur !== seen) { seen = cur; changedAt = now; if (cur > 0) changed = true; }
    if (asking || !changed || document.hidden) return;
    // game just ended with a new best: the saved value has settled and the player stopped tapping
    if (cur > threshold() && now - changedAt > 1500 && now - lastInput > 900) { changed = false; ask(cur); }
  }, 500);
})();
