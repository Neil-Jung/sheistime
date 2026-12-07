const { configured, pipeline, SLUGS } = require('./_redis');

// Rank-1 initials for every game in one call (used by the hub next to each game name).
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  try {
    const r = await pipeline(SLUGS.map((s) => ['ZREVRANGE', 'lb:' + s, '0', '0', 'WITHSCORES']));
    const ids = [], at = [];
    r.forEach((v, i) => { if (v && v.length) { ids.push(v[0]); at.push(i); } });
    const names = ids.length ? (await pipeline([['HMGET', 'initials'].concat(ids)]))[0] || [] : [];
    const out = {};
    at.forEach((i, k) => { out[SLUGS[i]] = { i: names[k] || '???', s: Number(r[i][1]) }; });
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
