// 대전 장면. 수비대는 언제나, 돌격대는 고대부터, 궁수대는 중세부터 함께 싸웁니다.
// 피해 숫자는 game.js의 playTurn이 정하고, 여기서는 그 결과를 부대가 나누어 보여 주기만 합니다.
// 부대의 그림. 시대가 되면 나오고, 연구한 단계(looks)의 모습으로 싸웁니다.
const squadOf = (looks, era, front) => [['bow', era > 1 && looks.bow], ['guard', front], ['rush', era > 0 && looks.rush]].filter(x => x[1]);
// 그림 칸(512) 안에서 사람이 차지하는 높이와, 화면에서 보일 키의 비율
const FIGURE = { rush1: [364, 1], rush2: [444, 1.32], rush3: [400, 1.04], rush4: [400, 1.04], rush5: [373, 1.02], bow1: [455, 1.06], bow2: [449, 1.06], bow3: [400, 1.02], bow4: [400, 1.02], bow5: [378, 1.02], 'hi-teacher': [400, 1.4] };
const SPOT = { guard: [36, .3, 2], rush: [23, 0, 3], bow: [9, .5, 1] }; // 왼쪽에서 %, 키를 1로 본 높이, 앞뒤
const CELLS = ['0 0', '100% 0', '0 100%', '100% 100%'];

function squadHtml(side, looks, era, front) {
  return squadOf(looks, era, front).map(([role, look]) => {
    const [tall, rel] = FIGURE[look] || [350, 1], [x, y, z] = SPOT[role];
    return `<div class="u ${side}" data-role="${role}" style="--c:${(rel * 512 / tall).toFixed(3)};left:${side === 'mine' ? x : 100 - x}%;--y:${y};z-index:${z}"><div class="uf" style="background-image:url(assets/${MOTION[look][0]}.webp)"></div></div>`;
  }).join('');
}

// 한 턴을 차례로 보여 줍니다. 우리 부대가 먼저, 상대가 다음입니다. 끝나는 때(ms)를 돌려줍니다.
let fightTimers = [];
function stopFight() { fightTimers.forEach(clearTimeout); fightTimers = []; }
function playFight(root, ev, { calm, sound, hp }) {
  stopFight();
  const arena = root.querySelector('.arena'), at = (t, f) => fightTimers.push(setTimeout(f, calm ? 0 : t));
  const pick = (side, role) => arena.querySelector(`.u.${side}[data-role=${role}]`), cell = (el, i) => { el.firstChild.style.backgroundPosition = CELLS[i]; };
  const mid = el => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight * .62];
  const pop = (side, text, cls = '') => { const t = document.createElement('span'); t.className = 'float ' + cls; t.textContent = text; t.style.left = (side === 'mine' ? 30 : 70) + '%'; arena.append(t); };
  const shake = side => { if (!calm) arena.querySelectorAll('.u.' + side).forEach(u => u.firstChild.animate([{ translate: '0' }, { translate: (side === 'mine' ? '-10px' : '10px') }, { translate: '4px' }, { translate: '0' }], 260)); };
  const spark = el => { const [x, y] = mid(el), k = document.createElement('i'); k.className = 'spark'; k.style.left = x + 'px'; k.style.top = y + 'px'; arena.append(k); setTimeout(() => k.remove(), 420); };
  const arrow = (from, to, late) => {
    const [x, y] = mid(from), [x2, y2] = mid(to), k = document.createElement('i'), way = x2 > x ? 1 : -1; k.className = 'arrow' + (late ? ' light' : ''); k.style.left = x + way * 26 + 'px'; k.style.top = y + 'px'; arena.append(k);
    const w = x2 - x - way * 52, h = y2 - y, tilt = way < 0 ? 180 : 0;
    k.animate([{ transform: `translate(0,0) rotate(${tilt - way * 16}deg)` }, { transform: `translate(${w / 2}px,${h / 2 - 34}px) rotate(${tilt}deg)`, offset: .5 }, { transform: `translate(${w}px,${h}px) rotate(${tilt + way * 16}deg)` }], { duration: 260, fill: 'forwards' }).onfinish = () => k.remove();
  };
  // 한쪽의 공격. big이면 특수 공격입니다.
  const strike = (t, side, big, dmg, blocked, note, late) => {
    const other = side === 'mine' ? 'foe' : 'mine', way = side === 'mine' ? 1 : -1, target = pick(other, 'guard'), bow = pick(side, 'bow'), rush = pick(side, 'rush') || pick(side, 'guard'), near = bow && dmg > 1 ? Math.ceil(dmg * .6) : dmg;
    const say = n => pop(other, n ? '-' + n : note || (blocked ? '막았다!' : '0'), n ? big ? 'big' : '' : 'zero');
    at(t, () => {
      const gap = (mid(target)[0] - mid(rush)[0]) - way * target.offsetWidth * .3; rush.style.zIndex = 5; cell(rush, 1);
      if (!calm) rush.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${gap}px)`, offset: .4, easing: 'linear' }, { transform: `translateX(${gap}px)`, offset: .66, easing: 'ease-in-out' }, { transform: 'translateX(0)' }], { duration: 860, easing: 'ease-in' });
    });
    at(t + 340, () => { cell(rush, 2); spark(target); shake(other); sound(big ? 'spc' : blocked ? 'guard' : 'hit'); say(near); if (!bow) hp(other); });
    at(t + 560, () => cell(rush, 3)); at(t + 860, () => { cell(rush, 0); rush.style.zIndex = ''; });
    if (!bow) return t + 900;
    at(t + 300, () => cell(bow, 1));
    const shots = big ? 3 : 1;
    at(t + 640, () => { cell(bow, 2); if (!calm) for (let i = 0; i < shots; i++) fightTimers.push(setTimeout(arrow, i * 90, bow, target, late)); });
    at(t + 900 + (shots - 1) * 90, () => { spark(target); shake(other); if (dmg > near) pop(other, '-' + (dmg - near), big ? 'big low' : 'low'); hp(other); });
    at(t + 1000, () => cell(bow, 3)); at(t + 1220, () => cell(bow, 0));
    return t + 1240;
  };
  const guard = (side, from, to) => {
    const g = pick(side, 'guard'), way = side === 'mine' ? 1 : -1;
    at(from, () => { g.classList.add('shield'); if (!calm) g.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${way * 14}px)` }], { duration: 180, fill: 'forwards' }); });
    at(to, () => { g.classList.remove('shield'); g.getAnimations().forEach(a => a.cancel()); });
  };
  const hits = ev.cmd !== 'def', back = ev.foeCmd !== 'def'; let t = 60;
  if (ev.foeCmd === 'def') guard('foe', 0, hits ? 1150 : 700);
  if (hits) t = strike(t, 'mine', ev.cmd === 'spc', ev.toFoe, ev.foeCmd === 'def', '', ev.eras[0] === 5); else hp('foe');
  if (ev.cmd === 'def') guard('mine', 0, back ? 1250 : 700);
  if (back) t = strike(t, 'foe', ev.foeCmd === 'spc', ev.toMe, ev.cmd === 'def', ev.dodged && !ev.toMe ? '피했다!' : '', ev.eras[1] === 5); else hp('mine');
  if (!hits && !back) { t = 700; at(120, () => { pop('mine', '방어!', 'zero'); pop('foe', '방어!', 'zero'); sound('guard'); }); }
  if (ev.healed) at(t, () => pop('mine', '+' + ev.healed, 'heal'));
  // 결과가 나오면 진 쪽은 지친 모습, 이긴 쪽은 무기를 번쩍
  at(t + 60, () => {
    hp('mine'); hp('foe'); if (!ev.result || ev.result === 'draw') return;
    const [up, down] = ev.result === 'win' ? ['mine', 'foe'] : ['foe', 'mine'];
    arena.querySelectorAll('.u.' + down).forEach(u => u.classList.add('tired'));
    arena.querySelectorAll('.u.' + up).forEach((u, i) => { cell(u, 1); if (!calm) u.firstChild.animate([{ translate: '0' }, { translate: '0 -22px' }, { translate: '0' }], { duration: 380, delay: i * 80, iterations: 2 }); });
  });
  return calm ? 0 : t + (ev.result ? 700 : 0);
}
