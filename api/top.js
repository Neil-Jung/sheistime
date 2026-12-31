const { configured, pipeline, SLUGS, namesOf, toShow } = require('./_redis');
const { visible } = require('./_visible');

// Rank-1 name for every game in one call (used by the hub next to each game name).
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  try {
    const r = await pipeline(SLUGS.map((s) => ['ZREVRANGE', 'lb:' + s, '0', '49', 'WITHSCORES']));
    const names = await namesOf([].concat(...r.map((v) => (v || []).filter((x, k) => k % 2 === 0))));
    const out = {};
    let at = 0;
    r.forEach((v, i) => {
      const n = (v || []).length / 2;
      const k = names.slice(at, at + n).findIndex(visible);
      if (k >= 0) out[SLUGS[i]] = { i: names[at + k], s: toShow(SLUGS[i], Number(v[k * 2 + 1])) };
      at += n;
    });
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
