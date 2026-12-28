// 대륙 지도. 규칙은 game.js의 "대륙" 부분에 있습니다.
// 땅, 국경, 안개는 바뀔 때만 다시 그리고(paintLand) 빛나는 칸, 조수, 배만 매번 그립니다.
const CIV = { solar: '#e8912d', athena: '#2f77d0', hanul: '#e0528a', nordic: '#4a5fc4', terra: '#8a4fd0' };
// 새 친구는 종족이 겹칠 수 있으므로 국경 색을 따로 씁니다.
const LATE_COLORS = ['#0f9a8a', '#b5532a', '#5b6fe0', '#2a8fa8', '#a83f8f', '#6b8f1f'];
const SOIL = { solar: ['#f0cf85', '#e9c475'], athena: ['#cfd98a', '#c3d07c'], hanul: ['#93d660', '#86ca54'], nordic: ['#f5fafd', '#e6f0f6'], terra: ['#d98a6a', '#cf7d5e'], none: ['#c9dc9c', '#bed390'] };
const CLIFF = { solar: '#c08a4c', athena: '#d8c7a4', hanul: '#9c7049', nordic: '#8ea5b9', terra: '#8c4c4a', none: '#a98c62' };
const TREE = { solar: 'land/palm', athena: 'land/olive', hanul: 'decor/cherry', nordic: 'land/snowpine', terra: 'land/crystal', none: 'decor/pine' };
const LAND_ART = ['hill', 'dune', 'snowmount', 'crystalhill', 'palm', 'snowpine', 'crystal', 'olive', 'lake', 'mine', 'ruin', 'boat'].map(k => 'land/' + k).concat([1, 2, 3, 4].map(i => 'monument/' + i));
const worldArt = v => [...LAND_ART, ...new Set(Object.values(v.at).flatMap(a => [0, 1].map(i => `home/${a.tribe}${i}`)))];
// 선생님 섬의 가운데. 대륙 왼쪽 바다에 있습니다.
const ISLE_AT = [STEP_B[0] - STEP_A[0] + .5, STEP_B[1] - STEP_A[1] + 1.1];
const colorOf = id => { const i = NEWCOMERS.findIndex(f => f.id === id); return i < 0 ? CIV[byId(FRIENDS, id).tribe] : LATE_COLORS[i]; };

function worldView(s) {
  const w = s.world, seats = Object.entries(w.seat), at = {}, land = [];
  for (const [id, slot] of seats) at[slot] = { id, tribe: id === 'me' ? s.tribe : byId(PEOPLE, id).tribe, era: id === 'me' ? eraOf(s.growth) : byId(PEOPLE, id).era, color: id === 'me' ? '#e5348b' : colorOf(id) };
  for (const [k, p] of PLOTS) if (p.slot < regionCount(w)) land.push(k);
  const mine = new Set(plotsOf(w, 'me')), near = new Set([...mine].flatMap(k => { const [u, v] = unpk(k); return [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => pk(u + a, v + b))); }));
  const v = { kind: 'world', s, w, at, slots: regionCount(w), land, near, open: flagsLeft(s) > 0 ? openPlots(w, 'me') : [], buddy: s.tribe, actors: [] };
  v.garden = !v.open.length && flagsLeft(s) > 0 ? [...mine].filter(k => canGarden(s, k)) : [];
  // 고향 땅까지 합친 영토. 국경선은 이 둘레에 그립니다.
  v.owner = new Map(land.map(k => [k, holder(w, k)]));
  v.fog = new Set(land.filter(k => !v.owner.get(k) && !near.has(k) && !(at[PLOTS.get(k).slot] === undefined && far(k, PLOTS.get(k).slot) < 1.2)));
  v.key = JSON.stringify([w.own, w.seat, w.garden, s.tribe, eraOf(s.growth), Object.keys(w.met).map(id => [id, towerOf(s, id)])]);
  const xs = [], ys = []; for (const k of land) { const [a, b] = unpk(k); xs.push((a - b) / 2); ys.push((a + b) * .28); }
  v.box = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1.1, Math.max(...ys) + 1.1];
  v.box[0] = Math.min(v.box[0], (ISLE_AT[0] - ISLE_AT[1]) / 2 - 2.2);
  v.mid = [(v.box[0] + v.box[1]) / 2, (v.box[2] + v.box[3]) / 2];
  return v;
}

const LAND = { key: '', canvas: null };
function paintLand(v, small) {
  const key = v.key + small + ready(worldArt(v));
  if (LAND.key === key) return LAND;
  const [x0, x1, y0, y1] = [v.box[0] - .6, v.box[1] + .6, v.box[2] - .6, v.box[3] + .8];
  const T = Math.min(small ? 112 : 168, 4000 / (x1 - x0)), el = LAND.canvas || document.createElement('canvas');
  el.width = Math.ceil((x1 - x0) * T); el.height = Math.ceil((y1 - y0) * T);
  const c = el.getContext('2d'), at = cityAt(T, -x0 * T, -y0 * T);
  const quad = (u, w, a, d, fill) => poly(c, [at(u, w), at(u + a, w), at(u + a, w + d), at(u, w + d)], fill);
  const slotOf = k => PLOTS.get(k).slot, has = new Set(v.land), tribeOf = k => v.at[slotOf(k)]?.tribe || 'none';
  const cells = v.land.map(k => [k, ...unpk(k)]).sort((p, q) => p[1] + p[2] - q[1] - q[2]);
  // 얕은 바다
  for (const m of [.5, .24]) for (const [, u, w] of cells) quad(u - m, w - m + .14, 1 + m * 2, 1 + m * 2, m > .3 ? '#7be8ea66' : '#63dde2');
  const draw = [], put = (d, f) => draw.push([d, f]);
  const house = (tribe, i, u, w) => put(u + w + .12, () => { const [x, y] = at(u + .1, w + .1); oval(c, x, y - T * .06, T * .24, T * .1, '#0002'); sprite(c, `home/${tribe}${i}`, x, y, T * .6); });
  for (const [k, u, w] of cells) {
    const tribe = tribeOf(k), soil = SOIL[tribe], own = v.w.own[k], lit = own ? .99 : v.owner.get(k) ? .93 : .84, h = T * .12;
    const [, B, C, D] = [at(u, w), at(u + 1, w), at(u + 1, w + 1), at(u, w + 1)];
    if (!has.has(pk(u, w + 1))) poly(c, [D, C, [C[0], C[1] + h], [D[0], D[1] + h]], CLIFF[tribe]);
    if (!has.has(pk(u + 1, w))) poly(c, [C, B, [B[0], B[1] + h], [C[0], C[1] + h]], shadeHex(CLIFF[tribe], .8));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) quad(u + i / 3, w + j / 3, .345, .345, shadeHex(soil[(i + j + u + w) & 1], lit + noise(u + i / 3, w + j / 3, 3) * .07));
  }
  // 안개는 땅 위에 깔고, 주인이 있는 땅은 그 위로 다시 드러냅니다.
  for (const k of v.fog) { const [u, w] = unpk(k); puff(c, ...at(u + .5, w + .45), T * .95); }
  c.globalAlpha = .8;
  for (const [k, u, w] of cells) if (v.owner.get(k)) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) quad(u + i / 3, w + j / 3, .34, .34, shadeHex(SOIL[tribeOf(k)][(i + j + u + w) & 1], (v.w.own[k] ? .99 : .93) + noise(u + i / 3, w + j / 3, 3) * .07));
  c.globalAlpha = 1;
  // 국경선
  for (const [k, u, w] of cells) {
    const id = v.owner.get(k); if (!id) continue;
    const col = v.at[v.w.seat[id]].color, m = .035, h = T * (id === 'me' ? .1 : .06);
    for (const [n, p, q] of [[pk(u, w - 1), [u, w + m], [u + 1, w + m]], [pk(u - 1, w), [u + m, w], [u + m, w + 1]], [pk(u, w + 1), [u, w + 1 - m], [u + 1, w + 1 - m]], [pk(u + 1, w), [u + 1 - m, w], [u + 1 - m, w + 1]]])
      if (v.owner.get(n) !== id) for (let i = 0; i < 8; i++) {
        const f = g => at(p[0] + (q[0] - p[0]) * g, p[1] + (q[1] - p[1]) * g), [x, y] = f(i / 8 + .02), [z, t] = f(i / 8 + .095);
        poly(c, [[x, y], [z, t], [z, t - h], [x, y - h]], col);
      }
  }
  // 만난 친구와 잇는 길
  for (const id of Object.keys(v.w.met)) {
    const e = borderWith(v.w, id); if (!e) continue;
    const mid = k => { const [a, d] = unpk(k); return [a + .5, d + .5]; }, pts = [SLOTS[v.w.seat.me], mid(e[0]), mid(e[1]), SLOTS[v.w.seat[id]]].map(p => at(...p));
    c.lineCap = c.lineJoin = 'round';
    for (const [col, wd] of [['#b98f55', .15], ['#f1dfb5', .1]]) { c.strokeStyle = col; c.lineWidth = T * wd; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); }
  }
  // 수도: 본부와 종족의 집
  for (const [slot, civ] of Object.entries(v.at)) {
    const [cu, cv] = SLOTS[slot], hall = 'hall/' + ERAS[civ.era].hall, spots = [[-2.7, .3], [.6, -2.6], [-2.4, -2.2], [1.3, -1.2], [-1.4, 1.4], [-.7, -2.8]];
    spots.slice(0, 2 + Math.min(4, civ.era)).forEach(([a, d], i) => house(civ.tribe, i % 2, cu + (a + .8) / 3, cv + (d + .6) / 3));
    put(cu + cv + .5, () => { const [x, y] = at(cu + .32, cv + .32); oval(c, x, y - T * .1, T * .5, T * .22, '#0002'); sprite(c, hall, x, y, T * 1.35); });
  }
  // 구역마다 다른 지형
  const start = new Set(Object.values(v.w.seat).flatMap(slot => REGION_SHAPE.slice(0, 4).map(([u, w]) => pk(SLOTS[slot][0] + u, SLOTS[slot][1] + w))));
  for (const [k, u, w] of cells) {
    if (start.has(k) || v.fog.has(k)) continue;
    const tribe = tribeOf(k), kind = landmark(k).id, own = v.w.own[k], garden = v.w.garden[k];
    const add = (key, a, d, s) => put(u + w + a + d, () => { const [x, y] = at(u + a, w + d); oval(c, x, y, T * s * .17, T * s * .07, '#0002'); sprite(c, key, x, y, T * s); });
    if (!v.owner.get(k) && !v.near.has(k)) { if (seeded(k)() < .4) add('decor/pine', .5, .5, .42); continue; }
    if (garden) { add(byId(GARDENS, garden).art, .55, .55, .8); continue; }
    if (!own && !v.near.has(k)) { add(TREE[tribe], .5, .5, .4); continue; }
    if (kind === 'wood') [[.25, .35, .5], [.7, .3, .46], [.55, .75, .54]].forEach(p => add(TREE[tribe], ...p));
    else if (kind === 'bloom') { add('decor/flowers', .35, .4, .42); add('decor/flowers', .7, .7, .46); }
    else if (kind === 'peak') add(HILL[tribe] || 'land/hill', .58, .62, .86);
    // 야자수가 있는 호수는 눈 나라와 어울리지 않아 노르딕족 땅에는 얼음 호수를 그립니다.
    else if (kind === 'lake' && tribe === 'nordic') { put(u + w + .4, () => { const [x, y] = at(u + .5, w + .5); oval(c, x, y, T * .36, T * .19, '#dcecf3'); oval(c, x, y, T * .32, T * .16, '#8fdcee'); oval(c, x - T * .06, y - T * .04, T * .13, T * .035, '#f2fcff'); }); add(TREE[tribe], .85, .2, .38); }
    else add({ lake: 'land/lake', mine: 'land/mine', ruin: 'land/ruin' }[kind], .62, .64, .62);
    if (own && kind !== 'peak' && kind !== 'wood' && seeded('home' + k)() < .5) house(tribe, 1, u + .42, w + .7);
  }
  // 합동 기념비
  for (const id of Object.keys(v.w.met)) {
    const e = borderWith(v.w, id); if (!e) continue;
    const [p, q] = e.map(unpk), u = (p[0] + q[0]) / 2 + .5, w = (p[1] + q[1]) / 2 + .5, n = towerOf(v.s, id);
    put(u + w + .3, () => {
      const [x, y] = at(u, w); oval(c, x, y, T * .26, T * .13, '#e8dcc0');
      if (n) sprite(c, 'monument/' + (n >= TOWER_TOP ? 4 : n > 4 ? 3 : n > 2 ? 2 : 1), x, y + T * .1, T * .8);
    });
  }
  // 비어 있는 지역의 터
  for (let slot = 0; slot < v.slots; slot++) if (!v.at[slot]) put(SLOTS[slot][0] + SLOTS[slot][1], () => {
    const [u, w] = SLOTS[slot], q = [at(u - .7, w - .7), at(u + .7, w - .7), at(u + .7, w + .7), at(u - .7, w + .7)], [x, y] = at(u, w);
    c.save(); c.setLineDash([T * .07, T * .05]); c.lineWidth = T * .022; c.strokeStyle = '#fff'; c.fillStyle = '#ffffff40'; c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.fillStyle = '#fff'; c.fillRect(x - T * .1, y - T * .018, T * .2, T * .036); c.fillRect(x - T * .018, y - T * .1, T * .036, T * .2);
  });
  // 선생님 섬
  const [iu, iv] = ISLE_AT, disc = (r, dy, fill) => poly(c, [at(iu - r, iv - r), at(iu + r, iv - r), at(iu + r, iv + r), at(iu - r, iv + r)].map(p => [p[0], p[1] + dy]), fill);
  put(iu + iv, () => {
    disc(1.75, T * .16, '#7be8ea88'); disc(1.5, T * .16, '#63dde2'); disc(1.22, T * .16, '#bd8850'); disc(1.22, 0, '#9bdb60'); disc(1.1, 0, '#a8e46c');
    for (const [key, a, d, s] of [['decor/cherry', -.75, .1, .62], ['decor/cherry', .15, -.8, .62], ['hall/future', .35, .35, 1.5], ['decor/lighthouse', -.45, .85, .72], ['buddy/teacher', .85, .3, .56]]) { const [x, y] = at(iu + a, iv + d); oval(c, x, y, T * s * .2, T * s * .09, '#0002'); sprite(c, key, x, y, T * s); }
  });
  draw.sort((p, q) => p[0] - q[0]).forEach(d => d[1]());
  return Object.assign(LAND, { key, canvas: el, T, x0, y0 });
}

function drawWorld(c, w, h, v, cam, t, o = {}) {
  const tw = cam.tw, ox = w / 2 + cam.x - v.mid[0] * tw, oy = h / 2 + cam.y - v.mid[1] * tw, at = cityAt(tw, ox, oy), still = calm.matches;
  if (still) t = 1200;
  const G = paintLand(v, w < 760), k = tw / G.T;
  c.drawImage(G.canvas, ox + G.x0 * tw, oy + G.y0 * tw, G.canvas.width * k, G.canvas.height * k);
  // 넓힐 수 있는 땅
  const glow = .5 + .28 * Math.sin(t / 280);
  for (const key of [...v.open, ...v.garden]) {
    const [u, q] = unpk(key), m = .07, pts = [at(u + m, q + m), at(u + 1 - m, q + m), at(u + 1 - m, q + 1 - m), at(u + m, q + 1 - m)];
    poly(c, pts, `rgba(255,201,71,${glow})`); c.strokeStyle = '#7a5200'; c.lineWidth = Math.max(1.5, tw * .022); c.setLineDash([tw * .08, tw * .05]); c.stroke(); c.setLineDash([]);
    const [x, y] = at(u + .5, q + .5); oval(c, x, y, tw * .16, tw * .16, '#fff'); c.fillStyle = '#7a5200'; c.fillRect(x - tw * .1, y - tw * .02, tw * .2, tw * .04); c.fillRect(x - tw * .02, y - tw * .1, tw * .04, tw * .2);
  }
  // 방금 걷힌 안개
  if (v.born && !still) { const a = (performance.now() - v.born.time) / 1100; if (a < 1) { const [u, q] = unpk(v.born.k); for (const [dx, dy] of [[0, 0], [-.4, .1], [.4, -.1]]) puff(c, at(u + .5, q + .5)[0] + dx * tw * (1 + a * 2), at(u + .5, q + .5)[1] + dy * tw - a * tw * .3, tw * (.9 + a * .5), 1 - a); } }
  // 수도마다 조수가 서 있습니다.
  for (const [slot, civ] of Object.entries(v.at)) {
    const [x, y] = at(SLOTS[slot][0] + .95, SLOTS[slot][1] + .3), hop = still ? 0 : Math.abs(Math.sin(t / 430 + slot)) ** 3 * tw * .05;
    oval(c, x, y, tw * .13, tw * .055, '#0003'); sprite(c, 'buddy/' + civ.tribe, x, y - hop, tw * .56);
  }
  // 만난 국경의 반짝임
  for (const id of Object.keys(v.w.met)) { const e = borderWith(v.w, id); if (!e) continue; const [p, q] = e.map(unpk), [x, y] = at((p[0] + q[0]) / 2 + .5, (p[1] + q[1]) / 2 + .5); for (let i = 0; i < 3; i++) { const f = (t / 1800 + i / 3) % 1; c.globalAlpha = Math.sin(f * Math.PI); star(c, x + (i - 1) * tw * .24, y - tw * (.2 + f * .5), tw * .07, i % 2 ? '#fff' : '#ffc947'); c.globalAlpha = 1; } }
  // 아스테리아를 오가는 배
  { const f = (Math.sin(t / 5200) + 1) / 2, [x, y] = at(ISLE_AT[0] + 1.35 + f * .5, ISLE_AT[1] - .75 - f * .75); const by = y + tw * .1 + Math.sin(t / 600) * tw * .02, flip = Math.cos(t / 5200) > 0; if (!alive(c, 'boat', x, by, tw, t, calm.matches, flip)) sprite(c, 'land/boat', x, by, tw * .52, { flip }); }
  v.spot = id => {
    const p = id === 'teacher' ? [ISLE_AT[0] + 1.02, ISLE_AT[1] + 1.02] : id === 'free' ? [SLOTS[v.slots - 1][0] + .8, SLOTS[v.slots - 1][1] + .8] : [SLOTS[v.w.seat[id]][0] + 1, SLOTS[v.w.seat[id]][1] + 1];
    return at(...p);
  };
  return { hits: [], pick: (px, py) => { const a = (px - ox) / (tw / 2), b = (py - oy) / (tw * .28); return { u: (a + b) / 2, v: (b - a) / 2 }; } };
}
SCENES.world = {
  base: (w, h) => (w < 760 ? 82 : Math.max(50, Math.min(w / 13.4, (h - 190) / 5.4))), zoom: [.55, 2.4], draw: drawWorld,
  reach: tw => [tw * 8, tw * 5],
  // 휴대폰에서는 내 땅부터 보여 줍니다.
  home: (v, tw, w) => { const [u, q] = SLOTS[v.w.seat.me]; return w < 760 ? [((v.mid[0] - (u - q) / 2) * tw), (v.mid[1] - (u + q) * .28) * tw] : [0, 0]; },
};
