const { configured, pipeline, SLUGS, namesOf, toShow } = require('./_redis');
const { shownName } = require('./_alias');

// Rank-1 name for every game in one call (used by the hub next to each game name).
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=60');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  try {
    const r = await pipeline(SLUGS.map((s) => ['ZREVRANGE', 'lb:' + s, '0', '0', 'WITHSCORES']));
    const members = [], at = [];
    r.forEach((v, i) => { if (v && v.length) { members.push(v[0]); at.push(i); } });
    const names = members.length ? await namesOf(members) : [];
    const out = {};
    at.forEach((i, k) => { out[SLUGS[i]] = { i: shownName(names[k]), s: toShow(SLUGS[i], Number(r[i][1])) }; });
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
