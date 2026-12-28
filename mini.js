// 미니 별빛 결전의 화면. 규칙은 star.js, 부대 그림의 키는 fight.js의 FIGURE를 씁니다.
// openStar(칸, { b, names, looks, lands, halls, lost, calm, sound, toast, onEnd, onLeave })를 부르면 시작합니다.
const STAR_COLORS = ['#e8604c', '#3c6fdd'], ROLE_NAME = { guard: '수비대', rush: '돌격대', bow: '궁수대' };
const ROLE_SHORT = { guard: '수비', rush: '돌격', bow: '궁수' }, REACH = { guard: ['1칸 이동', '옆 칸과 겨뤄요', '지킬 때 힘 +1'], rush: ['2칸 이동', '2칸 앞까지 달려가 겨뤄요', '가장 빨라요'], bow: ['1칸 이동, 2칸 쏘기', '2칸 앞까지 활을 쏴요', '화살은 산도 넘어가요'] };
const STRONG = { guard: '돌격대에게 강해요', rush: '궁수대에게 강해요', bow: '수비대에게 강해요' };
const drawHeart = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.8, y - r * .3, x - r * .7, y - r * 1.4, x, y - r * .4); c.bezierCurveTo(x + r * .7, y - r * 1.4, x + r * 1.8, y - r * .3, x, y + r); c.fill(); };

function openStar(root, o) {
  const { b, names, calm } = o; let alive = true, phase = 'ready', picked = null, aim = null, left = 0, clock = 0, safe = JSON.stringify(b), hidden = null, raf = 0, news = [], advice = null, thinking = 0;
  const wait = ms => new Promise(r => setTimeout(() => alive && r(), calm ? Math.min(ms, 350) : ms));
  const img = k => `<img src="assets/${k}.webp" alt="">`;
  root.className = 'star-scene'; root.hidden = false;
  root.innerHTML = `<div class="mtop"><div class="mphase"><div><b></b><small></small></div><i class="mclock" role="timer"></i></div><div class="mscore"></div><button type="button" class="btn alt mhelp" data-star="help">도움말</button><button type="button" class="btn alt" data-star="leave">그만하기</button></div>
    <div class="mlegend"><span>${img('decor/flag')}깃발: 턴마다 점수</span><span>${img('land/crystal')}보석: 힘 카드</span><span>${img('land/hill')}산: 못 가요</span></div><div class="mboard"><canvas role="img" aria-label="결전이 벌어지는 섬"></canvas><div class="mbanner" aria-live="polite" hidden></div></div><div class="mpanel"></div><div class="mcover"></div>`;
  const $ = q => root.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d'), panel = $('.mpanel'), cover = $('.mcover');
  const btn = (act, id, label, cls = 'btn', off) => `<button type="button" class="${cls}" data-star="${act}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
  const look = u => o.looks[u.p][u.role];

  // ── 판 그리기 ── 자리는 칸 크기 S를 1로 본 좌표로 다룹니다.
  // 가로 화면에서는 왼쪽이 우리 본부, 세로 화면에서는 판을 세워 아래쪽이 우리 본부입니다. K는 바닥을 비스듬히 본 비율입니다.
  let w = 0, h = 0, S = 40, K = .64, cx = 0, cy = 0, tall = false;
  const BODY = () => (tall ? 1.12 : .96); // 병사의 키(칸 크기의 배수)
  const flat = ([q, r]) => [Math.sqrt(3) * (q + r / 2), 1.5 * r], hexAt = x => { const [a, z] = flat(x); return tall ? [z, -a * K] : [a, z * K]; }, px = ([x, y]) => [cx + x * S, cy + y * S];
  const spot = u => { const [x, y] = hexAt(u.at); return isHome(u.at) < 0 ? [x, y + .16] : [x + (ROLES.indexOf(u.role) - 1) * .66, y + .5]; };
  const pose = b.U.map(u => ({ at: [0, 0], f: 0, flip: u.p === 1 })), floats = [], arrows = [], sparks = [];
  const settle = () => b.U.forEach((u, i) => { if (!pose[i].busy) pose[i].at = spot(u); });
  const size = () => {
    w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(2.5, devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); tall = h > w * .8;
    const long = 6 * Math.sqrt(3), clamp = (n, a, z) => Math.max(a, Math.min(z, n));
    if (tall) { S = w / 8.5; K = clamp((h / S - 3.1) / (long + 1), .5, .86); S = Math.min(S, h / (long * K + 3.1 + K)); cx = w / 2; cy = h / 2 + S * .55; }
    else { S = Math.min(w / (long + 2.6), h / (8 * .6 + 1.2)); K = clamp((h / S - 1.2) / 8.2, .6, .8); cx = w / 2; cy = h / 2 + S * .3; }
    settle();
  };
  const watch = new ResizeObserver(size); watch.observe(canvas); size();
  const ring = (x, y, s) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + (tall ? 0 : Math.PI / 6); return [x + Math.cos(a) * s, y + Math.sin(a) * s * K]; });
  const line = (pts, close) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (close) c.closePath(); c.stroke(); };
  const word = (t, x, y, s, fill, back) => { c.font = `400 ${s}px Jua,SUIT,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (back) { const m = c.measureText(t).width / 2 + s * .5; c.fillStyle = back; c.beginPath(); c.roundRect(x - m, y - s * .72, m * 2, s * 1.44, s * .6); c.fill(); } c.fillStyle = fill; c.fillText(t, x, y + s * .05); };
  // 편을 옷 색으로 나눕니다. 청록과 파랑, 빨강 천을 우리 편은 빨강, 선생님 편은 파랑으로 바꾸고 같은 색 테두리를 두릅니다.
  const suits = {}, SIZE = 768;
  function suitOf(u) {
    const id = u.p + look(u), key = MOTION[look(u)][0], im = IMG[key]; if (suits[id]) return suits[id]; if (!im) { fetchArt(key); return null; }
    const make = () => { const k = document.createElement('canvas'); k.width = k.height = SIZE; return k; }, body = make(), g = body.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, SIZE, SIZE);
    try {
      const data = g.getImageData(0, 0, SIZE, SIZE), a = data.data;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] < 8) continue; const R = a[i], G = a[i + 1], B = a[i + 2], hi = Math.max(R, G, B), lo = Math.min(R, G, B), gap = hi - lo; if (gap < 34 || gap / hi < .28) continue;
        const cool = hi !== R && (hi === B || B > R * 1.02), warm = hi === R && Math.abs(G - B) < gap * .22 && gap / hi > .6; if (!cool && !warm) continue;
        if (u.p) { a[i] = lo + gap * .1; a[i + 1] = lo + gap * .42; a[i + 2] = Math.min(255, hi * 1.12); } else { a[i] = Math.min(255, hi * 1.18); a[i + 1] = lo + gap * .2; a[i + 2] = lo + gap * .1; }
      }
      g.putImageData(data, 0, 0);
    } catch { /* 픽셀을 읽을 수 없으면 테두리만으로 구분합니다. */ }
    const shade = make(), z = shade.getContext('2d'); z.drawImage(body, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = STAR_COLORS[u.p]; z.fillRect(0, 0, SIZE, SIZE);
    const out = make(), f = out.getContext('2d'); for (let n = 0; n < 12; n++) f.drawImage(shade, Math.cos(n * Math.PI / 6) * 6, Math.sin(n * Math.PI / 6) * 6); f.drawImage(body, 0, 0);
    const face = document.createElement('canvas'), q = SIZE / 2; face.width = face.height = 128; const e = face.getContext('2d'), m = (FIGURE[look(u)] || [350])[0] / 512 * q * 1.12; e.imageSmoothingQuality = 'high'; e.drawImage(out, q / 2 - m / 2, q * .93 - m, m, m, 0, 0, 128, 128);
    suits[id] = { sheet: out, face: face.toDataURL() }; if (!u.p) queueMicrotask(() => { if (!alive) return; controls(); cover.querySelectorAll(`[data-face=${u.role}]`).forEach(el => { el.src = suits[id].face; }); }); return suits[id];
  }
  function soldier(u, f, x, y, flip, alpha = 1) {
    const suit = suitOf(u), name = look(u), [size, rel] = FIGURE[name] || [350, 1], foot = MOTION[name][3] || 466, s = S * BODY() * rel * 512 / size, q = SIZE / 2; if (!suit) return;
    c.save(); c.globalAlpha = alpha; c.translate(x, y); if (flip) c.scale(-1, 1); c.imageSmoothingQuality = 'high'; c.drawImage(suit.sheet, q * (f % 2), q * (f >> 1), q, q, -s / 2, -s * foot / 512, s, s); c.restore();
  }
  const chip = (t, x, y, col, k = .2) => word(t, x, y, Math.max(11, S * k), '#fff', col);
  function figure(u, i, t) {
    const p = pose[i], [x, y] = px(p.at); if (u.rest && !p.busy) return;
    const plan = phase === 'plan' && planOf(b, u), now = phase === 'plan' && picked === u;
    oval(c, x, y, S * .32, S * .16, now ? '#ffc21f' : '#1b2f4540');
    soldier(u, p.f, x, y + S * .05 - (p.up || 0) * S, p.flip, plan && plan.kind !== 'stay' && plan.kind !== 'shoot' ? .55 : 1);
    const gone = plan && plan.kind !== 'stay' && plan.kind !== 'shoot'; if (gone && !now) return;
    chip(ROLE_SHORT[u.role], x, y + S * .16, STAR_COLORS[u.p]);
    const top = y - S * (BODY() + .16) - (p.up || 0) * S, r = S * .085;
    for (let n = 0; n < u.hp; n++) { const hxx = x + (n - (u.hp - 1) / 2) * r * 2.1; drawHeart(c, hxx, top, r * 1.35, '#fff'); drawHeart(c, hxx, top, r, '#e8485e'); }
    if (now) { const by = top - S * .24 - (calm ? 0 : Math.abs(Math.sin(t / 260)) * S * .14); poly(c, [[x - S * .24, by - S * .26], [x + S * .24, by - S * .26], [x, by + S * .06]], '#fff'); poly(c, [[x - S * .17, by - S * .22], [x + S * .17, by - S * .22], [x, by]], '#f0a000'); }
    if (u.safe) chip('지킴', x, top - S * .28, '#2b8a59');
    if (plan?.kind === 'stay') chip('제자리', x, y + S * .5, '#6d7b85');
    if (u.card) { const show = !u.p || u.seen; word(show ? '+' + u.card : '?', x + S * .34, y - S * BODY() * .7, S * .24, '#fff', '#7a4bb0'); }
  }
  function draw(t) {
    if (!alive) return; raf = requestAnimationFrame(draw); if (!w || document.hidden) return;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5cc6e0'); g.addColorStop(1, '#2f97c4'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff30'; for (let i = 0; i < 26; i++) { c.beginPath(); c.roundRect((i * 197 + (calm ? 0 : t / 90)) % (w + 60) - 60, (i * 89) % h, 26 + i % 4 * 8, 4, 2); c.fill(); }
    for (const [grow, down, col] of [[1.62, .34, '#a8f0f077'], [1.42, .36, '#a97b4c'], [1.42, .18, '#c99a62'], [1.42, 0, '#79c255']]) for (const x of MINI.tiles) { const [X, Y] = px(hexAt(x)); poly(c, ring(X, Y + S * down, S * grow), col); }
    const list = picked && phase === 'plan' ? choicesOf(b, picked) : [], things = [], hint = phase === 'plan' && picked && !planOf(b, picked) && advice?.u === picked ? advice.a : null, bow = picked?.role === 'bow' && phase === 'plan';
    for (const x of MINI.tiles) {
      const k = hx(...x), [X, Y] = px(hexAt(x)), n = starAt(x), own = b.flags[k], home = isHome(x), can = list.filter(a => sameHex(a.at, x));
      let top = '#a4dc74', face = '#94d163', side = '#6fae48';
      if (MINI.gem.includes(k)) [top, face, side] = ['#cdb2ee', '#b99ae3', '#8a63bd']; if (MINI.hill.includes(k)) [top, face, side] = ['#d9c58a', '#cdb574', '#a98d52'];
      if (n) [top, face, side] = [own == null ? '#ffe9a0' : STAR_COLORS[own], '#fff1c4', '#d8ab43']; if (home >= 0) [top, face, side] = [STAR_COLORS[home], '#a6e06d', shadeHex(STAR_COLORS[home], .7)];
      poly(c, ring(X, Y + S * .11, S * .95), side); poly(c, ring(X, Y, S * .95), top); poly(c, ring(X, Y, S * .82), can.some(a => a.kind !== 'move') ? '#ffd2c4' : can.length ? shadeHex(face, 1.12) : face);
      if (bow && home < 0 && !can.length && hexFar(picked.at, x) <= 2 && !MINI.hill.includes(k) && hexFar(picked.at, x)) { c.strokeStyle = '#1f7a4c'; c.lineWidth = S * .045; c.setLineDash([S * .12, S * .12]); line(ring(X, Y, S * .76), true); c.setLineDash([]); }
      if (can.length) { const war = can.some(a => a.kind !== 'move'); c.lineWidth = S * .1; c.strokeStyle = war ? '#d8432c' : '#fff'; line(ring(X, Y, S * .84), true); if (!war) { const m = calm ? 1 : 1 + Math.sin(t / 260) * .14; oval(c, X, Y, S * .24 * m, S * .24 * K * m, STAR_COLORS[0]); } else things.push([Y + S * .7, () => chip(can.some(a => a.kind === 'fight') ? '겨루기' : '쏘기', X, Y + S * .68, '#d8432c', .25)]); }
      if (hint && sameHex(hint.c.at, x)) things.push([Y + S * .9, () => { const by = Y - S * .15 - (calm ? 0 : Math.abs(Math.sin(t / 300)) * S * .16); chip(hint.c.kind === 'stay' ? '여기 있기' : '추천', X, by - S * .42, '#a35a00', .3); poly(c, [[X - S * .15, by - S * .16], [X + S * .15, by - S * .16], [X, by + S * .06]], '#a35a00'); }]);
      if (n) { const at = tall ? [X, Y + S * .5 * (K / .64)] : [X + S * .42, Y + S * .28]; if (n === 4) things.push([Y - S * .3, () => { sprite(c, 'decor/lighthouse', X, Y + S * (tall ? .1 : -.05), S * (tall ? .78 : 1.15)); word('4점', X, Y + S * (tall ? .3 : .5), Math.max(12, S * .26), '#4b3200', '#ffc947'); }]);
        else things.push([Y + S * (tall ? .98 * K / .6 : .3), () => word('2점', ...at, Math.max(11, S * .22), '#4b3200', '#ffc947')]);
        if (own != null) things.push([Y - S * .05, () => { const fx = X - S * .6; c.fillStyle = '#7a5530'; c.fillRect(fx, Y - S * .72, S * .06, S * .8); const v = calm ? 0 : Math.sin(t / 300 + X) * S * .04; poly(c, [[fx + S * .05, Y - S * .72], [fx + S * .52, Y - S * .56 + v], [fx + S * .05, Y - S * .38]], STAR_COLORS[own]); }]); }
      if (MINI.gem.includes(k)) things.push([Y - S * .1, () => { const n = gemWait(b, x), up = n || calm ? 0 : Math.sin(t / 420) * S * .05; c.globalAlpha = n ? .3 : 1; sprite(c, 'land/crystal', X, Y + S * (tall ? .16 : .3) - up, S * (tall ? .74 : 1) * (n ? .6 : 1)); c.globalAlpha = 1; word(n ? `${n}턴 뒤` : '힘 카드', X, Y + S * (tall ? .32 : .5), Math.max(11, S * .2), '#fff', n ? '#6d7b85' : '#7a4bb0'); }]);
      if (MINI.hill.includes(k)) things.push([Y - S * .1, () => sprite(c, 'land/hill', X, Y + S * .3, S * 1.2)]);
      if (home >= 0) things.push([Y - S * .2, () => { sprite(c, 'hall/' + o.halls[home], X, Y + S * .1, S * 1.8); word(home ? '선생님 편' : '우리 편', X, tall && !home ? Y + S * .98 : Y - S * 1.6, Math.max(12, S * .26), '#fff', STAR_COLORS[home]); }]);
    }
    // 내가 정한 일. 갈 칸에 흐린 모습을 미리 세우고 발자국으로 잇습니다. 상대의 계획은 보이지 않습니다.
    const marks = phase === 'plan' ? b.plans[0].filter(p => p.kind !== 'stay') : [];
    for (const p of marks) { const u = b.U[p.u], a = px(hexAt(u.at)), z = px(hexAt(p.at)), n = Math.max(3, Math.round(Math.hypot(z[0] - a[0], z[1] - a[1]) / (S * .3))), col = p.kind === 'shoot' ? '#1f7a4c' : STAR_COLORS[0]; for (let i = 1; i < n; i++) { const k = i / n, X = a[0] + (z[0] - a[0]) * k, Y = a[1] + (z[1] - a[1]) * k; oval(c, X, Y, S * .1, S * .075, '#fff'); oval(c, X, Y, S * .07, S * .05, col); } }
    for (const p of marks) { const u = b.U[p.u], [X, Y] = px(hexAt(p.at)); things.push([Y + S * .35, () => { if (p.kind === 'move') { soldier(u, 1, X, Y + S * .2, hexAt(p.at)[0] < hexAt(u.at)[0], .8); chip(ROLE_SHORT[u.role] + ' 도착', X, Y + S * .34, STAR_COLORS[0]); } else { star(c, X, Y - S * .5, S * .42, '#fff'); star(c, X, Y - S * .5, S * .32, p.kind === 'shoot' ? '#1f7a4c' : '#d8432c'); chip(`${ROLE_SHORT[u.role]} ${p.kind === 'shoot' ? '쏘기' : '겨루기'}`, X, Y + S * .5, p.kind === 'shoot' ? '#1f7a4c' : '#d8432c'); } }]); }
    b.U.forEach((u, i) => things.push([px(pose[i].at)[1] + (pose[i].busy ? S * .3 : 0), () => figure(u, i, t)]));
    things.sort((a, z) => a[0] - z[0]).forEach(a => a[1]());
    const now = performance.now();
    for (const a of arrows) { const k = Math.min(1, (now - a.t) / a.ms), [x1, y1] = px(a.from), [x2, y2] = px(a.to), x = x1 + (x2 - x1) * k, y = y1 + (y2 - y1) * k - Math.sin(k * Math.PI) * S * .5 - S * .6; c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y1 - Math.cos(k * Math.PI) * S * 1.5, x2 - x1)); c.fillStyle = '#fff'; c.fillRect(-S * .32, -S * .04, S * .12, S * .08); c.fillStyle = '#7a4a20'; c.fillRect(-S * .22, -S * .025, S * .4, S * .05); poly(c, [[S * .16, -S * .07], [S * .32, 0], [S * .16, S * .07]], '#4a5a66'); c.restore(); }
    for (const a of sparks) { const k = (now - a.t) / 420; if (k > 1) continue; const [x, y] = px(a.at); star(c, x, y - S * .6, S * (.3 + k * .5), `rgba(255,201,71,${1 - k})`); star(c, x, y - S * .6, S * (.16 + k * .3), `rgba(255,255,255,${1 - k})`); }
    for (const a of floats) { const k = (now - a.t) / a.ms; if (k > 1) continue; const [x, y] = px(a.at); c.globalAlpha = Math.min(1, (1 - k) * 3); word(a.text, x, y - S * (1.75 + (calm ? 0 : k * .35)), S * a.size, a.color, a.back); c.globalAlpha = 1; }
  }
  raf = requestAnimationFrame(draw);
  const float = (at, text, back = '#203855', ms = 1100, size = .32) => floats.push({ at, text, back, color: '#fff', ms, size, t: performance.now() });
  function tween(i, to, ms, hop = 0) {
    const p = pose[i], from = p.at; p.busy = true; if (Math.abs(to[0] - from[0]) > .05) p.flip = to[0] < from[0];
    if (calm) { p.at = to; p.busy = false; return wait(150); }
    return new Promise(done => { const t0 = performance.now(), go = () => { if (!alive) return; const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k); p.at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; p.up = hop ? Math.abs(Math.sin(k * Math.PI * hop)) * .14 : 0; if (k < 1) requestAnimationFrame(go); else { p.up = 0; p.busy = false; done(); } }; go(); });
  }
  const face = i => { pose[i].flip = b.U[i].p === 1; pose[i].f = 0; };

  // 무슨 일이 있었는지 한 줄로 적어 줍니다.
  function tell(ev) {
    const who = u => `${u.p ? '선생님' : '우리'} ${ROLE_NAME[u.role]}`, t = ev.kind === 'miss' ? '가려던 길이 바뀌어 제자리에 있어요.' : ev.kind === 'move' ? ev.flag ? '깃발을 꽂았어요!' : ev.gem ? '보석을 먹고 힘 카드를 얻었어요!' : '자리를 옮겼어요.'
      : `${who(ev.foe)}와 ${TASK[ev.kind]}: 힘 ${ev.power[0]} 대 ${ev.power[1]}. ${ev.won < 0 ? ev.kind === 'shoot' ? '화살을 막았어요.' : '비겼어요.' : (ev.won ? '선생님' : '우리') + '이 이겼어요!'}`.replace('우리이', '우리가');
    news.push([ev.u.p, `<b>${who(ev.u)}</b> ${t}`]); controls();
  }

  // ── 부대가 움직이는 모습 ──
  const gem = (ev, me) => { if (ev.gem) { o.sound('learn'); float(me.at, '힘 카드 +1장', '#7a4bb0', 1100, .26); } };
  async function show(ev) {
    const i = b.U.indexOf(ev.u), me = pose[i];
    if (ev.kind === 'miss') { float(me.at, '길이 바뀌어 못 했어요', '#6d7b85', 1100, .24); return wait(700); }
    if (ev.kind === 'move') { me.f = ev.u.role === 'bow' ? 0 : 1; await tween(i, spot(ev.u), 260 + 200 * hexFar(ev.from, ev.to), hexFar(ev.from, ev.to) * 2); face(i); if (ev.flag) { o.sound('coin'); float(me.at, '깃발을 꽂았어요!', STAR_COLORS[ev.u.p], 1000, .26); } gem(ev, me); return wait(ev.flag || ev.gem ? 420 : 160); }
    const j = b.U.indexOf(ev.foe), you = pose[j], at = you.at, way = Math.sign(at[0] - me.at[0]) || (ev.u.p ? -1 : 1), start = me.at; me.busy = you.busy = true;
    you.flip = way > 0; me.flip = way < 0;
    const say = () => { float(start === me.at ? start : me.at, `힘 ${ev.power[0]}`, STAR_COLORS[ev.u.p], 1500); float(at, `힘 ${ev.power[1]}`, STAR_COLORS[ev.foe.p], 1500); };
    if (ev.kind === 'shoot') {
      say(); me.f = 1; await wait(520); me.f = 2; const a = { from: me.at, to: at, t: performance.now(), ms: calm ? 1 : 380 }; arrows.push(a); await wait(380); arrows.splice(arrows.indexOf(a), 1); sparks.push({ at, t: performance.now() }); o.sound(ev.won >= 0 ? 'hit' : 'guard'); me.f = 3; await wait(260);
    } else {
      me.f = 1; await tween(i, [at[0] - way * .75, at[1] + .12], 320); me.busy = you.busy = true; me.flip = way < 0; say(); await wait(420); me.f = you.f = 2; sparks.push({ at: [at[0] - way * .35, at[1]], t: performance.now() }); o.sound(ev.won === ev.u.p ? 'hit' : 'guard'); await wait(260); me.f = you.f = 3; await wait(420);
    }
    const lost = ev.won < 0 ? -1 : ev.won === ev.u.p ? j : i;
    if (lost < 0) float(at, ev.kind === 'shoot' ? '막았어요!' : '비겼어요!', '#6d7b85', 900, .28); else float(pose[lost].at, ev.down ? '한 턴 쉬어요' : '하트 -1', '#b43a24', 1000, .28);
    await wait(420);
    me.f = you.f = 0; const back = [];
    if (ev.down) pose[lost].busy = false; // 쉬는 부대는 사라졌다가 본부에서 나옵니다.
    for (const n of [i, j]) { const u = b.U[n]; if (u.rest) { pose[n].at = spot(u); pose[n].busy = false; } else back.push(tween(n, spot(u), 420, 1)); }
    await Promise.all(back); [i, j].forEach(face); score(); if (ev.flag) { o.sound('coin'); float(me.at, '깃발을 꽂았어요!', STAR_COLORS[ev.u.p], 1000, .26); } gem(ev, me); return wait(260);
  }

  // ── 위와 아래의 글과 단추 ──
  const title = (a, z) => { $('.mphase b').textContent = a; $('.mphase small').textContent = z; };
  const score = () => { $('.mscore').innerHTML = b.P.map((p, i) => `<div style="--c:${STAR_COLORS[i]}"><b>${scoreOf(b, i)}</b><span>${i ? '선생님 편' : '우리 편'}</span><small>땅 ${p.land}, 전투 ${p.win}</small></div>`).join(''); };
  const banner = t => { const el = $('.mbanner'); el.hidden = !t; el.textContent = t || ''; };
  const TASK = { move: '이동', fight: '겨루기', shoot: '활쏘기', stay: '제자리' };
  function controls() {
    if (phase !== 'plan') { panel.innerHTML = phase === 'show' ? `<div class="mnews">${news.length ? news.slice(-4).map(([p, t]) => `<p style="--c:${STAR_COLORS[p]}">${t}</p>`).join('') : '<p>정한 순서대로 움직여요. 어떻게 되는지 볼까요?</p>'}</div>` : ''; return; }
    const mine = b.U.filter(u => !u.p), p = b.P[0], done = b.plans[0].length;
    const units = mine.map((u, i) => { const q = planOf(b, u); return `<button type="button" class="munit" data-star="unit" data-id="${i}" aria-pressed="${picked === u}" ${u.rest ? 'disabled' : ''}><i style="${suitOf(u) ? `background-image:url(${suitOf(u).face})` : ''}"></i><b>${ROLE_NAME[u.role]}</b><small>${u.rest ? '다음 턴에 나와요' : REACH[u.role][0]}</small><em class="${q ? 'ok' : ''}">${u.rest ? '쉬는 중' : q ? '✓ ' + TASK[q.kind] : u === picked ? '고르는 중' : '아직'}</em></button>`; }).join('');
    const hint = picked && !planOf(b, picked) && advice?.u === picked ? advice.a : null;
    let help = !picked ? '모두 정했어요. <b>스타트</b>를 누르면 함께 움직여요!' : b.guide && thinking && !hint ? '가이드가 좋은 길을 찾고 있어요...' : hint ? `<div class="maim">${img('buddy/teacher')}<span><b>가이드:</b> ${hint.why}</span>${btn('follow', '', '추천대로')}</div>`
      : picked.role === 'bow' ? '<b>빨간 점</b> 칸으로 가거나, <b>초록 점선</b> 안의 상대를 쏴요.' : `<b>빨간 점</b>이 있는 칸으로 갈 수 있어요. ${STRONG[picked.role]}.`;
    if (aim && picked) {
      const rows = aim.map(a => { const s = a.kind === 'shoot', x = powerOf(b, picked, a.foe, s ? 'shoot' : 'attack'), y = powerOf(b, a.foe, picked, s ? 'shot' : 'defend', a.foe.seen ? a.foe.card : 0), q = a.foe.card && !a.foe.seen; return `<div class="maim"><span>우리 힘 <b>${x}</b>, 상대 힘 <b>${y}${q ? '+?' : ''}</b>. ${x > y ? q ? '카드가 없다면 이겨요' : '지금은 이겨요' : s ? '화살이 막혀요' : x === y ? '비겨요' : '져요'}</span>${btn('aim', a.kind, TASK[a.kind])}</div>`; }).join('');
      help = rows + '<small>상대도 동시에 움직이니 결과가 달라질 수 있어요.</small>';
    }
    const cards = []; if (picked && !planOf(b, picked)) cards.push('<button type="button" class="mcard stay" data-star="stand"><b>제자리<br>지키기</b></button>');
    if (picked) { const n = p.arms[picked.role]; cards.push(`<button type="button" class="mcard" data-star="card" data-id="arm" ${!n || picked.card ? 'disabled' : ''}>${img({ guard: 'gear/buckler', rush: 'gear/axe', bow: 'gear/banner' }[picked.role])}<b>무기 +${n || 0}</b></button>`, `<button type="button" class="mcard" data-star="card" data-id="study" ${!p.study || picked.card ? 'disabled' : ''}>${img('tech/writing')}<b>힘 +2</b><i>${p.study}</i></button>`); }
    for (const id of p.town) { const t = byId(TOWN_CARDS, id); cards.push(`<button type="button" class="mcard town" data-star="town" data-id="${id}" title="${t.text}">${img(t.art)}<b>${t.name}</b></button>`); }
    panel.innerHTML = `<div class="mtip">${help}</div><div class="munits">${units}</div><div class="mrow"><div class="mcards">${cards.join('')}</div><button type="button" class="btn mstart ${done === mine.filter(u => !u.rest).length ? 'go' : ''}" data-star="start">스타트!</button></div>`;
  }
  const nextUnit = () => { picked = b.U.find(u => !u.p && !u.rest && !planOf(b, u)) || null; aim = null; seek(); };
  // 가이드: 턴마다 한 번 계획을 찾아 두고, 부대를 고를 때마다 알맞은 말을 합니다.
  let best = null; const seek = () => { advice = b.guide && best && picked && !planOf(b, picked) ? { u: picked, a: adviseStar(b, picked, best) } : null; };
  function think() { const id = ++thinking, plans = guidePlans(structuredClone(b)); best = null; let found = null; const go = () => { if (!alive || id !== thinking || phase !== 'plan') return; const n = plans.next(); if (!n.done) { found = n.value; return setTimeout(go); } best = found; thinking = 0; seek(); controls(); }; setTimeout(go, 60); }

  // ── 진행 ──
  function planning() {
    phase = 'plan'; safe = JSON.stringify(b); hidden = autoPlan(b, 1, TEACHER_DIZZY); best = null; nextUnit(); left = PLAN_TIME[+(b.round > 1 && !b.guide)]; if (b.guide) think();
    title(`${b.round}턴 / ${MINI.rounds}`, b.guide ? '가이드와 함께 정해요' : '깃발 꽂은 땅이 많으면 이겨요'); banner(''); score(); controls(); ticking();
    clearInterval(clock); let last = performance.now();
    clock = setInterval(() => { const now = performance.now(); if (!document.hidden && cover.hidden) left -= Math.min(1, (now - last) / 1000); last = now; ticking(); if (left <= 0) start(true); }, 250);
  }
  var ticking = () => { const n = Math.max(0, Math.ceil(left)), el = $('.mclock'); if (el.textContent !== String(n)) { el.textContent = n; el.classList.toggle('hurry', n <= 10); if (n <= 5 && n && phase === 'plan') o.sound('tap'); } };
  async function start(late) {
    if (phase !== 'plan') return; phase = 'show'; news = []; clearInterval(clock); $('.mclock').textContent = '';
    if (late) { const rest = b.U.filter(u => !u.p && !u.rest && !planOf(b, u)); if (rest.length) { const a = autoPlan(b, 0, 1, rest); applyPlan(b, 0, a); banner('시간이 다 되어 남은 부대는 컴퓨터가 정했어요'); await wait(1100); } }
    applyPlan(b, 1, hidden); picked = aim = null; controls(); play();
  }
  async function play() {
    o.sound('spc');
    for (const p of orderOf(b)) {
      title(p ? '선생님이 움직여요' : '우리가 움직여요', `${b.round}턴 / ${MINI.rounds}`); banner(`${names[p]} 차례`); await wait(900); banner('');
      if (!b.plans[p].length) { banner(p ? '선생님은 제자리를 지켜요' : '우리는 제자리를 지켜요'); await wait(900); banner(''); }
      for (const q of [...b.plans[p]]) { const ev = runPlan(b, q); if (ev) { await show(ev); tell(ev); } }
    }
    const round = b.round, gain = endRound(b); b.U.forEach((u, i) => { if (!u.rest) { pose[i].at = spot(u); face(i); } });
    score(); banner(`${round}턴 땅 점수: ${names[0]} +${gain[0]}, 선생님 +${gain[1]}`); o.sound('coin'); await wait(1700); banner('');
    if (b.over) { phase = 'end'; controls(); const r = starResult(b); safe = JSON.stringify(b); return o.onEnd(r, b); }
    planning();
  }

  // ── 준비와 주사위 ──
  const RULES = [['decor/flag', '<b>10턴 동안 하는 땅따먹기</b>예요. 노란 땅에 깃발을 꽂으면 턴마다 2점, 가운데 등대는 4점이에요.'], ['tech/guard', '같은 칸에서 만나면 <b>힘</b>이 센 쪽이 이기고 1점을 받아요.'], ['land/crystal', '<b>보석</b>을 먹으면 힘을 2 올리는 카드가 한 장 생겨요. 3턴 뒤에 다시 자라요.'], ['land/hill', '<b>산</b>은 지나갈 수 없어요. 돌아가거나 화살로 넘겨 쏴요.'], ['building/hut', '우리 병사는 <b>세 부대</b>예요. 하트가 다 없어지면 한 턴 쉬고 본부에서 다시 나와요.']];
  const rules = RULES.map(([a, t]) => `<div class="goal">${img(a)}<span>${t}</span></div>`).join(''), roles = () => `<div class="mroles">${ROLES.map((k, i) => { const suit = suitOf(b.U[i]); return `<div><img data-face="${k}" ${suit ? `src="${suit.face}"` : ''} alt=""><b>${ROLE_NAME[k]}</b><strong>${REACH[k][0]}</strong><span>${REACH[k][1]}<br>${REACH[k][2]}<br>${STRONG[k]}</span></div>`; }).join('')}</div>`;
  const sides = '<p class="msides"><i style="background:#e8604c"></i>빨강은 우리 편 <i style="background:#3c6fdd"></i>파랑은 선생님 편</p>', open = html => { cover.hidden = false; cover.innerHTML = `<div class="card">${html}</div>`; cover.scrollTop = 0; };
  const pips = n => `<div class="dice" aria-label="${n}">${Array.from({ length: 9 }, (_, i) => `<i class="${({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
  const table = (d, note, foot) => { cover.hidden = false; cover.innerHTML = `<div class="card"><h2>주사위로 순서를 정해요</h2><div class="dices"><div>${pips(d[0])}<b class="who0"></b></div><div>${pips(d[1])}<b>선생님</b></div></div><p class="mid">${note}</p>${foot}</div>`; cover.querySelector('.who0').textContent = names[0]; };
  function ready() {
    if (o.lost > 1 && b.guide == null) return open(`<div class="mguide">${img('buddy/teacher')}<div><h2>가이드와 같이할까요?</h2><p>지난 결전에서 ${o.lost}판을 이어서 졌어요. 가이드가 어디로 가면 좋은지, 왜 좋은지 턴마다 알려 줘요. 마지막에 정하는 건 나예요.</p></div></div><div class="row">${btn('alone', '', '혼자 할래요', 'btn alt')}${btn('together', '', '같이할래요')}</div>`);
    open(`<h2>미니 별빛 결전</h2><p class="mid">박사숲 선생님과 ${MINI.rounds}턴을 겨뤄요. 15분쯤 걸려요.</p>${sides}${roles()}${rules}<div class="row">${btn('leave', '', '다음에', 'btn alt')}${btn('dice', '', '주사위 굴리기')}</div>`); cover.querySelector('[data-star=dice]').focus({ preventScroll: true });
  }
  async function dice() {
    rollDice(b); if (!calm) for (let i = 0; i < 9; i++) { table([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)], '데굴데굴...', ''); o.sound('tap'); await wait(90 + i * 12); }
    o.sound('win'); table(b.dice, `${b.first ? '선생님이' : '우리가'} 먼저 움직여요. 다음 턴부터는 순서를 번갈아 바꿔요.`, btn('go', '', '준비!', 'btn wide')); cover.querySelector('.btn').focus({ preventScroll: true });
  }

  // ── 누르기 ──
  function choose(x) {
    if (phase !== 'plan') return;
    const here = picked ? choicesOf(b, picked).filter(a => sameHex(a.at, x)) : [], war = here.filter(a => a.kind !== 'move');
    if (MINI.hill.includes(hx(...x))) return o.toast('산은 지나갈 수 없어요. 돌아서 가요.');
    if (war.length) { aim = war; o.sound('tap'); return controls(); }
    if (here.length) { setPlan(b, picked, here[0]); o.sound('tap'); nextUnit(); return controls(); }
    const mine = b.U.filter(u => !u.p && !u.rest && sameHex(u.at, x)); if (mine.length) { picked = mine[(mine.indexOf(picked) + 1) % mine.length]; aim = null; seek(); o.sound('tap'); controls(); }
  }
  const tap = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, near = MINI.tiles.map(k => { const [X, Y] = px(hexAt(k)); return [Math.hypot(X - x, (Y - y) / K), k]; }).sort((a, z) => a[0] - z[0])[0]; if (near[0] < S) choose(near[1]); };
  canvas.addEventListener('click', tap);
  const DO = {
    leave() { if (phase === 'ready') return o.onLeave(); cover.hidden = false; cover.innerHTML = `<div class="card"><h2>결전을 그만할까요?</h2><p class="mid">지금까지의 점수는 남지 않아요. 오늘 다시 도전할 수 있어요.</p><div class="row">${btn('stay', '', '계속하기', 'btn alt')}${btn('quit', '', '그만하기')}</div></div>`; },
    help() { open(`<h2>도움말</h2>${sides}${roles()}${rules}<div class="goal">${img('decor/flag')}<span>깃발은 떠나도 남아요. 상대가 와서 꽂으면 그때 바뀌어요.</span></div><div class="goal">${img('tech/writing')}<span><b>힘 카드</b>는 겨루기 전에 숨겨 두고 한 번 써요. 옆 칸에 우리 궁수대가 있으면 힘 +1이에요.</span></div><p class="small mid">보는 동안 시간은 멈춰요.</p><div class="row">${b.guide ? btn('unguide', '', '가이드 끄기', 'btn alt') : ''}${btn('stay', '', '계속하기')}</div>`); },
    alone() { b.guide = false; ready(); }, together() { b.guide = true; ready(); }, unguide() { b.guide = false; thinking = 0; advice = null; cover.hidden = true; controls(); },
    stand() { setPlan(b, picked, { kind: 'stay', at: picked.at }); o.sound('tap'); nextUnit(); controls(); },
    follow() { const { c: go, card } = advice.a, u = picked; if (card && hideCard(b, u, card)) float(pose[b.U.indexOf(u)].at, `카드 +${u.card}`, '#7a4bb0', 900, .28); setPlan(b, u, go); o.sound('tap'); nextUnit(); controls(); },
    stay() { cover.hidden = true; }, quit: () => o.onLeave(), dice, go() { cover.hidden = true; planning(); },
    unit(i) { picked = b.U.filter(u => !u.p)[+i]; aim = null; seek(); o.sound('tap'); controls(); },
    aim(kind) { setPlan(b, picked, aim.find(a => a.kind === kind)); o.sound('tap'); nextUnit(); controls(); },
    card(kind) { if (hideCard(b, picked, kind)) { seek(); o.sound('learn'); float(pose[b.U.indexOf(picked)].at, `카드 +${picked.card}`, '#7a4bb0', 900, .28); } controls(); },
    town(id) { const e = townCard(b, id, picked); if (e) o.toast(e); else { o.sound('learn'); o.toast(byId(TOWN_CARDS, id).text); settle(); if (!picked) nextUnit(); seek(); } controls(); },
    start: () => start(false),
  };
  const click = e => { const el = e.target.closest?.('[data-star]'); if (el && !el.disabled) DO[el.dataset.star](el.dataset.id); };
  root.addEventListener('click', click);
  score(); controls(); if (b.dice) { cover.hidden = true; b.over ? o.onEnd(starResult(b), b) : planning(); } else { title('미니 별빛 결전', '준비를 누르면 시작해요'); ready(); }
  return { snapshot: () => JSON.parse(safe), choose, get phase() { return phase; }, close() { alive = false; cancelAnimationFrame(raf); clearInterval(clock); watch.disconnect(); root.removeEventListener('click', click); root.className = ''; root.innerHTML = ''; } };
}
