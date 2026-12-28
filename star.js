// 별빛 결전의 규칙. 주사위로 순서를 정한 뒤, 턴마다 모두 동시에 할 일을 정하고(plans) 스타트를 누르면 순서대로 움직입니다. 화면은 mini.js에 있습니다.
// 지금은 선생님과 하는 미니 결전(MINI)만 쓰지만, 판과 사람 수를 바꿔 주간 결전에도 쓸 수 있습니다.
const hx = (q, r) => q + ',' + r, hexFar = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2, sameHex = (a, b) => a[0] === b[0] && a[1] === b[1];
const hexDisc = n => { const out = []; for (let r = -n; r <= n; r++) for (let q = -n; q <= n; q++) if (Math.abs(q + r) <= n) out.push([q, r]); return out; };
// 본부에서 본부까지 7칸, 옆으로 5줄인 29칸. 가운데 땅은 4점, 나머지는 2점이고 양쪽 모양이 같습니다.
const BOARDS = { land: { tiles: hexDisc(3).filter(x => Math.abs(x[1]) < 3 && Math.abs(x[0] + x[1] / 2) <= 3 - Math.abs(x[1]) / 2), homes: [[-3, 0], [3, 0]], stars: [[0, 0], [1, -2], [-1, 2], [-2, 1], [-1, -1], [2, -1], [1, 1]], gem: ['-1,0', '1,0'], hill: ['2,-2', '0,-2', '-2,2', '0,2'], rounds: 10, regrow: 3 } };
// 다른 전투의 판. 칸과 산은 같고 노란 땅이 없습니다. 규칙은 quest.js에 있습니다.
BOARDS.guard = { ...BOARDS.land, stars: [] };
BOARDS.boss = { ...BOARDS.land, stars: [], homes: [[-3, 0]], gem: ['1,-2', '-1,2'] };
BOARDS.carry = { ...BOARDS.land, stars: [], loot: [[0, 0], [1, -2], [-1, 2]] };
let MINI = BOARDS.land; // 지금 겨루는 판. 한 번에 한 판만 열립니다.
const useBoard = mode => { MINI = BOARDS[mode] || BOARDS.land; };
// 산(hill)은 걸어서 지나갈 수 없고 화살만 넘어갑니다. 걸어가는 칸 수는 산을 돌아서 셉니다.
const WALK = new Map();
function walkFar(a, b) {
  const from = hx(...a); let far = WALK.get(from);
  if (!far) {
    const open = new Set(MINI.tiles.map(x => hx(...x)).filter(k => !MINI.hill.includes(k))), line = [a]; far = { [from]: 0 }; WALK.set(from, far);
    for (const [q, r] of line) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) { const k = hx(q + i, r + j); if (open.has(k) && !(k in far)) { far[k] = far[hx(q, r)] + 1; line.push([q + i, r + j]); } }
  }
  return far[hx(...b)] ?? Infinity;
}
const PLAN_TIME = [90, 60]; // 할 일을 정하는 시간(초). 첫 턴과 그다음 턴. 10턴에 보는 시간을 더해 15분 안팎입니다.
const ROLES = ['guard', 'rush', 'bow'], BEATS = { rush: 'bow', bow: 'guard', guard: 'rush' }, STEPS = { guard: 1, rush: 2, bow: 1 };
// 마을 카드. 앞에서부터 두 장까지 가져갑니다.
const TOWN_CARDS = [
  { id: 'train', name: '기차', art: 'building/train', need: ['train'], text: '고른 부대가 이번에 2칸 더 가요' },
  { id: 'farm', name: '농장', art: 'building/farm', need: ['farm', 'well'], text: '쉬는 부대가 바로 나와요' },
  { id: 'hut', name: '오두막', art: 'building/hut', need: ['hut', 'fire'], text: '고른 부대가 한 번 져도 하트를 지켜요' },
  { id: 'lab', name: '연구소', art: 'building/lab', need: ['library', 'lab'], text: '상대가 숨긴 카드를 모두 봐요' },
];

function newStar(s, mode = 'land') {
  useBoard(mode);
  const era = eraOf(s.growth), arm = id => [1, 2, 2, 3][gearLv(s, id)], own = id => s.town.some(b => b.id === id);
  const P = [
    { hearts: army(s).hp >= 40 ? 3 : 2, arms: { guard: arm('buckler'), rush: arm('axe'), bow: arm('banner') }, study: 2, town: TOWN_CARDS.filter(c => c.need.every(own)).slice(0, 2).map(c => c.id) },
    { hearts: era > 2 ? 3 : 2, arms: era > 1 ? { guard: 2, rush: 2, bow: 2 } : { guard: 1, rush: 1, bow: 1 }, study: 2, town: [] },
  ].map(p => ({ ...p, land: 0, win: 0 }));
  const b = { mode, round: 1, first: 0, dice: null, P, flags: {}, gems: {}, plans: [[], []], over: false, U: P.flatMap((p, i) => ROLES.map(role => ({ p: i, role, at: MINI.homes[i] || MINI.homes[0], hp: p.hearts, rest: 0, card: 0, more: 0, safe: false, seen: false }))) };
  if (mode !== 'land') startQuest(b, s);
  return b;
}
// 주사위. 같은 수가 나오면 다시 굴립니다. 큰 수가 먼저이고, 턴마다 순서를 뒤집습니다.
function rollDice(b, rnd = Math.random) { let d; do d = b.P.map(() => 1 + Math.floor(rnd() * 6)); while (d[0] === d[1]); b.dice = d; b.first = d[0] > d[1] ? 0 : 1; }
const orderOf = b => ((b.first + b.round) % 2 ? [0, 1] : [1, 0]);
const starAt = x => { const i = MINI.stars.findIndex(a => sameHex(a, x)); return i < 0 ? 0 : i ? 2 : 4; };
// 보석. 먹으면 힘 카드가 한 장 생기고, regrow턴 뒤에 다시 자랍니다. gemWait는 남은 턴 수, 보석 칸이 아니면 -1입니다.
const gemWait = (b, x) => (MINI.gem.includes(hx(...x)) ? Math.max(0, (b.gems[hx(...x)] || 0) - b.round) : -1);
function eatGem(b, u) { if (u.rest || gemWait(b, u.at)) return false; b.gems[hx(...u.at)] = b.round + MINI.regrow; b.P[u.p].study++; return true; }
const scoreOf = (b, i) => (b.mode === 'carry' ? b.P[i].haul : b.P[i].land + b.P[i].win);
const unitAt = (b, x, p) => b.U.find(u => u.p === p && !u.rest && sameHex(u.at, x));
const isHome = x => MINI.homes.findIndex(h => sameHex(h, x));
const bowNear = (b, u, at = u.at) => (b.U.some(a => a !== u && a.p === u.p && a.role === 'bow' && !a.rest && hexFar(a.at, at) === 1) ? 1 : 0);
// 겨루는 힘. 지키는 쪽은 수비대의 도움을 받습니다. 쏠 때는 옆의 궁수대가 돕지 않습니다.
function powerOf(b, u, foe, kind, card = u.card) {
  const guarding = kind === 'defend' || kind === 'shot', near = kind === 'shoot' || kind === 'shot' ? 0 : kind === 'attack' ? bowNear(b, u, foe.at) : bowNear(b, u);
  return 3 + (BEATS[u.role] === foe.role ? 2 : 0) + (guarding && u.role === 'guard' ? 1 : 0) + near + card;
}
// 정해 둔 일을 마친 뒤에 있을 자리
const planOf = (b, u) => b.plans[u.p].find(o => o.u === b.U.indexOf(u));
const aheadOf = (b, u) => { const o = planOf(b, u); return o && o.kind !== 'shoot' && !(o.kind === 'fight' && isCoop(b)) ? o.at : u.at; };
// 이 부대가 할 수 있는 일: 가기, 겨루기, 쏘기
function choicesOf(b, u) {
  const out = [], coop = isCoop(b), steps = STEPS[u.role] + u.more; if (u.rest) return out;
  for (const x of MINI.tiles) {
    const d = hexFar(u.at, x), h = isHome(x); if (!d || MINI.hill.includes(hx(...x))) continue;
    const foe = b.U.find(a => a.p !== u.p && !a.rest && sameHex(a.at, x)), can = foe && coop ? !!standAt(b, u, x) : walkFar(u.at, x) <= steps;
    if (foe) { if (u.load) continue; if (h < 0 && can) out.push({ kind: 'fight', at: x, foe }); if (h < 0 && u.role === 'bow' && d <= 2) out.push({ kind: 'shoot', at: x, foe }); }
    else if (can && (h < 0 || h === u.p) && (h === u.p || !b.U.some(a => a !== u && a.p === u.p && !a.rest && sameHex(aheadOf(b, a), x)))) out.push({ kind: 'move', at: x });
  }
  return out;
}
function plantFlag(b, u) { if (starAt(u.at) && !u.rest) { const k = hx(...u.at), was = b.flags[k]; b.flags[k] = u.p; return was !== u.p; } return false; }
function hurt(b, u, home) {
  if (u.safe) u.safe = false; else u.hp--;
  dropLoot(b, u);
  if (u.hp <= 0) { u.rest = 2; u.at = MINI.homes[u.p]; u.card = u.more = 0; return true; }
  if (home) u.at = MINI.homes[u.p];
  return false;
}
// 부대 하나의 일을 하고, 화면이 보여 줄 내용을 돌려줍니다.
function starAct(b, u, c) {
  const ev = { kind: c.kind, u, foe: c.foe, from: u.at, to: c.at };
  if (c.kind === 'move') { u.at = c.at; u.more = 0; ev.flag = plantFlag(b, u); ev.gem = eatGem(b, u); ev.loot = takeLoot(b, u); return ev; }
  if (isCoop(b)) return strike(b, u, c, ev);
  const shoot = c.kind === 'shoot', foe = c.foe; ev.foeFrom = foe.at;
  ev.power = [powerOf(b, u, foe, shoot ? 'shoot' : 'attack'), powerOf(b, foe, u, shoot ? 'shot' : 'defend')]; ev.cards = [u.card, foe.card];
  u.card = foe.card = u.more = 0; foe.seen = false;
  const [x, y] = ev.power; ev.won = x > y ? u.p : x < y && !shoot ? foe.p : -1;
  if (ev.won >= 0) b.P[ev.won].win++;
  if (x > y) { ev.down = hurt(b, foe, !shoot); if (!shoot) { u.at = c.at; ev.flag = plantFlag(b, u); ev.gem = eatGem(b, u); ev.loot = takeLoot(b, u); } }
  else if (x < y && !shoot) ev.down = hurt(b, u, false);
  return ev;
}
function hideCard(b, u, kind) {
  const p = b.P[u.p]; if (u.card || u.rest) return false;
  if (kind === 'study') { if (!p.study) return false; p.study--; u.card = 2; } else { if (!p.arms[u.role]) return false; u.card = p.arms[u.role]; p.arms[u.role] = 0; }
  u.seen = false; return true;
}
function townCard(b, id, u) {
  const p = b.P[0]; if (!p.town.includes(id)) return '이미 쓴 카드예요.';
  if (id === 'train') { if (!u || u.rest) return '움직일 부대를 먼저 골라요.'; u.more = 2; }
  if (id === 'hut') { if (!u || u.rest) return '지켜 줄 부대를 먼저 골라요.'; u.safe = true; }
  if (id === 'farm') { const r = b.U.find(a => !a.p && a.rest); if (!r) return '쉬는 부대가 있을 때 쓸 수 있어요.'; r.rest = 0; r.hp = p.hearts; }
  if (id === 'lab') { const l = b.U.filter(a => a.p && a.card); if (!l.length) return '상대가 숨긴 카드가 아직 없어요.'; l.forEach(a => { a.seen = true; }); }
  p.town = p.town.filter(x => x !== id); return null;
}
// 할 일 정하기. 같은 부대를 다시 정하면 새로 정한 것이 마지막 순서가 됩니다.
function setPlan(b, u, c) { const i = b.U.indexOf(u); b.plans[u.p] = b.plans[u.p].filter(o => o.u !== i); if (c) b.plans[u.p].push({ u: i, kind: c.kind, at: c.at, foe: c.foe ? b.U.indexOf(c.foe) : -1 }); }
// 정한 일 하나를 지금 판에 맞춰 합니다. 가려던 칸에 상대가 있으면 겨루고, 상대가 떠났으면 그 칸으로 갑니다. 할 수 없으면 null.
function runPlan(b, o) {
  const u = b.U[o.u]; if (u.rest) return null;
  if (o.kind === 'stay') { u.brace = u.role === 'guard'; const loot = takeLoot(b, u); return loot ? { kind: 'move', u, from: u.at, to: u.at, loot } : null; }
  const all = { ...b, plans: b.P.map(() => []) }, list = choicesOf(all, u);
  if (isCoop(b) && o.kind !== 'move' && b.U[o.foe].rest) { const other = list.filter(x => x.kind === o.kind).sort((x, y) => x.foe.hp - y.foe.hp)[0]; return other ? starAct(b, u, other) : { kind: 'miss', u }; }
  const c = o.kind === 'shoot' ? list.find(x => x.kind === 'shoot' && x.foe === b.U[o.foe]) : list.find(x => x.kind !== 'shoot' && sameHex(x.at, o.at));
  return c ? starAct(b, u, c) : { kind: 'miss', u };
}
// 턴을 마칩니다. 땅 점수를 주고, 쉬는 부대는 한 턴을 쉰 뒤 돌아옵니다.
function endRound(b) {
  const gain = b.P.map(() => 0);
  for (const [k, p] of Object.entries(b.flags)) gain[p] += starAt(k.split(',').map(Number));
  gain.forEach((n, i) => { b.P[i].land += n; });
  b.plans = b.P.map(() => []);
  for (const u of b.U) { u.more = 0; u.brace = false; if (!u.foe && u.rest && !--u.rest) u.hp = b.P[u.p].hearts; }
  if (b.mode !== 'land') endQuest(b);
  if (b.round >= MINI.rounds) b.over = true; if (!b.over) { b.round++; if (b.mode !== 'land') nextQuest(b); }
  return gain;
}
const starResult = b => { if (isCoop(b)) return questWon(b) ? 'win' : 'lose'; const d = scoreOf(b, 0) - scoreOf(b, 1) || b.P[0].land - b.P[1].land || (b.mode === 'carry' ? b.P[0].win - b.P[1].win : 0); return d > 0 ? 'win' : d < 0 ? 'lose' : 'draw'; };

// 컴퓨터의 생각. dizzy가 클수록 엉뚱한 곳에도 갑니다. 상대가 숨긴 카드의 힘은 모르고 1로 어림합니다.
function starThink(b, u, dizzy, rnd = Math.random) {
  const fuzz = () => -Math.log(-Math.log(rnd() || .5)) * dizzy, p = b.P[u.p], ready = u.card || p.arms[u.role] || (p.study ? 2 : 0), left = MINI.rounds - b.round + 1;
  const hunt = b.mode === 'carry' ? lootSense(b, u) : null;
  const jewel = x => (left > 2 && !gemWait(b, x) ? 1.6 : 0);
  const pull = x => (hunt ? hunt.pull(x) : 0) + Math.max(0, ...MINI.stars.map(a => starAt(a) * (b.flags[hx(...a)] === u.p ? .3 : .9) / (1 + walkFar(x, a))), ...MINI.gem.map(k => { const a = k.split(',').map(Number); return jewel(a) / (1 + walkFar(x, a)); })), risk = x => b.U.reduce((n, a) => n + (a.p !== u.p && !a.rest && walkFar(a.at, x) <= STEPS[a.role] ? (BEATS[a.role] === u.role ? .7 : BEATS[u.role] === a.role ? 0 : .3) : 0), 0);
  const land = x => (hunt ? hunt.land(x) : 0) + (sameHex(x, u.at) ? 0 : jewel(x)) + starAt(x) * (b.flags[hx(...x)] === u.p ? .5 : 1.5);
  let best = { v: land(u.at) + pull(u.at) - risk(u.at) + fuzz(), c: null };
  for (const c of choicesOf(b, u)) {
    let v = fuzz(), gap = 9;
    if (c.kind === 'move') v += land(c.at) + pull(c.at) - risk(c.at);
    else {
      const shoot = c.kind === 'shoot'; gap = powerOf(b, u, c.foe, shoot ? 'shoot' : 'attack', ready) - powerOf(b, c.foe, u, shoot ? 'shot' : 'defend', c.foe.card ? 1 : 0);
      if (gap <= 0) v -= 6; else v += (shoot ? land(u.at) + pull(u.at) - risk(u.at) + 1 : land(c.at) + pull(c.at) - risk(c.at) + 1.5) + (c.foe.hp === 1 ? 2 : 0) + (c.foe.load ? 7 : 0) + starAt(c.at) / 4;
    }
    if (v > best.v) best = { v, c };
  }
  // 카드: 이기려면 필요할 때, 또는 노란 땅을 지킬 때 숨겨 둡니다.
  const c = best.c, hide = () => { if (!hideCard(b, u, 'arm')) hideCard(b, u, 'study'); };
  if (!u.card && c && c.kind !== 'move') { const s = c.kind === 'shoot'; if (powerOf(b, u, c.foe, s ? 'shoot' : 'attack', 0) <= powerOf(b, c.foe, u, s ? 'shot' : 'defend', c.foe.card ? 1 : 0)) hide(); }
  else if (!u.card && (starAt(c ? c.at : u.at) || u.load) && rnd() < 1.6 / left) hide();
  return c;
}
// 컴퓨터가 부대들의 할 일을 정합니다. 상대가 이번에 무엇을 정했는지는 모릅니다. 숨기는 카드도 함께 돌려줍니다.
function autoPlan(b, p, dizzy, units = b.U.filter(u => u.p === p && !u.ally), rnd = Math.random) {
  const c = structuredClone(b), think = isCoop(b) ? questThink : starThink, ids = units.map(u => b.U.indexOf(u));
  for (const i of ids) { const u = c.U[i]; if (!u.rest) setPlan(c, u, think(c, u, dizzy, rnd)); }
  return { orders: c.plans[p], units: ids.map(i => [i, c.U[i].card]), arms: c.P[p].arms, study: c.P[p].study };
}
function applyPlan(b, p, a) { b.plans[p] = a.orders; for (const [i, card] of a.units) { if (card !== b.U[i].card) b.U[i].seen = false; b.U[i].card = card; } b.P[p].arms = a.arms; b.P[p].study = a.study; }
// 가이드. 우리 부대 셋의 계획을 여러 개 지어내고, 선생님과 몇 턴을 미리 겨뤄 보아 점수가 가장 좋은 것을 고릅니다.
// 선생님이 실제로 정한 것은 보지 않습니다. 한 번 부를 때마다 계획 하나를 살피므로 화면이 멈추지 않습니다.
function* guidePlans(b, tries = 14, games = 5, rounds = 3) {
  let best = null;
  if (isCoop(b)) return void (yield autoPlan(b, 0, .01));
  for (let i = 0; i < tries; i++) {
    const a = autoPlan(b, 0, i ? .3 + i / tries : .01); let v = 0;
    for (let g = 0; g < games; g++) {
      const c = structuredClone(b); applyPlan(c, 0, structuredClone(a));
      for (let r = 0; r < rounds && !c.over; r++) { if (r) applyPlan(c, 0, autoPlan(c, 0, .5)); applyPlan(c, 1, autoPlan(c, 1, TEACHER_DIZZY)); for (const p of orderOf(c)) for (const o of c.plans[p]) runPlan(c, o); endRound(c); }
      const hold = p => c.mode === 'carry' ? c.U.reduce((n, u) => n + (u.p === p && u.load ? 1.2 / walkFar(u.at, MINI.homes[p]) : 0), 0) : Object.entries(c.flags).reduce((n, [k, q]) => n + (q === p ? starAt(k.split(',').map(Number)) : 0), 0);
      v += scoreOf(c, 0) - scoreOf(c, 1) + (c.over ? 0 : (hold(0) - hold(1)) * .8);
    }
    if (!best || v > best.v) best = { v, a }; yield best.a;
  }
}
// 부대 하나에게 해 줄 말. 추천할 일이 이제 안 되면 그 자리에서 다시 고릅니다.
function adviseStar(b, u, plan) {
  const i = b.U.indexOf(u), o = plan?.orders.find(x => x.u === i), list = choicesOf(b, u); let pick = o && list.find(x => x.kind === o.kind && sameHex(x.at, o.at));
  let need = plan ? plan.units.find(x => x[0] === i)?.[1] : 0;
  if (!plan || o && !pick) { const c = structuredClone(b), v = c.U[i], t = (isCoop(b) ? questThink : starThink)(c, v, .2); pick = t && list.find(x => x.kind === t.kind && sameHex(x.at, t.at)); need = v.card; }
  const p = b.P[u.p], card = !u.card && need ? p.arms[u.role] === need ? 'arm' : p.study ? 'study' : p.arms[u.role] ? 'arm' : null : null;
  if (b.mode !== 'land') return adviseQuest(b, u, pick, card);
  if (!pick) return { c: { kind: 'stay', at: u.at }, card, why: starAt(u.at) ? '이 땅을 지키는 게 좋아요' : '이번에는 제자리가 좋아요' };
  const k = hx(...pick.at), n = starAt(pick.at), own = b.flags[k];
  const why = pick.kind === 'shoot' ? '멀리서 쏘면 우리는 다치지 않아요' : pick.kind === 'fight' ? card ? '카드를 숨기고 겨뤄 봐요' : '우리 힘이 세요. 겨뤄 봐요'
    : n && own === u.p ? '우리 땅을 지키러 가요' : n && own != null ? '선생님 깃발을 우리 깃발로 바꿔요' : n ? `깃발을 꽂으면 턴마다 ${n}점이에요` : !gemWait(b, pick.at) ? '보석을 먹으면 힘 카드가 한 장 생겨요' : isHome(pick.at) === u.p ? '본부로 물러나는 게 안전해요' : '좋은 땅으로 가는 길이에요';
  return { c: pick, card, why };
}
const TEACHER_DIZZY = 1.45, CARRY_DIZZY = 2; // 선생님의 봐주는 정도. 클수록 쉬워집니다.
