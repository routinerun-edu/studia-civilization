// 내 도시와 친구 도시. 한가운데 광장을 두고 구역이 네 방향으로 나뉩니다.
// 땅, 길, 성벽, 바깥 숲은 한 번만 그려 두고(cityGround) 건물과 주민만 매번 그립니다.
const MID = 12;
// 건물 사이를 벌리는 배율. 저장된 건물 자리(칸 번호)는 그대로 두고 화면에서만 넓힙니다.
const WIDE = 1.3, wideOf = view => (view.isle ? ISLE_WIDE : WIDE), hallOf = view => (view.isle ? ISLE_HALL : [MID, MID]);
const WILD = {
  solar: ['land/palm', 'land/palm', 'decor/rocks'], athena: ['decor/pine', 'land/olive', 'decor/flowers'], hanul: ['decor/pine', 'decor/cherry', 'decor/flowers'],
  nordic: ['land/snowpine', 'land/snowpine', 'decor/rocks'], terra: ['land/crystal', 'decor/pine', 'decor/pine'],
};
const HILL = { solar: 'land/dune', athena: 'land/hill', hanul: 'land/hill', nordic: 'land/snowmount', terra: 'land/crystalhill' };
// 집이 들어서는 순서. 0과 1은 살림집, 2는 큰 집, 3은 쉼터입니다.
const HOME_KIND = [0, 1, 3, 1, 0, 2, 1];
const homeArt = (land, i) => `home/${land}${HOME_KIND[i % 7]}`;
// 도시를 보여 주기 전에 준비할 그림
const cityArt = (land, stage) => [...[0, 1, 2, 3].map(i => `home/${land}${i}`), ...WILD[land], HILL[land], 'land/gate-wood', 'land/tower-wood', 'land/gate-stone', 'land/tower-stone', ...[walkOf(land), 'guard' + stage, 'go-' + land, 'hi-' + land].map(k => MOTION[k][0])];
const HOMES = [[9.2, 14.8], [9.2, 17.6], [5, 16.7], [9.2, 20.3], [1.2, 16.8], [5.2, 20.4], [6.4, 22.3]];
const TOWN_TREES = [[6.2, 9.3, 0], [9.4, 6.4, 1], [2, 9.2, 1], [20.6, 23, 2]];
const ICONS = { farm: 'tech/gather', well: 'tech/water', mill: 'tech/field', library: 'tech/writing', lab: 'tech/gear', wall: 'tech/guard', hut: 'tech/post', fire: 'tech/signal', temple: 'tech/law', train: 'tech/steam', power: 'tech/energy', rocket: 'tech/orbit', beacon: 'tech/scout', smith: 'tech/stone', stable: 'decor/flag', rampart: 'tech/guard', depot: 'tech/gather', tower: 'tech/radar', hangar: 'tech/gear' };
// 건물 위 말풍선을 누르면 이야기할 사람. 나머지 수비대 건물은 수비대가 맡습니다.
const WORKER = { well: 'water', temple: 'scholar' };
const workerOf = id => WORKER[id] || jobOf(id)?.id || (byId(BUILDINGS, id).zone === 'guard' ? 'guard' : 'villager');

// 매끄러운 잡음. 땅 색과 나무 자리를 자연스럽게 흩뜨립니다.
function noise(x, y, s = 1) {
  const f = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, m = t => t * t * (3 - 2 * t);
  return (f(i, j) * (1 - m(a)) + f(i + 1, j) * m(a)) * (1 - m(b)) + (f(i, j + 1) * (1 - m(a)) + f(i + 1, j + 1) * m(a)) * m(b);
}
const cityAt = (tw, ox, oy) => (u, v) => [ox + (u - v) * tw / 2, oy + (u + v) * tw * .28];

function townOf(ids) {
  const s = { town: [] };
  for (const id of ids) { const spot = firstFree(s, id); if (spot) s.town.push({ id, x: spot[0], y: spot[1] }); }
  return s.town;
}
function viewOf(s) {
  const v = { kind: 'city', land: s.tribe, buddy: s.tribe, era: eraOf(s.growth), stage: army(s).stage, town: s.town, techs: s.techs.length, looks: looksOf(s), crew: crewOf(s.town, eraOf(s.growth)), mine: true, lighthouse: helpTotal(s) >= HELP_GOAL };
  v.actors = cityActors(v); return v;
}
function friendView(f) {
  const v = { kind: 'city', land: f.tribe, buddy: f.tribe, era: f.era, stage: f.era, town: townOf(f.town), techs: 1, looks: looksOfEra(f.era), crew: { left: 1 + f.era + f.town.filter(id => id === 'hut').length, rest: new Set() } };
  v.actors = cityActors(v); return v;
}

// 광장 둘레와 네 갈래 길의 갈림점. 주민은 이 길로만 다닙니다.
const ROADS = (() => {
  const r = 2.7, m = MID, p = [[m - r, m - r], [m, m - r], [m + r, m - r], [m + r, m], [m + r, m + r], [m, m + r], [m - r, m + r], [m - r, m], [m, 2], [22.5, m], [m, 22.5], [2, m]];
  const next = p.map((_, i) => (i < 8 ? [(i + 1) % 8, (i + 7) % 8] : []));
  [[1, 8], [3, 9], [5, 10], [7, 11]].forEach(([a, b]) => { next[a].push(b); next[b].push(a); });
  return { p, next };
})();
function cityActors(view) {
  // 주민이 모자라 쉬는 건물에서는 일꾼이 나오지 않습니다.
  const list = [], has = id => view.town.filter(b => b.id === id && !view.crew.rest.has(b));
  has('farm').forEach((f, i) => list.push({ role: 'farmer', u: f.x + (i % 2 ? .1 : 1.35), v: f.y + (i % 2 ? 1.4 : .2), seed: i * 1.7, flip: !(i % 2) }));
  has('mill').forEach((b, i) => list.push({ role: 'farmer', u: b.x + 1.4, v: b.y + .5, seed: i + .8 }));
  [...has('library'), ...has('lab')].forEach((b, i) => list.push({ role: 'scholar', u: b.x + 1.4, v: b.y + .5, seed: i * .4 }));
  [...has('train'), ...has('power'), ...has('rocket')].forEach((b, i) => list.push({ role: 'tech', u: b.x + .3, v: b.y + 1.45, seed: i * .9 }));
  if (!list.some(a => a.role === 'scholar') && view.techs) list.push({ role: 'scholar', u: 8.6, v: 11, seed: .2 });
  if (has('well').length) { const w = has('well')[0], f = has('farm')[0]; list.push({ role: 'water', path: f ? [[w.x + 1.1, w.y + 1.1], [f.x + 1.5, f.y + 1.2]] : [[w.x + 1.1, w.y + 1.1], [15.4, 12]], seed: .7 }); }
  for (let i = 0; i < Math.max(2, Math.min(9, view.crew.left)); i++) list.push({ role: 'villager', road: true, seed: i * .23 });
  // 훈련장: 본부의 수비대 2명에, 요새와 훈련소와 망루에서 나온 부대가 더해집니다. 궁수대는 과녁을 쏩니다.
  const squads = ['guard', ...(has('wall').length ? ['guard'] : []), ...(has('stable').length ? ['rush'] : [])];
  squads.forEach((job, i) => [1, -1].forEach(side => list.push({ role: 'soldier', job, u: 16 + i * 1.9, v: side > 0 ? 7 : 8.9, side, seed: i * .5 })));
  if (has('rampart').length) for (const i of [0, 1]) list.push({ role: 'soldier', job: 'bow', u: 21.3 + i * 1.1, v: 6.6, side: 1, seed: i * .6 });
  if (view.buddy) list.push({ role: 'buddy', key: 'buddy/' + view.buddy, u: 14.6, v: 15.2, seed: .35 });
  return list;
}
function strollTo(a, t) {
  const R = a.roads || ROADS;
  if (!a.to) { a.at = Math.floor(a.seed * 37) % R.p.length; a.from = R.p[a.at]; }
  if (!a.to || t > a.until) {
    a.from = a.to || a.from;
    a.at = R.next[a.at][Math.floor(Math.random() * R.next[a.at].length)]; a.to = R.p[a.at];
    a.start = t + (Math.random() < .3 ? 1600 : 0); a.until = a.start + Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]) * 1150;
  }
  const k = Math.max(0, Math.min(1, (t - a.start) / (a.until - a.start)));
  a.u = a.from[0] + (a.to[0] - a.from[0]) * k; a.v = a.from[1] + (a.to[1] - a.from[1]) * k;
  a.moving = k > 0 && k < 1; a.flip = (a.to[0] - a.to[1]) < (a.from[0] - a.from[1]);
}

// ── 주인공 캐릭터(조수) ──
// 스스로 마을을 돌아다니고, 내 도시에서는 누른 곳이나 방향키 쪽으로 갑니다. 건물은 돌아서 갑니다.
const STEP = .6, SIDE = 37, spotAt = i => [1.2 + (i % SIDE) * STEP, 1.2 + Math.floor(i / SIDE) * STEP];
function blocked(view, u, v) {
  const near = (x, y, r) => Math.abs(u - x) < r && Math.abs(v - y) < r;
  return u < 1.2 || v < 1.2 || u > 22.9 || v > 22.9 || near(...hallOf(view), 2.2) || view.town.some(b => near(b.x, b.y, 1.15)) || (view.isle ? ISLE_DECOR.some(([, x, y, , r]) => near(x, y, r)) || !onIsle(u, v, .86) : HOMES.slice(0, 2 + view.era).some(([x, y]) => near(x + .8, y + .55, .95)) || TOWN_TREES.some(([x, y]) => near(x, y, .5)));
}
const clearLine = (view, a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25); for (let i = 1; i <= n; i++) if (blocked(view, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
// 갈 수 있는 곳 가운데 목적지에 가장 가까운 곳까지의 길
function routeTo(view, from, to) {
  const wall = Array.from({ length: SIDE * SIDE }, (_, i) => blocked(view, ...spotAt(i))), far = (i, p) => { const [u, v] = spotAt(i); return Math.hypot(u - p[0], v - p[1]); };
  let start = -1; wall.forEach((w, i) => { if (!w && (start < 0 || far(i, from) < far(start, from))) start = i; });
  if (start < 0) return [];
  const back = new Map([[start, -1]]), line = [start]; let best = start;
  for (const i of line) {
    if (far(i, to) < far(best, to)) best = i;
    const x = i % SIDE, y = (i - x) / SIDE;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = x + a, q = y + b, j = p + q * SIDE; if (p >= 0 && q >= 0 && p < SIDE && q < SIDE && !wall[j] && !back.has(j)) { back.set(j, i); line.push(j); } }
  }
  const path = []; for (let i = best; i >= 0; i = back.get(i)) path.unshift(spotAt(i));
  if (!blocked(view, ...to) && clearLine(view, path.at(-1), to)) path.push(to);
  // 곧장 갈 수 있는 곳까지는 꺾지 않고 갑니다.
  const out = [path[0]]; for (let i = 0; i < path.length - 1;) { let j = path.length - 1; while (j > i + 1 && !clearLine(view, path[i], path[j])) j--; out.push(path[j]); i = j; }
  return out;
}
function sendBuddy(view, u, v) { const a = view.actors.find(x => x.role === 'buddy'); if (!a) return; a.route = routeTo(view, [a.u, a.v], [u, v]); a.goal = a.route.at(-1); a.hold = 0; }
function moveBuddy(a, view, still) {
  const now = performance.now(), dt = Math.min(60, now - (a.clock || now)) / 1000; a.clock = now; a.moving = false;
  const go = (du, dv) => { a.u += du; a.v += dv; a.moving = true; if (Math.abs(du - dv) > 1e-4) a.flip = du < dv; };
  if (a.keys && (a.keys[0] || a.keys[1])) {
    a.route = a.goal = null; a.hold = now + 4000;
    // 화면의 위아래와 좌우를 땅의 두 방향으로 바꿉니다. 막히면 벽을 따라 미끄러집니다.
    const [x, y] = a.keys, n = Math.hypot(x + y * 1.8, y * 1.8 - x), du = (x + y * 1.8) / n * dt * 4, dv = (y * 1.8 - x) / n * dt * 4, stuck = blocked(view, a.u, a.v);
    if (stuck || !blocked(view, a.u + du, a.v + dv)) go(du, dv); else if (!blocked(view, a.u + du, a.v)) go(du, 0); else if (!blocked(view, a.u, a.v + dv)) go(0, dv);
    a.u = Math.max(1.2, Math.min(22.9, a.u)); a.v = Math.max(1.2, Math.min(22.9, a.v));
    return;
  }
  if (a.route?.length) {
    const [u, v] = a.route[0], d = Math.hypot(u - a.u, v - a.v), k = dt * (a.goal ? 4 : 1.7);
    if (d <= k) { [a.u, a.v] = a.route.shift(); a.moving = a.route.length > 0; if (!a.route.length) { a.hold = now + (a.goal ? 5000 : 1200 + Math.random() * 2500); a.goal = null; } } else go((u - a.u) / d * k, (v - a.v) / d * k);
    return;
  }
  if (still || view.guests || now < (a.hold ||= now + 2500)) return;
  // 선생님은 광장에 머물며 손님을 맞습니다.
  a.route = routeTo(view, [a.u, a.v], view.isle ? [[14.6, 14.6], [12.6, 14.8], [14.8, 12.6]][Math.floor(Math.random() * 3)] : [a.u + (Math.random() - .5) * 14, a.v + (Math.random() - .5) * 14]);
}

// 바뀌지 않는 땅. 같은 종족과 시대라면 다시 그리지 않습니다.
const GROUND = { key: '', canvas: null, T: 0 };
function cityGround(land, era, small) {
  const key = [land, era, small, ready([...WILD[land], HILL[land]])].join();
  if (GROUND.key === key) return GROUND;
  const T = small ? 50 : 70, W = Math.round(T * 54), H = Math.round(T * 34), el = document.createElement('canvas'), L = LANDS[land];
  el.width = W; el.height = H;
  const c = el.getContext('2d'), oy = H / 2 - MID * 2 * T * .28, at = cityAt(T, W / 2, oy), b = KIT.on(c, T, W / 2, oy);
  const quad = (u, v, w, d, fill) => poly(c, [at(u, v), at(u + w, v), at(u + w, v + d), at(u, v + d)], fill);
  const sea = (u, v) => v - u > 25 + noise(u / 3, v / 3, 3) * 3;
  const cells = [];
  for (let u = -46; u < 72; u++) for (let v = -46; v < 72; v++) { const [x, y] = at(u + .5, v + .5); if (x > -T && x < W + T && y > -T && y < H + T) cells.push([u, v]); }
  cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  for (const [u, v] of cells) {
    const n = noise(u / 3, v / 3);
    if (sea(u, v)) { quad(u, v, 1.03, 1.03, !sea(u + 2, v) || !sea(u, v - 2) ? '#7be8ea' : n > .5 ? '#58d9df' : '#4ccbd8'); continue; }
    quad(u, v, 1.03, 1.03, !sea(u, v + 1) && !sea(u - 1, v) ? shadeHex(L.grass[(u + v) & 1], .95 + n * .1) : L.sand);
    poly(c, [at(u, v), at(u + 1.02, v), at(u, v + 1.02)], '#ffffff0f');
  }
  // 길과 광장. 산업시대부터 포장도로가 됩니다.
  const [road, edge, tile] = era > 2 ? ['#c9d0d8', '#a9b3bd', '#dde2e7'] : era > 0 ? ['#e3cfa3', '#c8ae78', '#f1e4c4'] : ['#d9ba84', '#c6a56c', '#e3c893'];
  const street = (u, v, w, d) => {
    quad(u, v, w, d, road); c.strokeStyle = edge; c.lineWidth = T * .025;
    if (era) for (let i = 0; i < Math.max(w, d); i += .7) { const q = w > d ? [at(u + i, v), at(u + i, v + d)] : [at(u, v + i), at(u + w, v + i)]; c.beginPath(); c.moveTo(...q[0]); c.lineTo(...q[1]); c.stroke(); }
  };
  street(.6, 11.4, era > 2 ? 29.6 : 22.6, 1.2); street(11.4, 1.4, 1.2, 21.8);
  if (era > 2) street(29, 3, 1.1, 19);
  quad(8.6, 8.6, 6.8, 6.8, road); quad(9, 9, 6, 6, tile);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) quad(9 + i * .6, 9 + j * .6, .6, .6, shadeHex(tile, .95));
  // 훈련장
  quad(14.8, 5.6, 7.8, 4.9, '#d2ae72'); quad(15.1, 5.9, 7.2, 4.3, '#e8cf9b');
  // 뒤쪽 울타리 또는 성벽
  const stone = era > 1;
  for (let i = .6; i < 23; i += 2) for (const dir of [0, 1]) {
    if (stone) dir ? b.wall(.1, i, 2, 1) : b.wall(i, .1, 2, 0);
    else for (let k = 0; k < 2; k += .5) { const [x, y] = dir ? at(.4, i + k) : at(i + k, .4); poly(c, [[x - T * .06, y], [x - T * .06, y - T * .42], [x, y - T * .52], [x + T * .06, y - T * .42], [x + T * .06, y]], k % 1 ? '#a9713f' : '#8f5c31'); }
  }
  // 바깥 숲과 언덕
  const wild = [];
  for (let u = -44; u < 70; u += 1.9) for (let v = -44; v < 70; v += 1.9) {
    const x = u + noise(u, v, 5) * 1.3, y = v + noise(u, v, 6) * 1.3, n = noise(u / 4, v / 4, 9), [px, py] = at(x, y);
    const town = x > -2.4 && x < 26.5 && y > -2.4 && y < 26.5, out = x > 24 && x < 31.8 && y > 1 && y < 23;
    if (town || out || n < (n > .7 && x + y < 14 ? .84 : .58) || noise(u, v, 11) < .45 || sea(x + 1.4, y) || sea(x, y - 1.4) || sea(x, y) || px < -T || px > W + T || py < 0 || py > H + T) continue;
    wild.push([x + y, n > .84 && x + y < 14 ? HILL[land] : WILD[land][Math.floor(noise(u, v, 8) * 2.99)], px, py, n > .84 && x + y < 14 ? 4 : 1.7 + noise(u, v, 4) * .8]);
  }
  wild.sort((a, b) => a[0] - b[0]).forEach(([, k, x, y, s]) => { oval(c, x, y, T * s * .16, T * s * .07, '#0002'); sprite(c, k, x, y, T * s); });
  // 산업시대 전에는 성문 밖이 안개에 덮여 있습니다.
  if (era < 3) for (let i = 0; i < 14; i++) puff(c, ...at(27.6 + i % 2 * 1.6, 2 + i * 1.6), T * 2.6);
  return Object.assign(GROUND, { key, canvas: el, T, W, H });
}
// 주민이 모자라 쉬는 건물 위의 표시
function restTag(c, x, y, tw) {
  c.font = `400 ${Math.max(12, tw * .3)}px Jua,SUIT,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const r = Math.max(11, tw * .26), k = c.measureText('쉬는 중').width / 2 + r * .7;
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - k, y - r, k * 2, r * 2, r * .8); c.fill(); c.fillStyle = '#3f5669'; c.fillText('쉬는 중', x, y + 1);
}
function puff(c, x, y, r, alpha = 1) {
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(1, .56);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#fffffff2'); g.addColorStop(.55, '#ffffffb8'); g.addColorStop(1, '#ffffff00');
  c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
}

function drawCity(c, w, h, view, cam, t, o = {}) {
  const tw = cam.tw, span = tw * wideOf(view), ox = w / 2 + cam.x, oy = h / 2 + cam.y - MID * 2 * span * .28, at = cityAt(span, ox, oy), still = calm.matches, night = o.phase === 'night';
  if (still) t = 1200;
  const L = LANDS[view.land], zones = view.isle ? [] : ZONES;
  if (view.isle) isleGround(c, at, tw, L, still ? 1200 : t);
  else {
    const G = cityGround(view.land, view.era, w < 760), k = span / G.T;
    c.fillStyle = L.grass[0]; c.fillRect(0, 0, w, h);
    c.drawImage(G.canvas, ox - G.W * k / 2, h / 2 + cam.y - G.H * k / 2, G.W * k, G.H * k);
  }
  const quad = (u, v, s, fill) => poly(c, [at(u - s, v - s), at(u + s, v - s), at(u + s, v + s), at(u - s, v + s)], fill);
  const hero = view.actors.find(a => a.role === 'buddy'), items = [], hits = [], tops = [], put = (d, f) => items.push([d, f]);
  const seen = (x, y, m) => x > -m && x < w + m && y > -m * .4 && y < h + m;

  // 빈터. 지을 자리를 고를 때는 그 구역만 노랗게 빛납니다.
  for (const z of zones) {
    const free = z.lots.filter(([x, y]) => (o.place ? o.place(z.id, x, y) : !view.town.some(b => b.x === x && b.y === y)));
    if (z.era > view.era) continue;
    for (const [x, y] of o.place ? free : view.mine ? free.slice(0, 1) : []) {
      quad(x, y, 1.15, o.place ? `rgba(255,201,71,${.62 + .24 * Math.sin(t / 260)})` : '#ffffff38');
      const [cx, cy] = at(x, y), q = [at(x - 1.15, y - 1.15), at(x + 1.15, y - 1.15), at(x + 1.15, y + 1.15), at(x - 1.15, y + 1.15)];
      c.save(); c.setLineDash([tw * .16, tw * .11]); c.lineWidth = Math.max(1.5, tw * .045); c.strokeStyle = o.place ? '#7a5200' : '#ffffffe0'; c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.stroke(); c.restore();
      c.fillStyle = o.place ? '#7a5200' : '#fff'; c.fillRect(cx - tw * .22, cy - tw * .04, tw * .44, tw * .08); c.fillRect(cx - tw * .04, cy - tw * .22, tw * .08, tw * .44);
      if (!o.place) hits.push({ lot: z.id, x: cx - tw * .8, y: cy - tw * .45, w: tw * 1.6, h: tw * .9 });
    }
  }

  if (view.isle) for (const [key, u, v, s] of ISLE_DECOR) put(u + v + .6, () => { const [x, y] = at(u + .3, v + .3); if (seen(x, y, tw * s)) { oval(c, x, y - tw * .08, tw * s * .3, tw * s * .13, '#0002'); sprite(c, key, x, y, tw * s); } });
  else { for (const [u, v, i] of TOWN_TREES) put(u + v, () => { const [x, y] = at(u, v), key = WILD[view.land][i]; if (seen(x, y, tw * 2)) { oval(c, x, y, tw * .3, tw * .13, '#0002'); sprite(c, key, x, y, tw * (key === 'decor/flowers' ? 1.3 : 2)); } });
  HOMES.slice(0, 2 + view.era).forEach(([u, v], i) => put(u + v + 2.2, () => { const [x, y] = at(u + 1.25, v + .95); if (!seen(x, y, tw * 3)) return; oval(c, x, y - tw * .3, tw * .85, tw * .38, '#0002'); sprite(c, homeArt(view.land, i), x, y, tw * 2.4); }));
  // 성문과 망루
  const wall = view.era > 1 ? 'stone' : 'wood';
  for (const [u, v, k, s] of [[.4, .4, 'tower', 2.8], [23.3, .4, 'tower', 2.8], [.4, 23.3, 'tower', 2.8], [.8, 12.4, 'gate', 3.7]]) put(u + v, () => { const [x, y] = at(u, v); if (seen(x, y, tw * 3)) sprite(c, `land/${k}-${wall}`, x, y, tw * s); }); }
  if (!view.isle) for (const [u, v] of [[9.1, 14.7], [14.7, 9.1]]) put(u + v + .4, () => { const [x, y] = at(u + .1, v + .1); sprite(c, 'decor/flag', x, y, tw * 1.2); });
  if (view.lighthouse && !view.isle) put(24, () => { const [x, y] = at(1.5, 11); oval(c, x, y - tw * 2.3, tw * .8, tw * .7, `rgba(255,233,138,${.3 + .08 * Math.sin(t / 500)})`); sprite(c, 'decor/lighthouse', x, y, tw * 2.8); });

  const [hu, hv] = hallOf(view);
  put(hu + hv + 2.6, () => {
    const [x, y] = at(hu + 1.15, hv + 1.15), [cx, cy] = at(hu, hv);
    oval(c, cx, cy + tw * .2, tw * 2.3, tw * 1.05, '#0002');
    if (night) oval(c, x, y - tw * 1.2, tw * 2.4, tw * 1.7, '#ffcf6b26');
    if (view.isle) isleBeam(c, x, y, tw, t);
    sprite(c, 'hall/' + ERAS[view.era].hall, x, y, tw * (view.isle ? 6.2 : 5.7));
    if (view.isle) isleStars(c, x, y, tw, t);
    hits.push({ hall: true, x: x - tw * 1.8, y: y - tw * 4, w: tw * 3.6, h: tw * 4 });
  });
  for (const b of view.town) put(b.x + b.y + 1.2, () => {
    const [x, y] = at(b.x + .62, b.y + .62), age = b.born ? (performance.now() - b.born) / 1000 : 9, s = tw * (zoneOf(b.id).id === 'guard' && b.id !== 'wall' ? 2.65 : 2.95);
    if (!seen(x, y, s)) return;
    if (age < 1.4 && !still) { // 뚝딱뚝딱 짓는 모습
      sprite(c, houseArt(b.id), x, y, s, { rise: Math.max(.04, age / 1.4) });
      for (let i = 0; i < 5; i++) { const q = (age * 2.2 + i / 5) % 1; oval(c, x + (i - 2) * tw * .5, y - q * tw * .4, tw * .2 * (1 - q * .5), tw * .13 * (1 - q), '#fff8'); }
    } else {
      const j = age < 2 && !still ? 1 + Math.sin((age - 1.4) * 14) * .06 * (2 - age) : 1;
      oval(c, x, y - tw * .5, tw * 1.25, tw * .56, '#0002'); if (j !== 1 || !MOTION[b.id] || !alive(c, b.id, x, y, tw, t + b.x * 370, still)) sprite(c, houseArt(b.id), x, y, s, { sy: j });
      if (age > 1.4 && age < 2.6) for (let i = 0; i < 7; i++) { const a = i * .9, r = (age - 1.4) * tw * 1.7; c.globalAlpha = Math.max(0, 2.6 - age); star(c, x + Math.cos(a) * r, y - tw + Math.sin(a) * r * .8, tw * .16, i % 2 ? '#ffc947' : '#fff'); c.globalAlpha = 1; }
    }
    if (age > 2 && ['hut', 'train', 'power'].includes(b.id)) for (let i = 0; i < 3; i++) { const q = (t / 2600 + i / 3 + b.x * .2) % 1; oval(c, x + tw * (.25 + q * .25), y - tw * (1.5 + q), tw * (.1 + q * .16), tw * (.09 + q * .12), `rgba(255,255,255,${.5 * (1 - q)})`); }
    if (b.id === 'fire' || (night && b.id !== 'farm')) oval(c, x, y - tw * .3, tw * (1.2 + .05 * Math.sin(t / 130 + b.x)), tw * .8, '#ffb84728');
    hits.push({ b, x: x - tw * 1.05, y: y - tw * 2.2, w: tw * 2.1, h: tw * 2.25 });
    if (view.crew?.rest.has(b)) tops.push(() => restTag(c, x, y - tw * 2.1, tw));
    if (b.tag) tops.push(() => isleTag(c, x, y - tw * (b.tag === 'have' ? .1 : 2.2), tw, b, t));
    if (!o.place && age > 3 && !b.heard && view.mine && !view.crew.rest.has(b) && tops.length < 4) tops.push(() => {
      const hide = hero && Math.abs(hero.sx - x) < tw * 1.1 && Math.abs(hero.sy + tw * .8 - (y - tw * 2.6)) < tw * 1.3; if (hide) c.globalAlpha = .25;
      // 건물 위 말풍선. 누르면 그곳의 주민이 이야기합니다.
      const r = tw * .36, by = y - tw * 2.4 - (still ? 0 : Math.abs(Math.sin(t / 700 + b.x)) * tw * .1);
      c.fillStyle = '#10263f22'; c.beginPath(); c.roundRect(x - r, by - r * 1.8 + 3, r * 2, r * 1.9, r * .5); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - r, by - r * 1.8, r * 2, r * 1.9, r * .5); c.fill(); poly(c, [[x - r * .25, by], [x + r * .25, by], [x, by + r * .4]], '#fff');
      const im = IMG[ICONS[b.id]]; if (im) c.drawImage(im, x - r * .8, by - r * 1.65, r * 1.6, r * 1.6);
      c.globalAlpha = 1; if (hide) return;
      hits.push({ ask: b, x: x - r * 1.2, y: by - r * 2, w: r * 2.4, h: r * 2.6 });
    });
  });

  for (const a of view.actors) {
    if (a === hero) moveBuddy(a, view, still);
    else if (a.road) { if (!a.to || !still) strollTo(a, still ? performance.now() : t); }
    else if (a.path) { const q = (t / 6400 + a.seed) % 2, f = q < 1 ? q : 2 - q, [p0, p1] = a.path; a.u = p0[0] + (p1[0] - p0[0]) * f; a.v = p0[1] + (p1[1] - p0[1]) * f; a.moving = true; a.flip = (q < 1) === (p1[0] - p1[1] < p0[0] - p0[1]); }
    put(a.u + a.v + .05, () => {
      const [x, y] = at(a.u, a.v); let s = tw * 1.7;
      if (a.role === 'soldier') {
        s = tw * 1.8; drill(c, x, y, tw * (view.isle ? 1.05 : 1.22), a, view.looks[a.job || 'guard'], t, still);
      } else if (a.key) {
        s = tw * (a !== hero ? 2.15 : view.isle ? 2.9 : 2.4);
        // 대회에 온 친구들은 번갈아 손을 흔듭니다.
        if (a.role === 'guest' && !a.act && (t / 5200 + a.seed) % 1 < .02) act(a, 'hi');
        a.paint = () => buddy(c, a, x, y, s, performance.now(), still);
        oval(c, x, y, tw * .5, tw * .21, '#0003'); a.paint();
      } else person(c, x, y, tw * 1.24, a, a.folk || view.land, t, still, view.looks[a.role]);
      a.sx = x; a.sy = y - s * (a.paint ? .8 : .95); hits.push({ a, x: x - s * .4, y: y - s, w: s * .8, h: s * 1.05 });
    });
  }
  // 주인공이 갈 곳
  if (hero?.goal) { const [x, y] = at(...hero.goal), r = tw * (.42 + (still ? 0 : .06 * Math.sin(t / 130))); c.strokeStyle = '#fff'; c.lineWidth = tw * .11; c.beginPath(); c.ellipse(x, y, r, r * .5, 0, 0, 7); c.stroke(); c.strokeStyle = '#ff9d2e'; c.lineWidth = tw * .055; c.stroke(); }
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
  // 건물 뒤에 있어도 어디 있는지 비쳐 보입니다.
  if (hero?.paint) { c.globalAlpha = .55; hero.paint(); c.globalAlpha = 1; const i = hits.findIndex(h => h.a === hero); if (i >= 0) hits.push(...hits.splice(i, 1)); }
  // 구역 이름
  c.font = `400 ${Math.max(13, tw * .32)}px Jua,SUIT,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const z of view.isle ? ISLE_SIGNS : zones) if (!(z.era > view.era)) { const [x, y] = at(...z.at), tx = c.measureText(z.name).width / 2 + 9, r = Math.max(12, tw * .28); c.fillStyle = '#203855d9'; c.beginPath(); c.roundRect(x - tx, y - r, tx * 2, r * 2, r * .7); c.fill(); c.fillStyle = '#fff'; c.fillText(z.name, x, y + 1); }
  tops.forEach(f => f());
  if (view.isle && !still) fireworks(c, w, h, tw, t);

  if (view.land === 'nordic') for (let i = 0; i < 46; i++) { const q = (t / 9000 + i * .137) % 1, x = ((i * 97.3 + Math.sin(t / 1500 + i) * 14) % w + w) % w; oval(c, x, q * h, 1.4 + i % 3, 1.4 + i % 3, '#ffffffd8'); }
  if (view.land === 'hanul') for (let i = 0; i < 14; i++) { const q = (t / 11000 + i * .271) % 1; oval(c, (i * 131.7 + q * 160) % w, q * h, 3.2, 2, '#ffb3cfd8'); }
  return { hits: hits.reverse(), pick: (px, py) => { const a = (px - ox) / (span / 2), b = (py - oy) / (span * .28); return { u: (a + b) / 2, v: (b - a) / 2 }; } };
}
SCENES.city = {
  base: (w, h) => Math.max(w < 760 ? 33 : 38, Math.min(w / 26, h / 15.6)), zoom: [.8, 2.6], draw: drawCity,
  // 그려 둔 땅의 끝이 보이지 않을 만큼만 끌 수 있습니다.
  reach: (tw, w, h) => (tw *= WIDE, [Math.max(0, Math.min(tw * 14, tw * 27 - w / 2)), Math.max(0, Math.min(tw * 9, tw * 17 - h / 2))]),
};
