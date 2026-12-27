// 마을 사람의 규칙: 주민이 몇 명이고, 어느 건물에서 일하고, 어떤 연구로 자라는지.
const jobOf = building => JOBS.find(j => j.from.includes(building));
const peopleTotal = (town, era) => HALL_PEOPLE + era + HUT_PEOPLE * town.filter(b => b.id === 'hut').length;
// 먼저 지은 건물부터 주민이 일하러 갑니다. 모자란 건물(rest)은 쉴 뿐이고 능력치는 그대로입니다.
function crewOf(town, era) {
  const all = peopleTotal(town, era), rest = new Set(); let left = all;
  for (const b of town) { const n = CREW[b.id] || 0; if (n > left) rest.add(b); else left -= n; }
  return { all, left, rest, lack: [...rest].reduce((a, b) => a + CREW[b.id], 0) - left };
}
// 연구로 자란 단계(0~5). 수비대는 군사 연구 가운데 가장 앞선 시대를 따릅니다.
const jobStep = (s, j) => (j.id === 'guard' ? army(s).stage : j.techs.reduce((n, t, i) => (t && s.techs.includes(t) ? i + 1 : n), 0));
// 지금 보일 그림. 아직 1단계가 아니어도 첫 모습으로 나옵니다.
const lookAt = (j, step) => (j.id === 'guard' ? 'guard' + step : j.looks[Math.max(step, j.id === 'tech' ? 3 : 1) - 1]);
const looksOf = s => Object.fromEntries(JOBS.map(j => [j.id, lookAt(j, jobStep(s, j))]));
const looksOfEra = era => Object.fromEntries(JOBS.map(j => [j.id, lookAt(j, era)]));

// 1~5단계의 모습이 있는 장비. 단계 수는 그대로 두고, 시대가 지나면 모습만 바뀝니다.
function gearLook(s, g) {
  if (!g.look) return [g.name, g.art];
  const n = gearLv(s, g.id), era = eraOf(s.growth);
  return g.look[n > 2 ? Math.max(4, Math.min(5, era)) - 1 : n > 1 ? Math.max(2, Math.min(3, era)) - 1 : 0];
}
