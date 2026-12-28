// 공통 그림 도구, 주민, 움직이는 무대. 도시는 city.js, 선생님 섬은 isle.js, 대륙은 world.js에 있습니다.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const IMG = {};

const fetching = new Map();
function fetchArt(k) {
  if (!fetching.has(k)) fetching.set(k, new Promise(done => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { IMG[k] = im; done(); });
    im.onerror = () => { setTimeout(() => fetching.delete(k), 5000); done(); };
    im.src = `assets/${k}.webp`;
  }));
  return fetching.get(k);
}
// 그림이 모두 준비됐는지 알려 줍니다. 아직이면 불러오기 시작합니다.
const ready = keys => keys.filter(k => !IMG[k] && (fetchArt(k), true)).length === 0;
function loadImages(more, onStep) {
  const keys = [...new Set([...Object.keys(ASSETS).filter(k => !LATER.test(k)), ...more])];
  let n = 0;
  return Promise.all(keys.map(k => fetchArt(k).then(() => onStep(++n, keys.length))));
}

// 종족별 자연환경
const LANDS = {
  solar: { grass: ['#f0d58c', '#e8c879'], edge: '#dcb863', rock: ['#d9a05b', '#c1854a'], sand: '#fbe9b4' },
  athena: { grass: ['#a5d96b', '#97cd5f'], edge: '#86bd52', rock: ['#e6dcc8', '#cdbfa6'], sand: '#fff3cf' },
  hanul: { grass: ['#8dd45a', '#7fc84f'], edge: '#6db544', rock: ['#b98a5c', '#9c7049'], sand: '#f8d98c' },
  nordic: { grass: ['#f2f9fc', '#e2eff6'], edge: '#cfe2ec', rock: ['#9fb4c6', '#8299ae'], sand: '#dcecf3' },
  terra: { grass: ['#7ddcae', '#6ecf9f'], edge: '#5dbd8d', rock: ['#8d76b8', '#735f9f'], sand: '#e9defa' },
  teacher: { grass: ['#96dc5f', '#86d154'], edge: '#72bd47', rock: ['#d9a566', '#bd8850'], sand: '#ffeab0' },
};
function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}

const poly = (c, pts, fill) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fill; c.fill(); };
const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); };

function sprite(c, key, x, y, size, o = {}) {
  const im = IMG[key], [, w0, h0, ax, ay] = ASSETS[key];
  if (!im) return void fetchArt(key);
  const k = size / Math.max(w0, h0), w = w0 * k, h = h0 * k;
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.flip) c.scale(-1, 1);
  if (o.sy) c.scale(2 - o.sy, o.sy);
  if (o.rise != null) { c.beginPath(); c.rect(-w, -h * 1.2, w * 2, h * 1.2 + h * (1 - ay)); c.clip(); c.translate(0, h * (1 - o.rise)); }
  c.imageSmoothingQuality = 'high';
  c.drawImage(im, -w * ax, -h * ay, w, h);
  c.restore();
}

// 움직이는 그림. 지금 몇 번째 칸인지와 그 칸에서 얼마나 지났는지(0~1)를 돌려줍니다.
function frameAt(name, t, repeat = true) {
  const times = MOTION[name][1], total = times.reduce((a, b) => a + b, 0);
  if (repeat) t = (t % total + total) % total;
  for (let i = 0; i < times.length; i++) { if (t < times[i]) return [i, t / times[i]]; t -= times[i]; }
  return [0, 0];
}
// x, y는 발이 닿는 곳입니다.
function motion(c, name, i, x, y, unit, left) {
  const [key, , k, foot = 466] = MOTION[name], im = IMG[key], s = unit * k;
  if (!im) return void fetchArt(key);
  c.save(); c.translate(x, y); if (left) c.scale(-1, 1);
  c.imageSmoothingQuality = 'high';
  c.drawImage(im, 512 * (i % 2), 512 * (i >> 1), 512, 512, -s / 2, -s * foot / 512, s, s);
  c.restore();
}
// 계속 움직이는 건물과 배. 그림이 아직 없거나 움직임을 줄인 화면이면 false를 돌려줍니다.
function alive(c, name, x, y, unit, t, still, left) { if (still || !ready([MOTION[name][0]])) return false; motion(c, name, frameAt(name, t)[0], x, y, unit, left); return true; }
// 조수와 선생님. 걸을 때는 걷기, 멈추면 정면으로 서고, a.act가 있으면 인사(hi)나 기뻐하기(joy)를 한 번 합니다.
const ACTS = { hi: [[0, 120], [1, 750]], joy: [[0, 120], [1, 350], [2, 290], [3, 370]] };
function buddyFrame(a, now, still) {
  if (still) return ['hi-', 0];
  if (a.moving) return ['go-', frameAt('go-teacher', now)[0]];
  let t = now - (a.act?.at ?? now);
  for (const [i, ms] of a.act ? ACTS[a.act.kind] : []) { if (t < ms) return ['hi-', i]; t -= ms; }
  a.act = null; return ['hi-', 0];
}
function act(a, kind) { if (!a) return; const now = performance.now(); a.act = { kind, at: now }; a.moving = false; a.route = a.goal = null; a.hold = Math.max(a.hold || 0, now + 2200); }
function buddy(c, a, x, y, s, now, still) {
  const [m, i] = buddyFrame(a, now, still), name = m + a.key.slice(6);
  if (!IMG[MOTION[name][0]]) { fetchArt(MOTION[name][0]); return sprite(c, a.key, x, y, s * .84); }
  motion(c, name, i, x, y, s, m === 'go-' && a.flip);
}
const walkOf = land => (MOTION['walk-' + land] ? 'walk-' + land : 'walk-hanul');

// 주민. unit은 몸 크기의 기준입니다. still이면 한 장면에 멈춰 섭니다.
function person(c, x, y, unit, a, land, t, still, look) {
  const dir = a.flip ? -1 : 1;
  oval(c, x, y, unit * .32, unit * .13, '#0003');
  if (a.role === 'farmer') {
    const [i, k] = still ? [0, 0] : frameAt(look, t + a.seed * 700);
    motion(c, look, i, x, y, unit, a.flip);
    // 괭이가 땅을 찍는 네 번째 칸에서 흙이 튑니다.
    if (i === 3 && look === 'farmer') for (let n = 0; n < 4; n++) oval(c, x + dir * unit * (.62 + (n - 1.5) * .1 * (1 + k)), y - Math.sin(k * Math.PI) * unit * (.12 + n % 2 * .1), unit * .04, unit * .032, '#8a6238');
  } else if (a.role === 'scholar') {
    const [i, k] = still ? [0, 0] : frameAt(look, t + a.seed * 2900);
    motion(c, look, i, x, y, unit, a.flip);
    if (i === 3 && look === 'scholar') { c.globalAlpha = Math.sin(k * Math.PI); for (const n of [0, 1]) star(c, x + dir * unit * (.25 + n * .32), y - unit * (1.35 + k * .25 - n * .2), unit * .09, n ? '#fff' : '#ffc947'); c.globalAlpha = 1; }
  } else if (a.role === 'tech') motion(c, look, still ? 0 : frameAt(look, t + a.seed * 1500)[0], x, y, unit, a.flip);
  else motion(c, walkOf(land), a.moving && !still ? frameAt('walk-hanul', t + a.seed * 900)[0] : 1, x, y, unit, a.flip);
}
// 수비대 훈련: 마주 보고 번갈아 한 번씩 공격합니다.
function drill(c, x, y, unit, a, name, t, still) {
  const turn = ((t + a.seed * 1700 + (a.side > 0 ? 0 : 1300)) % 2600 + 2600) % 2600, [i, k] = still ? [0, 0] : frameAt(name, turn, false);
  oval(c, x, y, unit * .36, unit * .15, '#0003');
  motion(c, name, i, x, y, unit, a.side > 0);
  if (a.job === 'bow') { // 과녁과 날아가는 화살
    const px = x - unit * 1.75, py = y + unit * 1.35;
    c.fillStyle = '#8f5c31'; c.fillRect(px - unit * .04, py - unit * .5, unit * .08, unit * .5);
    ['#fff', '#ef8054', '#fff', '#ef8054'].forEach((f, n) => oval(c, px, py - unit * .75, unit * (.26 - n * .065), unit * (.36 - n * .09), f));
    if (i === 2) { const ax = x - unit * .6 + (px - x + unit * .6) * k, ay = y - unit * .75 + (py - y) * k; c.strokeStyle = '#6b4423'; c.lineWidth = unit * .05; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + unit * .4, ay - unit * .1); c.stroke(); }
  } else if (i === 2) star(c, x - a.side * unit * 1.02, y - unit * .55, unit * .2 * Math.sin(Math.min(1, k + .3) * Math.PI), '#ffe27a');
}
function star(c, x, y, r, fill) {
  const p = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * .38 : r; p.push([x + Math.sin(a) * k, y - Math.cos(a) * k]); }
  poly(c, p, fill);
}

const phaseOf = () => { const h = new Date().getHours(); return h < 6 || h >= 20 ? 'night' : h >= 17 ? 'sunset' : 'day'; };

// 바다: 물결, 물고기, 구름
function drawSea(c, w, h, t, phase) {
  const g = c.createLinearGradient(0, 0, w * .35, h);
  const [a, b] = phase === 'night' ? ['#1c4a7d', '#17335f'] : phase === 'sunset' ? ['#f2a873', '#2f86b8'] : ['#4fc3dc', '#258fc4'];
  g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (calm.matches) t = 1200;
  c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < Math.min(60, w * h / 16000); i++) {
    const x = (i * 211.7) % w + Math.sin(t / 1700 + i) * 9, y = (i * 137.3) % h, s = 6 + i % 4 * 2;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s, y - s * .6, x + s * 2, y); c.quadraticCurveTo(x + s * 3, y - s * .6, x + s * 4, y); c.stroke();
  }
  for (let i = 0; i < 2; i++) { // 가끔 튀어 오르는 물고기
    const k = (t / 4200 + i * .5) % 1; if (k > .2) continue;
    const n = Math.floor(t / 4200 + i * .5), x = w * (.08 + (n * .37 + i * .5) % 1 * .84), y = h * (i ? .9 : .13) , f = k / .2, px = x + f * 44, py = y - Math.sin(f * Math.PI) * 30;
    c.save(); c.translate(px, py); c.rotate(-.9 + f * 1.8); oval(c, 0, 0, 10, 5, '#ffcf5c'); poly(c, [[-8, 0], [-16, -6], [-16, 6]], '#ef8054'); c.restore();
  }
}

// 움직이는 무대. 끌어서 이동하고, 휠·두 손가락·버튼으로 확대합니다.
// 장면마다 [기본 칸 크기, 확대 범위, 끌 수 있는 거리, 그리기]가 다릅니다.
const SCENES = {};
function makeStage(canvas, on) {
  const S = { view: null, zoom: 1, x: 0, y: 0, place: null, last: null, on: true };
  let w = 0, h = 0;
  const scene = () => SCENES[S.view?.kind || 'city'], base = () => scene().base(w, h);
  const size = () => {
    w = canvas.clientWidth; h = canvas.clientHeight; const d = Math.min(2.5, devicePixelRatio || 1);
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); canvas.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
  };
  const clamp = () => { const { zoom: [a, b], reach } = scene(); S.zoom = Math.max(a, Math.min(b, S.zoom)); const [x, y] = reach(base() * S.zoom, w, h); S.x = Math.max(-x, Math.min(x, S.x)); S.y = Math.max(-y, Math.min(y, S.y)); };
  S.zoomBy = k => { S.zoom *= k; S.x *= k; S.y *= k; clamp(); };
  S.home = () => { S.zoom = 1; [S.x, S.y] = scene().home?.(S.view, base(), w, h) || [0, 0]; clamp(); };
  S.shift = () => [0, 0];
  // 화면 밖으로 나가려는 캐릭터를 따라갑니다.
  S.follow = (x, y) => { const m = Math.min(150, w * .25), a = Math.max(0, m - x) - Math.max(0, x - w + m), b = Math.max(0, 190 - y) - Math.max(0, y - h + 190); if (a || b) { S.x += a * .12; S.y += b * .12; clamp(); } };
  const resize = new ResizeObserver(size); resize.observe(canvas);
  S.draw = t => {
    if (!w || !S.view) return;
    const c = canvas.getContext('2d'), phase = phaseOf(), [sx, sy] = S.shift(w, h);
    drawSea(c, w, h, t, phase);
    if (phase === 'night' && S.view.kind === 'isle') for (let i = 0; i < 3; i++) { c.fillStyle = ['#6ff2c040', '#58d9df35', '#9d78ed35'][i]; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= w; x += 24) c.lineTo(x, h * .08 * (i + 1) + Math.sin(x / 120 + t / 2200 + i) * 22); c.lineTo(w, 0); c.fill(); }
    S.last = scene().draw(c, w, h, S.view, { tw: base() * S.zoom, x: S.x + sx, y: S.y + sy }, t, { place: S.place, phase });
    if (phase !== 'day') { c.fillStyle = phase === 'night' ? '#12235c38' : '#ff8a3d1c'; c.fillRect(0, 0, w, h); }
    const ct = calm.matches ? 0 : t;
    for (let i = 0; i < 3; i++) { const x = (ct / (60 + i * 17) + i * w * .45) % (w + 320) - 160, y = [h * .1, h * .3, h * .93][i]; for (const [dx, r] of [[-40, 20], [0, 30], [38, 22]]) oval(c, x + dx, y, r * 1.6, r * .7, '#ffffff40'); }
  };
  const loop = t => { if (S.on && !document.hidden) { S.draw(t); on.frame?.(S); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  const pts = new Map(); let moved = 0, gap = 0;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; gap = 0; });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = pos(e), q = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) S.zoomBy(g / gap); gap = g; moved = 99; return; }
    moved += Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (moved > 8) { S.x += p[0] - q[0]; S.y += p[1] - q[1]; clamp(); }
  });
  const up = e => {
    const tap = pts.has(e.pointerId) && pts.size === 1 && moved <= 8 && e.type === 'pointerup'; const p = pos(e); pts.delete(e.pointerId); gap = 0;
    if (!tap || !S.last) return;
    if (S.last.pick && on.pick(S.last.pick(...p))) return;
    const hit = S.last.hits.find(k => p[0] >= k.x && p[0] <= k.x + k.w && p[1] >= k.y && p[1] <= k.y + k.h);
    on.tap(hit, S.last.pick?.(...p));
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); S.zoomBy(e.deltaY < 0 ? 1.1 : .9); }, { passive: false });
  return S;
}
