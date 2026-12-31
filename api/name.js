const { checkName } = require('./_names');

// Lets the name box check a name remembered on this device before filling it in. Nothing is stored.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const r = checkName((req.query || {}).name);
  res.status(200).json({ ok: r.ok, reason: r.reason });
};
