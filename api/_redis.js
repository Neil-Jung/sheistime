// Tiny Redis REST client (Upstash / Vercel KV compatible). Reads env vars injected by the storage integration.
// Finds the REST URL/token whatever prefix the storage integration used (KV_, UPSTASH_REDIS_, STORAGE_, ...).
function findEnv(re, skip) {
  const k = Object.keys(process.env).find((n) => re.test(n) && !(skip && skip.test(n)) && process.env[n]);
  return k ? process.env[k] : undefined;
}
const URL_ = findEnv(/(REST_API_URL|REST_URL)$/);
const TOKEN = findEnv(/(REST_API_TOKEN|REST_TOKEN)$/, /READ_ONLY/);

const SLUGS = ["burger", "swing", "clouds", "ski", "drill", "hop", "keeper", "mandu", "dodge", "order", "reaction", "skip", "bounce", "flick", "ride", "fish", "gulp", "crisp", "snip", "freeze", "draw", "tiptoe", "claw", "drum", "dalgona", "marble", "herd", "burst", "bell", "mold", "rustle", "sobok", "ttobak", "puck", "row", "pour", "shove", "gonggi", "glow", "tug", "chorus", "nibble", "chagok", "ttukttak", "peek", "vroom", "omok", "dingdong", "trot", "spot", "hedge", "pinball", "pairs", "sum", "sling", "dots", "rps", "slide", "seesaw", "guard", "paint", "inflate", "pipe", "quiz", "golf", "yut", "tag", "archery", "domino", "flap", "bubble", "rope", "curling", "worm", "melody", "bowling", "unblock", "rally", "treasure", "fire", "dice", "garden", "cross", "hotpot", "wobble", "signal", "shuffle", "snap", "bridge", "stairs", "wash", "tower", "bat", "zoom", "grow", "zig", "pet", "duel"];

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

module.exports = { configured, pipeline, SLUGS };
