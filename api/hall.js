const { configured, pipeline, SLUGS, namesOf } = require('./_redis');
const { buildHall } = require('./_hall');
const { visible } = require('./_visible');

const SHOW = 30;

// Overall ranking: the TOP 10 of every game in one pipeline, summed per name.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) { res.status(503).json({ error: 'not-configured' }); return; }
  try {
    const r = await pipeline(SLUGS.map((s) => ['ZREVRANGE', 'lb:' + s, '0', '49']));
    const names = await namesOf([].concat(...r.map((v) => v || [])));
    const boards = {};
    let at = 0;
    r.forEach((v, i) => { const n = (v || []).length; boards[SLUGS[i]] = names.slice(at, at + n).filter(visible); at += n; });
    const all = buildHall(boards);
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
    res.status(200).json({ people: all.length, top: all.slice(0, SHOW) });
  } catch (e) {
    res.status(502).json({ error: 'store' });
  }
};
