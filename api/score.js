const { configured, pipeline, SLUGS, namesOf, toStore } = require('./_redis');
const { checkName } = require('./_names');
const { visible } = require('./_visible');

const MAX_SCORE = 10000000;
const KEEP = 50; // entries kept per game (only the top 10 are shown)

// Every finished run can be posted: one entry per post (name + score), the best KEEP entries are kept.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object') { res.status(400).json({ error: 'body' }); return; }
  const who = checkName(b.name || b.initials);
  if (!who.ok) { res.status(400).json({ error: who.reason === 'blocked' ? 'name-blocked' : 'name' }); return; }
  const name = who.name;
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
    const out = await pipeline([['ZADD', key, String(toStore(slug, score)), member], ['ZREMRANGEBYRANK', key, '0', String(-(KEEP + 1))], ['ZREVRANGE', key, '0', String(KEEP - 1)]]);
    const list = out[2] || [], names = await namesOf(list);
    const at = list.filter((m, i) => visible(names[i])).indexOf(member);
    res.status(200).json({ ok: true, rank: at < 0 ? null : at + 1 });
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
