const { checkName } = require('./_names');

// A name the filter blocks is swapped for a pretty pure-Korean one, so the record itself still counts.
// The same typed name always gets the same substitute. The store keeps the original; only what is shown changes.
const FRONT = ['포근', '반짝', '산들', '도담', '푸른', '고운', '맑은', '아침', '하늘', '초록', '하얀', '노란', '작은', '밝은', '여름', '겨울'];
const BACK = ['윤슬', '별빛', '달빛', '햇살', '바람', '꽃잎', '구름', '이슬', '새싹', '너울', '나래', '가람', '봄비', '들꽃', '물결', '나비'];

const memo = new Map();
function shownName(name) {
  let v = memo.get(name);
  if (v !== undefined) return v;
  if (checkName(name).reason !== 'blocked') v = name;
  else {
    let h = 2166136262;
    for (const ch of String(name).normalize('NFC').toUpperCase()) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
    const n = h % (FRONT.length * BACK.length);
    v = FRONT[Math.floor(n / BACK.length)] + BACK[n % BACK.length];
  }
  if (memo.size > 5000) memo.clear();
  memo.set(name, v);
  return v;
}

module.exports = { shownName, FRONT, BACK };
