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

  let s = null, tab = null, where = 'me', battle = null, duel = null, cup = null, placing = null;
  let quiz = null, prefs = { sound: true, music: 1, effect: 1, ...store.get(PREF_KEY) }, speech = null, lastDay = '';

  // ── 소리 ── 소리를 내는 일은 sound.js가 합니다. prefs.sound는 전체 끄기, music과 effect는 크기입니다.
  let heard = false; // 이번에 누른 단추가 자기 소리를 냈는지
  const play = k => { heard = true; sound.play(k); };
  const applySound = () => { sound.set(prefs.sound ? prefs.music : 0, prefs.sound ? prefs.effect : 0); document.querySelectorAll('[data-act="sound"]').forEach(b => { b.innerHTML = SPEAKER(prefs.sound); b.setAttribute('aria-label', `소리 ${prefs.sound ? '끄기' : '켜기'}`); }); };
  const soundBtn = () => `<button type="button" class="icon mute" data-act="sound" aria-label="소리 ${prefs.sound ? '끄기' : '켜기'}">${SPEAKER(prefs.sound)}</button>`;
  const setMusic = () => sound.music(!$('intro').hidden || !s ? 'title' : battle || duel ? 'battle' : where === 'me' && !cup ? 'town' : 'world');
  const LEVELS = [[0, '끄기'], [.45, '작게'], [1, '보통']];
  const levelRow = (k, name) => `<div class="level"><b>${name}</b>${LEVELS.map(([v, n]) => `<button type="button" data-act="level" data-id="${k}|${v}" aria-pressed="${(prefs.sound ? prefs[k] : 0) === v}">${n}</button>`).join('')}</div>`;

  // ── 저장과 알림 ──
  const save = () => { if (!s) return; const key = s.trial ? TRIAL_KEY : online.key(), old = JSON.stringify(store.get(key)); store.set(key, s); if (!s.trial && old !== JSON.stringify(s)) online.changed(); if (!store.ok) toast('이 브라우저에는 저장할 수 없어요. 설정에서 기록 코드를 복사해 두세요.'); };
  let toastTimer = 0;
  const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200); };

  // ── 무대 ──
  const introView = () => ({ ...friendView({ tribe: quiz?.tribe || 'hanul', era: 2, town: ['farm', 'well', 'mill', 'library', 'lab', 'hut', 'wall'] }), intro: true });
  const stage = makeStage($('stage'), {
    frame() { positionSay(); if (tour.on && where === 'world' && stage.view.spot) stage.follow(...stage.view.spot('teacher')); const a = where === 'me' && buddyOf(); if (a) { a.keys = arrows(); if (a.sx != null && (a.keys[0] || a.keys[1])) stage.follow(a.sx, a.sy + 40); } },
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
      if (!h) { if (where === 'me' && spot) { play('tap'); walked = true; sendBuddy(stage.view, spot.u, spot.v); } return; }
      if (tour.on && where === 'me') { if (!placing && spot) { play('tap'); walked = true; sendBuddy(stage.view, spot.u, spot.v); } return; }
      if (h.ask) { h.ask.heard = true; const job = workerOf(h.ask.id); return talk(stage.view.actors.find(a => (a.job || a.role) === job) || pick(stage.view.actors.filter(a => a.role === 'villager')), true); }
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
  addEventListener('keydown', e => { if (!ARROWS[e.key] || !s || where !== 'me' || tab || placing || !$('modal').hidden || !$('scene').hidden || !$('intro').hidden || e.target.closest?.('input,textarea')) return; e.preventDefault(); walked = true; held.add(e.key); });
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
  const NAMES = { ...Object.fromEntries(JOBS.map(j => [j.id, j.name])), water: '물지기', villager: '주민', guest: '친구 조수' };
  function speak(text, actor, name) { if (!actor || tour.on) return; speech = { text, actor, until: performance.now() + 6500 }; if (actor.role === 'buddy' && !actor.goal) { actor.route = null; actor.hold = speech.until; } $('say').innerHTML = `<b>${esc(name)}</b>${esc(text)}`; $('say').hidden = false; }
  function talk(a, tapped) {
    if (tapped) { play('tap'); if (a.paint) act(a, 'hi'); }
    if (where !== 'me') return speak(a.role === 'buddy' ? (where === 'teacher' ? teacherLine() : foeOf(where).line) : a.role === 'guest' ? '이번 주에는 누가 가장 좋은 생각을 할까?' : '어서 오세요, 이웃 문명의 주인님! 천천히 구경하세요.', a, a.role === 'buddy' ? foeOf(where).name : NAMES[a.job || a.role]);
    if (a.role === 'buddy') return speak(hint(), a, byId(TRIBES, s.tribe).buddy);
    const n = doneToday(s).filter(isStudy).length, mood = n >= 6 ? TALK.allDone : n ? TALK.some : TALK.none;
    speak((Math.random() < .4 ? pick(mood) : pick(TALK[a.job] || TALK[a.role])).replace('{n}', `${s.name}의 도시`), a, NAMES[a.job || a.role]);
  }
  function hint() {
    const left = studyLeft(s), next = toNextEra(s), goal = s.goal && techPlan(s, s.goal);
    const cheap = BUILDINGS.filter(b => !s.town.some(t => t.id === b.id) && !buildBlock(s, b))[0];
    if (!s.town.length) return '문명의 주인님, 첫 농장을 지어 볼까요? 아래 건설을 눌러요!';
    if (!left.length && !teacherBlock(s) && !s.teacher[today(s)]) return `오늘 공부 끝! ${TEACHER_ISLE}의 박사숲 선생님이 기다려요.`;
    if (next && next.left <= 60) return `${next.name}까지 ${next.left}P 남았어요! 거의 다 왔어요.`;
    if (goal && s.points >= goal.cost && !goal.growthLeft) return `목표 연구 ${nameOf('tech/' + s.goal)}에 쓸 포인트를 모두 모았어요!`;
    if (stage.view.crew?.rest.size && !buildBlock(s, byId(BUILDINGS, 'hut'))) return '주민이 모자라서 쉬는 건물이 있어요. 오두막을 지으면 주민 4명이 와요!';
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
    const on = !!s && $('intro').hidden; setMusic(); $('mute').hidden = on;
    for (const id of ['top', 'menu', 'side']) $(id).hidden = !on;
    if (!on) { $('sheet').hidden = $('banner').hidden = $('world').hidden = true; return; }
    const era = eraOf(s.growth), n = toNextEra(s), from = ERAS[era].at;
    $('top').innerHTML = `<button type="button" class="who" data-act="era">${art('buddy/' + s.tribe)}<div><b>${esc(s.name)}의 ${ERAS[era].name}</b>${bar(n ? (s.growth - from) / (s.growth - from + n.left) * 100 : 100)}<small>${n ? `${n.name}까지 ${n.left}P` : '마지막 시대에 도착했어요'}</small></div></button>
      <button type="button" class="coin" data-act="coin" aria-label="보유 포인트 ${s.points}">${s.points}P</button>
      ${soundBtn().replace('mute', 'push')}<button type="button" class="icon" data-act="settings" aria-label="설정">${GEAR}</button>`;
    $('side').innerHTML = (s.trial ? `<div class="trial">체험하는 중이에요${btn('nextday', '', '다음 날로')}${btn('endtrial', '', '체험 끝내기')}</div>` : '') + `<button type="button" class="icon push" data-act="zoom" data-id="1.25" aria-label="크게 보기" style="margin-left:auto;font:400 28px var(--title)">+</button><button type="button" class="icon" data-act="zoom" data-id="0.8" aria-label="작게 보기" style="margin-left:auto;font:400 28px var(--title)">−</button>` + (where === 'world' && NEWCOMERS.some(f => !Object.hasOwn(s.world.seat, f.id)) ? `<button type="button" class="invite" data-act="invite">새 친구 불러보기<small>예시 친구가 와요</small></button>` : '');
    if (tab || placing || tour.on) $('side').hidden = true;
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
    else if (where === 'teacher' && !tab) { const k = teacherBlock(s); b.innerHTML = `<p>${TEACHER_ISLE}<small>선생님 건물 ${BUILDINGS.length}가지 중 ${BUILDINGS.filter(x => countOf(s, x.id)).length}가지를 내 도시에 지었어요</small></p>${btn('fight', 'teacher', k ? '오늘의 결전 잠김' : byId(BATTLES, battleToday(s)).name, 'btn', !!k)}${btn('home', '', '내 도시로 가기', 'btn alt')}${k ? `<small style="flex-basis:100%">${k}</small>` : ''}`; }
    else if (where !== 'me' && where !== 'world' && !tab) {
      const f = byId(PEOPLE, where), h = helpBlock(s, f.id);
      b.innerHTML = `<p>${f.name}의 도시<small>${byId(TRIBES, f.tribe).name}, ${ERAS[f.era].name}</small></p>${btn('help', f.id, h ? '도움 보내기' : '도움 10P 보내기', 'btn', !!h)}${btn('fight', f.id, '대전하기', 'btn', !canFight(s))}${btn('home', '', '내 도시로 가기', 'btn alt')}<small style="flex-basis:100%">${h || '도움을 보내도 내 포인트는 줄지 않아요'}${canFight(s) ? '' : `. 대전은 고대 문명까지 ${ERAS[1].at - s.growth}P 남았어요`}</small>`;
    } else if (where === 'world' && !tab && !tour.on) {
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
    play('discover'); refresh(); stage.view.born = { k, time: performance.now() }; save(); render();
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
  function newDay(wait = 1200) {
    const met = passDays(s), news = lastDayNews(s); foldDays(s); save(); refresh();
    if (news || met.length) setTimeout(() => { if (s && $('modal').hidden && $('scene').hidden) news ? newsInfo(news, met) : meetInfo(met); }, wait);
  }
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
      const task = m => { const d = done.includes(m.id); return `<button type="button" class="task ${d ? 'done' : ''}" data-act="${d ? 'undo' : 'mission'}" data-id="${m.id}" aria-pressed="${d}">${art(m.art)}<span>${m.name}</span><em>${d ? '완료' : `+${m.p}P`}</em></button>`; };
      const list = k => MISSIONS.filter(m => m.kind === k).map(task).join(''), plans = planToday(s).filter(m => m.by === 'me'), given = tasksToday(s), more = STUDIES.filter(m => !plans.includes(m) && m.by !== 'teacher');
      const hand = t => { const m = byId(MISSIONS, t.kind), d = s.did.includes(t.id) || done.includes(t.kind), last = given.filter(x => x.kind === t.kind && !s.did.includes(x.id)).length < 2; return `<button type="button" class="task ${d ? 'done' : ''}" data-act="${d ? done.includes(t.kind) ? 'undo' : 'none' : 'task'}" data-id="${d ? esc(t.kind) : esc(t.id)}" aria-pressed="${d}">${art(m.art)}<span>${m.name}<small>${esc(t.text)}</small></span><em>${d ? '완료' : last ? `+${m.p}P` : '했어요'}</em></button>`; };
      const mood = s.moods[now];
      const counts = ABILITIES.map(a => [a, days.reduce((n, d) => n + ((s.log[d] || []).includes(a.id) ? 1 : 0), 0)]);
      const low = counts.reduce((a, b) => (b[1] < a[1] ? b : a)), top = counts.reduce((a, b) => (b[1] > a[1] ? b : a));
      return ['오늘의 공부', '실제로 마친 것만 눌러요', list('attend') + `<button type="button" class="task mood" data-act="mood">${thermo(mood?.t)}<span>오늘 마음 온도<small>${mood ? moodName(mood.t) : '내 마음은 지금 몇 도일까요?'}</small></span><em>${mood ? mood.t + '도' : '고르기'}</em></button>` + (s.plan ? '' : `<div class="note">공부할 과목과 요일을 정하면 오늘 할 공부만 먼저 보여 줘요.</div>`) + plans.map(task).join('') + (plans.length || given.length ? '' : '<div class="note"><b>오늘은 쉬는 날이에요.</b> 하고 싶은 공부가 있으면 골라 보세요.</div>') + `<h3>선생님이 내 준 공부</h3>` + (given.length ? given.map(hand).join('') : '<div class="note">선생님이 EBS나 숙제를 내 주면 여기에 나와요.</div>') +
        `<div class="row">${btn('editplan', '', s.plan ? '공부 일정 바꾸기' : '공부 일정 정하기', 'btn alt')}${btn('records', '', '내 기록 보기', 'btn alt')}</div>` + (more.length ? `<h3>더 해도 좋아요</h3>` + more.map(task).join('') : '') + `<h3>생활습관</h3>` + list('habit') +
        `<h3>이번 주 공부 ${wc}/${cupNeed(s)}</h3><div class="note">${wc >= cupNeed(s) ? '주간 대회에 나갈 수 있어요!' : `<b>${cupNeed(s) - wc}개</b> 더 하면 주간 대회에 나갈 수 있어요.`} 생활습관과 출석은 세지 않아요.${canFight(s) && !s.cups[cupKey(s)] ? '<br>' + oddsLine(cupOdds(s)) : ''}</div>
        <div class="week">${days.map((d, i) => `<div class="${d === now ? 'now' : ''}">${'월화수목금토일'[i]}<b>${(s.log[d] || []).filter(isStudy).length || '·'}</b></div>`).join('')}</div>
        <h3>내 문명의 힘</h3>${counts.map(([a, n]) => `<div class="meter ${a === low[0] && top[1] ? 'low' : ''}"><span>${a.name}</span>${bar(n / 5 * 100)}<span>${n}회</span></div>`).join('')}
        <div class="note">${top[1] ? `<b>${top[0].from}</b> 덕분에 ${top[0].use}의 힘이 자랐어요. 다음에는 <b>${low[0].from}</b>도 해 보면 ${low[0].use}의 힘이 자라요.` : '이번 주 첫 공부를 하면 여기에 힘이 쌓여요.'}</div><p class="small">공부한 횟수이며 실력을 뜻하지 않아요. 친구에게는 보이지 않아요.</p>`];
    },
    shop() {
      const card = b => { const k = buildBlock(s, b), n = countOf(s, b.id), full = n >= b.max; return `<button type="button" class="house ${full ? 'full' : k ? 'no' : ''}" data-act="buy" data-id="${b.id}">${art(houseArt(b.id))}<span><b>${houseName(b.id)}</b>${factsOf(b) || `<small>${b.desc}</small>`}</span><span class="cost"><small class="count">${n}/${b.max}개</small><em>${k || b.cost + 'P'}</em></span></button>`; };
      const crew = crewOf(s.town, eraOf(s.growth)), folk = `<button type="button" class="task" data-act="people">${art('building/hut')}<span>주민 ${crew.all}명 중 ${crew.all - crew.left}명이 일해요<br><small class="small">${crew.rest.size ? `주민이 ${crew.lack}명 모자라 쉬는 건물이 있어요` : '우리 마을 사람들 보기'}</small></span><em>보기</em></button>`;
      const zone = z => { const list = BUILDINGS.filter(b => b.zone === z.id), free = z.lots.filter(([x, y]) => !s.town.some(b => b.x === x && b.y === y)).length; return `<h3>${z.name} <small class="small">빈터 ${free}곳</small></h3><div class="houses">${list.map(card).join('')}</div>`; };
      const gear = g => { const k = gearBlock(s, g), n = gearLv(s, g.id), next = g.lv[n], [name, pic] = gearLook(s, g); return `<button type="button" class="${!next ? 'full' : k ? 'no' : ''}" data-act="gear" data-id="${g.id}">${art(pic)}<b>${name}</b><strong>${g.effect}</strong><span class="pips" aria-label="${g.lv.length}단계 중 ${n}단계">${g.lv.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><em>${k || next[1] + 'P'}</em></button>`; };
      const a = army(s), sum = `<div class="note"><b>우리 수비대</b><br>체력 ${a.hp}, 공격 ${a.atk}, 방어 ${a.def}, 특수 공격 ${a.special}${a.heal ? `, 회복 ${a.heal}` : ''}</div>`;
      const html = { town: () => ZONES.filter(z => z.id !== 'guard').map(zone).join(''), guard: () => sum + zone(byId(ZONES, 'guard')), gear: () => sum + `<div class="note">장비는 터가 필요 없어요. 한 단계 올릴 때마다 효과가 더해지고, 도끼와 방패는 시대에 맞춰 모습도 바뀌어요.</div><div class="shop">${GEARS.map(gear).join('')}</div>` }[shopTab]();
      return ['건설', `보유 ${s.points}P. 지어도 성장 점수는 줄지 않아요`, `<div class="tabs" role="group" aria-label="건설 종류">${[['town', '마을 건물'], ['guard', '수비대 건물'], ['gear', '수비대 장비']].map(([id, n]) => `<button type="button" data-act="shoptab" data-id="${id}" aria-pressed="${shopTab === id}">${n}</button>`).join('')}</div>${shopTab === 'gear' ? '' : folk}${html}`];
    },
    tech() {
      const path = new Set(s.goal ? techPlan(s, s.goal).steps.map(x => x.id) : []), era = eraOf(s.growth), g = s.goal && techPlan(s, s.goal);
      return ['기술 연구', `보유 ${s.points}P. ${s.techs.length}/${TECHS.length} 연구했어요`, (g ? `<button type="button" class="task" data-act="techinfo" data-id="${s.goal}">${art('tech/' + s.goal)}<span>내 목표: ${nameOf('tech/' + s.goal)}<br><small class="small">연구 ${g.steps.length}개, 모두 ${g.cost}P</small></span></button>` : `<div class="note">잠긴 기술도 눌러 보세요. 목표로 정하면 가는 길을 파란 테두리로 알려 줘요.</div>`) + `<button type="button" class="task" data-act="people">${art('building/hut')}<span>우리 마을 사람들<br><small class="small">연구하면 옷과 도구가 바뀌어요</small></span><em>보기</em></button>` +
        ERAS.map((e, i) => `<div class="era">${art('hall/' + e.hall)}<h3>${e.name}</h3><span class="small">${i <= era ? '열렸어요' : `성장 ${e.at - s.growth}P 더`}</span></div>` + (i ? '' : `<div class="lanes">${AREAS.map(a => `<span>${a}</span>`).join('')}</div>`) +
          `<div class="tree">${[0, 1].map(r => [0, 1, 2].map(a => { const t = TECHS.filter(t => t.era === i && t.area === a)[r], st = techStatus(s, t); return `<button type="button" class="${st} ${path.has(t.id) ? 'path' : ''}" data-act="techinfo" data-id="${t.id}">${art('tech/' + t.id)}<b>${nameOf('tech/' + t.id)}</b><small>${{ done: '연구 완료', open: t.cost + 'P 연구하기', short: `${t.cost - s.points}P 부족`, locked: `잠김, ${t.cost}P` }[st]}</small></button>`; }).join('')).join('')}</div>`).join('')];
    },
    duel() {
      const a = army(s), k = teacherBlock(s), now = byId(BATTLES, battleToday(s));
      return ['대전', '져도 건물과 포인트는 그대로예요', `<div class="rival"><img src="assets/guard/${ERAS[a.stage].guard}.webp" alt=""><div><b>우리 ${nameOf('guard/' + ERAS[a.stage].guard)}</b><span class="small">체력 ${a.hp}, 공격 ${a.atk}, 방어 ${a.def}, 특수 ${a.special}</span></div>${btn('train', '', '키우기', 'btn alt')}</div>
        <div class="rival star">${art('buddy/teacher')}<div><b>오늘의 결전: ${now.name}</b><span class="small">${now.text}.<br>${k || (s.teacher[today(s)] ? '오늘 기록을 남겼어요. 이제부터는 연습이에요' : '15분쯤 걸려요. 오늘의 도전이 열렸어요!')}</span></div>${btn('fight', 'teacher', s.teacher[today(s)] ? '연습' : '도전', 'btn', !!k)}</div>
        <h3>연습하고 싶은 결전 고르기</h3><p class="small">결전은 요일마다 바뀌어요. 연습은 도장과 기록에 남지 않아요.</p><div class="battles">${BATTLES.map(m => `<button type="button" data-act="practice" data-id="${m.id}" ${k ? 'disabled' : ''}>${art(m.art)}<span><b>${m.name}</b><small>${[...WEEK].filter((_, i) => BATTLE_WEEK[i] === m.id).join(', ')}요일</small></span></button>`).join('')}</div>
        <p class="small">선생님을 이긴 날 ${Object.values(s.teacher).filter(v => v === 'win').length}일, 친구 대전 ${s.record.win}승 ${s.record.draw}무 ${s.record.lose}패</p>
        <p class="small">대전에는 수비대와 함께 ${eraOf(s.growth) < 1 ? '고대부터 돌격대, 중세부터 궁수대가' : eraOf(s.growth) < 2 ? '돌격대가 나가요. 중세부터는 궁수대도' : '돌격대와 궁수대가'} 나가요.</p>
        <h3>친구 문명</h3><p class="small">친구들도 날마다 자라면서 조금씩 강해져요.</p>${canFight(s) ? '' : `<div class="note">고대 문명까지 <b>${ERAS[1].at - s.growth}P</b> 모으면 열려요.</div>`}${friendsOf(s).map(f => [f, foeStats(s, f.id)]).map(([f, e]) => `<div class="rival">${art('guard/' + ERAS[f.era].guard)}<div><b>${f.name}</b><span class="small">${ERAS[f.era].name}, 체력 ${e.hp}, 공격 ${e.atk}, 방어 ${e.def}</span></div>${btn('fight', f.id, '대전', 'btn', !canFight(s))}</div>`).join('')}`];
    },
    cup() {
      const k = cupBlock(s), wc = weekCount(s), r = s.cups[cupKey(s)];
      const odds = canFight(s) && !r ? cupOdds(s) : null;
      return ['주간 대회', `모든 문명이 ${TEACHER_ISLE}에서 만나요`, `<div class="note">일주일에 한 번, 마을에 생긴 문제를 누가 가장 지혜롭게 푸는지 겨뤄요. 공부 실천이 가장 큰 점수예요.</div>
        <h3>이번 주 공부 ${wc}/${cupNeed(s)}</h3><div class="meter" style="grid-template-columns:1fr">${bar(wc / cupNeed(s) * 100)}</div>
        ${r ? `<div class="note">이번 주 결과: <b>${r.rank}등, ${r.score}점</b>. 다음 주 월요일에 다시 열려요.</div>` : k ? `<div class="note">${k}.</div>` : ''}
        ${odds ? `<h3>이길 확률</h3><div class="note">${oddsLine(odds)}</div><table class="odds"><tr><th>이번 주 공부</th><th>1등</th><th>3등 안</th></tr>${odds.rows.map((o, i) => `<tr class="${i ? '' : 'now'}"><td>${i || !odds.ready ? '' : '지금 '}${o.n}개</td><td>${o.first}%</td><td>${o.top3}%</td></tr>`).join('')}</table><p class="small">지금 내 건물과 연구로 계산했어요. 문제의 답을 아무거나 골랐을 때라서, 잘 고르면 더 올라요.</p>` : ''}
        ${btn('cup', 'real', '정식 대회 참가', 'btn wide', !!k)}${btn('cup', 'practice', '연습해 보기', 'btn alt wide', !canFight(s))}
        <h3>점수는 이렇게 매겨요</h3>${[['공부 실천', 40], ['건물 종류', 20], ['연구한 기술', 22], ['문제 풀이 전략', 18]].map(([n, v]) => `<div class="meter" style="grid-template-columns:110px 1fr 44px"><span>${n}</span>${bar(v / 40 * 100)}<span>${v}점</span></div>`).join('')}
        <p class="small">친구 점수는 예시예요. 대회 결과는 성적을 뜻하지 않아요.</p>`];
    },
  };

  // ── 내 기록 ──
  let logTab = 'days';
  const WEEK = '월화수목금토일', dayName = k => { const d = parseDay(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[(d.getDay() + 6) % 7]}요일`; };
  const count = (list, name) => [...new Set(list)].map(id => { const n = list.filter(x => x === id).length; return name(id) + (n > 1 ? ` ${n}개` : ''); }).join(', ');
  const grown = r => [r.e && `<b>${ERAS[r.e].name}에 도착!</b>`, r.b.length && `지은 건물: ${count(r.b, houseName)}`, r.t.length && `마친 연구: ${count(r.t, id => nameOf('tech/' + id))}`, r.l && `넓힌 땅: ${r.l}구역`].filter(Boolean).map(x => `<small>${x}</small>`).join('');
  const learnt = r => { const ids = MISSIONS.filter(m => r.n[m.id] && m.kind === 'study'), habits = MISSIONS.filter(m => r.n[m.id] && m.kind === 'habit').length; return `<div class="tags">${ids.map(m => `<span>${m.name}</span>`).join('')}${habits ? `<span class="soft">생활습관 ${habits}개</span>` : ''}</div>`; };
  const jongOf = w => (/[가-힣]$/.test(w) ? jong(w) : false);
  function goalLine(g) {
    const [name, pic, verb] = g.kind === 'era' ? [ERAS[g.id].name, 'hall/' + ERAS[g.id].hall, '에 가려면'] : g.kind === 'tech' ? [nameOf('tech/' + g.id), 'tech/' + g.id, '연구하려면'] : [houseName(g.id), houseArt(g.id), '지으려면'];
    const what = g.kind === 'era' ? name + verb : `${name}${jongOf(name) ? '을' : '를'} ${verb}`;
    return `<div class="goal">${art(pic)}<span>${g.days ? `${what} 공부를 <b>${g.days}일 이상</b> 해야 해요` : `${name}, <b>지금 ${g.kind === 'tech' ? '연구할' : '지을'} 수 있어요!</b>`}</span></div>`;
  }
  const goalsHtml = title => `<h3>${title}</h3>${nextGoals(s).map(goalLine).join('')}<p class="small">${s.plan ? '내 공부 일정대로 했을 때예요.' : '하루에 세 과목쯤 했을 때예요.'}</p>`;
  PANELS.log = () => {
    const tabs = `<div class="tabs" role="group" aria-label="기록 종류">${[['days', '하루'], ['weeks', '주간'], ['months', '월간']].map(([id, n]) => `<button type="button" data-act="logtab" data-id="${id}" aria-pressed="${logTab === id}">${n}</button>`).join('')}</div>`, now = today(s);
    if (logTab === 'days') {
      const keys = dayKeys(s).reverse();
      return ['내 기록', '공부한 만큼 문명이 자랐어요', tabs + (keys.length ? keys.map(k => { const r = addDay(emptySum(), s, k); return `<div class="daycard"><b>${dayName(k)}${k === now ? ' (오늘)' : ''}</b><em>+${r.p}P</em>${learnt(r)}${grown(r)}${s.moods[k] ? `<small>마음 온도 ${s.moods[k].t}도, ${moodName(s.moods[k].t)}</small>` : ''}</div>`; }).join('') : '<div class="note">아직 기록이 없어요. 오늘 첫 공부를 해 볼까요?</div>') + '<p class="small">하루 기록은 2주쯤 보여 줘요. 15일째에 처음 7일이 지워지고, 주간과 월간 기록에는 계속 남아요.</p>'];
    }
    const week = logTab === 'weeks', keys = sumKeys(s, logTab), first = keys[0], nowKey = (week ? weekKey : monthKey)(now);
    const title = k => (week ? (k === nowKey ? '이번 주' : dayName(k).replace(/ .요일/, '') + '부터 한 주') : `${+k.slice(0, 4)}년 ${+k.slice(5)}월`);
    const box = (k, i) => {
      const r = sumOf(s, logTab, k), n = studyCount(r), before = keys[i + 1] && studyCount(sumOf(s, logTab, keys[i + 1])), top = Math.max(1, ...STUDIES.map(m => r.n[m.id] || 0), week ? 5 : 0);
      return `<h3>${title(k)}</h3><div class="sums"><div>공부<b>${n}개</b></div><div>공부한 날<b>${r.d}일</b></div><div>성장<b>${r.p}P</b></div></div>${before != null && n > before ? `<div class="note">${week ? '한 주 전' : '한 달 전'}보다 공부를 <b>${n - before}개</b> 더 했어요!</div>` : ''}
        ${STUDIES.filter(m => r.n[m.id] || s.plan?.[m.id]).map(m => `<div class="meter wide"><span>${m.name}</span>${bar((r.n[m.id] || 0) / top * 100)}<span>${r.n[m.id] || 0}번</span></div>`).join('')}${grown(r) ? `<div class="daycard">${grown(r)}</div>` : ''}`;
    };
    return ['내 기록', week ? '한 주 동안 이만큼 자랐어요' : '한 달 동안 이만큼 자랐어요', tabs + (first ? keys.map(box).join('') : '<div class="note">아직 기록이 없어요.</div>') + (week ? goalsHtml('다음 목표') : '')];
  };
  function newsInfo(r, met) {
    const last = r.day === dateKey(addDays(todayDate(s), -1));
    if (!r.p && !r.b.length && !r.t.length) return met.length ? meetInfo(met) : null;
    play('coin'); modal(`${heroArt('buddy/' + s.tribe)}<h2>${last ? '하루 사이 이만큼 발전했어요!' : '지난번에 이만큼 발전했어요!'}</h2><div class="daycard"><b>${dayName(r.day)}</b><em>+${r.p}P</em>${learnt(r)}${grown(r)}</div>${goalsHtml('다음 목표')}${met.length ? btn('meetnext', met.join(), '좋아요', 'btn wide') : btn('ok', '', '오늘도 시작하기', 'btn wide')}`);
  }

  // ── 주간 대회에서 이길 확률 ──
  function oddsLine({ now, key, up, ready }) {
    const what = key === 'first' ? '1등 할 확률' : '3등 안에 들 확률', at = `${ready ? '지금' : `공부 ${now.n}개로`} 대회에 나가면 ${what}은 <b>${now[key]}%</b>예요.`;
    return up ? `${at} 공부를 <b>${up.n - now.n}개</b> 더 하면 <b>${up[key]}%</b>로 올라요!` : at + (now[key] < 95 ? ' 건물을 짓고 연구를 하면 더 올라요.' : '');
  }

  // ── 공부 과목과 일정 ──
  let draft = null;
  const planHtml = () => SUBJECTS.map(m => { const d = draft[m.id] || []; return `<div class="subject ${d.length ? 'on' : ''}"><button type="button" data-act="plansub" data-id="${m.id}" aria-pressed="${!!d.length}">${art(m.art)}<b>${m.name}</b><small>${d.length ? `일주일에 ${d.length}번` : '누르면 골라요'}</small></button><div class="days" role="group" aria-label="${m.name} 요일">${[...WEEK].map((n, i) => `<button type="button" data-act="planday" data-id="${m.id}|${i}" aria-pressed="${d.includes(i)}">${n}</button>`).join('')}</div></div>`; }).join('') +
    `<div class="note">일주일에 공부 <b>${planCount(draft)}개</b>를 하기로 해요. ${planCount(draft) >= needOf(planCount(draft)) ? `이 중 ${needOf(planCount(draft))}개를 하면 주간 대회에 나갈 수 있어요!` : `주간 대회는 ${needOf(planCount(draft))}개부터 나갈 수 있어요.`}</div>`;
  function drawPlan() { const f = document.activeElement?.dataset; $('plan').innerHTML = planHtml(); if (f?.id) $('plan').querySelector(`[data-act="${f.act}"][data-id="${f.id}"]`)?.focus({ preventScroll: true }); }
  function editPlan() { draft = structuredClone(s.plan || FULL_PLAN()); modal(`<h2>나의 공부 일정</h2><p class="mid">국어, 영어, 수학을 할 요일을 골라요. EBS와 숙제는 선생님이 내 줘요.</p><div id="plan" class="plan">${planHtml()}</div><div class="row">${btn('ok', '', '닫기', 'btn alt')}${btn('saveplan', '', '이대로 정하기')}</div>`); }

  // ── 마음 온도 ──
  const heat = t => { if (t == null) return '#c9d6df'; const [a, z] = t < 50 ? [[74, 163, 216], [242, 190, 80]] : [[242, 190, 80], [232, 112, 70]], k = (t % 50 || (t === 100 ? 50 : 0)) / 50; return `rgb(${a.map((v, i) => Math.round(v + (z[i] - v) * k))})`; };
  // 온도를 고르기 전에는 빈 온도계, 고른 뒤에는 온도에 맞는 표정(0~3)을 보여 줍니다.
  const thermo = t => (t == null ? `<i class="thermo" style="--t:0;--h:${heat(t)}" aria-hidden="true"><b></b></i>` : `<img class="moodface" src="assets/battle/mood${Math.min(3, Math.floor(t / 25))}.webp" alt="">`);
  let feel = null;
  function drawMood() { $('mood').innerHTML = `${thermo(feel.t)}<div><output>${feel.t}<small>도</small></output><b>${moodName(feel.t)}</b></div>`; $('modal').querySelectorAll('[data-act=moodwhy]').forEach(el => el.setAttribute('aria-pressed', el.dataset.id === feel.why)); }
  function moodInfo() {
    const m = s.moods[today(s)]; feel = m ? { ...m } : { t: 50, why: null };
    modal(`<h2>오늘 내 마음은 몇 도일까요?</h2><p class="mid">높아도 낮아도 괜찮아요. 정답은 없어요.</p><div id="mood" class="mood-now"></div><input id="mood-t" class="mood-range" type="range" min="0" max="100" value="${feel.t}" aria-label="마음 온도">
      <h3>무엇 때문인가요? <small>고르지 않아도 돼요</small></h3><div class="whys">${MOOD_WHY.map(([id, n]) => `<button type="button" data-act="moodwhy" data-id="${id}">${n}</button>`).join('')}</div><p class="small mid">선생님과 부모님이 함께 볼 수 있는 기록이에요. 친구에게는 보이지 않아요.</p><div class="row">${btn('ok', '', '다음에', 'btn alt')}${btn('savemood', '', '이 온도예요')}</div>`);
    drawMood(); $('mood-t').addEventListener('input', e => { feel.t = +e.target.value; drawMood(); });
  }

  // ── 마을 사람 ──
  const FACT = { need: '필요해요', out: '나와요', up: '강해져요', pair: '함께 지으면' };
  function factsOf(b) {
    const j = jobOf(b.id), n = CREW[b.id], list = [n && ['need', `주민 ${n}명`], b.id === 'hut' ? ['out', `주민 ${HUT_PEOPLE}명`] : j && ['out', `${j.name} ${n}명`], b.effect && ['up', b.effect], b.pair && ['pair', b.pair]];
    return list.filter(Boolean).map(([k, t]) => `<span class="fact"><i class="${k}">${FACT[k]}</i>${t}</span>`).join('');
  }
  function peopleInfo() {
    const crew = crewOf(s.town, eraOf(s.growth));
    const cell = (j, step) => (t, i) => {
      if (!t) return '<span class="empty"></span>';
      const on = i < step, now = i === step - 1, next = i === j.techs.findIndex((x, n) => x && n >= step);
      return `<button type="button" class="${on ? 'on' : next ? 'next' : 'off'}" data-act="techinfo" data-id="${t}"><small>${i + 1}단계</small>${unit(MOTION[j.looks[i]][0], now ? 'work' : '')}<b>${nameOf('tech/' + t)}</b></button>`;
    };
    modal(`<h2>우리 마을 사람들</h2><p class="mid">주민 ${crew.all}명 중 ${crew.all - crew.left}명이 일해요. ${crew.rest.size ? `주민이 ${crew.lack}명 모자라요. 오두막 한 채를 지으면 ${HUT_PEOPLE}명이 와요.` : `오두막 한 채에 ${HUT_PEOPLE}명이 살아요.`}</p><div class="note">연구를 마치면 다음 단계로 자라고 옷과 도구가 바뀌어요. 그림을 누르면 필요한 연구를 볼 수 있어요.</div>
      ${JOBS.map(j => { const step = jobStep(s, j); return `<section class="job"><div><h3>${j.name}</h3><p class="small">${j.line} <br><b>${j.from.map(houseName).join(', ')}</b>에서 나와요${j.id === 'tech' ? '<br>산업시대부터 자라요' : ''}</p></div><div class="grow">${j.techs.map(cell(j, step)).join('')}</div></section>`; }).join('')}${btn('ok', '', '닫기', 'btn wide')}`, 'wide');
  }

  // ── 창 ──
  let back = null;
  function modal(html, size = '') { if ($('modal').hidden) back = document.activeElement; $('modal').innerHTML = `<div class="card ${size}">${html}</div>`; $('modal').hidden = false; $('modal').scrollTop = 0; $('modal').querySelector('.btn:not(:disabled),button')?.focus({ preventScroll: true }); }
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
    modal(`${heroArt(houseArt(b.id))}<h2>${houseName(b.id)}</h2><p class="mid">${d.desc}</p>${factsOf(d) ? `<div class="note facts">${factsOf(d)}</div>` : ''}${mine ? stage.view.crew.rest.has(b) ? `<div class="note"><b>주민이 모자라서 쉬고 있어요.</b> 오두막을 지으면 주민이 와서 일을 시작해요. 쉬어도 수비대 힘은 그대로예요.</div>` : '' : countOf(s, d.id) ? '<div class="note"><b>✓ 내 도시에도 있는 건물이에요</b></div>' : `<div class="note"><b>${buildBlock(s, d) ? '내 도시에도 지으려면' : '지금 내 도시에 지을 수 있어요!'}</b>${wayTo(d)}</div>`}<div class="row">${btn('ok', '', '닫기', 'btn alt')}${mine && i >= 0 ? btn('move', i, '옮기기') : !mine && !countOf(s, d.id) && !buildBlock(s, d) ? btn('tobuild', d.id, '내 도시에 짓기') : d.need && !s.techs.includes(d.need) ? btn('techinfo', d.need, '필요한 연구 보기') : ''}</div>`);
  }
  const grows = id => { const list = JOBS.filter(j => j.techs.includes(id)); return list.length ? `<div class="note growing">${list.map(j => { const i = j.techs.indexOf(id); return `<div>${unit(MOTION[j.looks[i]][0], 'work')}<b>${j.name} ${i + 1}단계</b></div>`; }).join('')}</div>` : ''; };
  function techInfo(id) {
    const t = byId(TECHS, id), st = techStatus(s, t), p = techPlan(s, id), opens = BUILDINGS.filter(b => b.need === id), lack = Math.max(0, p.cost - s.points);
    modal(`${heroArt('tech/' + id)}<h2>${nameOf('tech/' + id)}</h2><p class="mid">${t.desc}</p>${t.effect ? `<div class="note"><b>수비대:</b> ${t.effect}</div>` : ''}${grows(id)}${opens.length ? `<div class="note"><b>열리는 건물:</b> ${opens.map(b => `${houseName(b.id)}(건설비 ${b.cost}P 따로)`).join(', ')}</div>` : ''}
      ${st === 'done' ? '<p class="mid">이미 연구를 마쳤어요.</p>' : (p.steps.length > 1 ? `<b>이 순서로 연구해요</b><ol class="steps">${p.steps.map(x => `<li>${art('tech/' + x.id)}<span>${nameOf('tech/' + x.id)}</span>${x.cost}P</li>`).join('')}</ol>` : '') + `<div class="note">연구비 모두 <b>${p.cost}P</b>${lack ? `, 지금보다 <b>${lack}P</b> 더 필요해요` : ', 포인트가 충분해요'}${p.growthLeft ? `<br>${ERAS[p.era].name}까지 성장 <b>${p.growthLeft}P</b> 남았어요` : ''}</div>`}
      <div class="row">${btn('ok', '', '닫기', 'btn alt')}${st === 'done' ? '' : st === 'open' ? btn('learn', id, `${t.cost}P로 연구하기`) : s.goal === id ? btn('goal', '', '목표 취소') : btn('goal', id, '목표로 정하기')}</div>`);
  }
  function settings() {
    modal(`<h2>설정</h2><label class="field">문명 주인님 이름<input id="set-name" maxlength="12" value="${esc(s.name)}"></label>${btn('rename', '', '이름 저장', 'btn alt')}
      <h3>내 아이디</h3>${online.id ? `<p class="small"><b>${esc(online.id)}</b> ${saveNote()}</p>${btn('logout', '', '로그아웃', 'btn alt')}` : `<p class="small">선생님께 받은 아이디로 들어가면 다른 기기에서도 이어서 할 수 있어요.</p>${btn('login', '', '내 아이디로 들어가기', 'btn alt')}`}
      <h3>소리</h3><div id="sound-levels">${levelRow('music', '배경 음악')}${levelRow('effect', '효과음')}</div>
      <h3>미리 체험하기</h3><p class="small">원하는 시대의 예시 도시를 볼 수 있어요. 내 기록은 따로 안전하게 남아요.</p><div class="eras">${ERAS.map((e, i) => btn('trial', i, e.name.replace('시대', '').replace(' 문명', ''), 'btn alt')).join('')}</div>
      <h3>공부와 마을</h3><div class="row">${btn('editplan', '', '공부 일정', 'btn alt')}${btn('records', '', '내 기록', 'btn alt')}${btn('people', '', '마을 사람들', 'btn alt')}${btn('retale', '', '이야기 다시 보기', 'btn alt')}</div>
      <h3>내 기록 옮기기</h3><p class="small">${online.id ? '문명을 따로 보관하고 싶을 때 코드를 복사해 두세요.' : '기록은 이 브라우저에만 저장돼요. 코드를 복사해 두면 다른 기기에서도 이어서 할 수 있어요.'}</p><textarea id="set-code" rows="2" aria-label="기록 코드" placeholder="다른 기기의 기록 코드를 붙여 넣어요"></textarea><div class="row">${btn('export', '', '코드 복사', 'btn alt')}${btn('import', '', '불러오기', 'btn alt')}</div>
      <div class="row">${btn('askreset', '', '처음부터 다시', 'btn alt')}${btn('ok', '', '닫기')}</div>`);
  }

  // ── 대전 ──
  const CMD = { atk: ['공격', 'tech/stone'], def: ['방어', 'tech/guard'], spc: ['특수 공격', 'tech/shield'] };
  // 네 칸 그림 하나. work면 움직입니다.
  const unit = (sheet, cls = '') => `<div class="unit ${cls}" style="background-image:url(assets/${sheet}.webp)"></div>`;
  const eraMine = () => eraOf(s.growth);
  function showBattle(ev) {
    const { my, foe } = battle, f = foeOf(battle.friend), sc = $('scene'), star = f.id === 'teacher', eras = [eraMine(), star ? eraMine() : f.era]; sc.className = ''; sc.hidden = false; stopFight(); setMusic();
    // 맞기 전 체력에서 시작해 맞는 순간에 줄어듭니다.
    const old = ev ? { mine: my.hp + ev.toMe - ev.healed, foe: foe.hp + ev.toFoe } : { mine: my.hp, foe: foe.hp };
    const stat = (side, n, o) => `<div class="stat ${side}"><b>${esc(n)}</b><div class="bar ${old[side] / o.max < .35 ? 'low' : ''}"><i style="width:${old[side] / o.max * 100}%"></i></div><div class="pips"><span>체력 ${old[side]}/${o.max}</span><span style="flex:1"></span>기력 <i class="${o.en > 0 ? 'on' : ''}"></i><i class="${o.en > 1 ? 'on' : ''}"></i></div></div>`;
    const line = ev ? `${f.name}의 체력이 ${ev.toFoe} 줄고, 우리 체력이 ${ev.toMe} 줄었어요.${ev.dodged ? ` 망원경 덕분에 ${ev.dodged} 피했어요.` : ''}${ev.healed ? ` 치료로 ${ev.healed} 회복했어요.` : ''}` : `상대가 다음에 할 행동을 미리 보여 줘요. 특수 공격이 오면 막아 보세요!`;
    sc.innerHTML = `<div class="sbar"><h2>${battle.turn}번째 턴 <small style="font-size:16px">/ ${MAX_TURN}</small></h2>${soundBtn()}${btn('leave', '', '그만하기', 'btn alt')}</div>
      <div class="field2"><div class="arena"><div class="intent">${battle.result ? '대전 끝' : `다음 행동: ${CMD[battle.intent][0]}`}</div>${squadHtml('mine', looksOf(s), eras[0], 'guard' + my.stage)}${squadHtml('foe', looksOfEra(eras[1]), eras[1], star ? 'hi-teacher' : 'guard' + f.era)}</div>${stat('mine', s.name, my)}${stat('foe', f.name, foe)}</div>
      <div class="orders"><p aria-live="polite">${line}</p><div class="cmds">${Object.entries(CMD).map(([k, [n, a]]) => `<button type="button" data-act="cmd" data-id="${k}" ${battle.result || (k === 'spc' && my.en < 2) ? 'disabled' : ''}>${art(a)}${n}<small>${{ atk: `피해 ${my.atk}, 기력 +1`, def: `피해 ${my.def} 막기, 기력 +1`, spc: my.en < 2 ? `기력 ${2 - my.en}개 더 필요` : `피해 ${my.special}, 기력 -2` }[k]}</small></button>`).join('')}</div></div>`;
    const hp = side => { const o = side === 'mine' ? my : foe, el = sc.querySelector('.stat.' + side), b = el.querySelector('.bar'); b.classList.toggle('low', o.hp / o.max < .35); b.firstChild.style.width = o.hp / o.max * 100 + '%'; el.querySelector('.pips span').textContent = `체력 ${o.hp}/${o.max}`; };
    return ev ? playFight(sc, { ...ev, eras, result: battle.result }, { calm: calm.matches, sound: play, hp }) : 0;
  }
  // 선생님과 하는 미니 별빛 결전
  function miniStar(b) {
    if (tab === 'study') tab = null; stage.on = false; $('toast').classList.remove('on');
    const era = eraOf(s.growth), hall = ERAS[era].hall;
    duel = openStar($('scene'), { b, names: [s.name, '박사숲 선생님'], looks: [looksOf(s), { ...looksOfEra(Math.max(1, era)), guard: 'guard' + era }], lands: [s.tribe, 'terra'], halls: [hall, hall], lost: s.lost, calm: calm.matches, sound: play, toast, mute: soundBtn(), onEnd: endMini, onLeave: leaveMini }); setMusic();
  }
  function leaveMini() { duel?.close(); duel = null; stage.on = true; $('modal').hidden = $('scene').hidden = true; render(); }
  function endMini(r, b) {
    const first = !b.practice && !s.teacher[today(s)]; if (first) s.teacher[today(s)] = r; s.lost = r === 'lose' ? s.lost + 1 : 0; save(); play(r === 'win' ? 'win' : 'learn');
    const table = b.mode === 'guard' ? `<table class="result"><tr><td>남은 성문</td><td>물리친 먹구름</td></tr><tr><td><b>${b.gate}/${b.gateMax}</b></td><td><b>${b.kills}</b></td></tr></table>`
      : b.mode === 'boss' ? `<table class="result"><tr><td>대장의 남은 힘</td><td>걸린 턴</td></tr><tr><td><b>${b.U.find(u => u.role === 'boss').hp}</b></td><td><b>${b.round}</b></td></tr></table>`
      : b.mode === 'carry' ? `<table class="result"><tr><th></th><td>옮긴 보물</td><td>이긴 겨루기</td></tr>${b.P.map((p, i) => `<tr><th>${i ? '선생님' : esc(s.name)}</th><td><b>${p.haul}</b></td><td>${p.win}</td></tr>`).join('')}</table>` : '';
    const row = (n, p) => `<tr><th>${n}</th><td>${p.land}</td><td>${p.win}</td><td><b>${p.land + p.win}</b></td></tr>`, day = addDay(emptySum(), s, today(s));
    modal(`${heroArt(r === 'lose' ? 'buddy/' + s.tribe : 'gear/medal')}<h2>${{ win: { guard: '마을을 지켜 냈어요!', boss: '대장 먹구름을 물리쳤어요!' }[b.mode] || '결전에서 이겼어요!', draw: '팽팽한 무승부!', lose: '끝까지 잘 싸웠어요!' }[r]}</h2>${table || `<table class="result"><tr><th></th><td>땅</td><td>전투</td><td>합계</td></tr>${row(esc(s.name), b.P[0])}${row('선생님', b.P[1])}</table>`}
      <div class="note"><b>결전 보상:</b> ${!first ? '연습이라 도장은 그대로예요.' : r === 'win' ? '별 도장 1개를 받았어요!' : '도전한 날로 기록했어요. 이기면 별 도장을 받아요.'} 지금까지 별 도장 ${Object.values(s.teacher).filter(v => v === 'win').length}개</div>${s.lost > 1 ? `<div class="mguide note">${art('buddy/teacher')}<div><b>가이드가 있어요.</b> 다음 판에는 어디로 가면 좋은지 알려 줄게요. 시작할 때 같이할지 고를 수 있어요.</div></div>` : ''}
      <h3>오늘 우리 문명</h3><div class="daycard"><b>${dayName(today(s))}</b><em>+${day.p}P</em>${learnt(day)}${grown(day)}</div>${goalsHtml('다음 목표')}<div class="row">${btn('practice', b.mode, '한 번 더 연습', 'btn alt')}${btn('leave', '', '돌아가기')}</div>`);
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
    const sc = $('scene'); sc.className = 'cup'; sc.hidden = false; setMusic(); let html;
    if (cup.done) {
      const rows = [...cup.rivals.map(r => { const f = byId(PEOPLE, r.id); return [f.name, r.score, f.tribe, false]; }), [s.name, cup.score, s.tribe, true]].sort((a, b) => b[1] - a[1] || b[3] - a[3]), p = cup.parts;
      const low = [['study', 40, '공부 실천을 하루에 하나씩 더 늘려 보세요.'], ['town', 20, '아직 없는 건물을 하나 지어 보세요.'], ['tech', 22, '다음 연구 목표를 정해 보세요.'], ['strategy', 18, '문제의 원인을 바로 해결하는 방법을 찾아보세요.']].sort((a, b) => p[a[0]] / a[1] - p[b[0]] / b[1])[0];
      html = `<h2>${cup.real ? '이번 주' : '연습'} ${cup.rank}등!</h2>${rows.map((r, i) => `<div class="rank ${r[3] ? 'me' : ''}"><b>${i + 1}</b>${art('buddy/' + r[2])}<div>${esc(r[0])}${bar(r[1])}</div><b>${r[1]}</b></div>`).join('')}<div class="note">공부 ${p.study}/40, 건물 ${p.town}/20, 연구 ${p.tech}/22, 전략 ${p.strategy}/18<br><b>다음 주 미션:</b> ${low[2]}</div>${btn('leavecup', '', '돌아가기', 'btn wide')}`;
    } else {
      const r = cup.rounds[cup.round], ev = EVENTS[r.e];
      html = `<p class="small">${cup.round + 1}번째 문제, 모두 3문제</p><h2>${ev.q}</h2><div class="answers">${r.order.map(i => { const c = ev.c[i], got = s.techs.includes(c[1]); return cup.picked == null ? `<button type="button" data-act="choose" data-id="${i}">${c[0]}<br><small class="small">${nameOf('tech/' + c[1])} ${got ? '연구 완료, 점수 +2' : '연구 전'}</small></button>` : `<div class="note" style="${i === cup.picked ? 'background:var(--gold)' : ''}"><b>${c[0]}</b> ${choicePoints(s, c)}점<br>${c[3]}</div>`; }).join('')}</div>${cup.picked == null ? '' : btn('nextround', '', cup.round < 2 ? '다음 문제' : '결과 보기', 'btn wide')}`;
    }
    sc.innerHTML = `<div class="sbar"><h2>${TEACHER_ISLE} ${cup.real ? '주간 대회' : '연습 대회'}</h2>${soundBtn()}${cup.done ? '' : btn('leavecup', '', '나가기', 'btn alt')}</div><div class="cupcard"><div class="crowd">${TRIBES.map(t => art('buddy/' + t.id)).join('')}</div>${html}</div>`;
  }

  // ── 여는 이야기 ── 아이디마다 한 번만 저절로 나오고, 설정에서 다시 볼 수 있습니다.
  let cut = 0, afterTale = null;
  const taleOpen = () => !$('tale').hidden;
  function tale(done) { cut = 0; afterTale = done; $('game').inert = $('intro').inert = true; $('mute').hidden = false; showTale($('tale'), 0); }
  function endTale() { const done = afterTale; afterTale = null; $('tale').hidden = true; $('game').inert = $('intro').inert = false; render(); done?.(); }

  // ── 처음 화면과 종족 질문 ──
  function intro(step) {
    $('intro').hidden = false; $('intro').className = quiz ? 'side' : ''; $('mute').hidden = false; setMusic();
    const q = quiz, card = h => { $('intro').innerHTML = `<div class="intro-card">${h}</div>`; };
    if (step === 'title') return card(`<h1>스터디아<small>문명의 시작</small></h1><p>내가 공부한 만큼 자라는 나만의 문명. 주민들이 새로운 문명의 주인님을 기다리고 있어요.</p>${online.id ? `<p class="small">${esc(online.id)} 아이디로 들어왔어요.</p>${btn('quiz', '', '내 종족 찾으러 가기', 'btn wide')}<button type="button" class="link" data-act="logout">다른 아이디로 들어가기</button>` : `${btn('login', '', '내 아이디로 들어가기', 'btn wide')}${btn('quiz', '', '아이디 없이 시작하기', 'btn alt wide')}`}<button type="button" class="link" data-act="trial" data-id="3">산업시대 도시 먼저 체험하기</button>`);
    if (step === 'login') {
      // 아이디 칸이 type=email인 까닭: 갤럭시 자판이 추천 단어를 만들다가 마지막 글자를 놓치지 않게 합니다.
      card(`<h2>내 아이디로 들어가기</h2><p>선생님께 받은 아이디와 비밀번호를 넣어요. 어느 기기에서든 내 문명을 이어서 키울 수 있어요.</p><form id="login" novalidate><label class="field">아이디<input id="login-id" type="email" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" required></label><label class="field">비밀번호<input id="login-pw" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required></label><label class="showpw"><input id="login-show" type="checkbox"> 비밀번호 보기</label><p id="login-note" role="alert"></p><button class="btn wide">들어가기</button></form><button type="button" class="link" data-act="backtitle">돌아가기</button>`);
      $('login-show').addEventListener('change', e => { $('login-pw').type = e.target.checked ? 'text' : 'password'; });
      return $('login-id').focus({ preventScroll: true });
    }
    if (q.n < QUIZ.length) return card(`<p class="small">${q.n + 1} / ${QUIZ.length} 정답은 없어요. 마음 가는 대로 골라요</p>${q.n ? '' : '<p>이 별씨앗은 어떤 땅을 좋아할까요?</p>'}${bar(q.n / QUIZ.length * 100)}<h2>${QUIZ[q.n].q}</h2><div class="answers">${QUIZ[q.n].a.map((a, i) => btn('answer', i, a[0], '')).join('')}</div>`);
    const t = byId(TRIBES, q.tribe), name = $('intro-name')?.value ?? q.name ?? '';
    card(`<h2>${q.tribe === q.best ? `${t.name}이 잘 어울려요!` : t.name}</h2><div class="tribes">${[...TRIBES].sort((a, b) => (b.id === q.best) - (a.id === q.best)).map(x => `<button type="button" data-act="tribe" data-id="${x.id}" aria-pressed="${x.id === q.tribe}">${art('buddy/' + x.id)}${x.name}${x.id === q.best ? '<small>추천</small>' : ''}</button>`).join('')}</div>
      <div class="note"><b>${t.title}</b>, ${t.model}${jong(t.model) ? '을' : '를'} 닮은 종족<br>${t.line}<br>사는 곳: ${t.land}<br>되찾을 것: ${t.lost}<br>함께할 조수: ${t.buddy}</div><div class="tags">${t.good.map(g => `<span>${g}</span>`).join('')}</div><p class="small">어떤 종족을 골라도 받는 포인트는 똑같아요.</p>
      <label class="field">문명의 주인님 이름<input id="intro-name" maxlength="12" autocomplete="off" placeholder="예: 새싹왕" value="${esc(name)}"></label>${btn('begin', '', `${t.name}으로 시작하기`, 'btn wide')}`);
  }
  function introPlan() {
    $('intro').innerHTML = `<div class="intro-card"><h2>무엇을 공부할까요?</h2><p>${esc(quiz.name)}, 국어, 영어, 수학을 할 요일을 골라요. 추천 일정을 넣어 두었어요. EBS와 숙제는 선생님이 내 줘요.</p><div id="plan" class="plan">${planHtml()}</div>${btn('beginplan', '', '이 일정으로 시작하기', 'btn wide')}<button type="button" class="link" data-act="beginplan" data-id="later">나중에 정하기</button></div>`; $('intro').scrollTop = 0;
  }
  function enter(state) {
    s = state; quiz = null; tab = null; battle = cup = null; $('intro').hidden = $('scene').hidden = true; $('modal').hidden = true; lastDay = today(s); $('stage').hidden = false; look('me'); newDay(1600);
    setTimeout(() => { if (s && !tab && where === 'me' && $('modal').hidden) talk(stage.view.actors.find(a => a.role === 'buddy')); }, 900);
    if (!state.trial && !online.id && prefs.tour != null) startTour(prefs.tour); // 안내를 따라 하다가 새로 고친 아이는 이어서 합니다.
    if (!prefs.walk) setTimeout(() => { if (s && !tab && where === 'me' && $('modal').hidden && !tour.on) { prefs.walk = true; store.set(PREF_KEY, prefs); toast(`땅을 누르면 ${byId(TRIBES, s.tribe).buddy}${jong(byId(TRIBES, s.tribe).buddy) ? '이' : ''}가 그곳으로 가요.`); } }, 8000);
  }

  // ── 체험용 따라 하기 ── 아이디 없이 새로 시작했을 때와 첫 화면에서 예시 도시를 체험할 때 나옵니다. 움직임은 tour.js, 말은 data.js의 TOUR입니다.
  let walked = false;
  function tourSteps() {
    const menu = id => `#menu [data-id="${id}"]`, free = () => $('modal').hidden && $('scene').hidden && $('intro').hidden;
    const house = () => BUILDINGS.find(b => b.zone !== 'guard' && !buildBlock(s, b)), tech = () => TECHS.find(t => techStatus(s, t) === 'open');
    const shut = () => { if (tab) { tab = null; render(); } }; // 휴대폰에서는 펼친 창이 메뉴를 가리므로 단계마다 닫고 시작합니다.
    let built = 0, known = 0; // 이 단계를 시작할 때의 건물과 기술 수
    return [
      { start() { walked = false; }, done: () => walked, wait: 1600, aim: () => free() && { text: TOUR.walk, free: true } },
      { start: shut, done: () => doneToday(s).includes('attend'), wait: 1300, aim: () => free() && (tab === 'study' ? { el: '#sheet [data-id="attend"]', text: TOUR.attend } : { el: menu('study'), text: TOUR.study }) },
      { start() { shut(); built = s.town.length; }, done: () => s.town.length > built || (!placing && !house()), wait: 2600, aim: () => free() && (placing ? { el: '#banner [data-act="autoplace"]', text: TOUR.put, free: true }
        : tab !== 'shop' ? { el: menu('shop'), text: TOUR.shop } : shopTab !== 'town' ? { el: '#sheet [data-act="shoptab"][data-id="town"]', text: TOUR.town }
        : { el: `#sheet [data-act="buy"][data-id="${house().id}"]`, text: TOUR.buy.replace('{b}', houseName(house().id)) }) },
      { start() { shut(); known = s.techs.length; }, done: () => (s.techs.length > known || !tech()) && free(), wait: 300, aim() {
        if (s.techs.length > known) return null;
        if (!$('modal').hidden) return $('modal').querySelector('[data-act="learn"]') && { el: '#modal [data-act="learn"]', text: TOUR.learn };
        return free() && (tab !== 'tech' ? { el: menu('tech'), text: TOUR.tech } : { el: `#sheet [data-act="techinfo"][data-id="${tech().id}"].open`, text: TOUR.pick.replace('{t}', nameOf('tech/' + tech().id)) }); } },
      { start: shut, done: () => where === 'teacher', wait: 1200, aim: () => free() && (where === 'world' ? { el: '#world [data-id="teacher"]', text: TOUR.isle } : { el: menu('world'), text: TOUR.world }) },
      { aim: () => free() && { text: TOUR.teacher, next: '알겠어요', free: true } },
    ];
  }
  function startTour(from = 0) {
    const trial = !!s.trial, keep = i => { if (trial) return; prefs.tour = i; store.set(PREF_KEY, prefs); }, tribe = byId(TRIBES, s.tribe);
    speech = null; tour.start({ onShow: () => $('toast').classList.remove('on'), steps: tourSteps(), from, face: `assets/buddy/${s.tribe}.webp`, name: tribe.buddy, alive: () => !!s, onStep: keep, onEnd(all) { keep(undefined); if (placing) ACT.cancelplace(); else render(); if (all) endTour(); else toast('궁금하면 조수를 눌러 보세요. 할 일을 알려 줘요.'); } }); render();
  }
  function endTour() {
    tab = null; look('me'); play('win'); joy = true;
    modal(`${heroArt('buddy/' + s.tribe)}<h2>이제 준비 끝!</h2><ol class="learned"><li>${art('tech/writing')}<span><b>공부</b>하면 포인트를 받아요</span></li><li>${art('building/farm')}<span>포인트로 <b>건설</b>하고 <b>연구</b>해요</span></li><li>${art('tech/compass')}<span>자란 만큼 <b>땅</b>을 넓히고 <b>친구</b>를 만나요</span></li></ol>${s.trial
      ? `<p class="mid">지금은 산업시대까지 자란 예시 도시예요. 내 문명은 석기시대부터 시작해요.</p><div class="row">${btn('ok', '', '더 둘러보기', 'btn alt')}${btn('endtrial', '', '내 문명 시작하기')}</div>`
      : `<p class="mid">공부를 하나 마치고 돌아와서 눌러 주세요. 문명이 쑥 자라 있을 거예요!</p><div class="row">${btn('trial', 3, '자란 도시 구경하기', 'btn alt')}${btn('ok', '', '내 문명 키우기')}</div>`}`);
  }
  const start = () => { const saved = cleanState(store.get(online.key())); if (saved) enter(saved); else { s = null; quiz = null; stage.view = introView(); render(); intro('title'); } };

  // ── 로그인 ──
  let choice = null; // 두 문명 가운데 하나를 고르는 중. 고르기 전에는 창이 닫히지 않습니다.
  const cardOf = (o, title, pick) => `<button type="button" class="pickciv" data-act="pickciv" data-id="${pick}">${art('buddy/' + o.tribe)}<span><b>${title}</b>${esc(o.name)}의 ${ERAS[eraOf(o.growth)].name}<small>성장 점수 ${o.growth}, 건물 ${o.town.length}채, 연구 ${o.techs.length}개</small></span></button>`;
  function chooseCiv(here, there, done, words) {
    choice = done;
    modal(`<h2>어느 문명을 이어서 할까요?</h2><p class="mid">${words} 고르지 않은 문명은 사라져요.</p>${cardOf(here, '이 기기의 문명', 'here')}${cardOf(there, '내 아이디에 저장된 문명', 'there')}`);
  }
  // 대전이나 다른 창이 끝난 뒤에 보여 줍니다.
  const whenFree = fn => { if (battle || duel || cup || placing || !$('modal').hidden) setTimeout(whenFree, 1000, fn); else fn(); };
  online.on = r => {
    if (r.is === 'newer' && (booting || s?.trial)) return online.settle(r.far, true);
    if (booting) return void (late = r);
    whenFree(() => {
      // 기다리는 동안 이 기기에서 바뀐 것이 없으면 묻지 않고 이어 갑니다.
      if (r.is === 'newer' && !online.waiting) { online.settle(r.far, true); if (!s?.trial) start(); return toast('다른 기기에서 하던 문명을 불러왔어요.'); }
      const here = cleanState(store.get(online.key())), there = cleanState(r.far.state);
      if (!here || !there) { online.settle(r.far, !here); return start(); }
      chooseCiv(here, there, pick => { online.settle(r.far, pick === 'there'); if (!s?.trial) start(); }, '두 기기에서 따로 놀아서 문명이 둘이 되었어요.');
    });
  };
  // 로그인하기 전에 이 기기에서 키우던 문명을 옮길지 한 번 묻습니다.
  function bringGuest() {
    const guest = cleanState(store.get(KEY)), asked = online.key() + '.asked', there = cleanState(store.get(online.key()));
    if (!guest || store.get(asked)) return start();
    const move = () => { store.set(online.key(), guest); store.del(KEY); online.changed(); online.push(); };
    const done = pick => { store.set(asked, true); if (pick === 'here') move(); start(); };
    if (there) return chooseCiv(guest, there, done, '이 기기에도 키우던 문명이 있어요.');
    choice = done;
    modal(`${heroArt('buddy/' + guest.tribe)}<h2>이 문명을 내 아이디로 옮길까요?</h2><p class="mid">이 기기에서 키우던 ${esc(guest.name)}의 ${ERAS[eraOf(guest.growth)].name} 문명이 있어요. 내 문명이 맞으면 옮겨 주세요.</p><div class="row">${btn('pickciv', 'new', '새로 시작하기', 'btn alt')}${btn('pickciv', 'here', '옮기기')}</div>`);
  }
  const LOGIN_NOTE = {
    'auth/invalid-credential': '아이디나 비밀번호가 맞지 않아요. 잊었으면 선생님께 물어봐요.', 'auth/too-many-requests': '여러 번 틀려서 잠깐 쉬어야 해요. 조금 뒤에 다시 해 봐요.', 'auth/user-disabled': '지금은 쓸 수 없는 아이디예요. 선생님께 물어봐요.',
  };
  LOGIN_NOTE['auth/wrong-password'] = LOGIN_NOTE['auth/user-not-found'] = LOGIN_NOTE['auth/invalid-email'] = LOGIN_NOTE['auth/invalid-credential'];
  addEventListener('submit', async e => {
    if (e.target.id !== 'login') return;
    e.preventDefault(); const b = e.target.querySelector('button'), note = $('login-note'); if (b.disabled) return;
    if (!/^[a-z0-9]{3,20}$/i.test($('login-id').value.trim())) { note.textContent = '아이디는 영어와 숫자예요. 자판이 한글인지, 빠진 글자가 없는지 봐 주세요.'; return $('login-id').focus(); }
    if (!$('login-pw').value) { note.textContent = '비밀번호를 넣어 주세요.'; return $('login-pw').focus(); }
    b.disabled = true; note.textContent = '들어가는 중이에요.';
    try {
      const r = await online.login($('login-id').value, $('login-pw').value); play('login');
      if (r.is === 'choose') online.on(r); else bringGuest();
    } catch (err) { if (online.id) return start(); play('oops'); note.textContent = LOGIN_NOTE[err.code] || '지금은 연결할 수 없어요. 인터넷을 확인하고 다시 해 봐요.'; b.disabled = false; }
  });
  const saveNote = () => (online.problem === 'login' ? '로그인이 풀렸어요. 로그아웃한 뒤 다시 들어와 주세요. 기록은 이 기기에 남아 있어요.' : online.problem ? '인터넷이 연결되면 저장할게요. 기록은 이 기기에 남아 있어요.' : online.waiting ? '조금 뒤에 저장돼요.' : '모두 저장했어요.');

  // ── 건설 ──
  const newFolk = id => (id === 'hut' ? `주민 ${HUT_PEOPLE}명이 이사 와요.` : !CREW[id] ? '' : crewOf(s.town, eraOf(s.growth)).rest.has(s.town.at(-1)) ? '주민이 모자라 잠시 쉬어요. 오두막을 지어 보세요.' : `${jobOf(id).name} ${CREW[id]}명이 나와요.`);
  function beginPlace(p) { placing = p; if (where !== 'me') look('me'); placing = p; speech = null; const zone = zoneOf(p.id).id; stage.place = (z, x, y) => z === zone && isFreeFor(p.id, x, y); render(); }
  function put(x, y) {
    const p = placing; placing = null; stage.place = null;
    if (p.move) { p.move.x = x; p.move.y = y; p.move.born = performance.now(); play('build'); }
    else if (build(s, p.id, x, y)) { joy = true; s.town.at(-1).born = performance.now(); play('build'); tab = null; }
    save(); refresh(); render(); if (!p.move) toast(`${houseName(p.id)} 공사를 시작했어요! ${newFolk(p.id)}`);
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
    sound() { prefs.sound = !prefs.sound; if (prefs.sound && !prefs.music && !prefs.effect) prefs.music = prefs.effect = 1; store.set(PREF_KEY, prefs); applySound(); play('coin'); },
    level(v) { const [k, n] = v.split('|'); if (!prefs.sound) { prefs.sound = true; prefs.music = prefs.effect = 0; } prefs[k] = +n; if (!prefs.music && !prefs.effect) prefs.sound = false; store.set(PREF_KEY, prefs); applySound(); $('sound-levels').innerHTML = levelRow('music', '배경 음악') + levelRow('effect', '효과음'); $('sound-levels').querySelector(`[data-id="${v}"]`).focus({ preventScroll: true }); if (k === 'effect') play('coin'); },
    settings, zoom: k => stage.zoomBy(+k), ok: closeModal,
    home() { tab = null; look('me'); }, visit(id) { tab = null; play('tap'); look(id); },
    mission(id) {
      const had = flagsLeft(s), due = studyLeft(s).length, r = doMission(s, id); if (!r) return; joy ||= isStudy(id);
      play('coin'); toast(flagsLeft(s) > had ? `+${r.gain}P! 개척 깃발을 받았어요. 월드맵에서 땅을 넓혀요.` : `+${r.gain}P! 우리 문명도 ${r.gain}만큼 자랐어요.`); save(); refresh(); render();
      if (r.eraUp) { play('era'); eraInfo(true); } else if (due && !studyLeft(s).length) { play('win'); modal(`${heroArt('buddy/teacher')}<h2>오늘 공부 끝!</h2><p class="mid">정말 잘했어요, 문명의 주인님! ${TEACHER_ISLE}에서 박사숲 선생님이 미니 별빛 결전을 준비했어요.</p><div class="row">${btn('ok', '', '나중에', 'btn alt')}${btn('fight', 'teacher', '미니 별빛 결전')}</div>`); }
    },
    none() {}, task(id) { const kind = doTask(s, id); if (kind == null) return; if (kind) return ACT.mission(kind); play('coin'); toast('하나를 마쳤어요!'); save(); render(); },
    mood: moodInfo, moodwhy(id) { feel.why = feel.why === id ? null : id; drawMood(); },
    savemood() { const cold = feel.t < 20; setMood(s, feel.t, feel.why); save(); render(); if (!cold) { closeModal(); return toast('오늘 마음 온도를 적어 두었어요.'); } modal(`${heroArt('buddy/' + s.tribe)}<h2>알려 줘서 고마워요</h2><p class="mid">마음이 많이 추운 날에는 선생님이나 부모님께 이야기해 봐요. 말하면 조금 따뜻해질 수 있어요.</p>${btn('ok', '', '알겠어요', 'btn wide')}`); },
    undo(id) { const m = byId(MISSIONS, id); modal(`<h2>${m.name} 기록을 취소할까요?</h2><p class="mid">받은 ${m.p}P도 함께 돌려줘요.</p><div class="row">${btn('ok', '', '그대로 두기', 'btn alt')}${btn('undoyes', id, '취소하기')}</div>`); },
    undoyes(id) { const e = undoMission(s, id); closeModal(); if (e) return toast(e); save(); refresh(); render(); },
    buy(id) { const b = byId(BUILDINGS, id), k = buildBlock(s, b); if (!k) return beginPlace({ id }); if (countOf(s, id) < b.max && b.need && !s.techs.includes(b.need)) return techInfo(b.need); toast(k); },
    shoptab(id) { shopTab = id; play('tap'); $('sheet').querySelector('.body').scrollTop = 0; render(); },
    gear(id) { const g = byId(GEARS, id), k = gearBlock(s, g); if (k) return toast(k); upgrade(s, id); play('build'); save(); refresh(); render(); toast(`${gearLook(s, g)[0]} ${gearLv(s, id)}단계! ${g.effect}`); },
    train() { if (battle || duel) ACT.leave(); tab = 'shop'; shopTab = 'gear'; closeModal(); render(); },
    autoplace() { const f = zoneOf(placing.id).lots.find(([x, y]) => isFreeFor(placing.id, x, y) && !(placing.move?.x === x && placing.move?.y === y)); if (f) put(...f); },
    tobuild(id) { closeModal(); tab = null; ACT.buy(id); },
    cancelplace() { placing = null; stage.place = null; render(); },
    move(i) { const b = s.town[+i]; closeModal(); if (b) { tab = null; beginPlace({ id: b.id, move: b }); } },
    techinfo: techInfo,
    learn(id) { if (!research(s, id)) return; joy = learned = true; play('learn'); save(); refresh(); render(); const t = byId(TECHS, id); modal(`${heroArt('tech/' + id)}<h2>${nameOf('tech/' + id)} 연구 완료!</h2><p class="mid">${t.desc}</p>${t.area === 2 ? `<div class="note"><b>수비대:</b> ${t.effect}. 다음 대전부터 적용돼요.</div>` : ''}${btn('ok', '', '좋아요', 'btn wide')}`); },
    goal(id) { s.goal = id || null; save(); closeModal(); render(); if (id) toast(`${nameOf('tech/' + id)}까지 가는 길을 표시했어요.`); },
    afterfight(id) { s.goal = id; save(); ACT.leave(); tab = 'tech'; render(); techInfo(id); },
    help(id) { if (!sendHelp(s, id)) return; const n = helpTotal(s); play('coin'); save(); render(); toast(n === HELP_GOAL ? '우리 도시에 지식등대가 켜졌어요!' : `도움을 보냈어요. 이번 달 ${n}/${HELP_GOAL}P 모으면 지식등대가 켜져요.`); speak('고마워! 네 덕분에 우리 도시가 힘이 나.', stage.view.actors.find(a => a.role === 'buddy'), foeOf(id).name); },
    practice(mode) { if (teacherBlock(s)) return; closeModal(); if (duel) duel.close(); miniStar({ ...newStar(s, mode), practice: true }); },
    fight(id) { if (id === 'teacher' ? teacherBlock(s) : !canFight(s)) return; closeModal(); if (id === 'teacher') { if (duel) duel.close(); return miniStar(newStar(s, battleToday(s))); } if (tab === 'study') tab = null; battle = newBattle(s, id); stage.on = false; $('toast').classList.remove('on'); showBattle(); $('scene').querySelector('.cmds button').focus({ preventScroll: true }); },
    cmd(id) {
      const ev = playTurn(battle, id); if (!ev) return;
      const ms = showBattle(ev);
      $('scene').querySelector(`[data-act="cmd"][data-id="${id}"]:not(:disabled)`)?.focus({ preventScroll: true });
      if (battle.result) { const b = battle; setTimeout(() => { if (battle === b) endBattle(); }, ms + 500); }
    },
    leave() { if (duel) return leaveMini(); stopFight(); battle = null; stage.on = true; $('modal').hidden = $('scene').hidden = true; render(); },
    cup(id) { if (id === 'real' ? cupBlock(s) : !canFight(s)) return; cup = newCup(s, id === 'real'); stage.on = false; $('toast').classList.remove('on'); showCup(); },
    choose(i) { const r = cup.rounds[cup.round]; cup.picked = +i; cup.strategy += choicePoints(s, EVENTS[r.e].c[+i]); play('tap'); showCup(); },
    nextround() { cup.picked = null; if (cup.round < 2) cup.round++; else { finishCup(s, cup); save(); play(cup.rank < 3 ? 'win' : 'lose'); } showCup(); $('scene').scrollTop = 0; },
    leavecup() { cup = null; stage.on = true; $('scene').hidden = true; render(); },
    login() { closeModal(); s = null; tab = null; quiz = null; stage.view = introView(); render(); intro('login'); }, backtitle: () => start(),
    pickciv(id) { const done = choice; choice = null; closeModal(); done(id); },
    async logout(force) {
      closeModal(); toast('기록을 저장하고 나가는 중이에요.');
      if (!await online.logout(force === 'force')) return modal(`<h2>아직 저장하지 못했어요</h2><p class="mid">지금 나가면 이 기기에서 다시 로그인할 때까지 마지막 기록이 올라가지 않아요.</p><div class="row">${btn('logout', 'force', '그래도 나가기', 'btn alt')}${btn('ok', '', '계속 하기')}</div>`);
      s = null; tab = null; start(); toast('로그아웃했어요.');
    },
    quiz() {
      const go = () => { quiz = { n: 0, picks: {}, tribe: 'hanul' }; intro(); $('intro').querySelector('button')?.focus({ preventScroll: true }); }, who = online.id || 'guest';
      if (prefs.tale === who) return go();
      play('tap'); tale(() => { prefs.tale = who; store.set(PREF_KEY, prefs); go(); });
    },
    talenext() { play('tap'); if (++cut < TALE.length) showTale($('tale'), cut); else endTale(); }, taleskip() { play('tap'); endTale(); },
    retale() { closeModal(); tale(); },
    hello() { closeModal(); talk(stage.view.actors.find(a => a.role === 'buddy')); },
    answer(i) {
      play('tap'); const t = QUIZ[quiz.n].a[+i][1]; quiz.picks[t] = (quiz.picks[t] || 0) + 1; quiz.last = t; quiz.n++;
      // 동점이면 마지막에 고른 답의 종족을 먼저 추천합니다.
      const best = Object.entries(quiz.picks).sort((a, b) => b[1] - a[1] || (b[0] === quiz.last) - (a[0] === quiz.last))[0][0];
      quiz.tribe = quiz.n < QUIZ.length ? t : best; if (quiz.n >= QUIZ.length) quiz.best = best;
      stage.view = introView(); intro(); $('intro').querySelector('button')?.focus({ preventScroll: true });
    },
    tribe(id) { quiz.name = $('intro-name').value; quiz.tribe = id; play('tap'); stage.view = introView(); intro(); },
    begin() { play('coin'); quiz.name = $('intro-name').value.trim() || '새싹왕'; draft = FULL_PLAN(); introPlan(); },
    beginplan(id) { play('login'); const n = newState(quiz.tribe, quiz.name); if (id !== 'later') n.plan = makePlan(draft); enter(n);
      const t = byId(TRIBES, s.tribe); modal(`${heroArt('buddy/' + s.tribe)}<h2>반가워! 나는 ${t.buddy}${jong(t.buddy) ? '이야' : '야'}</h2><p class="mid">“${t.hello}”</p><div class="note">${t.name}이 잃어버린 것은 <b>${t.lost}</b>${jong(t.lost) ? '이에요' : '예요'}. 공부하며 문명을 키워 함께 되찾아요.</div>${btn('hello', '', '같이 시작하기', 'btn wide')}`); if (!online.id) startTour();
    },
    plansub(id) { play('tap'); draft[id] = draft[id]?.length ? [] : [0, 1, 2, 3, 4]; drawPlan(); },
    planday(v) { play('tap'); const [id, i] = v.split('|'), d = new Set(draft[id] || []); d.has(+i) ? d.delete(+i) : d.add(+i); draft[id] = [...d].sort(); drawPlan(); },
    editplan: editPlan, saveplan() { const p = makePlan(draft); if (!p) return toast('과목을 하나는 골라 주세요.'); s.plan = p; save(); closeModal(); render(); toast('공부 일정을 정했어요!'); },
    records() { closeModal(); placing = null; stage.place = null; tab = 'log'; if (where !== 'me') look('me'); else render(); }, logtab(id) { logTab = id; play('tap'); $('sheet').querySelector('.body').scrollTop = 0; render(); },
    people: peopleInfo,
    trial(i) { const first = !s; store.del(TRIAL_KEY); enter(trialState(+i, s?.tribe || quiz?.tribe || 'hanul')); if (first) startTour(); },
    explore() { const k = bestPlot(s); if (k) take(k); }, meetnext: ids => meetInfo(ids.split(',')),
    plant(v) { const [k, id] = v.split('|'); if (!plant(s, k, id)) return; closeModal(); play('build'); save(); refresh(); render(); },
    freeland: () => toast('새 친구가 올 자리예요. 먼저 온 친구도 차지할 수 없어요.'),
    invite() { const f = welcome(s); if (!f) return; play('discover'); const met = greet(s); save(); refresh(); render(); modal(`${heroArt('buddy/' + f.tribe)}<h2>새 문명이 나타났어요!</h2><p class="mid">${f.name}${jong(f.name) ? '이' : '가'} 빈 땅에 도시를 세웠어요. 다음 친구를 위한 새 땅도 대륙 옆에 붙었어요.</p><div class="note">늦게 온 친구는 처음 ${HOME_PLOTS}구역까지 땅을 두 배 빠르게 넓혀요. 지금은 예시 친구예요.</div>${met.length ? btn('meetnext', met.join(), '국경에서 인사하기', 'btn wide') : btn('ok', '', '환영해!', 'btn wide')}`); },
    nextday() { s.dayOffset++; lastDay = today(s); newDay(); render(); toast('하루가 지났어요. 새로운 공부를 기록해 보세요.'); },
    endtrial() { store.del(TRIAL_KEY); s = null; tab = null; start(); },
    rename() { s.name = $('set-name').value.trim().slice(0, 12) || s.name; save(); closeModal(); render(); },
    async export() { const c = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)))); $('set-code').value = c; try { await navigator.clipboard.writeText(c); toast('기록 코드를 복사했어요.'); } catch { $('set-code').select(); toast('위 칸의 코드를 직접 복사해 주세요.'); } },
    import() { let o = null; try { o = cleanState(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($('set-code').value.trim()), c => c.charCodeAt(0))))); } catch { /* 아래에서 안내 */ } if (!o) return toast('코드를 읽을 수 없어요. 끝까지 복사했는지 확인해 주세요.'); enter(o); toast('기록을 불러왔어요.'); },
    askreset() { modal(`<h2>정말 처음부터 할까요?</h2><p class="mid">${s.trial ? '체험 도시를' : '지금 도시와 공부 기록을'} 모두 지워요. 되돌릴 수 없어요.</p><div class="row">${btn('reset', '', '모두 지우기', 'btn alt')}${btn('ok', '', '그대로 두기')}</div>`); },
    reset() { if (s.trial) store.del(TRIAL_KEY); else online.clear(); s = null; tab = null; closeModal(); start(); },
  };
  // 자기 소리가 없는 단추는 여기서 누르는 소리를 냅니다.
  addEventListener('click', () => { heard = false; }, true);
  addEventListener('click', e => { const b = e.target.closest?.('[data-act]'); if (b && !b.disabled) { ACT[b.dataset.act](b.dataset.id); if (!heard) play(b.dataset.act === 'tab' ? (tab ? 'open' : 'close') : /^(ok|close|leave|leavecup|home|cancelplace|backtitle)$/.test(b.dataset.act) ? 'close' : 'tap'); } else if (e.target.closest?.('[data-star]')) { if (!heard) play('tap'); } else if (e.target === $('modal') && !battle && !duel && !choice) closeModal(); });
  $('say').addEventListener('click', () => { speech = null; $('say').hidden = true; });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (taleOpen()) return endTale();
    if (!$('modal').hidden) { if (!battle && !duel && !choice) closeModal(); } else if (!$('scene').hidden) return; else if (placing) ACT.cancelplace(); else if (tab) ACT.close(); else if (s && where !== 'me') look('me');
  });

  // 페이지가 새 버전으로 바뀌어도 보던 화면으로 돌아옵니다.
  applySound(); setMusic();
  let booting = true, late = null;
  async function boot(d) {
    stage.view = null;
    // 다른 기기에서 하던 기록을 먼저 받습니다. 인터넷이 느리면 기다리지 않고 이 기기의 기록으로 엽니다.
    await Promise.race([online.check(), new Promise(r => setTimeout(r, 5000))]);
    const old = d?.trial ? store.get(TRIAL_KEY) : store.get(online.key()), land = byId(TRIBES, old?.tribe) ? old.tribe : 'hanul';
    await loadImages(cityArt(land, old ? army(cleanState(old) || newState(land, '')).stage : 2), (n, all) => { $('load-bar').style.width = n / all * 100 + '%'; $('load-text').textContent = `대륙을 불러오고 있어요 ${n}/${all}`; });
    const trial = d?.trial && cleanState(store.get(TRIAL_KEY));
    if (trial) enter(trial); else start();
    booting = false; if (late) online.on(late);
    if (!s || !d) return;
    if (d.battle && foeOf(d.battle.friend)) { battle = d.battle; stage.on = false; showBattle(); if (battle.result) endBattle(); }
    else if (d.duel) miniStar(d.duel);
    else if (d.cup) { cup = d.cup; stage.on = false; showCup(); }
    else if (PANELS[d.tab]) ACT.tab(d.tab);
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ tab, battle, duel: duel?.snapshot(), cup, trial: !!s?.trial }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
