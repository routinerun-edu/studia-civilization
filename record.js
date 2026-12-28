// 공부 일정과 성장 기록. 하루 기록은 15일째에 앞의 7일이 지워지고, 주간과 월간 합계로 남습니다.
// 관리자 페이지와 학부모 화면은 reportOf(s)가 돌려주는 모양을 그대로 쓰면 됩니다.
const DAY_KEY = /^\d{4}-\d\d-\d\d$/, KEEP_BLOCK = 7;
const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const weekKey = k => { const d = parseDay(k); return dateKey(addDays(d, -((d.getDay() + 6) % 7))); };
const monthKey = k => k.slice(0, 7);

// 하루 기록: p 성장, b 지은 건물, t 마친 연구, l 넓힌 땅, e 새로 들어선 시대. 공부한 과목은 s.log에 있습니다.
const dayOf = s => (s.days[today(s)] ||= { p: 0, b: [], t: [], l: 0 });
// 합계: n 과목마다 한 횟수, d 공부한 날 수
const emptySum = () => ({ n: {}, d: 0, p: 0, b: [], t: [], l: 0 });
function addDay(sum, s, k) {
  const log = s.log[k] || [], day = s.days[k];
  for (const id of log) sum.n[id] = (sum.n[id] || 0) + 1;
  if (log.some(isStudy)) sum.d++;
  // 이 기능이 생기기 전의 날은 공부 기록으로 성장을 셉니다.
  sum.p += day ? day.p : log.reduce((a, id) => a + byId(MISSIONS, id).p, 0);
  if (day) { sum.b.push(...day.b); sum.t.push(...day.t); sum.l += day.l; if (day.e) sum.e = day.e; }
  return sum;
}
const dayKeys = s => [...new Set([...Object.keys(s.log), ...Object.keys(s.days)])].sort();
// 15일째에 1~7일, 22일째에 8~14일을 합계로 옮기고 지웁니다.
function foldDays(s) {
  const blocks = Math.floor(daysBetween(s.start, today(s)) / KEEP_BLOCK) - 1;
  if (blocks < 1) return 0;
  const cut = dateKey(addDays(parseDay(s.start), blocks * KEEP_BLOCK)), old = dayKeys(s).filter(k => k < cut);
  for (const k of old) {
    addDay(s.weeks[weekKey(k)] ||= emptySum(), s, k); addDay(s.months[monthKey(k)] ||= emptySum(), s, k);
    // 함께 짓는 기념비는 공부한 날을 세므로, 지우기 전에 옮겨 둡니다.
    if (s.log[k]?.some(isStudy)) for (const m of Object.values(s.world.met)) if (k >= m.day) m.days++;
    delete s.log[k]; delete s.days[k];
  }
  return old.length;
}
function sumOf(s, kind, key) {
  const old = s[kind][key], sum = old ? { ...old, n: { ...old.n }, b: [...old.b], t: [...old.t] } : emptySum(), of = kind === 'weeks' ? weekKey : monthKey;
  for (const k of dayKeys(s)) if (of(k) === key) addDay(sum, s, k);
  return sum;
}
const sumKeys = (s, kind) => [...new Set([...Object.keys(s[kind]), ...dayKeys(s).map(kind === 'weeks' ? weekKey : monthKey)])].sort().reverse();
const studyCount = sum => Object.entries(sum.n).reduce((a, [id, n]) => a + (isStudy(id) ? n : 0), 0);

// 저장된 기록을 안전한 모양으로 정리합니다.
function cleanRecords(s, o) {
  const num = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), ids = (v, list) => (Array.isArray(v) ? v.filter(id => byId(list, id)) : []);
  const part = v => { const r = { p: num(v.p), b: ids(v.b, BUILDINGS), t: ids(v.t, TECHS), l: num(v.l) }; if (ERAS[v.e] && v.e > 0) r.e = v.e; return r; };
  for (const [k, v] of Object.entries(o.days || {})) if (DAY_KEY.test(k) && v) s.days[k] = part(v);
  for (const kind of ['weeks', 'months']) for (const [k, v] of Object.entries(o[kind] || {}))
    if ((kind === 'weeks' ? DAY_KEY : /^\d{4}-\d\d$/).test(k) && v) s[kind][k] = { n: Object.fromEntries(MISSIONS.filter(m => num(v.n?.[m.id])).map(m => [m.id, num(v.n[m.id])])), d: num(v.d), ...part(v) };
  if (o.plan && typeof o.plan === 'object') s.plan = makePlan(o.plan);
  const now = today(o.trial ? { dayOffset: num(o.dayOffset) } : s);
  s.start = DAY_KEY.test(o.start) && o.start <= now ? o.start : [...dayKeys(s), now][0];
  s.seen = DAY_KEY.test(o.seen) ? o.seen : now;
}

// ── 공부 일정 ── 과목마다 요일 번호(월 0 ~ 일 6). 아무것도 고르지 않았으면 null입니다.
const STUDIES = MISSIONS.filter(m => m.kind === 'study');
const SUBJECTS = STUDIES.filter(m => m.by === 'me'); // 학생이 고르는 과목
function makePlan(o) {
  const p = {};
  for (const m of SUBJECTS) { const d = [0, 1, 2, 3, 4, 5, 6].filter(i => Array.isArray(o[m.id]) && o[m.id].includes(i)); if (d.length) p[m.id] = d; }
  return Object.keys(p).length ? p : null;
}
const FULL_PLAN = () => Object.fromEntries(SUBJECTS.map(m => [m.id, [0, 1, 2, 3, 4]]));
const planCount = p => Object.values(p || {}).reduce((a, d) => a + d.length, 0);
// 공부하는 날 하루에 모이는 점수의 평균(출석 포함). 일정이 없으면 하루 3과목으로 봅니다.
function dayPace(s) {
  if (!s.plan) return 100;
  const days = new Set(Object.values(s.plan).flat()).size;
  return Math.round(STUDIES.reduce((a, m) => a + (s.plan[m.id]?.length || 0) * m.p, 0) / days) + 10;
}

// ── 다음 목표 ── 목표로 정한 연구, 아직 없는 건물, 다음 시대까지 공부가 며칠 필요한지
const studyDays = (s, points, growth) => Math.max(0, Math.ceil(Math.max(points, growth) / dayPace(s)));
function buildDays(s, id) {
  const b = byId(BUILDINGS, id), plan = b.need && !s.techs.includes(b.need) ? techPlan(s, b.need) : { cost: 0, growthLeft: 0 };
  return studyDays(s, b.cost + plan.cost - s.points, Math.max(plan.growthLeft, ERAS[b.era].at - s.growth));
}
function nextGoals(s) {
  const out = [], next = toNextEra(s), goal = s.goal && techPlan(s, s.goal);
  if (goal) out.push({ kind: 'tech', id: s.goal, days: studyDays(s, goal.cost - s.points, goal.growthLeft) });
  const houses = BUILDINGS.filter(b => !countOf(s, b.id)).map(b => ({ kind: 'building', id: b.id, days: buildDays(s, b.id) })).sort((a, b) => a.days - b.days);
  out.push(...houses.slice(0, goal ? 1 : 2));
  if (next) out.push({ kind: 'era', id: eraOf(s.growth) + 1, days: studyDays(s, 0, next.left) });
  return out;
}

// 어제까지의 마지막 하루. 새날에 한 번만 보여 줍니다.
function lastDayNews(s) {
  const now = today(s), k = dayKeys(s).filter(d => d < now && d >= s.seen).at(-1);
  s.seen = now;
  return k ? { day: k, ...addDay(emptySum(), s, k) } : null;
}

// 마음 온도. { t: 0~100, why } 로 날마다 하나씩, 석 달 동안 보관합니다. 선생님과 학부모 화면에서 쓰고 친구에게는 보이지 않습니다.
const moodName = t => MOODS.filter(m => t >= m[0]).at(-1)[1];
function setMood(s, t, why) { s.moods[today(s)] = { t, why: why || null }; const old = dateKey(addDays(todayDate(s), -92)); for (const k of Object.keys(s.moods)) if (k < old) delete s.moods[k]; }

// 관리자 페이지로 보낼 한 학생의 기록
function reportOf(s) {
  return {
    v: 1, name: s.name, tribe: s.tribe, day: today(s), start: s.start, era: ERAS[eraOf(s.growth)].name, growth: s.growth, points: s.points, plan: s.plan,
    days: Object.fromEntries(dayKeys(s).map(k => [k, addDay(emptySum(), s, k)])),
    weeks: Object.fromEntries(sumKeys(s, 'weeks').map(k => [k, sumOf(s, 'weeks', k)])),
    moods: s.moods, tasks: s.tasks.map(t => ({ ...t, done: s.did.includes(t.id) })),
    months: Object.fromEntries(sumKeys(s, 'months').map(k => [k, sumOf(s, 'months', k)])),
  };
}
