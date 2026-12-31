/* Leaderboard: every finished run can be posted to the ranking.
   A game calls window.arcadeEnd(score) once when a run ends (score in the same unit as its saved best). */
(function () {
  'use strict';
  var m = location.pathname.match(/\/games\/([a-z0-9]+)\//);
  if (!m) return;
  var slug = m[1];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  var NAME_RE = /^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]{1,6}$/;
  var asking = false, lastScore = 0, lastAt = 0;

  function post(score, name) {
    return fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ slug: slug, score: score, name: name }) })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (d) {
          if (!r.ok) {   // 'name-blocked': the server refused this name and suggests another
            var err = new Error((d && d.error) || r.status);
            err.suggest = d && d.suggest;
            throw err;
          }
          return d;
        });
      });
  }

  // The remembered name is filled in only when the server says it may be used ("arcade.lb.ok" = name it already accepted).
  function prefill(inp) {
    var v = get('arcade.lb.name');
    if (!v) return;
    if (get('arcade.lb.ok') === v) { inp.value = v; return; }
    fetch('/api/name?name=' + encodeURIComponent(v)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      if (!d.ok) { del('arcade.lb.name'); return; }
      set('arcade.lb.ok', v);
      if (!inp.value && !inp.readOnly) { inp.value = v; if (document.activeElement === inp) inp.select(); }
    }).catch(function () { /* offline: leave the box empty */ });
  }

  function ask(score) {
    if (asking) return;
    asking = true;
    var low = window.innerHeight < 460, busy = false;   // phone held sideways: tighter box, buttons side by side
    var shade = document.createElement('div');
    shade.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:rgba(8,10,20,.72);display:flex;align-items:center;justify-content:center;overflow:auto;padding:' + (low ? 8 : 16) + 'px;font-family:system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif');
    var box = document.createElement('div');
    box.setAttribute('style', 'box-sizing:border-box;margin:auto;word-break:keep-all;line-height:1.35;width:min(' + (low ? 460 : 340) + 'px,100%);background:#1d2340;color:#fff;border:2px solid #ffd166;border-radius:18px;padding:' + (low ? '10px 14px' : '18px 16px 16px') + ';text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.5)');
    box.innerHTML = '<div style="font-size:20px;font-weight:800;margin-bottom:4px">🏆 명예의 전당에 기록을 남길까요?</div>' +
      '<div style="color:#ffd166;font-weight:800;font-size:16px;margin-bottom:8px">이번 기록 ' + score.toLocaleString('ko-KR') + '</div>' +
      '<div style="background:rgba(255,154,162,.14);border:1px solid rgba(255,154,162,.55);border-radius:10px;padding:7px 10px;margin-bottom:10px;color:#ffc9cd;font-weight:700;font-size:13px">⚠️ 욕설·음란·혐오·정치·비방·위험한 표현은 이름으로 쓸 수 없어요. 걸리면 예쁜 순우리말 이름으로 바꿔 드려요.</div>';
    var inp = document.createElement('input');
    inp.maxLength = 6; inp.placeholder = '이니셜 또는 별명 (최대 6글자)'; inp.autocomplete = 'off';
    inp.setAttribute('style', 'box-sizing:border-box;width:100%;height:46px;border-radius:12px;border:2px solid #ffd166;background:#fff;color:#111;text-align:center;font:800 18px system-ui,sans-serif');
    prefill(inp);
    var msg = document.createElement('div'); msg.setAttribute('style', 'min-height:20px;margin:' + (low ? 4 : 8) + 'px 0 6px;font-size:14px;color:#ff9aa2;font-weight:700');
    var ok = document.createElement('button'); ok.textContent = '기록 남기기';
    ok.setAttribute('style', 'width:100%;height:46px;border:0;border-radius:12px;background:#ffd166;color:#222;font:800 17px system-ui,sans-serif;margin-bottom:' + (low ? 0 : 8) + 'px');
    var no = document.createElement('button'); no.textContent = '기록 남기지 않기';
    no.setAttribute('style', 'width:100%;height:42px;border:0;border-radius:12px;background:transparent;color:#aab;font:700 15px system-ui,sans-serif');
    box.appendChild(inp); box.appendChild(msg);
    var row = document.createElement('div'); if (low) row.setAttribute('style', 'display:flex;flex-direction:row-reverse;gap:8px');
    row.appendChild(ok); row.appendChild(no); box.appendChild(row); shade.appendChild(box);
    // shown instead of the two buttons when the name is refused: take the substitute or write another
    var swap = document.createElement('div'); swap.style.display = 'none';
    var yes = document.createElement('button'); yes.setAttribute('style', ok.getAttribute('style'));
    var again = document.createElement('button'); again.textContent = '다시 쓸게요'; again.setAttribute('style', no.getAttribute('style'));
    swap.appendChild(yes); swap.appendChild(again); box.appendChild(swap);
    if (low) swap.setAttribute('style', 'display:none;flex-direction:row-reverse;gap:8px');
    var suggest = '';
    function offer(name) {
      suggest = name || '';
      row.style.display = suggest ? 'none' : (low ? 'flex' : ''); swap.style.display = suggest ? (low ? 'flex' : 'block') : 'none';
      if (suggest) yes.textContent = '‘' + suggest + '’ 이름으로 남기기';
    }
    function close() { if (shade.parentNode) shade.parentNode.removeChild(shade); asking = false; }
    function save() {
      if (busy) return;
      offer('');
      var v = inp.value.trim().toUpperCase();
      try { v = v.normalize('NFC'); } catch (e) { /* old browser */ }
      msg.style.color = '#ff9aa2';
      if (!NAME_RE.test(v)) { msg.textContent = '1~6글자(영문·숫자·한글)로 써 주세요'; return; }
      busy = true; ok.disabled = true; no.disabled = true; inp.readOnly = true; msg.style.color = '#cfd8ff'; msg.textContent = '올리는 중…';
      post(score, v).then(function (d) {
        set('arcade.lb.name', v); set('arcade.lb.ok', v);
        msg.style.color = '#8ef0a8';
        msg.textContent = !d || !d.rank ? '기록했어요!' : d.rank <= 10 ? '🎉 ' + d.rank + '위에 올랐어요!' : '기록했어요 (' + d.rank + '위, TOP 10은 아쉽게 밖이에요)';
        setTimeout(close, 1500);
      }).catch(function (e) {
        busy = false; ok.disabled = false; no.disabled = false; inp.readOnly = false;
        msg.style.color = '#ff9aa2';
        if (e && e.message === 'name-blocked') {
          if (get('arcade.lb.name') === v) { del('arcade.lb.name'); del('arcade.lb.ok'); }
          msg.textContent = e.suggest ? '이 이름은 쓸 수 없어요. 순우리말 이름으로 바꿀까요?' : '이 이름은 쓸 수 없어요. 다른 이름을 써 주세요';
          offer(e.suggest);
          if (!e.suggest) try { inp.focus(); inp.select(); } catch (x) { /* ignore */ }
        } else msg.textContent = '지금은 올릴 수 없어요. 잠시 뒤 다시 해 보세요';
      });
    }
    ok.addEventListener('click', save); no.addEventListener('click', close);
    yes.addEventListener('click', function () { if (busy || !suggest) return; inp.value = suggest; save(); });
    again.addEventListener('click', function () { offer(''); msg.textContent = ''; inp.value = ''; try { inp.focus(); } catch (x) { /* ignore */ } });
    inp.addEventListener('input', function () { if (suggest) { offer(''); msg.textContent = ''; } });
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') save(); });
    inp.addEventListener('keyup', function (e) { e.stopPropagation(); });
    ['pointerdown', 'touchstart', 'mousedown', 'click', 'pointerup', 'touchend', 'mouseup'].forEach(function (t) { shade.addEventListener(t, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(shade);
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } }, 50);
  }

  // called by the game when a run ends
  window.arcadeEnd = function (score) {
    score = Math.floor(Number(score));
    if (!isFinite(score) || score < 0) return;
    var now = Date.now();
    if (score === lastScore && now - lastAt < 1500) return;   // ignore accidental double calls
    lastScore = score; lastAt = now;
    fetch('/api/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ slug: slug }) }).catch(function () { /* offline: not counted */ });
    if (score < 1) return;
    setTimeout(function () { if (!document.hidden) ask(score); }, 700);   // let the game-over screen draw first
  };
})();
