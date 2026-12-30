// Tiny Redis REST client (Upstash / Vercel KV compatible). Reads env vars injected by the storage integration.
// Finds the REST URL/token whatever prefix the storage integration used (KV_, UPSTASH_REDIS_, STORAGE_, ...).
function findEnv(re, skip) {
  const k = Object.keys(process.env).find((n) => re.test(n) && !(skip && skip.test(n)) && process.env[n]);
  return k ? process.env[k] : undefined;
}
const URL_ = findEnv(/(REST_API_URL|REST_URL)$/);
const TOKEN = findEnv(/(REST_API_TOKEN|REST_TOKEN)$/, /READ_ONLY/);

const SLUGS = ["burger", "swing", "clouds", "ski", "drill", "hop", "keeper", "mandu", "dodge", "order", "reaction", "skip", "bounce", "flick", "ride", "fish", "gulp", "crisp", "snip", "freeze", "draw", "tiptoe", "claw", "drum", "dalgona", "marble", "herd", "burst", "bell", "mold", "rustle", "sobok", "ttobak", "puck", "row", "pour", "shove", "gonggi", "glow", "tug", "chorus", "nibble", "chagok", "ttukttak", "peek", "vroom", "omok", "dingdong", "trot", "spot", "hedge", "pinball", "pairs", "sum", "sling", "dots", "rps", "slide", "seesaw", "guard", "paint", "inflate", "pipe", "quiz", "golf", "yut", "tag", "archery", "domino", "flap", "bubble", "rope", "curling", "worm", "melody", "bowling", "unblock", "rally", "treasure", "fire", "dice", "garden", "cross", "hotpot", "wobble", "signal", "shuffle", "snap", "bridge", "stairs", "wash", "tower", "bat", "zoom", "grow", "zig", "pet", "duel", "whack", "color", "train", "spin", "chute", "hoop", "lock", "juice", "shadow", "chop", "lift", "math", "jegi", "ttakji", "sabang", "recycle", "blink", "catch", "fit", "tramp", "scale", "roll", "wire", "clock", "pin", "boil", "count", "reveal", "glide", "tongue", "wheel", "wave", "shield", "chameleon", "half", "flood", "orbit"];

function configured() { return !!(URL_ && TOKEN); }

async function pipeline(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const out = await r.json();
  return out.map((o) => { if (o.error) throw new Error(o.error); return o.result; });
}

// Entry members are "NAME|random"; older entries were device ids whose names live in the 'initials' hash.
async function namesOf(members) {
  const need = members.filter((m) => m.indexOf('|') < 0);
  let map = {};
  if (need.length) {
    const vals = (await pipeline([['HMGET', 'initials'].concat(need)]))[0] || [];
    need.forEach((m, i) => { map[m] = vals[i] || '???'; });
  }
  return members.map((m) => (m.indexOf('|') >= 0 ? m.slice(0, m.indexOf('|')) : map[m]));
}

// Games whose saved best isn't a plain integer: raw value sent by the game = display value * div; low = lower is better.
const SCALE = { dodge: { div: 10 }, order: { div: 100, low: true }, reaction: { div: 1, low: true } };
function toStore(slug, raw) { const c = SCALE[slug]; return c && c.low ? -raw : raw; }
function toShow(slug, v) { const c = SCALE[slug] || { div: 1 }; return Math.abs(v) / (c.div || 1); }

module.exports = {  toStore, toShow, SCALE, configured, pipeline, SLUGS, namesOf };
