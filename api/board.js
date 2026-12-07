const { configured, pipeline, SLUGS } = require('./_redis');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  const q = req.query || {};
  const slug = String(q.slug || '');
  if (!SLUGS.includes(slug)) { res.status(400).json({ error: 'slug' }); return; }
  const id = /^[a-z0-9]{8,32}$/.test(String(q.id || '')) ? String(q.id) : '';
  const key = 'lb:' + slug;
  try {
    const cmds = [['ZREVRANGE', key, '0', '19', 'WITHSCORES'], ['ZCARD', key]];
    if (id) { cmds.push(['ZREVRANK', key, id], ['ZSCORE', key, id]); }
    const r = await pipeline(cmds);
    const flat = r[0] || [];
    const ids = [], scores = [];
    for (let i = 0; i < flat.length; i += 2) { ids.push(flat[i]); scores.push(Number(flat[i + 1])); }
    let names = [];
    if (ids.length) names = (await pipeline([['HMGET', 'initials'].concat(ids)]))[0] || [];
    const top = ids.map((x, i) => ({ rank: i + 1, initials: names[i] || '???', score: scores[i], me: x === id }));
    const me = id && r[2] != null ? { rank: r[2] + 1, score: Number(r[3]) } : null;
    res.status(200).json({ top, total: r[1] || 0, me });
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
