// 미니 별빛 결전의 화면. 규칙은 star.js, 부대 그림의 키는 fight.js의 FIGURE를 씁니다.
// openStar(칸, { b, names, looks, lands, halls, calm, sound, onEnd, onLeave })를 부르면 시작합니다.
const STAR_COLORS = ['#e8604c', '#3c6fdd'], ROLE_NAME = { guard: '수비대', rush: '돌격대', bow: '궁수대' };
const ROLE_TIP = { guard: '1칸 움직여요. 지킬 때 힘 +1', rush: '2칸 움직여요', bow: '1칸 가거나 2칸 앞까지 쏴요' };
const STRONG = { guard: '돌격대에게 강해요', rush: '궁수대에게 강해요', bow: '수비대에게 강해요' };
const drawHeart = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.8, y - r * .3, x - r * .7, y - r * 1.4, x, y - r * .4); c.bezierCurveTo(x + r * .7, y - r * 1.4, x + r * 1.8, y - r * .3, x, y + r); c.fill(); };

function openStar(root, o) {
  const { b, names, calm } = o; let alive = true, phase = 'ready', picked = null, aim = null, left = 0, clock = 0, safe = JSON.stringify(b), hidden = null, raf = 0, news = [];
  const wait = ms => new Promise(r => setTimeout(() => alive && r(), calm ? Math.min(ms, 350) : ms));
  root.className = 'star-scene'; root.hidden = false;
  root.innerHTML = `<div class="mtop"><div class="mphase"><div><b></b><small></small></div><i class="mclock" role="timer"></i></div><div class="mscore"></div><button type="button" class="btn alt" data-star="leave">그만하기</button></div>
    <div class="mboard"><canvas role="img" aria-label="결전이 벌어지는 섬"></canvas><div class="mbanner" aria-live="polite" hidden></div></div><div class="mpanel"></div><div class="mcover"></div>`;
  const $ = q => root.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d'), panel = $('.mpanel'), cover = $('.mcover');
  const btn = (act, id, label, cls = 'btn', off) => `<button type="button" class="${cls}" data-star="${act}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
  const img = k => `<img src="assets/${k}.webp" alt="">`, look = u => o.looks[u.p][u.role];

  // ── 판 그리기 ── 자리는 칸 크기 S를 1로 본 좌표로 다룹니다.
  let w = 0, h = 0, S = 40, cx = 0, cy = 0;
  const hexAt = ([q, r]) => [Math.sqrt(3) * (q + r / 2), .96 * r], px = ([x, y]) => [cx + x * S, cy + y * S];
  const spot = u => { const [x, y] = hexAt(u.at), k = isHome(u.at); return k < 0 ? [x, y + .16] : [x + (ROLES.indexOf(u.role) - 1) * .62, y + .52]; };
  const pose = b.U.map(u => ({ at: spot(u), f: 0, flip: u.p === 1 })), floats = [], arrows = [], sparks = [];
  const size = () => { w = canvas.clientWidth; h = canvas.clientHeight; const d = Math.min(2.5, devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); S = Math.min(w / 9.7, h / 6.1); cx = w / 2; cy = h * .54; };
  const watch = new ResizeObserver(size); watch.observe(canvas); size();
  const ring = (x, y, s) => [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + Math.PI / 6; return [x + Math.cos(a) * s, y + Math.sin(a) * s * .64]; });
  const line = (pts, close) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (close) c.closePath(); c.stroke(); };
  const word = (t, x, y, s, fill, back) => { c.font = `400 ${s}px Jua,SUIT,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (back) { const m = c.measureText(t).width / 2 + s * .5; c.fillStyle = back; c.beginPath(); c.roundRect(x - m, y - s * .72, m * 2, s * 1.44, s * .6); c.fill(); } c.fillStyle = fill; c.fillText(t, x, y + s * .05); };
  function figure(u, i, t) {
    const p = pose[i], [x, y] = px(p.at), name = look(u), [tall, rel] = FIGURE[name] || [350, 1], [, , k] = MOTION[name], tallPx = S * 1.22 * rel;
    if (u.rest && !p.busy) return;
    oval(c, x, y, S * .4, S * .19, STAR_COLORS[u.p]); oval(c, x, y, S * .32, S * .14, '#ffffffd0');
    if (picked === u && phase === 'plan') { c.strokeStyle = '#ffb91f'; c.lineWidth = S * .07; c.beginPath(); c.ellipse(x, y, S * .5, S * .25, 0, 0, 7); c.stroke(); }
    motion(c, name, p.f, x, y + S * .05 - (p.up || 0) * S, tallPx * 512 / tall / k, p.flip);
    const top = y - S * 1.42 - (p.up || 0) * S, r = S * .1;
    for (let n = 0; n < u.hp; n++) { const hxx = x + (n - (u.hp - 1) / 2) * r * 2.3; drawHeart(c, hxx, top, r * 1.35, '#fff'); drawHeart(c, hxx, top, r, '#e8485e'); }
    if (u.safe) word('지킴', x, top - S * .28, S * .22, '#fff', '#2b8a59');
    if (u.card) { const show = !u.p || u.seen; word(show ? '+' + u.card : '?', x + S * .42, y - S * .95, S * .26, '#fff', '#7a4bb0'); }
  }
  function draw(t) {
    if (!alive) return; raf = requestAnimationFrame(draw); if (!w || document.hidden) return;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5cc6e0'); g.addColorStop(1, '#2f97c4'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff30'; for (let i = 0; i < 26; i++) { c.beginPath(); c.roundRect((i * 197 + (calm ? 0 : t / 90)) % (w + 60) - 60, (i * 89) % h, 26 + i % 4 * 8, 4, 2); c.fill(); }
    const rim = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, m = 1 + .025 * Math.sin(i * 2.3); return [cx + Math.cos(a) * S * 4.65 * m, cy + S * .1 + Math.sin(a) * S * 2.75 * m]; });
    poly(c, rim.map(p => [cx + (p[0] - cx) * 1.03, cy + (p[1] - cy) * 1.05 + S * .3]), '#a8f0f088'); poly(c, rim.map(p => [p[0], p[1] + S * .32]), '#a97b4c'); poly(c, rim.map(p => [p[0], p[1] + S * .15]), '#c99a62'); poly(c, rim, '#79c255');
    const list = picked && phase === 'plan' ? choicesOf(b, picked) : [], things = [];
    for (const x of MINI.tiles) {
      const k = hx(...x), [X, Y] = px(hexAt(x)), n = starAt(x), own = b.flags[k], home = isHome(x), can = list.filter(a => sameHex(a.at, x));
      let top = '#a4dc74', face = '#94d163', side = '#6fae48';
      if (MINI.wood.includes(k)) [top, face, side] = ['#7dc27a', '#69b169', '#4c8f53']; if (MINI.hill.includes(k)) [top, face, side] = ['#d9c58a', '#cdb574', '#a98d52'];
      if (n) [top, face, side] = [own == null ? '#ffe9a0' : STAR_COLORS[own], '#fff1c4', '#d8ab43']; if (home >= 0) [top, face, side] = [STAR_COLORS[home], '#a6e06d', shadeHex(STAR_COLORS[home], .7)];
      poly(c, ring(X, Y + S * .11, S * .95), side); poly(c, ring(X, Y, S * .95), top); poly(c, ring(X, Y, S * .82), can.length ? '#fff0a8' : face);
      if (can.length) { const war = can.some(a => a.kind !== 'move'); c.lineWidth = S * .075; c.strokeStyle = war ? '#d8432c' : '#f0a000'; c.setLineDash([S * .18, S * .12]); c.lineDashOffset = calm ? 0 : -t / 40; line(ring(X, Y, S * .86), true); c.setLineDash([]); }
      if (n) { const shut = !starWorth(b, x); star(c, X + S * .5, Y + S * .12, S * .2, '#fff'); star(c, X + S * .5, Y + S * .12, S * .16, shut ? '#b8b8a8' : '#ffb91f'); if (n === 4) things.push([Y - S * .3, () => { sprite(c, 'decor/lighthouse', X, Y - S * .1, S * 1.35); word(shut ? `${MINI.open}바퀴부터 4점` : '4점', X, Y + S * .5, S * .22, shut ? '#fff' : '#4b3200', shut ? '#6d7b85e0' : '#ffc947'); }]);
        if (own != null) things.push([Y - S * .05, () => { const fx = X - S * .55; c.fillStyle = '#7a5530'; c.fillRect(fx, Y - S * .72, S * .06, S * .8); const v = calm ? 0 : Math.sin(t / 300 + X) * S * .04; poly(c, [[fx + S * .05, Y - S * .72], [fx + S * .52, Y - S * .56 + v], [fx + S * .05, Y - S * .38]], STAR_COLORS[own]); }]); }
      if (MINI.wood.includes(k)) things.push([Y - S * .1, () => { const a = WILD[o.lands[+(x[0] > 0)]][0]; sprite(c, a, X - S * .45, Y, S * .72); sprite(c, a, X + S * .48, Y + S * .1, S * .64); }]);
      if (MINI.hill.includes(k)) things.push([Y - S * .1, () => sprite(c, 'land/hill', X, Y + S * .3, S * 1.2)]);
      if (home >= 0) things.push([Y - S * .2, () => { sprite(c, 'hall/' + o.halls[home], X, Y + S * .2, S * 2); word(names[home], X, Y - S * 1.72, S * .26, '#fff', STAR_COLORS[home]); }]);
    }
    b.U.forEach((u, i) => things.push([px(pose[i].at)[1] + (pose[i].busy ? S * .3 : 0), () => figure(u, i, t)]));
    things.sort((a, z) => a[0] - z[0]).forEach(a => a[1]());
    // 내가 정한 일. 상대의 계획은 보이지 않습니다.
    if (phase === 'plan') b.plans[0].forEach((p, n) => {
      const u = b.U[p.u], from = px(pose[p.u].at), to = px(hexAt(p.at)), col = p.kind === 'shoot' ? '#2b8a59' : STAR_COLORS[0], mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2 - S * .5;
      c.lineCap = 'round'; for (const [m, f] of [[.2, '#fff'], [.11, col]]) { c.strokeStyle = f; c.lineWidth = S * m; if (p.kind === 'shoot' && m < .2) c.setLineDash([S * .16, S * .16]); c.beginPath(); c.moveTo(from[0], from[1] - S * .1); c.quadraticCurveTo(mx, my, ...to); c.stroke(); c.setLineDash([]); }
      oval(c, to[0], to[1], S * .2, S * .2, '#fff'); oval(c, to[0], to[1], S * .16, S * .16, col); word(String(n + 1), to[0], to[1], S * .24, '#fff');
    });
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
    const who = u => `${u.p ? '선생님' : '우리'} ${ROLE_NAME[u.role]}`, t = ev.kind === 'miss' ? '가려던 길이 바뀌어 제자리에 있어요.' : ev.kind === 'move' ? ev.flag ? '깃발을 꽂았어요!' : '자리를 옮겼어요.'
      : `${who(ev.foe)}와 ${TASK[ev.kind]}: 힘 ${ev.power[0]} 대 ${ev.power[1]}. ${ev.won < 0 ? ev.kind === 'shoot' ? '화살을 막았어요.' : '비겼어요.' : (ev.won ? '선생님' : '우리') + '이 이겼어요!'}`.replace('우리이', '우리가');
    news.push([ev.u.p, `<b>${who(ev.u)}</b> ${t}`]); controls();
  }

  // ── 부대가 움직이는 모습 ──
  async function show(ev) {
    const i = b.U.indexOf(ev.u), me = pose[i];
    if (ev.kind === 'miss') { float(me.at, '길이 바뀌어 못 했어요', '#6d7b85', 1100, .24); return wait(700); }
    if (ev.kind === 'move') { me.f = ev.u.role === 'bow' ? 0 : 1; await tween(i, spot(ev.u), 260 + 200 * hexFar(ev.from, ev.to), hexFar(ev.from, ev.to) * 2); face(i); if (ev.flag) { o.sound('coin'); float(me.at, '깃발을 꽂았어요!', STAR_COLORS[ev.u.p], 1000, .26); } return wait(ev.flag ? 420 : 160); }
    const j = b.U.indexOf(ev.foe), you = pose[j], at = you.at, way = Math.sign(at[0] - me.at[0]) || (ev.u.p ? -1 : 1), start = me.at; me.busy = you.busy = true;
    you.flip = way > 0; me.flip = way < 0;
    const say = () => { float(start === me.at ? start : me.at, `힘 ${ev.power[0]}`, STAR_COLORS[ev.u.p], 1500); float(at, `힘 ${ev.power[1]}`, STAR_COLORS[ev.foe.p], 1500); };
    if (ev.kind === 'shoot') {
      say(); me.f = 1; await wait(520); me.f = 2; const a = { from: me.at, to: at, t: performance.now(), ms: calm ? 1 : 380 }; arrows.push(a); await wait(380); arrows.splice(arrows.indexOf(a), 1); sparks.push({ at, t: performance.now() }); o.sound(ev.won >= 0 ? 'hit' : 'guard'); me.f = 3; await wait(260);
    } else {
      me.f = 1; await tween(i, [at[0] - way * .75, at[1] + .12], 320); me.busy = you.busy = true; me.flip = way < 0; say(); await wait(420); me.f = you.f = 2; sparks.push({ at: [at[0] - way * .35, at[1]], t: performance.now() }); o.sound(ev.won === ev.u.p ? 'hit' : 'guard'); await wait(260); me.f = you.f = 3; await wait(420);
    }
    const lost = ev.won < 0 ? -1 : ev.won === ev.u.p ? j : i;
    if (lost < 0) float(at, ev.kind === 'shoot' ? '막았어요!' : '비겼어요!', '#6d7b85', 900, .28); else float(pose[lost].at, ev.down ? '한 바퀴 쉬어요' : '하트 -1', '#b43a24', 1000, .28);
    await wait(420);
    me.f = you.f = 0; const back = [];
    if (ev.down) pose[lost].busy = false; // 쉬는 부대는 사라졌다가 본부에서 나옵니다.
    for (const n of [i, j]) { const u = b.U[n]; if (u.rest) { pose[n].at = spot(u); pose[n].busy = false; } else back.push(tween(n, spot(u), 420, 1)); }
    await Promise.all(back); [i, j].forEach(face); score(); if (ev.flag) { o.sound('coin'); float(me.at, '깃발을 꽂았어요!', STAR_COLORS[ev.u.p], 1000, .26); } return wait(260);
  }

  // ── 위와 아래의 글과 단추 ──
  const title = (a, z) => { $('.mphase b').textContent = a; $('.mphase small').textContent = z; };
  const score = () => { $('.mscore').innerHTML = b.P.map((p, i) => `<div style="--c:${STAR_COLORS[i]}"><b>${scoreOf(b, i)}</b><span></span><small>땅 ${p.land}, 전투 ${p.win}</small></div>`).join(''); $('.mscore').querySelectorAll('span').forEach((el, i) => { el.textContent = i ? '선생님' : names[0]; }); };
  const banner = t => { const el = $('.mbanner'); el.hidden = !t; el.textContent = t || ''; };
  const TASK = { move: '움직이기', fight: '겨루기', shoot: '활쏘기' };
  function controls() {
    if (phase !== 'plan') { panel.innerHTML = phase === 'show' ? `<div class="mnews">${news.length ? news.slice(-4).map(([p, t]) => `<p style="--c:${STAR_COLORS[p]}">${t}</p>`).join('') : '<p>정한 순서대로 움직여요. 어떻게 되는지 볼까요?</p>'}</div>` : ''; return; }
    const mine = b.U.filter(u => !u.p), p = b.P[0], done = b.plans[0].length;
    const units = mine.map((u, i) => { const q = planOf(b, u); return `<button type="button" class="munit" data-star="unit" data-id="${i}" aria-pressed="${picked === u}" ${u.rest ? 'disabled' : ''}><i style="background-image:url(assets/${MOTION[look(u)][0]}.webp);--z:${(350 / (FIGURE[look(u)] || [350])[0]).toFixed(2)}"></i><span><b>${ROLE_NAME[u.role]}</b><small>${u.rest ? '쉬는 중이에요' : q ? '✓ ' + TASK[q.kind] : u === picked ? '노란 칸을 눌러요' : '아직이에요'}</small></span></button>`; }).join('');
    let help = picked ? `<b>${ROLE_NAME[picked.role]}</b> ${ROLE_TIP[picked.role]}. ${STRONG[picked.role]}.` : '모두 정했어요. 스타트를 누르면 함께 움직여요!';
    if (aim && picked) {
      const rows = aim.map(a => { const s = a.kind === 'shoot', x = powerOf(b, picked, a.foe, s ? 'shoot' : 'attack'), y = powerOf(b, a.foe, picked, s ? 'shot' : 'defend', a.foe.seen ? a.foe.card : 0), q = a.foe.card && !a.foe.seen; return `<div class="maim"><span>우리 힘 <b>${x}</b>, 상대 힘 <b>${y}${q ? '+?' : ''}</b>. ${x > y ? q ? '카드가 없다면 이겨요' : '지금은 이겨요' : s ? '화살이 막혀요' : x === y ? '비겨요' : '져요'}</span>${btn('aim', a.kind, TASK[a.kind])}</div>`; }).join('');
      help = rows + '<small>상대도 동시에 움직이니 결과가 달라질 수 있어요.</small>';
    }
    const cards = [];
    if (picked) { const n = p.arms[picked.role]; cards.push(`<button type="button" class="mcard" data-star="card" data-id="arm" ${!n || picked.card ? 'disabled' : ''}>${img({ guard: 'gear/buckler', rush: 'gear/axe', bow: 'gear/banner' }[picked.role])}<b>무기 +${n || 0}</b></button>`, `<button type="button" class="mcard" data-star="card" data-id="study" ${!p.study || picked.card ? 'disabled' : ''}>${img('tech/writing')}<b>공부 +2</b><i>${p.study}</i></button>`); }
    for (const id of p.town) { const t = byId(TOWN_CARDS, id); cards.push(`<button type="button" class="mcard town" data-star="town" data-id="${id}" title="${t.text}">${img(t.art)}<b>${t.name}</b></button>`); }
    panel.innerHTML = `<div class="mtip">${help}</div><div class="munits">${units}</div><div class="mrow"><div class="mcards">${cards.join('')}</div><button type="button" class="btn mstart ${done === mine.filter(u => !u.rest).length ? 'go' : ''}" data-star="start">스타트!</button></div>`;
  }
  const nextUnit = () => { picked = b.U.find(u => !u.p && !u.rest && !planOf(b, u)) || null; aim = null; };

  // ── 진행 ──
  function planning() {
    phase = 'plan'; safe = JSON.stringify(b); hidden = autoPlan(b, 1, TEACHER_DIZZY); nextUnit(); left = PLAN_TIME[+(b.round > 1)];
    title(`${b.round}바퀴째 / ${MINI.rounds}`, '부대 셋이 할 일을 정해요'); banner(''); score(); controls(); ticking();
    clearInterval(clock); let last = performance.now();
    clock = setInterval(() => { const now = performance.now(); if (!document.hidden && cover.hidden) left -= Math.min(1, (now - last) / 1000); last = now; ticking(); if (left <= 0) start(true); }, 250);
  }
  const ticking = () => { const n = Math.max(0, Math.ceil(left)), el = $('.mclock'); if (el.textContent !== String(n)) { el.textContent = n; el.classList.toggle('hurry', n <= 10); if (n <= 5 && n && phase === 'plan') o.sound('tap'); } };
  async function start(late) {
    if (phase !== 'plan') return; phase = 'show'; news = []; clearInterval(clock); $('.mclock').textContent = '';
    if (late) { const rest = b.U.filter(u => !u.p && !u.rest && !planOf(b, u)); if (rest.length) { const a = autoPlan(b, 0, 1, rest); applyPlan(b, 0, a); banner('시간이 다 되어 남은 부대는 컴퓨터가 정했어요'); await wait(1100); } }
    applyPlan(b, 1, hidden); picked = aim = null; controls(); play();
  }
  async function play() {
    o.sound('spc');
    for (const p of orderOf(b)) {
      title(p ? '선생님이 움직여요' : '우리가 움직여요', `${b.round}바퀴째 / ${MINI.rounds}`); banner(`${names[p]} 차례`); await wait(900); banner('');
      if (!b.plans[p].length) { banner(p ? '선생님은 제자리를 지켜요' : '우리는 제자리를 지켜요'); await wait(900); banner(''); }
      for (const q of [...b.plans[p]]) { const ev = runPlan(b, q); if (ev) { await show(ev); tell(ev); } }
    }
    const round = b.round, gain = endRound(b); b.U.forEach((u, i) => { if (!u.rest) { pose[i].at = spot(u); face(i); } });
    score(); banner(`${round}바퀴 땅 점수: ${names[0]} +${gain[0]}, 선생님 +${gain[1]}`); o.sound('coin'); await wait(1700); banner('');
    if (b.over) { phase = 'end'; controls(); const r = starResult(b); safe = JSON.stringify(b); return o.onEnd(r, b); }
    if (b.round === MINI.open) { banner('가운데 땅이 열렸어요! 바퀴마다 4점이에요'); await wait(1500); }
    planning();
  }

  // ── 준비와 주사위 ──
  const RULES = [['decor/flag', '<b>노란 땅</b>에 들어가면 깃발을 꽂아요. 바퀴마다 땅 하나 2점, 가운데는 4점이에요.'], ['tech/compass', '<b>정하기 시간</b>에 부대 셋이 할 일을 정하고 <b>스타트</b>를 눌러요. 선생님도 동시에 정해요.'], ['tech/guard', '같은 칸에서 만나면 <b>힘</b>이 센 쪽이 이겨요. 이기면 1점이에요.']];
  const pips = n => `<div class="dice" aria-label="${n}">${Array.from({ length: 9 }, (_, i) => `<i class="${({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[n].includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
  const table = (d, note, foot) => { cover.hidden = false; cover.innerHTML = `<div class="card"><h2>주사위로 순서를 정해요</h2><div class="dices"><div>${pips(d[0])}<b class="who0"></b></div><div>${pips(d[1])}<b>선생님</b></div></div><p class="mid">${note}</p>${foot}</div>`; cover.querySelector('.who0').textContent = names[0]; };
  function ready() { cover.hidden = false; cover.innerHTML = `<div class="card"><h2>미니 별빛 결전</h2><p class="mid">박사숲 선생님과 ${MINI.rounds}바퀴를 겨뤄요. 15분쯤 걸려요.</p>${RULES.map(([a, t]) => `<div class="goal">${img(a)}<span>${t}</span></div>`).join('')}<div class="row">${btn('leave', '', '다음에', 'btn alt')}${btn('dice', '', '주사위 굴리기')}</div></div>`; cover.querySelector('[data-star=dice]').focus({ preventScroll: true }); }
  async function dice() {
    rollDice(b); if (!calm) for (let i = 0; i < 9; i++) { table([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)], '데굴데굴...', ''); o.sound('tap'); await wait(90 + i * 12); }
    o.sound('win'); table(b.dice, `${b.first ? '선생님이' : '우리가'} 먼저 움직여요. 다음 바퀴부터는 순서를 번갈아 바꿔요.`, btn('go', '', '준비!', 'btn wide')); cover.querySelector('.btn').focus({ preventScroll: true });
  }

  // ── 누르기 ──
  function choose(x) {
    if (phase !== 'plan') return;
    const here = picked ? choicesOf(b, picked).filter(a => sameHex(a.at, x)) : [], war = here.filter(a => a.kind !== 'move');
    if (war.length) { aim = war; o.sound('tap'); return controls(); }
    if (here.length) { setPlan(b, picked, here[0]); o.sound('tap'); nextUnit(); return controls(); }
    const mine = b.U.filter(u => !u.p && !u.rest && sameHex(u.at, x)); if (mine.length) { picked = mine[(mine.indexOf(picked) + 1) % mine.length]; aim = null; o.sound('tap'); controls(); }
  }
  const tap = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, near = MINI.tiles.map(k => { const [X, Y] = px(hexAt(k)); return [Math.hypot(X - x, (Y - y) / .64), k]; }).sort((a, z) => a[0] - z[0])[0]; if (near[0] < S) choose(near[1]); };
  canvas.addEventListener('click', tap);
  const DO = {
    leave() { if (phase === 'ready') return o.onLeave(); cover.hidden = false; cover.innerHTML = `<div class="card"><h2>결전을 그만할까요?</h2><p class="mid">지금까지의 점수는 남지 않아요. 오늘 다시 도전할 수 있어요.</p><div class="row">${btn('stay', '', '계속하기', 'btn alt')}${btn('quit', '', '그만하기')}</div></div>`; },
    stay() { cover.hidden = true; }, quit: () => o.onLeave(), dice, go() { cover.hidden = true; planning(); },
    unit(i) { picked = b.U.filter(u => !u.p)[+i]; aim = null; o.sound('tap'); controls(); },
    aim(kind) { setPlan(b, picked, aim.find(a => a.kind === kind)); o.sound('tap'); nextUnit(); controls(); },
    card(kind) { if (hideCard(b, picked, kind)) { o.sound('learn'); float(pose[b.U.indexOf(picked)].at, `카드 +${picked.card}`, '#7a4bb0', 900, .28); } controls(); },
    town(id) { const e = townCard(b, id, picked); if (e) o.toast(e); else { o.sound('learn'); o.toast(byId(TOWN_CARDS, id).text); b.U.forEach((u, i) => { if (!u.rest) pose[i].at = spot(u); }); if (!picked) nextUnit(); } controls(); },
    start: () => start(false),
  };
  const click = e => { const el = e.target.closest?.('[data-star]'); if (el && !el.disabled) DO[el.dataset.star](el.dataset.id); };
  root.addEventListener('click', click);
  score(); controls(); if (b.dice) { cover.hidden = true; b.over ? o.onEnd(starResult(b), b) : planning(); } else { title('미니 별빛 결전', '준비를 누르면 시작해요'); ready(); }
  return { snapshot: () => JSON.parse(safe), choose, get phase() { return phase; }, close() { alive = false; cancelAnimationFrame(raf); clearInterval(clock); watch.disconnect(); root.removeEventListener('click', click); root.className = ''; root.innerHTML = ''; } };
}
