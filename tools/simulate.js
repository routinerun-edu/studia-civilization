// 학생 유형별 8주 시뮬레이션. 실행: node tools/simulate.js
const fs = require('fs'), path = require('path');
const load = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const TYPES = [
  // [이름, 공부 하나를 마칠 확률, 출석·습관을 할 확률, 쉬는 요일(0=월)]
  ['매일 꽉 채움', 1, 1, []],
  ['평일 꾸준히', .9, .8, [5, 6]],
  ['평일 절반만', .5, .6, [5, 6]],
  ['가끔 접속', .3, .4, [1, 3, 5, 6]],
];
const run = new Function('TYPES', 'process', [load('assets.js'), load('data.js'), load('game.js'), load('people.js'), load('record.js')].join('\n') + `
const GEARUP = !process.env.NOGEAR;
const DAYS = 56, RUNS = 60, calm = b => (b.intent === 'spc' ? 'def' : b.my.en > 1 && b.intent !== 'def' ? 'spc' : 'atk');
const fight = (s, id) => { const b = newBattle(s, id); while (!b.result) playTurn(b, calm(b)); return b.result; };
const now = new Date(), monday = (8 - now.getDay()) % 7; // 월요일부터 시작
return TYPES.map(([name, study, habit, off]) => {
  const era = ERAS.map(() => []), sum = { cups: 0, rank: 0, teacher: 0, teacherWin: 0, techs: 0, town: 0, left: 0, friend: 0, friendWin: 0, plots: 0, met: 0 }, first = [], full = [];
  for (let r = 0; r < RUNS; r++) {
    const s = newState('solar', 'sim');
    for (let d = 0; d < DAYS; d++) {
      s.dayOffset = monday + d;
      if (!d) s.world = newWorld(s); else passDays(s);
      if (!off.includes(d % 7)) for (const m of MISSIONS) if (Math.random() < (m.kind === 'study' ? study : habit)) doMission(s, m.id);
      ERAS.forEach((e, i) => { if (s.growth >= e.at && era[i].length <= r) era[i][r] = d + 1; });
      // 지을 수 있거나 연구할 수 있는 것 중 싼 것부터 고릅니다. 같은 건물은 하나만 짓습니다.
      for (;;) {
        const t = TECHS.filter(t => techStatus(s, t) === 'open').sort((a, b) => a.cost - b.cost)[0];
        const b = BUILDINGS.filter(b => !s.town.some(x => x.id === b.id) && !buildBlock(s, b)).sort((a, b) => a.cost - b.cost)[0];
        const g = GEARUP && GEARS.filter(g => !gearBlock(s, g)).sort((a, b) => a.lv[gearLv(s, a.id)][1] - b.lv[gearLv(s, b.id)][1])[0], gc = g ? g.lv[gearLv(s, g.id)][1] : 1e9;
        if (!t && !b && !g) break;
        if (gc < Math.min(t ? t.cost : 1e9, b ? b.cost : 1e9)) { upgrade(s, g.id); continue; }
        if (b && (!t || b.cost <= t.cost)) build(s, b.id, ...firstFree(s, b.id)); else research(s, t.id);
      }
      // 깃발의 절반은 친구 쪽으로, 절반은 아무 데나 꽂습니다.
      while (flagsLeft(s) > 0) { const l = openPlots(s.world, 'me'); if (!l.length) { full[r] ??= d + 1; break; } claim(s, Math.random() < .5 ? bestPlot(s) : l[Math.floor(Math.random() * l.length)]); }
      if (Object.keys(s.world.met).length) first[r] ??= d + 1;
      if (!teacherBlock(s)) { const x = fight(s, 'teacher'); s.teacher[today(s)] = x; sum.teacher++; sum.teacherWin += x === 'win'; }
      if (canFight(s) && s.log[today(s)]) { sum.friend++; sum.friendWin += fight(s, FRIENDS[d % 4].id) === 'win'; }
      if (d % 7 === 6 && !cupBlock(s)) { const c = newCup(s, true); for (const q of c.rounds) c.strategy += choicePoints(s, EVENTS[q.e].c[Math.floor(Math.random() * 3)]); finishCup(s, c); sum.cups++; sum.rank += c.rank; }
    }
    sum.techs += s.techs.length; sum.town += new Set(s.town.map(b => b.id)).size; sum.left += s.points; sum.plots += plotsOf(s.world, 'me').length; sum.met += Object.keys(s.world.met).length;
  }
  const avg = a => { const v = a.filter(Boolean); return v.length < RUNS / 2 ? '8주 안에 못 감' : Math.round(v.reduce((x, y) => x + y, 0) / v.length) + '일째'; };
  const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '-');
  return { 유형: name, 고대: avg(era[1]), 중세: avg(era[2]), 산업: avg(era[3]), 현대: avg(era[4]), 미래: avg(era[5]), '연구/36': Math.round(sum.techs / RUNS), '건물/19': Math.round(sum.town / RUNS), 남은P: Math.round(sum.left / RUNS), 첫만남: avg(first), 땅가득: avg(full), 내구역: Math.round(sum.plots / RUNS), 만난친구: (sum.met / RUNS).toFixed(1), '대회(8주)': (sum.cups / RUNS).toFixed(1) + '번', 평균등수: sum.cups ? (sum.rank / sum.cups).toFixed(1) : '-', 선생님대전: (sum.teacher / RUNS).toFixed(0) + '번', 선생님승률: pct(sum.teacherWin, sum.teacher), 친구승률: pct(sum.friendWin, sum.friend) };
});`);
console.table(run(TYPES, process));
