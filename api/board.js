const { configured, pipeline, SLUGS, namesOf, toShow } = require('./_redis');
const { visible } = require('./_visible');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  const slug = String((req.query || {}).slug || '');
  if (!SLUGS.includes(slug)) { res.status(400).json({ error: 'slug' }); return; }
  try {
    const r = await pipeline([['ZREVRANGE', 'lb:' + slug, '0', '49', 'WITHSCORES']]);
    const flat = r[0] || [], members = [], scores = [];
    for (let i = 0; i < flat.length; i += 2) { members.push(flat[i]); scores.push(Number(flat[i + 1])); }
    const names = members.length ? await namesOf(members) : [];
    const shown = members.map((m, i) => ({ initials: names[i], score: toShow(slug, scores[i]) })).filter((e) => visible(e.initials)).slice(0, 10);
    res.status(200).json({ top: shown.map((e, i) => ({ rank: i + 1, initials: e.initials, score: e.score })) });
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
