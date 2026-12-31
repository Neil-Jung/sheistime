const { checkName } = require('./_names');

// Older records with a name the filter now blocks stay in the store; they are only left out of what is shown.
const memo = new Map();
function visible(name) {
  let v = memo.get(name);
  if (v === undefined) {
    v = checkName(name).reason !== 'blocked';
    if (memo.size > 5000) memo.clear();
    memo.set(name, v);
  }
  return v;
}

module.exports = { visible };
