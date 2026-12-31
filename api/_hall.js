/* 명예의 전당(종합 순위) 계산 — 순수 함수라서 저장소 없이 시험할 수 있어요.
   게임마다 TOP 10 안에 들면 1위 10점, 2위 9점 … 10위 1점.
   한 게임에 같은 이름이 여러 번 있으면 가장 높은 등수 하나만 세요 (등수 번호는 게임별 랭킹 화면의 번호 그대로).
   동점이면 1위 개수 → 2위 개수 → 3위 개수 → TOP 10에 든 게임 수 순서로 가려요. 그래도 같으면 같은 등수예요. */
const TOP = 10;
const pointsFor = (rank) => (rank >= 1 && rank <= TOP ? TOP + 1 - rank : 0);

// boards: { 게임: [1위 이름, 2위 이름, …] } -> [{ rank, name, points, gold, silver, bronze, games, list: [[게임, 등수], …] }]
function buildHall(boards) {
  const people = new Map();
  Object.keys(boards).forEach((slug) => {
    const seen = new Set();
    boards[slug].slice(0, TOP).forEach((raw, i) => {
      const name = String(raw == null ? '' : raw).normalize('NFC').trim().toUpperCase();
      if (!name || name === '???' || seen.has(name)) return;   // ??? = 이름을 찾을 수 없는 옛 기록: 누구인지 몰라서 합칠 수 없어요
      seen.add(name);
      let p = people.get(name);
      if (!p) people.set(name, p = { rank: 0, name, points: 0, gold: 0, silver: 0, bronze: 0, games: 0, list: [] });
      p.points += pointsFor(i + 1); p.games += 1; p.list.push([slug, i + 1]);
      if (i === 0) p.gold += 1; else if (i === 1) p.silver += 1; else if (i === 2) p.bronze += 1;
    });
  });
  const cmp = (a, b) => b.points - a.points || b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || b.games - a.games;
  const all = [...people.values()].sort((a, b) => cmp(a, b) || (a.name < b.name ? -1 : 1));
  all.forEach((p, i) => { p.rank = i && cmp(all[i - 1], p) === 0 ? all[i - 1].rank : i + 1; p.list.sort((a, b) => a[1] - b[1]); });
  return all;
}

module.exports = { buildHall, pointsFor };
