// 땅따먹기 말고 다른 전투의 규칙입니다. 판, 이동, 카드, 계획은 star.js를 함께 씁니다.
// guard 마을 지키기: 몰려오는 먹구름을 선생님과 함께 막습니다. 내가 지은 성벽과 탑이 도와줍니다.
// boss 대장 괴물 잡기: 대장이 때릴 칸을 미리 보고 피하면서 힘을 모아 쓰러뜨립니다.
// carry 보물 나르기: 보물을 본부로 먼저 세 개 옮기면 이깁니다.
const BATTLES = [
  { id: 'land', name: '별빛 땅따먹기', art: 'battle/land', text: '노란 땅에 깃발을 꽂아 점수를 모아요' },
  { id: 'guard', name: '마을 지키기', art: 'battle/guard', text: '선생님과 한편이 되어 먹구름을 막아요' },
  { id: 'boss', name: '대장 괴물 잡기', art: 'battle/boss', text: '셋이 힘을 모아 대장 먹구름을 물리쳐요' },
  { id: 'carry', name: '보물 나르기', art: 'battle/carry', text: '보물을 우리 본부로 먼저 옮겨요' },
];
const BATTLE_WEEK = ['land', 'guard', 'boss', 'carry', 'land', 'guard', 'boss']; // 월요일부터
const battleToday = s => BATTLE_WEEK[(new Date(today(s) + 'T12:00').getDay() + 6) % 7];
const isCoop = b => b.mode === 'guard' || b.mode === 'boss';
const HAUL_GOAL = 3, LOOT_WAIT = 2;
// 먹구름. hp는 깎아야 하는 힘입니다.
const CLOUDS = { small: { name: '꼬마 먹구름', hp: 5, step: 2 }, wind: { name: '바람 먹구름', hp: 3, step: 3 }, big: { name: '천둥 먹구름', hp: 9, step: 1 }, boss: { name: '대장 먹구름', hp: 50 } };
const NEST = [[1, 0], [2, -1], [1, 1], [2, 0]]; // 먹구름이 나오는 칸
const WAVES = [['small', 'small', 'wind'], ['wind', 'small'], ['small', 'wind', 'wind'], ['big', 'wind'], ['small', 'wind', 'wind'], ['big', 'small', 'wind'], ['small', 'wind', 'wind'], ['big', 'wind', 'wind'], ['wind', 'wind'], []];
const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], inBoard = x => MINI.tiles.some(t => sameHex(t, x));
const foesOf = b => b.U.filter(u => u.foe && !u.rest), matesOf = b => b.U.filter(u => !u.p && !u.rest);
const inDanger = (b, x) => !!b.danger?.some(d => sameHex(d, x));

function startQuest(b, s) {
  const own = id => +s.town.some(x => x.id === id);
  if (b.mode === 'carry') { b.P.forEach(p => { p.haul = 0; }); b.loot = MINI.loot.map(at => ({ home: at, at, wait: 0 })); return; }
  b.U = b.U.filter(u => !u.p); b.kills = 0;
  if (b.mode === 'guard') {
    b.gate = b.gateMax = 3 + own('wall') + own('rampart'); b.tower = 2 * own('beacon') + 2 * own('tower');
    b.tough = HARD[eraOf(s.growth)];
    b.U.push(...[['guard', [-3, 1]], ['bow', [-2, -1]]].map(([role, at]) => ({ p: 0, ally: true, role, at, hp: 2, rest: 0, card: 0, more: 0, safe: false, seen: false })));
    spawn(b);
  } else {
    b.force = Math.min(3, Math.floor(weekCount(s) / 4)); // 이번 주 공부 4개마다 힘 +1
    b.U.push({ ...cloud('boss', [0, 0]) }); aimBoss(b);
  }
}
const HARD = [1, 2, 3, 5, 6, 7]; // 시대마다 먹구름에 더하는 힘
const cloud = (kind, at, more = 0) => ({ p: 1, foe: true, role: kind, at, hp: CLOUDS[kind].hp + more, max: CLOUDS[kind].hp + more, rest: 0, card: 0, more: 0, safe: false, seen: false });
function spawn(b) {
  for (const kind of WAVES[b.round - 1] || []) { const at = NEST.find(x => !b.U.some(u => !u.rest && sameHex(u.at, x))); if (at) b.U.push(cloud(kind, at, b.tough)); else (b.late ||= []).push(kind); }
}
// 대장이 이번 턴 끝에 때릴 칸. 할 일을 정하기 전에 미리 보여 줍니다. 힘이 절반 아래면 두 가지를 함께 씁니다.
function aimBoss(b, rnd = Math.random) {
  const ring = AROUND, i = Math.floor(rnd() * 6), side = [0, 1, 2].map(n => AROUND[(i + n) % 6]);
  const near = () => ring, breath = () => [...side, ...side.map(([q, r]) => [q * 2, r * 2]), ...[0, 1].map(n => [side[n][0] + side[n + 1][0], side[n][1] + side[n + 1][1]])], bolt = () => matesOf(b).map(u => u.at);
  const list = [near, breath, bolt], k = Math.floor(rnd() * 3), boss = b.U.find(u => u.foe), pick = boss.hp * 2 <= boss.max ? [list[k], list[(k + 1) % 3]] : [list[k]];
  const mark = list => { const seen = new Set(); b.skills = list.map(f => f.name); return list.flatMap(f => f()).filter(x => { const key = hx(...x); return inBoard(x) && isHome(x) < 0 && !MINI.hill.includes(key) && !seen.has(key) && seen.add(key); }); };
  b.danger = mark(pick); if (!b.danger.length) b.danger = mark([near]); // 모두 본부에 있으면 번개 대신 둘레를 때립니다
}

// 먹구름에게 주는 힘
const strikeOf = (b, u, card = u.card) => 3 + (u.role === 'rush' ? 1 : 0) + (b.force || 0) + card;
// 겨루러 갈 때 설 칸. 바로 옆이면 제자리입니다.
function standAt(b, u, x) {
  if (hexFar(u.at, x) === 1) return u.at;
  const reach = STEPS[u.role] + u.more - 1, free = MINI.tiles.filter(t => hexFar(t, x) === 1 && isHome(t) < 0 && walkFar(u.at, t) <= reach && !b.U.some(a => a !== u && !a.rest && (sameHex(a.at, t) || !a.p && sameHex(aheadOf(b, a), t))));
  return free.sort((p, q) => inDanger(b, p) - inDanger(b, q) || walkFar(u.at, p) - walkFar(u.at, q))[0] || null;
}
function hitCloud(b, foe, n) { foe.hp -= n; if (foe.hp > 0) return false; foe.hp = 0; foe.rest = 99; b.kills++; return true; }
function strike(b, u, c, ev) {
  if (c.kind === 'fight') { u.at = ev.to = standAt(b, u, c.at) || u.at; ev.gem = eatGem(b, u); }
  ev.foeFrom = c.foe.at; ev.hit = strikeOf(b, u); u.card = u.more = 0; ev.down = hitCloud(b, c.foe, ev.hit); return ev;
}
// 먹구름에게 맞기. 제자리를 지킨 수비대는 한 번 막습니다.
function bite(b, u) { if (u.brace) { u.brace = false; return { u, blocked: true }; } return { u, blocked: false, down: hurt(b, u, false) }; }
// 먹구름의 차례. 한 가지 일을 할 때마다 화면이 보여 줄 내용을 내놓습니다.
function* foeSteps(b) {
  if (b.mode === 'boss') { const boss = foesOf(b)[0]; if (boss) yield { kind: 'smash', u: boss, tiles: b.danger, skills: b.skills || ['near'], hits: matesOf(b).filter(u => inDanger(b, u.at)).map(u => ({ at: u.at, ...bite(b, u) })) }; return; }
  const home = MINI.homes[0], order = () => foesOf(b).sort((a, z) => walkFar(a.at, home) - walkFar(z.at, home));
  const near = order()[0]; if (b.tower && near && walkFar(near.at, home) < 5) { const at = near.at; yield { kind: 'tower', u: near, foe: near, at, hit: b.tower, down: hitCloud(b, near, b.tower) }; }
  const held = new Set();
  for (const f of order()) for (let n = 0; n < CLOUDS[f.role].step && !f.rest; n++) {
    if (b.gate <= 0) return;
    const by = matesOf(b).filter(u => isHome(u.at) < 0 && hexFar(u.at, f.at) === 1), hold = by.find(u => u.role === 'guard' && !held.has(u)), d = walkFar(f.at, home);
    if (hold) { const at = hold.at; held.add(hold); yield { kind: 'bite', u: f, at, hit: bite(b, hold) }; break; }
    if (d === 1) { b.gate = Math.max(0, b.gate - (f.role === 'big' ? 2 : 1)); f.rest = 99; yield { kind: 'gate', u: f, from: f.at }; break; }
    const next = AROUND.map(([q, r]) => [f.at[0] + q, f.at[1] + r]).filter(x => inBoard(x) && walkFar(x, home) < d), open = next.find(x => !b.U.some(u => !u.rest && sameHex(u.at, x)));
    if (open) { const from = f.at; f.at = open; yield { kind: 'crawl', u: f, from, to: open }; continue; }
    const wall = by.find(u => next.some(x => sameHex(x, u.at))); if (wall) { const at = wall.at; yield { kind: 'bite', u: f, at, hit: bite(b, wall) }; }
    break;
  }
}
const questWon = b => (b.mode === 'guard' ? b.gate > 0 : !foesOf(b).length);
function endQuest(b) {
  if (b.mode === 'guard') { if (b.gate <= 0 || !foesOf(b).length && !b.late?.length && !WAVES.slice(b.round).some(w => w.length)) b.over = true; }
  else if (b.mode === 'boss') { if (!foesOf(b).length) b.over = true; }
  else { if (b.P.some(p => p.haul >= HAUL_GOAL)) b.over = true; for (const l of b.loot) if (l.wait && !--l.wait) l.at = l.home; }
}
function nextQuest(b) { if (b.mode === 'guard') { const late = b.late || []; b.late = []; spawn(b); for (const k of late) { const at = NEST.find(x => !b.U.some(u => !u.rest && sameHex(u.at, x))); if (at) b.U.push(cloud(k, at, b.tough)); else b.late.push(k); } } else if (b.mode === 'boss') aimBoss(b); }

// ── 보물 ── load는 들고 있는 보물의 번호 + 1입니다. 보물을 들면 겨룰 수 없습니다.
function takeLoot(b, u) {
  if (!b.loot || u.rest) return null;
  if (u.load) { if (isHome(u.at) !== u.p) return null; const l = b.loot[u.load - 1]; u.load = 0; l.wait = LOOT_WAIT; b.P[u.p].haul++; return 'home'; }
  const i = b.loot.findIndex((l, n) => l.at && !l.wait && sameHex(l.at, u.at) && !b.U.some(a => a.load === n + 1)); if (i < 0) return null;
  b.loot[i].at = null; u.load = i + 1; return 'take';
}
function dropLoot(b, u) { if (!u.load) return; b.loot[u.load - 1].at = u.at; u.load = 0; }
// 컴퓨터가 보물을 보는 눈
function lootSense(b, u) {
  const home = MINI.homes[u.p]; if (u.load) return { land: () => 0, pull: x => 9 - 3 * walkFar(x, home) };
  const taken = x => b.U.some(a => a !== u && a.p === u.p && !a.rest && sameHex(aheadOf(b, a), x)), free = b.loot.filter(l => l.at && !taken(l.at)), thieves = b.U.filter(a => a.p !== u.p && a.load && !a.rest);
  return { land: x => (free.some(l => sameHex(l.at, x)) ? 5 : 0), pull: x => Math.max(0, ...free.map(l => 5 / (1 + walkFar(x, l.at))), ...thieves.map(a => 5 / (1 + walkFar(x, a.at)))) };
}

// ── 함께 싸울 때 컴퓨터의 생각 ── 선생님 부대, 시간이 다 된 부대, 가이드가 씁니다.
function questThink(b, u, dizzy, rnd = Math.random) {
  const fuzz = () => -Math.log(-Math.log(rnd() || .5)) * dizzy, home = MINI.homes[0], foes = foesOf(b), p = b.P[0], spare = u.ally || u.card ? 0 : p.arms[u.role] || (p.study ? 2 : 0);
  const rush = f => 6 / Math.max(1, walkFar(f.at, home)), want = u.role === 'bow' ? 2 : 1;
  const place = (x, stay) => {
    if (b.mode === 'boss') { const far = foes[0] ? Math.abs(hexFar(x, foes[0].at) - want) : 0; return -far * 1.2 - (inDanger(b, x) && !(stay && u.role === 'guard') ? 5 : 0) + (!stay && !gemWait(b, x) ? 1.5 : 0); }
    const goal = foes.length ? Math.max(...foes.map(f => rush(f) - Math.abs(hexFar(x, f.at) - want) * 1.3)) : -walkFar(x, [-1, 0]), touch = u.role === 'guard' ? 0 : foes.filter(f => hexFar(f.at, x) === 1).length;
    return goal - touch * .7 + (!stay && !gemWait(b, x) ? 1 : 0);
  };
  let best = { v: place(u.at, true) + fuzz(), c: null };
  for (const c of choicesOf(b, u)) {
    let v = fuzz();
    if (c.kind === 'move') v += place(c.at, false);
    else { const n = strikeOf(b, u, u.card || spare); v += place(c.kind === 'fight' ? standAt(b, u, c.at) : u.at, false) + Math.min(n, c.foe.hp) + (n >= c.foe.hp ? 2.5 : 0); }
    if (v > best.v) best = { v, c };
  }
  const c = best.c; if (spare && c && c.kind !== 'move' && c.foe.hp > strikeOf(b, u, 0)) if (!hideCard(b, u, 'arm')) hideCard(b, u, 'study');
  return c;
}
function adviseQuest(b, u, pick, card) {
  const safe = inDanger(b, u.at);
  if (!pick) return { c: { kind: 'stay', at: u.at }, card, why: b.mode === 'carry' ? '이번에는 제자리가 좋아요' : u.role === 'guard' ? '제자리를 지키면 공격을 한 번 막아요' : '여기서 기다리는 게 안전해요' };
  const loot = b.loot?.some(l => l.at && sameHex(l.at, pick.at));
  const why = b.mode === 'carry' ? u.load ? '보물을 들고 본부로 돌아가요' : pick.kind !== 'move' ? pick.foe.load ? '보물을 든 상대를 막아요' : '길을 막는 상대와 겨뤄 봐요' : loot ? '보물을 집으러 가요' : !gemWait(b, pick.at) ? '보석을 먹으면 힘 카드가 생겨요' : '보물로 가는 길이에요'
    : pick.kind === 'shoot' ? '멀리서 쏘면 안전해요' : pick.kind === 'fight' ? card ? '힘 카드를 쓰면 더 많이 깎아요' : '지금 때릴 수 있어요' : safe ? '빨간 칸은 위험해요. 여기로 피해요' : !gemWait(b, pick.at) ? '보석을 먹으면 힘 카드가 생겨요' : b.mode === 'guard' ? '마을로 오는 길을 막아요' : '대장에게 다가가요';
  return { c: pick, card, why };
}
