// 화면과 입력. 규칙은 game.js, 그림은 village.js, city.js, world.js에 있습니다.
{
  const $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const art = (key, alt = '') => `<img src="assets/${key}.webp" alt="${alt}">`;
  const btn = (act, id, label, cls = 'btn', off = false) => `<button type="button" class="${cls}" data-act="${act}" data-id="${id}" ${off ? 'disabled' : ''}>${label}</button>`;
  const bar = pct => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="#203855" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const SPEAKER = on => `<svg viewBox="0 0 24 24" fill="none" stroke="#203855" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#203855"/>${on ? '<path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="#203855" stroke-width="2.6" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.4"/><circle cx="8" cy="17" r="2.4"/></svg>';

  let s = null, tab = null, where = 'me', battle = null, cup = null, placing = null;
  let quiz = null, prefs = { sound: true, ...store.get(PREF_KEY) }, speech = null, lastDay = '';

  // ── 소리 ──
  let ac = null;
  const tone = (f, at, len, type = 'triangle', vol = .16) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  };
  const SOUND = {
    tap: () => tone(520, 0, .08), coin: () => { tone(880, 0, .12); tone(1318, .08, .25); },
    build: () => { [0, .22, .44, .66, .88].forEach((t, i) => { tone(150 + i % 2 * 40, t, .09, 'square', .12); tone(1900, t, .03, 'square', .04); }); [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.2 + i * .1, .4)); },
    learn: () => [440, 554, 659, 880].forEach((f, i) => tone(f, i * .09, .35, 'sine')),
    hit: () => { tone(120, 0, .18, 'sawtooth', .16); tone(70, .03, .22, 'square', .12); }, guard: () => { tone(620, 0, .14, 'square', .07); tone(930, .02, .2); },
    spc: () => { [300, 500, 800, 1200].forEach((f, i) => tone(f, i * .05, .2, 'sawtooth', .08)); tone(90, .25, .35, 'square', .15); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .13, .5)), lose: () => [440, 392, 349].forEach((f, i) => tone(f, i * .2, .4, 'sine')),
    era: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * .16, .7); tone(f / 2, i * .16, .7, 'sine', .1); }),
  };
  const play = k => { if (!prefs.sound) return; try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); SOUND[k](); } catch { /* 소리를 낼 수 없는 기기 */ } };

  // ── 저장과 알림 ──
  const save = () => { if (!s) return; store.set(s.trial ? TRIAL_KEY : KEY, s); if (!store.ok) toast('이 브라우저에는 저장할 수 없어요. 설정에서 기록 코드를 복사해 두세요.'); };
  let toastTimer = 0;
  const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200); };

  // ── 무대 ──
  const introView = () => ({ ...friendView({ tribe: quiz?.tribe || 'hanul', era: 2, town: ['farm', 'well', 'mill', 'library', 'lab', 'hut', 'wall'] }), intro: true });
  const stage = makeStage($('stage'), {
    frame() { positionSay(); const a = where === 'me' && buddyOf(); if (a) { a.keys = arrows(); if (a.sx != null && (a.keys[0] || a.keys[1])) stage.follow(a.sx, a.sy + 40); } },
    // 자리를 고르는 중이면 true를 돌려줘 다른 누르기를 막습니다.
    pick({ u, v }) {
      if (where === 'world') {
        const k = pk(Math.floor(u), Math.floor(v)), view = stage.view;
        if (view.open.includes(k)) take(k); else if (view.garden.includes(k)) gardenInfo(k); else plotInfo(k);
        return true;
      }
      if (!placing) return false;
      const lot = zoneOf(placing.id).lots.filter(([x, y]) => isFreeFor(placing.id, x, y)).sort((a, b) => Math.hypot(a[0] - u, a[1] - v) - Math.hypot(b[0] - u, b[1] - v))[0];
      if (lot && Math.hypot(lot[0] - u, lot[1] - v) < 1.9) put(...lot); else toast('노랗게 빛나는 터를 눌러 주세요.');
      return true;
    },
    tap(h, spot) {
      if (!s) return;
      if (!h) { if (where === 'me' && spot) { play('tap'); sendBuddy(stage.view, spot.u, spot.v); } return; }
      if (h.ask) { h.ask.heard = true; const role = WORKER[h.ask.id]; return talk(stage.view.actors.find(a => a.role === role) || pick(stage.view.actors.filter(a => a.role === 'villager')), true); }
      if (h.lot) { tab = 'shop'; shopTab = h.lot === 'guard' ? 'guard' : 'town'; return render(); }
      if (h.a) return talk(h.a, true);
      if (h.hall) return where === 'me' ? eraInfo() : where === 'teacher' ? hallGoal() : null;
      if (h.b) buildingInfo(h.b);
    },
  });
  // 공부, 건설, 연구를 마치면 조수가 한 번 기뻐합니다. 창이 닫혀 조수가 보일 때 시작합니다.
  let joy = false, learned = false;
  const cheer = () => { if (joy && where === 'me' && !placing && $('modal').hidden && $('scene').hidden && !(tab && innerWidth <= 760)) { joy = false; act(buddyOf(), 'joy'); } };
  const buddyOf = () => stage.view?.actors?.find(a => a.role === 'buddy');
  // PC에서는 방향키로도 움직입니다.
  const held = new Set(), ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const arrows = () => [...held].reduce(([x, y], k) => [x + ARROWS[k][0], y + ARROWS[k][1]], [0, 0]);
  addEventListener('keydown', e => { if (!ARROWS[e.key] || !s || where !== 'me' || tab || placing || !$('modal').hidden || !$('scene').hidden || !$('intro').hidden || e.target.closest?.('input,textarea')) return; e.preventDefault(); held.add(e.key); });
  addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear());
  const isFreeFor = (id, x, y) => isFree(placing?.move ? { ...s, town: s.town.filter(b => b !== placing.move) } : s, id, x, y);
  stage.shift = (w, h) => {
    if (!$('intro').hidden) return quiz ? (w > 760 ? [-w * .2, h * .02] : [0, -h * .3]) : [0, -h * .16];
    if (tab && !$('sheet').hidden) return w > 760 ? [-Math.min(230, w * .2), 0] : [0, where === 'teacher' ? -h * .35 : -h * .27];
    return [0, where === 'world' ? (w <= 760 ? h * .02 : -30) : where === 'teacher' ? (w <= 760 ? -h * .04 : h * .075) : w <= 760 && where !== 'me' ? -h * .1 : placing ? -h * .1 : -h * .02];
  };
  function look(to) {
    where = to; placing = null; $('toast').classList.remove('on'); speech = null; stage.place = null;
    stage.view = !s ? introView() : to === 'teacher' ? marked(teacherView(cup || tab === 'cup' ? TRIBES.map(t => t.id) : null)) : to === 'world' ? worldView(s) : to === 'me' ? viewOf(s) : friendView(byId(PEOPLE, to));
    held.clear(); stage.home();
    render();
    if (to !== 'me' && to !== 'world') setTimeout(() => { if (where !== to) return; act(buddyOf(), to === 'teacher' && learned ? 'joy' : 'hi'); if (to === 'teacher') learned = false; speak(to === 'teacher' ? teacherLine() : foeOf(to).line, stage.view.actors.find(a => a.role === 'buddy'), foeOf(to).name); }, 700);
  }
  // 선생님 섬의 건물에 내 도시와 견준 표시를 붙입니다. 같은 건물은 하나에만 붙입니다.
  function marked(v) { const seen = new Set(); for (const b of v.town) { if (seen.has(b.id)) continue; seen.add(b.id); b.tag = countOf(s, b.id) ? 'have' : buildBlock(s, byId(BUILDINGS, b.id)) ? '' : 'now'; } return v; }
  const nextHouse = () => BUILDINGS.filter(b => !countOf(s, b.id)).sort((a, b) => !!buildBlock(s, a) - !!buildBlock(s, b) || a.era - b.era || a.cost - b.cost)[0];
  function teacherLine() {
    const b = nextHouse();
    if (!b) return '선생님 섬의 건물을 모두 지었군요! 이제 제가 배우러 가야겠어요.';
    if (!buildBlock(s, b)) return `${houseName(b.id)}, 지금 주인님 도시에도 지을 수 있어요!`;
    return pick([`제 도시도 처음에는 작은 농장 하나였어요. 다음은 ${houseName(b.id)}, 어때요?`, '마음에 드는 건물을 눌러 보세요. 짓는 방법을 알려 줄게요.', '하루 공부 하나가 벽돌 하나예요. 주인님 도시도 이렇게 커질 거예요.']);
  }
  const refresh = () => {
    if (where === 'world') { const born = stage.view.born; stage.view = worldView(s); stage.view.born = born; }
    if (where !== 'me') return;
    const old = new Map(stage.view.town.map(b => [b, b.born])), was = buddyOf(); stage.view = viewOf(s);
    if (was) { const { u, v, flip, hold, act } = was; Object.assign(buddyOf(), { u, v, flip, hold, act }); }
    for (const b of s.town) if (old.get(b)) b.born = old.get(b);
  };

  // ── 주민의 이야기 ──
  const NAMES = { farmer: '농부', soldier: '수비대', scholar: '연구원', water: '물지기', villager: '주민', guest: '친구 조수' };
  function speak(text, actor, name) { if (!actor) return; speech = { text, actor, until: performance.now() + 6500 }; if (actor.role === 'buddy' && !actor.goal) { actor.route = null; actor.hold = speech.until; } $('say').innerHTML = `<b>${esc(name)}</b>${esc(text)}`; $('say').hidden = false; }
  function talk(a, tapped) {
    if (tapped) { play('tap'); if (a.paint) act(a, 'hi'); }
    if (where !== 'me') return speak(a.role === 'buddy' ? (where === 'teacher' ? teacherLine() : foeOf(where).line) : a.role === 'guest' ? '이번 주에는 누가 가장 좋은 생각을 할까?' : '어서 오세요, 이웃 문명의 주인님! 천천히 구경하세요.', a, a.role === 'buddy' ? foeOf(where).name : NAMES[a.role]);
    if (a.role === 'buddy') return speak(hint(), a, byId(TRIBES, s.tribe).buddy);
    const n = doneToday(s).filter(isStudy).length, mood = n >= 6 ? TALK.allDone : n ? TALK.some : TALK.none;
    speak((Math.random() < .4 ? pick(mood) : pick(TALK[a.role])).replace('{n}', `${s.name}의 도시`), a, NAMES[a.role]);
  }
  function hint() {
    const left = studyLeft(s), next = toNextEra(s), goal = s.goal && techPlan(s, s.goal);
    const cheap = BUILDINGS.filter(b => !s.town.some(t => t.id === b.id) && !buildBlock(s, b))[0];
    if (!s.town.length) return '문명의 주인님, 첫 농장을 지어 볼까요? 아래 건설을 눌러요!';
    if (!left.length && !teacherBlock(s)) return `오늘 공부 끝! ${TEACHER_ISLE}의 박사숲 선생님이 기다려요.`;
    if (next && next.left <= 60) return `${next.name}까지 ${next.left}P 남았어요! 거의 다 왔어요.`;
    if (goal && s.points >= goal.cost && !goal.growthLeft) return `목표 연구 ${nameOf('tech/' + s.goal)}에 쓸 포인트를 모두 모았어요!`;
    if (cheap) return `${houseName(cheap.id)} 지을 포인트가 있어요. 어디에 지을까요?`;
    if (flagsLeft(s) > 0) return '개척 깃발이 있어요! 월드맵에서 새 땅을 넓혀 볼까요?';
    if (left.length) return `오늘은 ${left[0].name} 어때요? 마치면 ${left[0].p}P를 받아요.`;
    return '오늘 할 일을 모두 마쳤어요. 푹 쉬고 내일 만나요!';
  }
  function positionSay() {
    const el = $('say'); cheer();
    if (where === 'world') placeLabels();
    if (!speech || speech.until < performance.now() || speech.actor.sx == null || where === 'world' || (tab && innerWidth <= 760)) { if (!el.hidden) el.hidden = true; if (speech && speech.until < performance.now()) speech = null; return; }
    const w = el.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, speech.actor.sx - w / 2)), y = Math.max(74, speech.actor.sy - el.offsetHeight - 12);
    el.style.transform = `translate(${x}px,${y}px)`;
  }
  setInterval(() => {
    if (!s || document.hidden) return;
    if (today(s) !== lastDay) { lastDay = today(s); newDay(); render(); }
    if (!speech && where === 'me' && !tab && !placing && $('modal').hidden && $('scene').hidden) talk(pick(stage.view.actors), false);
  }, 9000);

  // ── 그리기 ──
  function render() {
    const on = !!s && $('intro').hidden;
    for (const id of ['top', 'menu', 'side']) $(id).hidden = !on;
    if (!on) { $('sheet').hidden = $('banner').hidden = $('world').hidden = true; return; }
    const era = eraOf(s.growth), n = toNextEra(s), from = ERAS[era].at;
    $('top').innerHTML = `<button type="button" class="who" data-act="era">${art('buddy/' + s.tribe)}<div><b>${esc(s.name)}의 ${ERAS[era].name}</b>${bar(n ? (s.growth - from) / (s.growth - from + n.left) * 100 : 100)}<small>${n ? `${n.name}까지 ${n.left}P` : '마지막 시대에 도착했어요'}</small></div></button>
      <button type="button" class="coin" data-act="coin" aria-label="보유 포인트 ${s.points}">${s.points}P</button>
      <button type="button" class="icon push" data-act="sound" aria-label="소리 ${prefs.sound ? '끄기' : '켜기'}">${SPEAKER(prefs.sound)}</button><button type="button" class="icon" data-act="settings" aria-label="설정">${GEAR}</button>`;
    $('side').innerHTML = (s.trial ? `<div class="trial">체험하는 중이에요${btn('nextday', '', '다음 날로')}${btn('endtrial', '', '체험 끝내기')}</div>` : '') + `<button type="button" class="icon push" data-act="zoom" data-id="1.25" aria-label="크게 보기" style="margin-left:auto;font:400 28px var(--title)">+</button><button type="button" class="icon" data-act="zoom" data-id="0.8" aria-label="작게 보기" style="margin-left:auto;font:400 28px var(--title)">−</button>` + (where === 'world' && NEWCOMERS.some(f => !Object.hasOwn(s.world.seat, f.id)) ? `<button type="button" class="invite" data-act="invite">새 친구 불러보기<small>예시 친구가 와요</small></button>` : '');
    if (tab || placing) $('side').hidden = true;
    const left = studyLeft(s).length, flags = Math.max(0, flagsLeft(s));
    $('menu').innerHTML = [['study', '공부', 'tech/writing', left], ['shop', '건설', 'tech/stone'], ['tech', '연구', 'building/lab'], ['world', '월드맵', 'tech/compass', flags], ['duel', '대전', 'tech/guard'], ['cup', '대회', 'tech/shield']]
      .map(([id, name, a, c]) => `<button type="button" data-act="tab" data-id="${id}" aria-pressed="${tab === id || (id === 'world' && where === 'world' && !tab)}">${art(a)}${name}${c ? `<i aria-label="${id === 'world' ? '개척 깃발' : '남은 공부'} ${c}개">${c}</i>` : ''}</button>`).join('');
    $('world').hidden = where !== 'world';
    if (where === 'world') renderWorld();
    renderBanner(); renderSheet();
    $('stage').classList.toggle('placing', !!placing);
  }
  function renderBanner() {
    const b = $('banner'); b.hidden = false; b.className = where === 'world' || placing ? 'wide' : '';
    if (placing) b.innerHTML = `<p>${houseName(placing.id)}: 노란 터를 눌러 주세요</p>${btn('autoplace', '', '알아서 놓기')}${btn('cancelplace', '', '취소', 'btn alt')}`;
    else if (where === 'teacher' && !tab) { const k = teacherBlock(s); b.innerHTML = `<p>${TEACHER_ISLE}<small>선생님 건물 ${BUILDINGS.length}가지 중 ${BUILDINGS.filter(x => countOf(s, x.id)).length}가지를 내 도시에 지었어요</small></p>${btn('fight', 'teacher', k ? '선생님과 대전 잠김' : '선생님과 대전', 'btn', !!k)}${btn('home', '', '내 도시로 가기', 'btn alt')}${k ? `<small style="flex-basis:100%">${k}</small>` : ''}`; }
    else if (where !== 'me' && where !== 'world' && !tab) {
      const f = byId(PEOPLE, where), h = helpBlock(s, f.id);
      b.innerHTML = `<p>${f.name}의 도시<small>${byId(TRIBES, f.tribe).name}, ${ERAS[f.era].name}</small></p>${btn('help', f.id, h ? '도움 보내기' : '도움 10P 보내기', 'btn', !!h)}${btn('fight', f.id, '대전하기', 'btn', !canFight(s))}${btn('home', '', '내 도시로 가기', 'btn alt')}<small style="flex-basis:100%">${h || '도움을 보내도 내 포인트는 줄지 않아요'}${canFight(s) ? '' : `. 대전은 고대 문명까지 ${ERAS[1].at - s.growth}P 남았어요`}</small>`;
    } else if (where === 'world' && !tab) {
      const n = Math.max(0, flagsLeft(s)), v = stage.view, need = `다음 깃발까지 성장 ${toNextFlag(s)}P`;
      b.innerHTML = `<p>${n && v.open.length ? `개척 깃발 ${n}개` : n && v.garden.length ? `꾸미기 깃발 ${n}개` : `내 땅 ${plotsOf(s.world, 'me').length}구역`}<small>${n && v.open.length ? '노란 땅을 눌러 넓혀요' : n && v.garden.length ? '땅을 다 넓혔어요. 이제 내 땅을 꾸며요' : need}</small></p>${n && v.open.length ? btn('explore', '', '알아서 넓히기') : ''}${btn('home', '', '내 도시로 가기', 'btn alt')}`;
    }
    else b.hidden = true;
  }
  // 대륙 위 이름표. 자리는 그림에 맞춰 매 장면 옮깁니다.
  function renderWorld() {
    const v = stage.view, rows = [['teacher', TEACHER_ISLE, '선생님의 섬, 주간 대회', 'main'], ...friendsOf(s).map(f => [f.id, f.name, `${byId(TRIBES, f.tribe).name}, ${ERAS[f.era].name}`, '', colorOf(f.id)]), ['me', '나, ' + s.name, ERAS[eraOf(s.growth)].name, 'mine']];
    $('world').innerHTML = `<h2>별빛 대륙</h2>` + rows.map(([id, n, sub, cls, col]) => `<button type="button" class="isle ${cls}" ${col ? `style="background:${shadeHex(col, .72)}"` : ''} data-act="visit" data-id="${id}">${esc(n)}<small>${sub}</small></button>`).join('') + `<button type="button" class="isle free" data-act="freeland" data-id="free">비어 있는 땅<small>새 친구를 기다려요</small></button>`;
    v.labels = [...$('world').querySelectorAll('.isle')];
  }
  function placeLabels() {
    const v = stage.view; if (!v.spot || !v.labels) return;
    for (const el of v.labels) { const [x, y] = v.spot(el.dataset.id); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  }
  // ── 대륙 ──
  function take(k) {
    const r = claim(s, k); if (!r) return;
    play('build'); refresh(); stage.view.born = { k, time: performance.now() }; save(); render();
    toast(`안개가 걷히고 ${r.land.name}${jong(r.land.name) ? '을' : '를'} 발견했어요!`);
    if (r.met.length) setTimeout(() => meetInfo(r.met), 900);
  }
  const jong = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
  function meetInfo(ids) {
    const f = byId(PEOPLE, ids[0]), rest = ids.slice(1); play('win');
    modal(`<div class="meet">${art('buddy/' + s.tribe)}${art('decor/flag')}${art('buddy/' + f.tribe)}</div><h2>${f.name}${jong(f.name) ? '과' : '와'} 만났어요!</h2><p class="mid">두 문명의 국경이 맞닿았어요. 서로 깃발을 나누고 두 도시를 잇는 길을 놓았어요.</p><div class="note"><b>함께 짓는 기념비</b><br>나와 친구가 공부한 날마다 한 층씩 올라가요. ${TOWER_TOP}층이 되면 완성이에요.</div><div class="row">${rest.length ? btn('meetnext', rest.join(), '다음 친구 만나기') : btn('ok', '', '반가워!')}</div>`);
  }
  function plotInfo(k) {
    const w = s.world, p = PLOTS.get(k), own = w.own[k];
    if (!p || p.slot >= regionCount(w)) return;
    const met = Object.keys(w.met).find(id => borderWith(w, id)?.includes(k)), taken = Object.values(w.seat).includes(p.slot), host = holder(w, k);
    toast(met ? `${byId(PEOPLE, met).name}${jong(byId(PEOPLE, met).name) ? '과' : '와'} 함께 짓는 기념비, 지금 ${towerOf(s, met)}층이에요.` : own === 'me' ? `우리 땅이에요. ${landmark(k).name}${jong(landmark(k).name) ? '이' : '가'} 있어요.` : host ? `${byId(PEOPLE, host).name}의 땅이에요. 친구 땅은 빼앗을 수 없어요.` : !taken ? '새 친구가 올 자리라서 비워 두었어요.' : flagsLeft(s) > 0 ? '내 땅과 맞닿은 노란 땅만 넓힐 수 있어요.' : `성장 ${toNextFlag(s)}P를 더 모으면 개척 깃발을 받아요.`);
  }
  function gardenInfo(k) { modal(`<h2>이 땅을 무엇으로 꾸밀까요?</h2><div class="shop" style="grid-template-columns:repeat(3,1fr)">${GARDENS.map(g => `<button type="button" data-act="plant" data-id="${k}|${g.id}">${art(g.art)}<b>${g.name}</b></button>`).join('')}</div>${btn('ok', '', '닫기', 'btn alt')}`); }
  // 날이 바뀌면 친구들의 땅도 자랍니다.
  function newDay() { const met = passDays(s); save(); refresh(); if (met.length) setTimeout(() => { if ($('modal').hidden && $('scene').hidden) meetInfo(met); }, 1200); }
  addEventListener('resize', () => { if (s) render(); });

  function renderSheet() {
    const el = $('sheet'); el.hidden = !tab || !!placing;
    if (el.hidden) return;
    const old = el.querySelector('.body'), keep = el.dataset.tab === tab && old ? old.scrollTop : 0;
    const f = document.activeElement?.closest?.('#sheet [data-act]'), key = f && `[data-act="${f.dataset.act}"][data-id="${f.dataset.id}"]`;
    const [title, sub, html] = PANELS[tab]();
    el.innerHTML = `<div class="head"><div style="flex:1"><h2 id="sheet-title">${title}</h2><p>${sub}</p></div><button type="button" class="icon" data-act="close" aria-label="닫기">${X}</button></div><div class="body">${html}</div>`;
    if (el.dataset.tab === tab) { el.style.animation = 'none'; } else el.style.animation = '';
    el.dataset.tab = tab; el.querySelector('.body').scrollTop = keep;
    if (key) el.querySelector(key)?.focus({ preventScroll: true });
  }

  let shopTab = 'town'; // 건설 창에서 보고 있는 묶음
  const PANELS = {
    study() {
      const done = doneToday(s), wc = weekCount(s), days = weekDays(s), now = today(s);
      const list = k => MISSIONS.filter(m => m.kind === k).map(m => { const d = done.includes(m.id); return `<button type="button" class="task ${d ? 'done' : ''}" data-act="${d ? 'undo' : 'mission'}" data-id="${m.id}" aria-pressed="${d}">${art(m.art)}<span>${m.name}</span><em>${d ? '완료' : `+${m.p}P`}</em></button>`; }).join('');
      const counts = ABILITIES.map(a => [a, days.reduce((n, d) => n + ((s.log[d] || []).includes(a.id) ? 1 : 0), 0)]);
      const low = counts.reduce((a, b) => (b[1] < a[1] ? b : a)), top = counts.reduce((a, b) => (b[1] > a[1] ? b : a));
      return ['오늘의 공부', '실제로 마친 것만 눌러요', list('attend') + list('study') + `<h3>생활습관</h3>` + list('habit') +
        `<h3>이번 주 공부 ${wc}/${WEEK_GOAL}</h3><div class="note">${wc >= CUP_NEED ? '주간 대회에 나갈 수 있어요!' : `<b>${CUP_NEED - wc}개</b> 더 하면 주간 대회에 나갈 수 있어요.`} 생활습관과 출석은 세지 않아요.</div>
        <div class="week">${days.map((d, i) => `<div class="${d === now ? 'now' : ''}">${'월화수목금토일'[i]}<b>${(s.log[d] || []).filter(isStudy).length || '·'}</b></div>`).join('')}</div>
        <h3>내 문명의 힘</h3>${counts.map(([a, n]) => `<div class="meter ${a === low[0] && top[1] ? 'low' : ''}"><span>${a.name}</span>${bar(n / 5 * 100)}<span>${n}회</span></div>`).join('')}
        <div class="note">${top[1] ? `<b>${top[0].from}</b> 덕분에 ${top[0].use}의 힘이 자랐어요. 다음에는 <b>${low[0].from}</b>도 해 보면 ${low[0].use}의 힘이 자라요.` : '이번 주 첫 공부를 하면 여기에 힘이 쌓여요.'}</div><p class="small">공부한 횟수이며 실력을 뜻하지 않아요. 친구에게는 보이지 않아요.</p>`];
    },
    shop() {
      const card = b => { const k = buildBlock(s, b), n = countOf(s, b.id), full = n >= b.max; return `<button type="button" class="${full ? 'full' : k ? 'no' : ''}" data-act="buy" data-id="${b.id}">${art(houseArt(b.id))}<b>${houseName(b.id)}</b>${b.effect ? `<strong>${b.effect}</strong>` : ''}<small>${b.desc}</small><small class="count">${n}/${b.max}개</small><em>${k || b.cost + 'P'}</em></button>`; };
      const zone = z => { const list = BUILDINGS.filter(b => b.zone === z.id), free = z.lots.filter(([x, y]) => !s.town.some(b => b.x === x && b.y === y)).length; return `<h3>${z.name} <small class="small">빈터 ${free}곳</small></h3><div class="shop">${list.map(card).join('')}</div>`; };
      const gear = g => { const k = gearBlock(s, g), n = gearLv(s, g.id), next = g.lv[n]; return `<button type="button" class="${!next ? 'full' : k ? 'no' : ''}" data-act="gear" data-id="${g.id}">${art(g.art)}<b>${g.name}</b><strong>${g.effect}</strong><span class="pips" aria-label="${g.lv.length}단계 중 ${n}단계">${g.lv.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><em>${k || next[1] + 'P'}</em></button>`; };
      const a = army(s), sum = `<div class="note"><b>우리 수비대</b><br>체력 ${a.hp}, 공격 ${a.atk}, 방어 ${a.def}, 특수 공격 ${a.special}${a.heal ? `, 회복 ${a.heal}` : ''}</div>`;
      const html = { town: () => ZONES.filter(z => z.id !== 'guard').map(zone).join(''), guard: () => sum + zone(byId(ZONES, 'guard')), gear: () => sum + `<div class="note">장비는 터가 필요 없어요. 한 단계 올릴 때마다 효과가 더해져요.</div><div class="shop">${GEARS.map(gear).join('')}</div>` }[shopTab]();
      return ['건설', `보유 ${s.points}P. 지어도 성장 점수는 줄지 않아요`, `<div class="tabs" role="group" aria-label="건설 종류">${[['town', '마을 건물'], ['guard', '수비대 건물'], ['gear', '수비대 장비']].map(([id, n]) => `<button type="button" data-act="shoptab" data-id="${id}" aria-pressed="${shopTab === id}">${n}</button>`).join('')}</div>${html}`];
    },
    tech() {
      const path = new Set(s.goal ? techPlan(s, s.goal).steps.map(x => x.id) : []), era = eraOf(s.growth), g = s.goal && techPlan(s, s.goal);
      return ['기술 연구', `보유 ${s.points}P. ${s.techs.length}/${TECHS.length} 연구했어요`, (g ? `<button type="button" class="task" data-act="techinfo" data-id="${s.goal}">${art('tech/' + s.goal)}<span>내 목표: ${nameOf('tech/' + s.goal)}<br><small class="small">연구 ${g.steps.length}개, 모두 ${g.cost}P</small></span></button>` : `<div class="note">잠긴 기술도 눌러 보세요. 목표로 정하면 가는 길을 파란 테두리로 알려 줘요.</div>`) +
        ERAS.map((e, i) => `<div class="era">${art('hall/' + e.hall)}<h3>${e.name}</h3><span class="small">${i <= era ? '열렸어요' : `성장 ${e.at - s.growth}P 더`}</span></div>` + (i ? '' : `<div class="lanes">${AREAS.map(a => `<span>${a}</span>`).join('')}</div>`) +
          `<div class="tree">${[0, 1].map(r => [0, 1, 2].map(a => { const t = TECHS.filter(t => t.era === i && t.area === a)[r], st = techStatus(s, t); return `<button type="button" class="${st} ${path.has(t.id) ? 'path' : ''}" data-act="techinfo" data-id="${t.id}">${art('tech/' + t.id)}<b>${nameOf('tech/' + t.id)}</b><small>${{ done: '연구 완료', open: t.cost + 'P 연구하기', short: `${t.cost - s.points}P 부족`, locked: `잠김, ${t.cost}P` }[st]}</small></button>`; }).join('')).join('')}</div>`).join('')];
    },
    duel() {
      const a = army(s), k = teacherBlock(s);
      return ['대전', '져도 건물과 포인트는 그대로예요', `<div class="foe"><img src="assets/guard/${ERAS[a.stage].guard}.webp" alt=""><div><b>우리 ${nameOf('guard/' + ERAS[a.stage].guard)}</b><span class="small">체력 ${a.hp}, 공격 ${a.atk}, 방어 ${a.def}, 특수 ${a.special}</span></div>${btn('train', '', '키우기', 'btn alt')}</div>
        <div class="foe star">${art('buddy/teacher')}<div><b>박사숲 선생님</b><span class="small">${k || '하루 한 번, 오늘의 도전이 열렸어요!'}</span></div>${btn('fight', 'teacher', '도전', 'btn', !!k)}</div>
        <p class="small">선생님을 이긴 날 ${Object.values(s.teacher).filter(v => v === 'win').length}일, 친구 대전 ${s.record.win}승 ${s.record.draw}무 ${s.record.lose}패</p>
        <h3>친구 문명</h3><p class="small">친구들도 날마다 자라면서 조금씩 강해져요.</p>${canFight(s) ? '' : `<div class="note">고대 문명까지 <b>${ERAS[1].at - s.growth}P</b> 모으면 열려요.</div>`}${friendsOf(s).map(f => [f, foeStats(s, f.id)]).map(([f, e]) => `<div class="foe">${art('guard/' + ERAS[f.era].guard)}<div><b>${f.name}</b><span class="small">${ERAS[f.era].name}, 체력 ${e.hp}, 공격 ${e.atk}, 방어 ${e.def}</span></div>${btn('fight', f.id, '대전', 'btn', !canFight(s))}</div>`).join('')}`];
    },
    cup() {
      const k = cupBlock(s), wc = weekCount(s), r = s.cups[cupKey(s)];
      return ['주간 대회', `모든 문명이 ${TEACHER_ISLE}에서 만나요`, `<div class="note">일주일에 한 번, 마을에 생긴 문제를 누가 가장 지혜롭게 푸는지 겨뤄요. 공부 실천이 가장 큰 점수예요.</div>
        <h3>이번 주 공부 ${wc}/${CUP_NEED}</h3><div class="meter" style="grid-template-columns:1fr">${bar(wc / CUP_NEED * 100)}</div>
        ${r ? `<div class="note">이번 주 결과: <b>${r.rank}등, ${r.score}점</b>. 다음 주 월요일에 다시 열려요.</div>` : k ? `<div class="note">${k}.</div>` : ''}
        ${btn('cup', 'real', '정식 대회 참가', 'btn wide', !!k)}${btn('cup', 'practice', '연습해 보기', 'btn alt wide', !canFight(s))}
        <h3>점수는 이렇게 매겨요</h3>${[['공부 실천', 40], ['건물 종류', 20], ['연구한 기술', 22], ['문제 풀이 전략', 18]].map(([n, v]) => `<div class="meter" style="grid-template-columns:110px 1fr 44px"><span>${n}</span>${bar(v / 40 * 100)}<span>${v}점</span></div>`).join('')}
        <p class="small">친구 점수는 예시예요. 대회 결과는 성적을 뜻하지 않아요.</p>`];
    },
  };

  // ── 창 ──
  let back = null;
  function modal(html) { if ($('modal').hidden) back = document.activeElement; $('modal').innerHTML = `<div class="card">${html}</div>`; $('modal').hidden = false; $('modal').querySelector('.btn:not(:disabled),button')?.focus({ preventScroll: true }); }
  function closeModal() { $('modal').hidden = true; if (back?.isConnected) back.focus({ preventScroll: true }); }
  const heroArt = k => `<img class="hero" src="assets/${k}.webp" alt="">`;

  function eraInfo(up) {
    const e = eraOf(s.growth), n = toNextEra(s), opens = i => [...BUILDINGS.filter(b => b.era === i).map(b => houseName(b.id)), ...TECHS.filter(t => t.era === i).map(t => nameOf('tech/' + t.id))];
    modal(`${heroArt('hall/' + ERAS[e].hall)}<h2>${up ? `${ERAS[e].name} 시작!` : ERAS[e].name}</h2><p class="mid">${up ? `${esc(s.name)}, 문명의 주인님! 우리 본부가 ${nameOf('hall/' + ERAS[e].hall)}으로 바뀌었어요.` : `지금까지 자란 성장 점수는 ${s.growth}P예요. 포인트를 써도 줄지 않아요.`}</p>
      ${up ? `<div class="note"><b>새로 열린 것</b><br>${opens(e).join(', ')}${e === 1 ? '. 친구 문명과 대전할 수 있어요!' : e === 3 ? '. 성문 밖에 새 구역이 열렸어요!' : ''}</div>` : n ? `<div class="note"><b>${n.name}까지 ${n.left}P</b><br>도착하면 만날 것: ${opens(e + 1).join(', ')}</div>` : ''}${btn('ok', '', up ? '새 시대 구경하기' : '알겠어요', 'btn wide')}`);
  }
  // 선생님 섬과 친구 도시에서: 내 도시에도 지으려면 무엇이 남았는지
  const step = (ok, text) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${text}</li>`;
  const wayTo = d => `<ul class="way">${step(eraOf(s.growth) >= d.era, ERAS[d.era].name + (eraOf(s.growth) >= d.era ? ' 도착' : `까지 성장 ${ERAS[d.era].at - s.growth}P`))}${d.need ? step(s.techs.includes(d.need), nameOf('tech/' + d.need) + ' 연구') : ''}${step(s.points >= d.cost, `건설비 ${d.cost}P` + (s.points >= d.cost ? '' : ` (${d.cost - s.points}P 더)`))}</ul>`;
  function hallGoal() {
    const n = toNextEra(s), last = ERAS[5].at, k = Math.min(100, Math.round(s.growth / last * 100));
    modal(`${heroArt('hall/' + ERAS[5].hall)}<h2>${nameOf('hall/' + ERAS[5].hall)}</h2><p class="mid">${n ? '공부를 꾸준히 하면 내 도시의 본부도 이렇게 자라요.' : '내 도시의 본부도 벌써 이만큼 자랐어요!'}</p><div class="note"><b>미래시대까지 ${k}%</b><div class="bar" style="margin:8px 0"><i style="width:${k}%"></i></div>${n ? `다음은 ${n.name}, 성장 ${n.left}P 남았어요` : '모든 시대에 도착했어요'}</div>${btn('ok', '', '알겠어요', 'btn wide')}`);
  }
  function buildingInfo(b) {
    const d = byId(BUILDINGS, b.id), mine = where === 'me', i = mine ? s.town.indexOf(b) : -1;
    modal(`${heroArt(houseArt(b.id))}<h2>${houseName(b.id)}</h2><p class="mid">${d.desc}</p>${d.effect ? `<div class="note"><b>수비대:</b> ${d.effect}</div>` : ''}${mine ? '' : countOf(s, d.id) ? '<div class="note"><b>✓ 내 도시에도 있는 건물이에요</b></div>' : `<div class="note"><b>${buildBlock(s, d) ? '내 도시에도 지으려면' : '지금 내 도시에 지을 수 있어요!'}</b>${wayTo(d)}</div>`}<div class="row">${btn('ok', '', '닫기', 'btn alt')}${mine && i >= 0 ? btn('move', i, '옮기기') : !mine && !countOf(s, d.id) && !buildBlock(s, d) ? btn('tobuild', d.id, '내 도시에 짓기') : d.need && !s.techs.includes(d.need) ? btn('techinfo', d.need, '필요한 연구 보기') : ''}</div>`);
  }
  function techInfo(id) {
    const t = byId(TECHS, id), st = techStatus(s, t), p = techPlan(s, id), opens = BUILDINGS.filter(b => b.need === id), lack = Math.max(0, p.cost - s.points);
    modal(`${heroArt('tech/' + id)}<h2>${nameOf('tech/' + id)}</h2><p class="mid">${t.desc}</p>${t.effect ? `<div class="note"><b>수비대:</b> ${t.effect}</div>` : ''}${opens.length ? `<div class="note"><b>열리는 건물:</b> ${opens.map(b => `${houseName(b.id)}(건설비 ${b.cost}P 따로)`).join(', ')}</div>` : ''}
      ${st === 'done' ? '<p class="mid">이미 연구를 마쳤어요.</p>' : (p.steps.length > 1 ? `<b>이 순서로 연구해요</b><ol class="steps">${p.steps.map(x => `<li>${art('tech/' + x.id)}<span>${nameOf('tech/' + x.id)}</span>${x.cost}P</li>`).join('')}</ol>` : '') + `<div class="note">연구비 모두 <b>${p.cost}P</b>${lack ? `, 지금보다 <b>${lack}P</b> 더 필요해요` : ', 포인트가 충분해요'}${p.growthLeft ? `<br>${ERAS[p.era].name}까지 성장 <b>${p.growthLeft}P</b> 남았어요` : ''}</div>`}
      <div class="row">${btn('ok', '', '닫기', 'btn alt')}${st === 'done' ? '' : st === 'open' ? btn('learn', id, `${t.cost}P로 연구하기`) : s.goal === id ? btn('goal', '', '목표 취소') : btn('goal', id, '목표로 정하기')}</div>`);
  }
  function settings() {
    modal(`<h2>설정</h2><label class="field">문명 주인님 이름<input id="set-name" maxlength="12" value="${esc(s.name)}"></label>${btn('rename', '', '이름 저장', 'btn alt')}
      <h3>미리 체험하기</h3><p class="small">원하는 시대의 예시 도시를 볼 수 있어요. 내 기록은 따로 안전하게 남아요.</p><div class="eras">${ERAS.map((e, i) => btn('trial', i, e.name.replace('시대', '').replace(' 문명', ''), 'btn alt')).join('')}</div>
      <h3>앞으로 만날 부대</h3><p class="small">아직 대전에는 나오지 않아요. 그림을 먼저 구경해 보세요.</p>${btn('album', '', '부대 도감 보기', 'btn alt')}
      <h3>내 기록 옮기기</h3><p class="small">기록은 이 브라우저에만 저장돼요. 코드를 복사해 두면 다른 기기에서도 이어서 할 수 있어요.</p><textarea id="set-code" rows="2" aria-label="기록 코드" placeholder="다른 기기의 기록 코드를 붙여 넣어요"></textarea><div class="row">${btn('export', '', '코드 복사', 'btn alt')}${btn('import', '', '불러오기', 'btn alt')}</div>
      <div class="row">${btn('askreset', '', '처음부터 다시', 'btn alt')}${btn('ok', '', '닫기')}</div>`);
  }

  // ── 대전 ──
  const CMD = { atk: ['공격', 'tech/stone'], def: ['방어', 'tech/guard'], spc: ['특수 공격', 'tech/shield'] };
  // 네 칸 그림 하나로 서 있는 부대. strike면 한 번만 공격합니다.
  const unit = (sheet, strike) => `<div class="unit ${strike ? 'strike' : ''}" style="background-image:url(assets/${sheet}.webp)"></div>`;
  const HIT_AT = 240; // 공격 그림의 세 번째 칸이 나오는 때
  function showBattle(ev) {
    const { my, foe } = battle, f = foeOf(battle.friend), sc = $('scene'); sc.className = ''; sc.hidden = false;
    const side = (n, o, img, cls, dmg, blocked, lunge) => `<div class="fighter ${cls} ${lunge ? 'lunge' : ''} ${blocked ? 'guarded' : ''}">${cls ? `<div class="intent">${battle.result ? '대전 끝' : `다음 행동: ${CMD[battle.intent][0]}`}</div>` : '<div class="intent" style="visibility:hidden">.</div>'}${ev ? `<span class="float ${dmg ? '' : 'zero'}">${dmg ? '-' + dmg : blocked ? '막았다!' : ''}</span>` : ''}${img.startsWith('sheet/') ? unit(img, lunge) : `<img src="assets/${img}.webp" alt="">`}<div class="stat"><b>${esc(n)}</b><div class="bar ${o.hp / o.max < .35 ? 'low' : ''}"><i style="width:${o.hp / o.max * 100}%"></i></div><div class="pips">체력 ${o.hp}/${o.max}<span style="flex:1"></span>기력 <i class="${o.en > 0 ? 'on' : ''}"></i><i class="${o.en > 1 ? 'on' : ''}"></i></div></div></div>`;
    const line = ev ? `${f.name}의 체력이 ${ev.toFoe} 줄고, 우리 체력이 ${ev.toMe} 줄었어요.${ev.dodged ? ` 망원경 덕분에 ${ev.dodged} 피했어요.` : ''}${ev.healed ? ` 치료로 ${ev.healed} 회복했어요.` : ''}` : `상대가 다음에 할 행동을 미리 보여 줘요. 특수 공격이 오면 막아 보세요!`;
    sc.innerHTML = `<div class="sbar"><h2>${battle.turn}번째 턴 <small style="font-size:16px">/ ${MAX_TURN}</small></h2>${btn('leave', '', '그만하기', 'btn alt')}</div>
      <div class="field2">${side(s.name, my, MOTION['guard' + my.stage][0], '', ev?.toMe, ev?.cmd === 'def', ev && ev.cmd !== 'def')}${side(f.name, foe, f.id === 'teacher' ? 'buddy/teacher' : MOTION['guard' + f.era][0], 'foe2', ev?.toFoe, ev?.foeCmd === 'def', ev && ev.foeCmd !== 'def')}</div>
      <div class="orders"><p aria-live="polite">${line}</p><div class="cmds">${Object.entries(CMD).map(([k, [n, a]]) => `<button type="button" data-act="cmd" data-id="${k}" ${battle.result || (k === 'spc' && my.en < 2) ? 'disabled' : ''}>${art(a)}${n}<small>${{ atk: `피해 ${my.atk}, 기력 +1`, def: `피해 ${my.def} 막기, 기력 +1`, spc: my.en < 2 ? `기력 ${2 - my.en}개 더 필요` : `피해 ${my.special}, 기력 -2` }[k]}</small></button>`).join('')}</div></div>`;
  }
  function endBattle() {
    const r = battle.result, f = foeOf(battle.friend);
    if (f.id === 'teacher') s.teacher[today(s)] = r; else s.record[r]++;
    save(); play(r === 'win' ? 'win' : 'lose');
    const next = TECHS.filter(t => !s.techs.includes(t.id) && (t.pre || []).every(p => s.techs.includes(p)) && t.era <= eraOf(s.growth) + 1).sort((a, b) => (b.area === 2) - (a.area === 2) || a.cost - b.cost).slice(0, 3);
    modal(`${heroArt(r === 'lose' ? 'buddy/' + s.tribe : 'guard/' + ERAS[battle.my.stage].guard)}<h2>${{ win: '우리 문명이 이겼어요!', draw: '팽팽한 무승부!', lose: '다음에는 이길 수 있어요' }[r]}</h2><p class="mid">남은 체력: 우리 ${Math.round(battle.my.hp / battle.my.max * 100)}%, ${f.name} ${Math.round(battle.foe.hp / battle.foe.max * 100)}%${f.id === 'teacher' && r === 'win' ? '<br>선생님이 별 도장을 찍어 주셨어요!' : ''}</p>${next.length ? `<b>다음에는 무엇을 연구할까요? 이유도 말해 보세요.</b><div class="shop" style="grid-template-columns:repeat(${next.length},1fr)">${next.map(t => `<button type="button" data-act="afterfight" data-id="${t.id}"><img src="assets/tech/${t.id}.webp" alt="" style="height:64px"><b>${nameOf('tech/' + t.id)}</b><small>${t.effect || t.desc}</small></button>`).join('')}</div>` : ''}<div class="row">${r === 'lose' ? btn('train', '', '수비대 키우기', 'btn alt') : ''}${f.id === 'teacher' ? '' : btn('fight', f.id, '한 번 더', 'btn alt')}${btn('leave', '', '돌아가기')}</div>`);
  }

  // ── 주간 대회 ──
  function showCup() {
    const sc = $('scene'); sc.className = 'cup'; sc.hidden = false; let html;
    if (cup.done) {
      const rows = [...cup.rivals.map(r => { const f = byId(PEOPLE, r.id); return [f.name, r.score, f.tribe, false]; }), [s.name, cup.score, s.tribe, true]].sort((a, b) => b[1] - a[1] || b[3] - a[3]), p = cup.parts;
      const low = [['study', 40, '공부 실천을 하루에 하나씩 더 늘려 보세요.'], ['town', 20, '아직 없는 건물을 하나 지어 보세요.'], ['tech', 22, '다음 연구 목표를 정해 보세요.'], ['strategy', 18, '문제의 원인을 바로 해결하는 방법을 찾아보세요.']].sort((a, b) => p[a[0]] / a[1] - p[b[0]] / b[1])[0];
      html = `<h2>${cup.real ? '이번 주' : '연습'} ${cup.rank}등!</h2>${rows.map((r, i) => `<div class="rank ${r[3] ? 'me' : ''}"><b>${i + 1}</b>${art('buddy/' + r[2])}<div>${esc(r[0])}${bar(r[1])}</div><b>${r[1]}</b></div>`).join('')}<div class="note">공부 ${p.study}/40, 건물 ${p.town}/20, 연구 ${p.tech}/22, 전략 ${p.strategy}/18<br><b>다음 주 미션:</b> ${low[2]}</div>${btn('leavecup', '', '돌아가기', 'btn wide')}`;
    } else {
      const r = cup.rounds[cup.round], ev = EVENTS[r.e];
      html = `<p class="small">${cup.round + 1}번째 문제, 모두 3문제</p><h2>${ev.q}</h2><div class="answers">${r.order.map(i => { const c = ev.c[i], got = s.techs.includes(c[1]); return cup.picked == null ? `<button type="button" data-act="choose" data-id="${i}">${c[0]}<br><small class="small">${nameOf('tech/' + c[1])} ${got ? '연구 완료, 점수 +2' : '연구 전'}</small></button>` : `<div class="note" style="${i === cup.picked ? 'background:var(--gold)' : ''}"><b>${c[0]}</b> ${choicePoints(s, c)}점<br>${c[3]}</div>`; }).join('')}</div>${cup.picked == null ? '' : btn('nextround', '', cup.round < 2 ? '다음 문제' : '결과 보기', 'btn wide')}`;
    }
    sc.innerHTML = `<div class="sbar"><h2>${TEACHER_ISLE} ${cup.real ? '주간 대회' : '연습 대회'}</h2>${cup.done ? '' : btn('leavecup', '', '나가기', 'btn alt')}</div><div class="cupcard"><div class="crowd">${TRIBES.map(t => art('buddy/' + t.id)).join('')}</div>${html}</div>`;
  }

  // ── 처음 화면과 종족 질문 ──
  function intro(step) {
    $('intro').hidden = false; $('intro').className = quiz ? 'side' : '';
    const q = quiz, card = h => { $('intro').innerHTML = `<div class="intro-card">${h}</div>`; };
    if (step === 'title') return card(`<h1>스터디아<small>문명의 시작</small></h1><p>내가 공부한 만큼 자라는 나만의 문명. 주민들이 새로운 문명의 주인님을 기다리고 있어요.</p>${btn('quiz', '', '내 종족 찾으러 가기', 'btn wide')}<button type="button" class="link" data-act="trial" data-id="3">산업시대 도시 먼저 체험하기</button>`);
    if (q.n < QUIZ.length) return card(`<p class="small">${q.n + 1} / ${QUIZ.length} 정답은 없어요. 마음 가는 대로 골라요</p>${bar(q.n / QUIZ.length * 100)}<h2>${QUIZ[q.n].q}</h2><div class="answers">${QUIZ[q.n].a.map((a, i) => btn('answer', i, a[0], '')).join('')}</div>`);
    const t = byId(TRIBES, q.tribe), name = $('intro-name')?.value ?? q.name ?? '';
    card(`<h2>${q.tribe === q.best ? `${t.name}이 잘 어울려요!` : t.name}</h2><div class="tribes">${[...TRIBES].sort((a, b) => (b.id === q.best) - (a.id === q.best)).map(x => `<button type="button" data-act="tribe" data-id="${x.id}" aria-pressed="${x.id === q.tribe}">${art('buddy/' + x.id)}${x.name}${x.id === q.best ? '<small>추천</small>' : ''}</button>`).join('')}</div>
      <div class="note"><b>${t.title}</b>, ${t.model}에서 온 종족<br>${t.line}<br>사는 곳: ${t.land}<br>함께할 조수: ${t.buddy}</div><div class="tags">${t.good.map(g => `<span>${g}</span>`).join('')}</div><p class="small">어떤 종족을 골라도 받는 포인트는 똑같아요.</p>
      <label class="field">문명의 주인님 이름<input id="intro-name" maxlength="12" autocomplete="off" placeholder="예: 새싹왕" value="${esc(name)}"></label>${btn('begin', '', `${t.name}으로 시작하기`, 'btn wide')}`);
  }
  function enter(state) {
    s = state; quiz = null; tab = null; battle = cup = null; $('intro').hidden = $('scene').hidden = true; $('modal').hidden = true; lastDay = today(s); $('stage').hidden = false; const met = passDays(s); save(); look('me'); if (met.length) setTimeout(() => meetInfo(met), 1600);
    setTimeout(() => { if (s && !tab && where === 'me') talk(stage.view.actors.find(a => a.role === 'buddy')); }, 900);
    if (!prefs.walk) setTimeout(() => { if (s && !tab && where === 'me' && $('modal').hidden) { prefs.walk = true; store.set(PREF_KEY, prefs); toast(`땅을 누르면 ${byId(TRIBES, s.tribe).buddy}${jong(byId(TRIBES, s.tribe).buddy) ? '이' : ''}가 그곳으로 가요.`); } }, 8000);
  }
  const start = () => { const saved = cleanState(store.get(KEY)); if (saved) enter(saved); else { s = null; quiz = null; stage.view = introView(); render(); intro('title'); } };

  // ── 건설 ──
  function beginPlace(p) { placing = p; if (where !== 'me') look('me'); placing = p; speech = null; const zone = zoneOf(p.id).id; stage.place = (z, x, y) => z === zone && isFreeFor(p.id, x, y); render(); }
  function put(x, y) {
    const p = placing; placing = null; stage.place = null;
    if (p.move) { p.move.x = x; p.move.y = y; p.move.born = performance.now(); play('build'); }
    else if (build(s, p.id, x, y)) { joy = true; s.town.at(-1).born = performance.now(); play('build'); toast(`${houseName(p.id)} 공사를 시작했어요!`); tab = null; }
    save(); refresh(); render();
  }

  // ── 버튼 ──
  const ACT = {
    tab(id) {
      if (id === 'world') { tab = null; return look('world'); }
      placing = null; stage.place = null;
      const next = tab === id ? null : id; tab = next;
      if (next === 'cup') look('teacher'); else if (where === 'world' || where === 'teacher') look('me'); else render();
    },
    close() { const c = tab === 'cup'; tab = null; c ? look('me') : render(); $('menu').querySelector('button')?.focus({ preventScroll: true }); },
    era: () => eraInfo(), coin: () => toast('포인트는 건설과 연구에 써요. 공부하면 다시 모을 수 있어요.'),
    sound() { prefs.sound = !prefs.sound; store.set(PREF_KEY, prefs); render(); play('coin'); },
    album() { modal(`<h2>부대 도감</h2><p class="mid">그림을 누르면 공격 동작을 한 번 보여 줘요. 게임에는 아직 나오지 않는 부대예요.</p><div class="album">${[['rush', '돌격대'], ['bow', '궁수대']].flatMap(([k, n]) => [1, 2, 3].map(i => `<button type="button" data-act="strike" data-id="${k}${i}">${unit(MOTION[k + i][0])}<b>${n} ${i}단계</b></button>`)).join('')}<div>${art('building/hq')}<b>${nameOf('building/hq')}</b></div><div>${art('gear/medal')}<b>${nameOf('gear/medal')}</b></div></div>${btn('ok', '', '닫기', 'btn wide')}`); },
    strike(id) { const el = $('modal').querySelector(`[data-id="${id}"] .unit`); el.classList.remove('strike'); void el.offsetWidth; el.classList.add('strike'); play('tap'); },
    settings, zoom: k => stage.zoomBy(+k), ok: closeModal,
    home() { tab = null; look('me'); }, visit(id) { tab = null; play('tap'); look(id); },
    mission(id) {
      const had = flagsLeft(s), r = doMission(s, id); if (!r) return; joy ||= isStudy(id);
      play('coin'); toast(flagsLeft(s) > had ? `+${r.gain}P! 개척 깃발을 받았어요. 월드맵에서 땅을 넓혀요.` : `+${r.gain}P! 우리 문명도 ${r.gain}만큼 자랐어요.`); save(); refresh(); render();
      if (r.eraUp) { play('era'); eraInfo(true); } else if (isStudy(id) && !studyLeft(s).length) { play('win'); modal(`${heroArt('buddy/teacher')}<h2>오늘 공부 끝!</h2><p class="mid">정말 잘했어요, 문명의 주인님! ${TEACHER_ISLE}에서 박사숲 선생님이 기다리고 있어요.</p><div class="row">${btn('ok', '', '나중에', 'btn alt')}${btn('fight', 'teacher', '선생님과 대전')}</div>`); }
    },
    undo(id) { const m = byId(MISSIONS, id); modal(`<h2>${m.name} 기록을 취소할까요?</h2><p class="mid">받은 ${m.p}P도 함께 돌려줘요.</p><div class="row">${btn('ok', '', '그대로 두기', 'btn alt')}${btn('undoyes', id, '취소하기')}</div>`); },
    undoyes(id) { const e = undoMission(s, id); closeModal(); if (e) return toast(e); save(); refresh(); render(); },
    buy(id) { const b = byId(BUILDINGS, id), k = buildBlock(s, b); if (!k) return beginPlace({ id }); if (countOf(s, id) < b.max && b.need && !s.techs.includes(b.need)) return techInfo(b.need); toast(k); },
    shoptab(id) { shopTab = id; play('tap'); $('sheet').querySelector('.body').scrollTop = 0; render(); },
    gear(id) { const g = byId(GEARS, id), k = gearBlock(s, g); if (k) return toast(k); upgrade(s, id); play('build'); save(); refresh(); render(); toast(`${g.name} ${gearLv(s, id)}단계! ${g.effect}`); },
    train() { if (battle) ACT.leave(); tab = 'shop'; shopTab = 'gear'; closeModal(); render(); },
    autoplace() { const f = zoneOf(placing.id).lots.find(([x, y]) => isFreeFor(placing.id, x, y) && !(placing.move?.x === x && placing.move?.y === y)); if (f) put(...f); },
    tobuild(id) { closeModal(); tab = null; ACT.buy(id); },
    cancelplace() { placing = null; stage.place = null; render(); },
    move(i) { const b = s.town[+i]; closeModal(); if (b) { tab = null; beginPlace({ id: b.id, move: b }); } },
    techinfo: techInfo,
    learn(id) { if (!research(s, id)) return; joy = learned = true; play('learn'); save(); refresh(); render(); const t = byId(TECHS, id); modal(`${heroArt('tech/' + id)}<h2>${nameOf('tech/' + id)} 연구 완료!</h2><p class="mid">${t.desc}</p>${t.area === 2 ? `<div class="note"><b>수비대:</b> ${t.effect}. 다음 대전부터 적용돼요.</div>` : ''}${btn('ok', '', '좋아요', 'btn wide')}`); },
    goal(id) { s.goal = id || null; save(); closeModal(); render(); if (id) toast(`${nameOf('tech/' + id)}까지 가는 길을 표시했어요.`); },
    afterfight(id) { s.goal = id; save(); ACT.leave(); tab = 'tech'; render(); techInfo(id); },
    help(id) { if (!sendHelp(s, id)) return; const n = helpTotal(s); play('coin'); save(); render(); toast(n === HELP_GOAL ? '우리 도시에 지식등대가 켜졌어요!' : `도움을 보냈어요. 이번 달 ${n}/${HELP_GOAL}P 모으면 지식등대가 켜져요.`); speak('고마워! 네 덕분에 우리 도시가 힘이 나.', stage.view.actors.find(a => a.role === 'buddy'), foeOf(id).name); },
    fight(id) { if (id === 'teacher' ? teacherBlock(s) : !canFight(s)) return; closeModal(); if (tab === 'study') tab = null; battle = newBattle(s, id); stage.on = false; $('toast').classList.remove('on'); showBattle(); $('scene').querySelector('.cmds button').focus({ preventScroll: true }); },
    cmd(id) {
      const ev = playTurn(battle, id); if (!ev) return;
      setTimeout(play, calm.matches ? 0 : HIT_AT, ev.cmd === 'spc' || ev.foeCmd === 'spc' ? 'spc' : ev.cmd === 'def' && ev.foeCmd === 'def' ? 'guard' : 'hit'); showBattle(ev);
      $('scene').querySelector(`[data-act="cmd"][data-id="${id}"]:not(:disabled)`)?.focus({ preventScroll: true });
      if (battle.result) { const b = battle; setTimeout(() => { if (battle === b) endBattle(); }, calm.matches ? 200 : 1100); }
    },
    leave() { battle = null; stage.on = true; $('modal').hidden = $('scene').hidden = true; render(); },
    cup(id) { if (id === 'real' ? cupBlock(s) : !canFight(s)) return; cup = newCup(s, id === 'real'); stage.on = false; $('toast').classList.remove('on'); showCup(); },
    choose(i) { const r = cup.rounds[cup.round]; cup.picked = +i; cup.strategy += choicePoints(s, EVENTS[r.e].c[+i]); play('tap'); showCup(); },
    nextround() { cup.picked = null; if (cup.round < 2) cup.round++; else { finishCup(s, cup); save(); play(cup.rank < 3 ? 'win' : 'learn'); } showCup(); $('scene').scrollTop = 0; },
    leavecup() { cup = null; stage.on = true; $('scene').hidden = true; render(); },
    quiz() { quiz = { n: 0, picks: {}, tribe: 'hanul' }; intro(); },
    answer(i) {
      play('tap'); const t = QUIZ[quiz.n].a[+i][1]; quiz.picks[t] = (quiz.picks[t] || 0) + 1; quiz.last = t; quiz.n++;
      // 동점이면 마지막에 고른 답의 종족을 먼저 추천합니다.
      const best = Object.entries(quiz.picks).sort((a, b) => b[1] - a[1] || (b[0] === quiz.last) - (a[0] === quiz.last))[0][0];
      quiz.tribe = quiz.n < QUIZ.length ? t : best; if (quiz.n >= QUIZ.length) quiz.best = best;
      stage.view = introView(); intro(); $('intro').querySelector('button')?.focus({ preventScroll: true });
    },
    tribe(id) { quiz.name = $('intro-name').value; quiz.tribe = id; play('tap'); stage.view = introView(); intro(); },
    begin() { play('era'); enter(newState(quiz.tribe, $('intro-name').value.trim() || '새싹왕')); },
    trial(i) { store.del(TRIAL_KEY); enter(trialState(+i, s?.tribe || quiz?.tribe || 'hanul')); },
    explore() { const k = bestPlot(s); if (k) take(k); }, meetnext: ids => meetInfo(ids.split(',')),
    plant(v) { const [k, id] = v.split('|'); if (!plant(s, k, id)) return; closeModal(); play('build'); save(); refresh(); render(); },
    freeland: () => toast('새 친구가 올 자리예요. 먼저 온 친구도 차지할 수 없어요.'),
    invite() { const f = welcome(s); if (!f) return; play('era'); const met = greet(s); save(); refresh(); render(); modal(`${heroArt('buddy/' + f.tribe)}<h2>새 문명이 나타났어요!</h2><p class="mid">${f.name}${jong(f.name) ? '이' : '가'} 빈 땅에 도시를 세웠어요. 다음 친구를 위한 새 땅도 대륙 옆에 붙었어요.</p><div class="note">늦게 온 친구는 처음 ${HOME_PLOTS}구역까지 땅을 두 배 빠르게 넓혀요. 지금은 예시 친구예요.</div>${met.length ? btn('meetnext', met.join(), '국경에서 인사하기', 'btn wide') : btn('ok', '', '환영해!', 'btn wide')}`); },
    nextday() { s.dayOffset++; lastDay = today(s); newDay(); render(); toast('하루가 지났어요. 새로운 공부를 기록해 보세요.'); },
    endtrial() { store.del(TRIAL_KEY); s = null; tab = null; start(); },
    rename() { s.name = $('set-name').value.trim().slice(0, 12) || s.name; save(); closeModal(); render(); },
    async export() { const c = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)))); $('set-code').value = c; try { await navigator.clipboard.writeText(c); toast('기록 코드를 복사했어요.'); } catch { $('set-code').select(); toast('위 칸의 코드를 직접 복사해 주세요.'); } },
    import() { let o = null; try { o = cleanState(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($('set-code').value.trim()), c => c.charCodeAt(0))))); } catch { /* 아래에서 안내 */ } if (!o) return toast('코드를 읽을 수 없어요. 끝까지 복사했는지 확인해 주세요.'); enter(o); toast('기록을 불러왔어요.'); },
    askreset() { modal(`<h2>정말 처음부터 할까요?</h2><p class="mid">${s.trial ? '체험 도시를' : '지금 도시와 공부 기록을'} 모두 지워요. 되돌릴 수 없어요.</p><div class="row">${btn('reset', '', '모두 지우기', 'btn alt')}${btn('ok', '', '그대로 두기')}</div>`); },
    reset() { store.del(s.trial ? TRIAL_KEY : KEY); s = null; tab = null; closeModal(); start(); },
  };
  addEventListener('click', e => { const b = e.target.closest?.('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset.id); else if (e.target === $('modal') && !battle) closeModal(); });
  $('say').addEventListener('click', () => { speech = null; $('say').hidden = true; });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('modal').hidden) { if (!battle) closeModal(); } else if (!$('scene').hidden) return; else if (placing) ACT.cancelplace(); else if (tab) ACT.close(); else if (s && where !== 'me') look('me');
  });

  // 페이지가 새 버전으로 바뀌어도 보던 화면으로 돌아옵니다.
  async function boot(d) {
    stage.view = null;
    const old = d?.trial ? store.get(TRIAL_KEY) : store.get(KEY), land = byId(TRIBES, old?.tribe) ? old.tribe : 'hanul';
    await loadImages(cityArt(land, old ? army(cleanState(old) || newState(land, '')).stage : 2), (n, all) => { $('load-bar').style.width = n / all * 100 + '%'; $('load-text').textContent = `대륙을 불러오고 있어요 ${n}/${all}`; });
    const trial = d?.trial && cleanState(store.get(TRIAL_KEY));
    if (trial) enter(trial); else start();
    if (!s || !d) return;
    if (d.battle && foeOf(d.battle.friend)) { battle = d.battle; stage.on = false; showBattle(); if (battle.result) endBattle(); }
    else if (d.cup) { cup = d.cup; stage.on = false; showCup(); }
    else if (PANELS[d.tab]) ACT.tab(d.tab);
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ tab, battle, cup, trial: !!s?.trial }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
