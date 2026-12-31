const { configured, pipeline, SLUGS } = require('./_redis');

/* How many runs each game has been played. POST {slug} adds one finished run; GET returns { slug: count }.
   Counting starts from the records already in each leaderboard (at most 50 per game), added once. */
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  try {
    const first = (await pipeline([['SET', 'plays:seeded', '1', 'NX']]))[0];
    if (first) {
      const cards = await pipeline(SLUGS.map((s) => ['ZCARD', 'lb:' + s]));
      const add = SLUGS.map((s, i) => ['HINCRBY', 'plays', s, String(cards[i] || 0)]).filter((c) => c[3] !== '0');
      if (add.length) await pipeline(add);
    }
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
      const slug = String((b && b.slug) || '');
      if (!SLUGS.includes(slug)) { res.status(400).json({ error: 'slug' }); return; }
      // a whole school can share one address, so the limit is generous
      const key = 'rlp:' + String((req.headers['x-forwarded-for'] || '').split(',')[0] || 'x').trim() + ':' + Math.floor(Date.now() / 60000);
      const [n] = await pipeline([['INCR', key], ['EXPIRE', key, '90']]);
      if (n > 600) { res.status(429).json({ error: 'rate' }); return; }
      await pipeline([['HINCRBY', 'plays', slug, '1']]);
      res.status(200).json({ ok: true });
      return;
    }
    const flat = (await pipeline([['HGETALL', 'plays']]))[0] || [];
    const out = {};
    for (let i = 0; i < flat.length; i += 2) out[flat[i]] = Number(flat[i + 1]);
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
