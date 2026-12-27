// 선생님 섬(아스테리아). 도시와 같은 좌표와 그리기(drawCity)를 쓰고, 땅과 건물 자리만 다릅니다.
// 가운데 광장을 두고 큰길이 섬을 아홉 구역으로 나눕니다. 건물끼리 가리지 않도록 낮은 건물(밭)은 앞쪽, 높은 건물은 뒤쪽에 둡니다.
const ISLE_WIDE = 1.7, ISLE_HALL = [5, 5];
const ISLE_TOWN = [
  ['temple', 10.2, 2.4], ['library', 13.8, 2.4], ['lab', 10.2, 6], ['library', 13.8, 6],
  ['mill', 17.8, 1.9], ['well', 21.3, 2.2], ['farm', 17.8, 5.7], ['farm', 21.3, 5.9],
  ['rampart', 1, 10.2], ['wall', 3.75, 10.2], ['stable', 6.5, 10.2], ['smith', 1, 14], ['depot', 3.75, 14], ['hangar', 6.5, 14],
  ['power', 17.9, 10.2], ['tower', 21.5, 10.2], ['train', 17.9, 14], ['rocket', 21.5, 14],
  ['hut', 10.2, 17.9], ['fire', 13.8, 17.9], ['hut', 10.2, 21.4], ['beacon', 13.8, 21.4],
];
// [그림, u, v, 크기, 지나갈 수 없는 거리]
const ISLE_DECOR = [
  // 다섯 문명의 집이 모인 마을
  ...[['terra0', 1.2, 17.9], ['hanul0', 3.9, 17.9], ['solar1', 6.6, 17.9], ['athena0', 3.6, 21.2], ['nordic1', 6.6, 21.2], ['solar0', 17.9, 17.9], ['athena2', 21.3, 17.9], ['nordic0', 17.9, 21.3], ['hanul3', 21.1, 21.1]].map(([k, u, v]) => ['home/' + k, u, v, 2.5, .95]),
  ['monument/4', 12.2, 12.2, 3.5, 1.2], ['decor/lighthouse', 12, 23.5, 2.9, .5],
  ...[[9.1, 9.1], [15, 9.1], [9.1, 15]].map(([u, v]) => ['decor/flag', u, v, 1.3, .3]),
  ...[[2.2, 7.1], [7.1, 2.2], [.9, 5], [5, .9], [23.7, 8.1], [8.1, 23.6]].map(([u, v]) => ['decor/cherry', u, v, 1.8, .4]),
  ...[[2.4, 2.4], [7.2, .8], [.8, 7.2], [12, .5], [15.4, .2], [23.6, 12], [.2, 15.9]].map(([u, v]) => ['decor/pine', u, v, 1.7, .4]),
  ...[[10.3, 14.6], [14.6, 10.3], [12, 4.2], [19.7, 12.1], [12, 19.6], [19.5, 19.6], [5.2, 19.6], [5.1, 12.1], [19.5, 3.9]].map(([u, v]) => ['decor/flowers', u, v, 1.1, .3]),
];
const ISLE_SIGNS = [['연구 구역', 12, 8.1], ['농사 구역', 19.6, 8.1], ['훈련 구역', 8.1, 12], ['미래 구역', 19.7, 15.9], ['다섯 문명 마을', 8.1, 19.6]].map(([name, u, v]) => ({ name, at: [u, v] }));
// 주민이 다니는 큰길: 네 모퉁이와 여덟 끝
const ISLE_ROADS = {
  p: [[8.1, 8.1], [15.9, 8.1], [15.9, 15.9], [8.1, 15.9], [8.1, 1.2], [1.2, 8.1], [15.9, 1.2], [22.8, 8.1], [15.9, 22.8], [22.8, 15.9], [8.1, 22.8], [1.2, 15.9]],
  next: [[1, 3, 4, 5], [0, 2, 6, 7], [1, 3, 8, 9], [2, 0, 10, 11], [0], [0], [1], [1], [2], [2], [3], [3]],
};
const ISLE_R = 12.6;
const onIsle = (u, v, k = 1) => ((u - MID) / ISLE_R) ** 4 + ((v - MID) / ISLE_R) ** 4 < k ** 4;
const ISLE_RIM = (() => {
  const rnd = seeded('studia-rim'), n = 48;
  return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), r = ISLE_R / (x ** 4 + y ** 4) ** .25 + (rnd() - .5) * .7; return [MID + x * r, MID + y * r]; });
})();
const ISLE_TILES = Array.from({ length: 26 * 26 }, (_, i) => [i % 26 - 1, Math.floor(i / 26) - 1]).filter(([u, v]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => onIsle(u + a, v + b, .965)));

function teacherView(guests) {
  const v = { kind: 'isle', isle: true, land: 'teacher', buddy: 'teacher', era: 5, stage: 5, techs: 36, looks: looksOfEra(5), lighthouse: true, guests, town: ISLE_TOWN.map(([id, x, y]) => ({ id, x, y })) };
  const list = v.actors = [];
  for (const [u, v, flip] of [[12, 6.6, true], [15.1, 4.4, false]]) list.push({ role: 'scholar', u, v, seed: u * .1, flip });
  for (const [x, y] of [[17.8, 5.7], [21.3, 5.9]]) list.push({ role: 'farmer', u: x - 1, v: y + .9, seed: x });
  for (const [u, v] of [[19.6, 11.8], [19.6, 15.2]]) list.push({ role: 'tech', u, v, seed: v });
  for (let i = 0; i < 8; i++) list.push({ role: 'villager', road: true, roads: ISLE_ROADS, folk: TRIBES[i % 5].id, seed: i * .13 });
  // 광장 앞쪽. 대회 때는 친구들의 조수가 모이고, 평소에는 로봇 수비대가 훈련합니다.
  if (guests) guests.forEach((id, i) => { const k = i - (guests.length - 1) / 2; list.push({ role: 'guest', key: 'buddy/' + id, u: 14.2 + k * 1.05, v: 14.2 - k * 1.05, seed: i * .2 }); });
  else for (let i = 0; i < 4; i++) list.push({ role: 'soldier', job: i < 2 ? 'guard' : 'rush', u: [14.5, 14.5, 9.2, 10.9][i], v: [9.2, 10.9, 14.5, 14.5][i], side: i % 2 ? -1 : 1, seed: (i >> 1) * .5 });
  list.push({ role: 'buddy', key: 'buddy/teacher', u: guests ? 9.4 : 14.6, v: guests ? 11.6 : 14.6, seed: .35 });
  return v;
}
function isleGround(c, at, tw, L, t) {
  const drop = tw * 1.1, ring = k => ISLE_RIM.map(([u, v]) => { const p = at(MID + (u - MID) * k, MID + (v - MID) * k); return [p[0], p[1] + drop]; });
  const quad = (u, v, w, d, fill) => poly(c, [at(u, v), at(u + w, v), at(u + w, v + d), at(u, v + d)], fill);
  // 얕은 바다, 물거품, 모래사장
  poly(c, ring(1.24 + .008 * Math.sin(t / 1300)), '#58d9df55'); poly(c, ring(1.15), '#7be8ea88'); poly(c, ring(1.08 + .005 * Math.sin(t / 900)), '#ffffffb0'); poly(c, ring(1.055), L.sand);
  // 절벽
  const top = ISLE_RIM.map(p => at(...p));
  top.forEach((p, i) => {
    const q = top[(i + 1) % top.length]; if (q[0] >= p[0]) return; // 앞쪽 면만
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + drop * (.45 + i % 3 * .12)], k = i < top.length / 4 ? .92 : 1.06;
    poly(c, [p, q, [q[0], q[1] + drop], [p[0], p[1] + drop]], shadeHex(L.rock[1], k)); poly(c, [p, q, m], shadeHex(L.rock[0], k)); poly(c, [m, [p[0], p[1] + drop], [q[0], q[1] + drop]], shadeHex(L.rock[1], k * .9));
  });
  poly(c, top.map(p => [p[0], p[1] + tw * .1]), shadeHex(L.edge, .82)); poly(c, top, L.edge);
  for (const [u, v] of ISLE_TILES) quad(u, v, 1.02, 1.02, L.grass[(u + v) & 1]);
  // 금빛 테두리를 두른 큰길과 광장
  for (const [m, fill] of [[.62, '#e2b23c'], [.5, '#f3efe0']]) for (const p of [8.1, 15.9]) { quad(p - m, .7, m * 2, 22.6, fill); quad(.7, p - m, 22.6, m * 2, fill); }
  quad(8.6, 8.6, 6.8, 6.8, '#e2b23c'); quad(8.75, 8.75, 6.5, 6.5, '#f3efe0');
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) quad(8.82 + i * .71, 8.82 + j * .71, .71, .71, '#e6dfc6');
  quad(10.4, 10.4, 3.2, 3.2, '#e2b23c'); quad(10.55, 10.55, 2.9, 2.9, '#a6e06d');
}
// 본부에서 하늘로 오르는 빛, 둘레를 도는 별, 하늘의 불꽃
function isleBeam(c, x, y, tw, t) {
  const top = y - tw * 12, g = c.createLinearGradient(0, y - tw * 2, 0, top), k = .8 + .2 * Math.sin(t / 700);
  g.addColorStop(0, `rgba(255,240,170,${.6 * k})`); g.addColorStop(1, 'rgba(255,240,170,0)');
  poly(c, [[x - tw * .7, y - tw * 2], [x + tw * .7, y - tw * 2], [x + tw * 1.9, top], [x - tw * 1.9, top]], g);
  oval(c, x, y - tw * 2.6, tw * 3.2, tw * 2.6, `rgba(255,225,120,${.2 * k})`);
}
function isleStars(c, x, y, tw, t) {
  for (let i = 0; i < 6; i++) { const a = t / 2600 + i * Math.PI / 3, front = Math.sin(a) > -.2; if (front) star(c, x + Math.cos(a) * tw * 3, y - tw * 3 + Math.sin(a) * tw * .8, tw * (.15 + .06 * Math.sin(a)), i % 2 ? '#ffc947' : '#fff'); }
}
function fireworks(c, w, h, tw, t) {
  for (let i = 0; i < 2; i++) {
    const q = (t / 3400 + i * .5) % 1, n = Math.floor(t / 3400 + i * .5) + i * 7, x = w * (.12 + .76 * noise(n, i, 21)), y = h * (.13 + .14 * noise(n, i, 22)), hue = ['#ffc947', '#ff8fb8', '#7be8ea'][n % 3];
    if (q > .5) continue;
    c.globalAlpha = 1 - q * 2;
    for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6, r = tw * 1.9 * Math.sqrt(q * 2); star(c, x + Math.cos(a) * r, y + Math.sin(a) * r + q * q * tw * 1.5, tw * .13, j % 2 ? hue : '#fff'); }
    c.globalAlpha = 1;
  }
}
// 건물 위 표시. 초록 체크: 내 도시에도 있음, 노란 말풍선: 지금 지을 수 있음.
function isleTag(c, x, y, tw, b, t) {
  const r = Math.max(9, tw * .24);
  if (b.tag === 'have') { oval(c, x, y, r, r, '#fff'); oval(c, x, y, r * .82, r * .82, '#2f9a5f'); c.strokeStyle = '#fff'; c.lineWidth = r * .28; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r * .38, y + r * .02); c.lineTo(x - r * .08, y + r * .32); c.lineTo(x + r * .42, y - r * .28); c.stroke(); return; }
  const k = r * 1.7, by = y - Math.abs(Math.sin(t / 500)) * tw * .12, im = IMG[houseArt(b.id)];
  c.fillStyle = '#ffc947'; c.beginPath(); c.roundRect(x - k, by - k * 1.7, k * 2, k * 1.9, k * .45); c.fill(); poly(c, [[x - k * .3, by + k * .15], [x + k * .3, by + k * .15], [x, by + k * .6]], '#ffc947');
  if (im) c.drawImage(im, x - k * .85, by - k * 1.6, k * 1.7, k * 1.7);
}
SCENES.isle = {
  draw: drawCity, zoom: [.7, 2.8], reach: tw => [tw * 17, tw * 11],
  base: (w, h) => (w < 760 ? 27 : Math.max(33, Math.min(w / 34, (h - 90) / 19.5))),
};
