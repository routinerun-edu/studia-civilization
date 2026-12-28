// 게임 규칙과 저장. 화면을 다루는 코드는 여기에 없습니다.
// 기기에 저장하는 일은 아래 store가, 서버에 올리는 일은 online.js가 합니다.
const byId = (list, id) => list.find(x => x.id === id);
const nameOf = key => ASSETS[key][0];
// 건물의 이름과 그림. 전용 그림이 없는 건물은 다른 그림을 빌려 씁니다.
const houseArt = id => byId(BUILDINGS, id).art || 'building/' + id;
const houseName = id => byId(BUILDINGS, id).name || nameOf('building/' + id);
const PEOPLE = [...FRIENDS, ...NEWCOMERS]; // 예시 친구 모두

const store = {
  ok: true,
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); this.ok = true; } catch { this.ok = false; } },
  del(k) { try { localStorage.removeItem(k); } catch { this.ok = false; } },
};
const KEY = 'studia.civ.v1', TRIAL_KEY = 'studia.civ.trial.v1', PREF_KEY = 'studia.civ.pref.v1';

const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const todayDate = s => addDays(new Date(), s.dayOffset || 0);
const today = s => dateKey(todayDate(s));
function weekDays(s) {
  const d = todayDate(s), monday = addDays(d, -((d.getDay() + 6) % 7));
  return [0, 1, 2, 3, 4, 5, 6].map(i => dateKey(addDays(monday, i)));
}

function newState(tribe, name) {
  const s = { v: 2, tribe, name, points: START_POINTS, growth: 0, techs: [], town: [], gear: {}, log: {}, days: {}, weeks: {}, months: {}, start: null, seen: null, plan: null, goal: null, cups: {}, teacher: {}, help: {}, record: { win: 0, draw: 0, lose: 0 }, lost: 0, tasks: [], did: [], moods: {} };
  s.start = s.seen = today(s); s.world = newWorld(s);
  return s;
}

// 저장 기록이나 백업 코드를 안전한 모양으로 정리합니다. 읽을 수 없으면 null.
function cleanState(o) {
  if (!o || typeof o !== 'object' || !byId(TRIBES, o.tribe)) return null;
  const num = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const s = newState(o.tribe, String(o.name || '새싹왕').slice(0, 12));
  s.points = num(o.points); s.growth = num(o.growth);
  s.techs = TECHS.filter(t => Array.isArray(o.techs) && o.techs.includes(t.id)).map(t => t.id);
  // 터가 맞지 않는 건물(6x6칸 섬을 쓰던 첫 버전 기록)은 같은 구역의 빈터로 옮깁니다.
  for (const b of Array.isArray(o.town) ? o.town : []) {
    if (!b || !byId(BUILDINGS, b.id)) continue;
    // 수비대 건물은 종류마다 터가 하나씩이라, 예전에 겹쳐 지은 것은 건설비를 돌려줍니다.
    if (byId(BUILDINGS, b.id).zone === 'guard' && countOf(s, b.id)) { s.points += byId(BUILDINGS, b.id).cost; continue; }
    const spot = isFree(s, b.id, b.x, b.y) ? [b.x, b.y] : firstFree(s, b.id);
    if (spot) s.town.push({ id: b.id, x: spot[0], y: spot[1] });
    else s.points += byId(BUILDINGS, b.id).cost; // 자리가 모자라면 건설비를 돌려줍니다.
  }
  for (const g of GEARS) { const n = Math.min(g.lv.length, num(o.gear?.[g.id])); if (n) s.gear[g.id] = n; }
  for (const [k, v] of Object.entries(o.log || {}))
    if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) s.log[k] = MISSIONS.filter(m => v.includes(m.id)).map(m => m.id);
  cleanRecords(s, o);
  for (const [k, v] of Object.entries(o.cups || {}))
    if (/^\d{4}-\d\d-\d\d$/.test(k) && v) s.cups[k] = { score: num(v.score), rank: num(v.rank) };
  for (const [k, v] of Object.entries(o.teacher || {}))
    if (/^\d{4}-\d\d-\d\d$/.test(k) && ['win', 'draw', 'lose'].includes(v)) s.teacher[k] = v;
  for (const [k, v] of Object.entries(o.help || {}))
    if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) s.help[k] = PEOPLE.filter(f => v.includes(f.id)).map(f => f.id);
  for (const k of ['win', 'draw', 'lose']) s.record[k] = num(o.record?.[k]);
  s.lost = num(o.lost);
  if (Array.isArray(o.tasks)) s.tasks = o.tasks.filter(t => t && byId(MISSIONS, t.kind)?.by === 'teacher' && /^\d{4}-\d\d-\d\d$/.test(t.day)).map(t => ({ id: String(t.id), kind: t.kind, text: String(t.text || '').slice(0, 80), day: t.day }));
  if (Array.isArray(o.did)) s.did = s.tasks.filter(t => o.did.includes(t.id)).map(t => t.id);
  for (const [k, v] of Object.entries(o.moods || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(v?.t)) s.moods[k] = { t: Math.max(0, Math.min(100, Math.round(v.t))), why: MOOD_WHY.some(w => w[0] === v.why) ? v.why : null };
  s.goal = byId(TECHS, o.goal) ? o.goal : null;
  if (o.trial) { s.trial = true; s.dayOffset = num(o.dayOffset); s.trialWeek = { week: String(o.trialWeek?.week || ''), n: num(o.trialWeek?.n) }; }
  s.world = cleanWorld(s, o.world);
  return s;
}

const eraOf = growth => ERAS.reduce((e, x, i) => (growth >= x.at ? i : e), 0);
const toNextEra = s => { const n = ERAS[eraOf(s.growth) + 1]; return n ? { name: n.name, left: n.at - s.growth } : null; };
const canFight = s => eraOf(s.growth) >= 1;
const doneToday = s => s.log[today(s)] || [];

// 미션: 보상은 보유 포인트와 누적 성장에 똑같이 더합니다.
function doMission(s, id) {
  const m = byId(MISSIONS, id), k = today(s);
  if (!m || doneToday(s).includes(id)) return null;
  const before = eraOf(s.growth);
  (s.log[k] ||= []).push(id);
  s.points += m.p; s.growth += m.p;
  const eraUp = eraOf(s.growth) > before, d = dayOf(s); d.p += m.p; if (eraUp) d.e = eraOf(s.growth);
  return { gain: m.p, eraUp };
}
function undoMission(s, id) {
  const m = byId(MISSIONS, id), list = doneToday(s);
  if (!list.includes(id)) return '오늘 기록에 없는 미션이에요.';
  if (s.points < m.p) return '받은 포인트를 이미 사용해서 취소할 수 없어요.';
  if (eraOf(s.growth - m.p) < eraOf(s.growth)) return '새 시대에 들어온 뒤에는 이 미션을 취소할 수 없어요.';
  if (Math.floor((s.growth - m.p) / PLOT_COST) < flagsUsed(s)) return '이 미션으로 받은 깃발로 이미 땅을 넓혔어요.';
  list.splice(list.indexOf(id), 1);
  s.points -= m.p; s.growth -= m.p; dayOf(s).p -= m.p;
  s.did = s.did.filter(x => byId(s.tasks, x)?.kind !== id || byId(s.tasks, x).day !== today(s));
  return null;
}
const isStudy = id => byId(MISSIONS, id)?.kind === 'study';
function weekCount(s) {
  const days = weekDays(s);
  const n = days.reduce((a, d) => a + (s.log[d] || []).filter(isStudy).length, 0);
  return Math.min(WEEK_GOAL, n + (s.trialWeek?.week === days[0] ? s.trialWeek.n : 0));
}

// 건설. 건물마다 들어갈 구역이 있고, 구역 안의 정해진 터에 짓습니다.
const zoneOf = id => byId(ZONES, byId(BUILDINGS, id).zone);
const isFree = (s, id, x, y) => zoneOf(id).lots.some(l => l[0] === x && l[1] === y) && !s.town.some(b => b.x === x && b.y === y);
const firstFree = (s, id) => zoneOf(id).lots.find(([x, y]) => isFree(s, id, x, y)) || null;
const countOf = (s, id) => s.town.filter(b => b.id === id).length;
function buildBlock(s, b) {
  if (countOf(s, b.id) >= b.max) return b.max > 1 ? `${b.max}개 모두 지었어요` : '이미 지었어요';
  if (eraOf(s.growth) < b.era) return `${ERAS[b.era].name}에 열려요`;
  if (b.need && !s.techs.includes(b.need)) return `${nameOf('tech/' + b.need)} 연구 필요`;
  if (s.points < b.cost) return `${b.cost - s.points}P 더 필요`;
  if (!firstFree(s, b.id)) return `${zoneOf(b.id).name}에 빈터가 없어요`;
  return null;
}
function build(s, id, x, y) {
  const b = byId(BUILDINGS, id);
  if (buildBlock(s, b) || !isFree(s, id, x, y)) return false;
  s.points -= b.cost; // 누적 성장은 줄지 않습니다.
  s.town.push({ id, x, y }); dayOf(s).b.push(id);
  return true;
}

// 연구: 아직 끝내지 않은 선행 기술을 필요한 순서대로 모읍니다.
function techPlan(s, id) {
  const steps = [], seen = new Set();
  const tech = tid => {
    if (s.techs.includes(tid) || seen.has(tid)) return;
    seen.add(tid);
    const t = byId(TECHS, tid);
    (t.pre || []).forEach(tech);
    steps.push({ id: tid, cost: t.cost, era: t.era });
  };
  tech(id);
  const era = byId(TECHS, id).era;
  return { steps, cost: steps.reduce((a, x) => a + x.cost, 0), era, growthLeft: Math.max(0, ERAS[era].at - s.growth) };
}
function techStatus(s, t) {
  if (s.techs.includes(t.id)) return 'done';
  const ready = eraOf(s.growth) >= t.era && (t.pre || []).every(p => s.techs.includes(p));
  return !ready ? 'locked' : s.points >= t.cost ? 'open' : 'short';
}
function research(s, id) {
  const t = byId(TECHS, id);
  if (techStatus(s, t) !== 'open') return false;
  s.points -= t.cost;
  s.techs.push(id); dayOf(s).t.push(id);
  if (s.goal === id) s.goal = null;
  return true;
}

// 장비: 한 단계씩 올립니다. 시대가 지나야 다음 단계가 열립니다.
const gearLv = (s, id) => s.gear[id] || 0;
function gearBlock(s, g) {
  const next = g.lv[gearLv(s, g.id)];
  if (!next) return '모두 키웠어요';
  if (eraOf(s.growth) < next[0]) return `${ERAS[next[0]].name}에 열려요`;
  return s.points < next[1] ? `${next[1] - s.points}P 더 필요` : null;
}
function upgrade(s, id) {
  const g = byId(GEARS, id);
  if (!g || gearBlock(s, g)) return false;
  s.points -= g.lv[gearLv(s, id)][1]; s.gear[id] = gearLv(s, id) + 1;
  return true;
}

// 수비대: 군사 연구, 수비대 건물, 장비로 강해집니다. 같은 건물의 효과는 한 번만 적용됩니다.
function army(s) {
  const has = id => (s.techs.includes(id) ? 1 : 0);
  const own = id => (s.town.some(b => b.id === id) ? 1 : 0);
  const gear = stat => GEARS.filter(g => g.stat === stat).reduce((a, g) => a + g.add * gearLv(s, g.id), 0);
  const atk = 6 + own('wall') * own('lab') + has('engineer') + has('robot') + own('smith') + own('hangar') + gear('atk');
  return {
    hp: 30 + 3 * own('well') * own('farm') + 4 * has('fort') + 4 * has('radar') + 2 * own('beacon') + 3 * own('depot') + 4 * own('tower') + gear('hp'),
    atk: atk + has('horse'),
    special: atk + 5 + 2 * has('air') + own('stable') + gear('special'),
    def: 5 + 2 * own('wall') + has('guard') + has('shield') + own('rampart') + gear('def'),
    energy: has('supply'),
    heal: has('rescue') + gear('heal'),
    dodge: gear('dodge'),
    stage: Math.max(0, ...TECHS.filter(t => t.area === 2 && has(t.id)).map(t => t.era)),
  };
}

// 선생님 대전과 도움 보내기
// 오늘 할 공부. 공부 일정을 정했으면 오늘 요일의 과목만, 아니면 모든 과목입니다.
// 선생님이 내 준 공부 s.tasks: [{ id, kind: 'ebs' | 'review', text, day }]. 서버를 붙이면 이 목록을 채웁니다. 마친 것의 id는 s.did에 남습니다.
const tasksToday = s => s.tasks.filter(t => t.day === today(s));
// 하나를 마칩니다. 같은 종류를 모두 마쳤으면 그 종류를 돌려줍니다.
function doTask(s, id) { const t = byId(tasksToday(s), id); if (!t || s.did.includes(id)) return null; s.did.push(id); return tasksToday(s).every(x => x.kind !== t.kind || s.did.includes(x.id)) ? t.kind : ''; }
const planToday = s => STUDIES.filter(m => tasksToday(s).some(t => t.kind === m.id) || m.by === 'me' && (!s.plan || s.plan[m.id]?.includes((todayDate(s).getDay() + 6) % 7)));
const studyLeft = s => planToday(s).filter(m => !doneToday(s).includes(m.id));
const teacherBlock = s => studyLeft(s).length ? `오늘 공부 ${studyLeft(s).length}개를 더 마치면 만날 수 있어요` : !doneToday(s).some(isStudy) ? '오늘은 쉬는 날이에요. 공부를 1개 하면 만날 수 있어요' : null;
const helpTotal = s => Object.entries(s.help).filter(([d]) => d.slice(0, 7) === today(s).slice(0, 7)).reduce((a, [, v]) => a + v.length * HELP_STEP, 0);
const helpBlock = (s, id) => (s.help[today(s)] || []).includes(id) ? '오늘은 이미 도움을 보냈어요' : !doneToday(s).some(isStudy) ? '오늘 공부를 1개 마치면 보낼 수 있어요' : null;
function sendHelp(s, id) {
  if (helpBlock(s, id)) return false;
  (s.help[today(s)] ||= []).push(id);
  return true;
}
const foeOf = id => (id === 'teacher' ? TEACHER : byId(PEOPLE, id));

// 상대의 능력치. 선생님은 내 시대와 수비대에 맞추되 내가 키운 만큼 다 따라오지는 않고, 예시 친구는 자란 만큼 훈련합니다.
function foeStats(s, id) {
  const f = foeOf(id);
  if (id === 'teacher') {
    const e = eraOf(s.growth), a = army(s), up = Math.max(0, (a.hp - 34) / 4 + a.def - 8), more = Math.max(0, a.atk - 8), atk = f.atk + Math.round(up * .6 + e * .2);
    return { hp: Math.round(f.hp + 3 * e + more * 7), atk, special: atk + 5, def: f.def + Math.round(more * .7) };
  }
  const n = Math.min(TRAIN_TOP, Math.max(0, Math.floor(((s.world.g[id] || 0) - ERAS[f.era].at) / TRAIN_STEP))), atk = f.atk + (n >> 2);
  return { hp: f.hp + 2 * n, atk, special: atk + 5, def: f.def + (n >> 2) };
}

// 친구 대전
function newBattle(s, friendId) {
  const f = foeOf(friendId), a = army(s), e = foeStats(s, friendId);
  const b = { friend: f.id, turn: 1, my: { ...a, max: a.hp, en: a.energy }, foe: { ...e, max: e.hp, en: 0 }, step: 0, last: [], result: null };
  b.intent = nextIntent(b);
  return b;
}
function nextIntent(b, rnd = Math.random) {
  if (b.foe.en >= 2) return 'spc';
  if (b.last.length === 2 && b.last.every(c => c === 'atk') && rnd() < 0.6) return 'def';
  const order = foeOf(b.friend).order;
  return order[b.step++ % order.length];
}
function playTurn(b, cmd, rnd = Math.random) {
  if (b.result || (cmd === 'spc' && b.my.en < 2)) return null;
  const { my, foe } = b, foeCmd = b.intent;
  const hit = (from, c, to, toCmd) => (c === 'def' ? 0 : Math.max(0, (c === 'spc' ? from.special : from.atk) - (toCmd === 'def' ? to.def : 0)));
  const toFoe = hit(my, cmd, foe, foeCmd), raw = hit(foe, foeCmd, my, cmd);
  const dodged = Math.min(raw, my.dodge || 0), toMe = raw - dodged; // 망원경은 처음 맞을 때 한 번만
  if (raw) my.dodge = 0;
  my.hp = Math.max(0, my.hp - toMe); foe.hp = Math.max(0, foe.hp - toFoe);
  const healed = cmd === 'def' && my.hp > 0 ? Math.min(my.heal, my.max - my.hp) : 0;
  my.hp += healed;
  my.en = cmd === 'spc' ? my.en - 2 : Math.min(2, my.en + 1);
  foe.en = foeCmd === 'spc' ? foe.en - 2 : Math.min(2, foe.en + 1);
  b.last = [...b.last, cmd].slice(-2);
  if (!my.hp || !foe.hp || b.turn >= MAX_TURN) {
    // 비율 비교는 정수 곱으로 해서 소수 오차를 피합니다.
    const d = my.hp * foe.max - foe.hp * my.max;
    b.result = d > 0 ? 'win' : d < 0 ? 'lose' : 'draw';
  } else { b.turn++; b.intent = nextIntent(b, rnd); }
  return { cmd, foeCmd, toFoe, toMe, healed, dodged };
}

// 주간 대회 점수: 학습 40 + 건물 20 + 연구 22 + 전략 18 = 100
// 이번 주에 하기로 한 공부 수(내 일정과 선생님이 내 준 공부)와 대회에 나갈 수 있는 수
const weekPlan = s => planCount(s.plan || FULL_PLAN()) + new Set(s.tasks.filter(t => weekDays(s).includes(t.day)).map(t => t.kind + t.day)).size;
const needOf = n => Math.min(CUP_NEED, Math.max(5, Math.ceil(n / 2))), cupNeed = s => needOf(weekPlan(s));
const cupKey = s => weekDays(s)[0];
function cupBlock(s) {
  if (!canFight(s)) return `고대 문명까지 ${ERAS[1].at - s.growth}P 남았어요`;
  if (s.cups[cupKey(s)]) return '이번 주 대회에 이미 참가했어요';
  if (weekCount(s) < cupNeed(s)) return `공부 목표 ${cupNeed(s) - weekCount(s)}개를 더 실천하면 참가할 수 있어요`;
  return null;
}
const cupBase = (s, count = weekCount(s)) => ({
  study: Math.round(Math.min(1, count / Math.min(WEEK_GOAL, Math.max(15, weekPlan(s)))) * 40),
  town: Math.min(20, new Set(s.town.map(b => b.id)).size * 2),
  tech: Math.round(s.techs.length / TECHS.length * 22),
});
const choicePoints = (s, c) => c[2] + (s.techs.includes(c[1]) ? 2 : 0);
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function shuffle(a, rnd) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newCup(s, real) {
  const rnd = real ? seeded(cupKey(s)) : Math.random;
  return {
    real, round: 0, strategy: 0, picked: null, done: false,
    rounds: shuffle(EVENTS.map((_, i) => i), rnd).slice(0, 3).map(i => ({ e: i, order: shuffle([0, 1, 2], rnd) })),
    rivals: friendsOf(s).map(f => ({ id: f.id, score: f.cup + Math.floor(rnd() * 7) - 3 })),
  };
}
function finishCup(s, cup) {
  const b = cupBase(s), score = b.study + b.town + b.tech + cup.strategy;
  const rank = 1 + cup.rivals.filter(r => r.score > score).length;
  if (cup.real && !cupBlock(s)) s.cups[cupKey(s)] = { score, rank };
  cup.done = true; cup.parts = { ...b, strategy: cup.strategy }; cup.score = score; cup.rank = rank;
}
// 이번 주 공부가 count개일 때 대회에서 place등 안에 들 확률(0~1). newCup, finishCup과 같은 규칙으로 모든 경우를 셉니다.
// 문제 셋의 답은 아무거나 고른다고 봅니다. 친구 점수는 저마다 cup에서 -3~+3 사이로 똑같이 나옵니다.
function cupChance(s, count, place = 1) {
  const b = cupBase(s, count), base = b.study + b.town + b.tech, pts = EVENTS.map(e => e.c.map(c => choicePoints(s, c))), rivals = friendsOf(s);
  const seen = new Map();
  for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++)
    for (const x of pts[i]) for (const y of pts[j]) for (const z of pts[k]) seen.set(x + y + z, (seen.get(x + y + z) || 0) + 1);
  let sum = 0, all = 0;
  for (const [more, n] of seen) {
    const score = base + more;
    let above = [1]; // above[i]: 나보다 점수가 높은 친구가 i명일 확률
    for (const f of rivals) {
      const p = Math.min(7, Math.max(0, f.cup + 3 - score)) / 7, next = Array(above.length + 1).fill(0);
      above.forEach((q, i) => { next[i] += q * (1 - p); next[i + 1] += q * p; });
      above = next;
    }
    sum += n * above.slice(0, place).reduce((x, y) => x + y, 0); all += n;
  }
  return sum / all;
}
// 대회 확률 안내: 지금(참가 기준에 못 미치면 기준만큼)부터 공부를 더 했을 때의 확률
function cupOdds(s) {
  const wc = weekCount(s), full = Math.min(WEEK_GOAL, Math.max(15, weekPlan(s))), from = Math.max(wc, cupNeed(s));
  const row = n => ({ n, first: Math.round(cupChance(s, n) * 100), top3: Math.round(cupChance(s, n, 3) * 100) });
  const rows = [...new Set([from, from + 2, Math.ceil(full * .75), full])].filter(n => n === from || (n > from && n <= full)).sort((a, b) => a - b).map(row);
  // 공부 하나에 확률이 가장 많이 오르는 줄을 권합니다. 1등 확률이 거의 안 오르면 3등 안에 들 확률로 말합니다.
  const now = rows[0], gain = k => rows.slice(1).filter(r => r[k] >= now[k] + 5).sort((a, b) => (b[k] - now[k]) / (b.n - from) - (a[k] - now[k]) / (a.n - from))[0] || null;
  const first = gain('first'), top3 = gain('top3'), key = top3 && !(first?.first >= now.first + 20) ? 'top3' : 'first';
  return { rows, now, key, ready: wc >= from, up: key === 'first' ? first : top3 };
}

const settle = (s, id) => { const [x, y] = firstFree(s, id); return { id, x, y }; };

// ── 대륙 ──
// 대륙은 벌집처럼 맞물린 지역(24구역)으로 이루어집니다. 지역을 옆에 계속 붙일 수 있습니다.
// 구역의 좌표는 [u, v]이고 화면에서 오른쪽은 (+,-), 아래쪽은 (+,+)입니다.
const STEP_A = [3, -3], STEP_B = [5, 3];
const span = (u, v) => Math.hypot((u - v) / 2, (u + v) * .36); // 화면에서 보이는 거리
const SLOTS = (() => {
  const first = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], more = [];
  for (let j = -1; j <= 3; j++) for (let i = -2; i <= 4; i++) {
    const x = 3 * i + j; // 화면 가로 위치. 왼쪽 바다는 선생님 섬 자리로 비워 둡니다.
    if (x >= (j < 1 ? 0 : 1) && !first.some(f => f[0] === i && f[1] === j)) more.push([i, j, Math.hypot(x - 3.5, (j - .5) * 2.3)]);
  }
  return [...first, ...more.sort((a, b) => a[2] - b[2])].map(([i, j]) => [STEP_A[0] * i + STEP_B[0] * j, STEP_A[1] * i + STEP_B[1] * j]);
})();
const REGION_SHAPE = (() => {
  const near = [STEP_A, STEP_B, [STEP_B[0] - STEP_A[0], STEP_B[1] - STEP_A[1]]].flatMap(([x, y]) => [[x, y], [-x, -y]]), out = [];
  for (let u = -6; u < 6; u++) for (let v = -6; v < 6; v++) {
    const x = u + .501, y = v + .502; // 경계선에 걸친 구역이 한쪽에만 속하도록 살짝 비켜 잽니다.
    if (near.every(n => span(x, y) < span(x - n[0], y - n[1]))) out.push([u, v, span(x, y)]);
  }
  return out.sort((a, b) => a[2] - b[2]).map(p => [p[0], p[1]]);
})();
const pk = (u, v) => u + ',' + v, unpk = k => k.split(',').map(Number);
// 구역 이름 → { slot: 지역 번호, home: 고향 땅인지 }
const PLOTS = new Map(SLOTS.flatMap(([cu, cv], slot) => REGION_SHAPE.map(([u, v], i) => [pk(cu + u, cv + v), { slot, home: i < HOME_PLOTS }])));
const beside = k => { const [u, v] = unpk(k); return [pk(u + 1, v), pk(u, v + 1), pk(u - 1, v), pk(u, v - 1)]; };

function sit(w, id, slot) {
  w.seat[id] = slot; w.g[id] = 0;
  REGION_SHAPE.slice(0, 4).forEach(([u, v]) => { w.own[pk(SLOTS[slot][0] + u, SLOTS[slot][1] + v)] = id; });
}
function newWorld(s) {
  const w = { day: today(s), own: {}, seat: {}, g: {}, met: {}, garden: {} };
  ['snow', 'sun', 'moon', 'me', 'star'].forEach((id, i) => sit(w, id, i));
  for (const f of FRIENDS) { w.g[f.id] = ERAS[f.era].at; spread(w, f.id); }
  return w;
}
function cleanWorld(s, o) {
  const w = newWorld(s);
  if (!o || typeof o !== 'object' || !o.own || !o.seat || !/^\d{4}-\d\d-\d\d$/.test(o.day)) return w;
  w.day = o.day < w.day ? o.day : w.day;
  for (const f of NEWCOMERS) if (Object.hasOwn(o.seat, f.id)) sit(w, f.id, Object.keys(w.seat).length); // 온 순서대로 앉습니다.
  const starts = { ...w.own };
  for (const k of Object.keys(w.own)) if (!Object.values(w.seat).some(slot => REGION_SHAPE.slice(0, 4).some(([u, v]) => pk(SLOTS[slot][0] + u, SLOTS[slot][1] + v) === k))) delete starts[k];
  w.own = starts;
  const room = Math.floor(s.growth / PLOT_COST);
  for (const [k, id] of Object.entries(o.own)) if (PLOTS.has(k) && !w.own[k] && Object.hasOwn(w.seat, id) && PLOTS.get(k).slot < regionCount(w) && (id !== 'me' || flagsUsed({ world: w }) < room)) w.own[k] = id;
  for (const f of friendsOf({ world: w })) {
    const g = o.g?.[f.id]; if (Number.isFinite(g) && g > 0) w.g[f.id] = Math.floor(g);
    const m = o.met?.[f.id]; if (m && /^\d{4}-\d\d-\d\d$/.test(m.day)) w.met[f.id] = { day: m.day, days: Math.max(0, Math.floor(Number(m.days)) || 0) };
  }
  for (const [k, id] of Object.entries(o.garden || {})) if (w.own[k] === 'me' && byId(GARDENS, id) && flagsUsed({ world: w }) < room) w.garden[k] = id;
  return w;
}
const friendsOf = s => PEOPLE.filter(f => Object.hasOwn(s.world.seat, f.id));
// 빈 지역은 언제나 하나 이상 있습니다. 누가 들어오면 새 지역이 옆에 붙습니다.
const regionCount = w => Math.min(SLOTS.length, Math.max(MIN_REGIONS, Object.keys(w.seat).length + 1));
const plotsOf = (w, id) => Object.keys(w.own).filter(k => w.own[k] === id);
const flagsUsed = s => plotsOf(s.world, 'me').length - 4 + Object.keys(s.world.garden).length;
const flagsLeft = s => Math.floor(s.growth / PLOT_COST) - flagsUsed(s);
const toNextFlag = s => PLOT_COST - s.growth % PLOT_COST;

// 넓힐 수 있는 구역: 내 땅과 맞닿았고, 주인이 없고, 남의 고향 땅이나 비워 둔 지역이 아닌 곳
function openPlots(w, id) {
  const taken = new Set(Object.values(w.seat)), out = new Set();
  for (const k of plotsOf(w, id)) for (const n of beside(k)) {
    const p = PLOTS.get(n);
    if (p && !w.own[n] && taken.has(p.slot) && !(p.home && w.seat[id] !== p.slot)) out.add(n);
  }
  return [...out];
}
const landmark = k => LANDMARKS[Math.floor(seeded('land' + k)() * LANDMARKS.length)];
const far = (k, slot) => { const [u, v] = unpk(k); return span(u + .5 - SLOTS[slot][0], v + .5 - SLOTS[slot][1]); };
// 알아서 넓힐 때는 아직 못 만난 가장 가까운 친구 쪽으로 갑니다.
function bestPlot(s) {
  const w = s.world, near = friendsOf(s).filter(f => !w.met[f.id]).map(f => w.seat[f.id]);
  const score = k => Math.min(...near.map(slot => far(k, slot)), 99) + far(k, w.seat.me) * .3;
  return openPlots(w, 'me').sort((a, b) => score(a) - score(b))[0] || null;
}
function claim(s, k) {
  if (flagsLeft(s) < 1 || !openPlots(s.world, 'me').includes(k)) return null;
  s.world.own[k] = 'me'; dayOf(s).l++;
  return { land: landmark(k), met: greet(s) };
}
// 더 넓힐 땅이 없을 때는 깃발로 내 땅을 꾸밉니다.
const canGarden = (s, k) => flagsLeft(s) > 0 && !openPlots(s.world, 'me').length && s.world.own[k] === 'me' && !s.world.garden[k] && far(k, s.world.seat.me) > 1;
function plant(s, k, id) {
  if (!canGarden(s, k) || !byId(GARDENS, id)) return false;
  s.world.garden[k] = id;
  return true;
}
// 국경을 따질 때 친구의 땅: 이미 넓힌 땅과, 아무도 못 가지는 친구의 고향 땅
function holder(w, k) {
  if (w.own[k]) return w.own[k];
  const p = PLOTS.get(k);
  return p?.home ? Object.keys(w.seat).find(id => id !== 'me' && w.seat[id] === p.slot) : undefined;
}
// 국경이 맞닿은 첫날을 기록합니다. 새로 만난 친구를 돌려줍니다.
function greet(s) {
  const w = s.world, mine = plotsOf(w, 'me');
  const fresh = [...new Set(mine.flatMap(beside).map(k => holder(w, k)))].filter(id => id && id !== 'me' && !w.met[id]);
  for (const id of fresh) w.met[id] = { day: today(s), days: 0 };
  return fresh;
}
const borderWith = (w, id) => { const all = plotsOf(w, 'me').flatMap(k => beside(k).filter(n => holder(w, n) === id).map(n => [k, n])); return all[Math.floor(all.length / 2)] || null; };
// 합동 기념비: 만난 뒤로 내가 공부한 날과 친구가 공부한 날마다 한 층씩 올라갑니다.
function towerOf(s, id) {
  const m = s.world.met[id];
  return m ? Math.min(TOWER_TOP, m.days + Object.keys(s.log).filter(d => d >= m.day && s.log[d].some(isStudy)).length) : 0;
}

// 예시 친구의 땅. 자란 점수만큼 넓힙니다.
function spread(w, id) {
  const f = byId(PEOPLE, id), rnd = seeded(id + w.day + w.g[id]);
  const due = () => { const n = plotsOf(w, id).length - 4, slow = f.late ? Math.min(n + 1, HOME_PLOTS - 4) : 0; return slow * LATE_COST + (n + 1 - slow) * PLOT_COST; };
  while (w.g[id] >= due()) {
    const list = openPlots(w, id).sort((a, b) => far(a, w.seat[id]) - far(b, w.seat[id]));
    if (!list.length) return;
    const goal = [...list].sort((a, b) => far(a, w.seat.me ?? 0) - far(b, w.seat.me ?? 0))[0];
    w.own[rnd() < .4 ? goal : list[Math.floor(rnd() * Math.min(3, list.length))]] = id;
  }
}
// 지난 날만큼 예시 친구들이 자랍니다. 그동안 새로 만난 친구를 돌려줍니다.
function passDays(s) {
  const w = s.world, now = today(s);
  for (let n = 0; w.day < now && n < 120; n++) {
    const [y, m, d] = w.day.split('-').map(Number), next = new Date(y, m - 1, d + 1);
    w.day = dateKey(next);
    for (const f of friendsOf(s)) {
      if (next.getDay() % 6) { w.g[f.id] += PACE[f.id] || PACE_NEW; if (w.met[f.id]) w.met[f.id].days++; }
      spread(w, f.id);
    }
  }
  w.day = now;
  return greet(s);
}
function welcome(s) {
  const f = NEWCOMERS.find(f => !Object.hasOwn(s.world.seat, f.id));
  if (!f) return null;
  sit(s.world, f.id, Object.keys(s.world.seat).length);
  return f;
}

// 체험: 원하는 시대의 예시 마을. 실제 기록과 따로 저장합니다.
function trialState(era, tribe) {
  const s = newState(tribe || 'solar', '체험 문명');
  s.trial = true; s.dayOffset = 0; s.growth = ERAS[era].at; s.points = era ? 400 : START_POINTS;
  s.techs = TECHS.filter(t => t.era < era).map(t => t.id);
  BUILDINGS.filter(b => b.era < era).forEach(b => s.town.push(settle(s, b.id)));
  if (era > 2) s.town.push(settle(s, 'hut')); // 모두 일할 만큼 주민을 채웁니다.
  for (const g of GEARS) { const n = g.lv.filter(l => l[0] < era).length; if (n) s.gear[g.id] = n; }
  while (flagsLeft(s) > 2) claim(s, bestPlot(s));
  s.trialWeek = { week: weekDays(s)[0], n: era ? 22 : 0 }; s.days = {};
  return s;
}
