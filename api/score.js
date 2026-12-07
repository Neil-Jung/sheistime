const { configured, pipeline, SLUGS, toStore } = require('./_redis');

const BAD = ['SEX', 'FUK', 'FUCK', 'XXX', 'SHIT', 'ㅅㅂ', 'ㅂㅅ', 'ㅈㄹ', '시발', '씨발', '병신', '지랄', '좆', '개새'];
const MAX_SCORE = 10000000;
const KEEP = 50; // entries kept per game (only the top 10 are shown)

function cleanName(v) {
  const s = String(v || '').trim().toUpperCase();
  if (!/^[A-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ]{1,6}$/.test(s)) return null;
  if (BAD.some((w) => s.includes(w))) return null;
  return s;
}

// Every finished run can be posted: one entry per post (name + score), the best KEEP entries are kept.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object') { res.status(400).json({ error: 'body' }); return; }
  const name = cleanName(b.name || b.initials);
  if (!name) { res.status(400).json({ error: 'name' }); return; }
  const slug = String(b.slug || '');
  if (!SLUGS.includes(slug)) { res.status(400).json({ error: 'slug' }); return; }
  const score = Math.floor(Number(b.score));
  if (!isFinite(score) || score < 1 || score > MAX_SCORE) { res.status(400).json({ error: 'score' }); return; }
  const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0] || 'x').trim();
  const minute = Math.floor(Date.now() / 60000);
  try {
    const [n] = await pipeline([['INCR', 'rl:' + ip + ':' + minute], ['EXPIRE', 'rl:' + ip + ':' + minute, '90']]);
    if (n > 60) { res.status(429).json({ error: 'rate' }); return; }
    const key = 'lb:' + slug;
    const member = name + '|' + Math.random().toString(36).slice(2, 9);
    const out = await pipeline([['ZADD', key, String(toStore(slug, score)), member], ['ZREMRANGEBYRANK', key, '0', String(-(KEEP + 1))], ['ZREVRANK', key, member]]);
    res.status(200).json({ ok: true, rank: out[2] == null ? null : out[2] + 1 });
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
