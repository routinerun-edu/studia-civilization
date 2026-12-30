// 처음 온 아이가 직접 눌러 보며 배우는 안내. 말은 data.js의 TOUR, 단계마다 무엇을 누를지는 ui.js의 tourSteps입니다.
// 단계: { aim, done, wait } aim은 지금 누를 곳 { el: 고르는 말, text, free: 땅도 누를 수 있음, next: 다음 단추 이름 }을 돌려줍니다.
// aim이 null이면(다른 창이 열렸을 때 등) 안내를 숨기고 아무것도 막지 않습니다.
const tour = (() => {
  let el = null, now = null, aim = null, shown = '';
  const find = () => (aim?.el ? document.querySelector(aim.el) : null);
  const visible = r => r && r.width > 0 && r.height > 0;
  // 펼친 창 안에서 실제로 보이는 높이. 창 위에 붙어 있는 묶음 단추(.tabs)에 가리는 곳은 뺍니다.
  function room(target) {
    const box = target?.closest('#sheet .body, #modal'); if (!box) return null;
    const b = box.getBoundingClientRect(), tabs = box.querySelector('.tabs'); return { box, top: tabs && !tabs.contains(target) ? tabs.getBoundingClientRect().bottom : b.top, bottom: b.bottom };
  }

  function go(i) {
    if (i >= now.steps.length) { const end = now.onEnd; stop(); return end(true); }
    now.i = i; now.ready = 0; now.said = false; now.steps[i].start?.(); now.onStep(i);
  }
  function stop() { now = aim = null; shown = ''; if (el) el.hidden = true; }

  // 매 장면마다 누를 곳을 다시 찾아 테두리와 말풍선을 옮깁니다. 화면을 다시 그려도 놓치지 않습니다.
  function tick() {
    if (!now) return;
    requestAnimationFrame(tick);
    if (!now.alive()) return stop();
    const step = now.steps[now.i], time = performance.now();
    if (now.said || step.done?.()) {
      now.ready ||= time + (step.wait || 0);
      if (time >= now.ready) { go(now.i + 1); if (!now) return; } else { aim = null; el.hidden = true; return; }
    }
    aim = now.steps[now.i].aim();
    const target = find(); if (aim?.el && !target) aim = null;
    if (!aim) { el.hidden = true; shown = ''; return; }
    el.hidden = false;
    const key = now.i + (aim.el || '') + aim.text;
    if (key !== shown) {
      shown = key; now.onShow();
      el.querySelector('.tour-text').textContent = aim.text;
      el.querySelector('.tour-count').textContent = `${now.i + 1} / ${now.steps.length}`;
      const next = el.querySelector('[data-tour=next]'); next.hidden = !aim.next; next.textContent = aim.next || '';
      const b = room(target), a = b && target.getBoundingClientRect();
      if (b && (a.top < b.top + 10 || a.bottom > b.bottom - 10)) b.box.scrollTop += (a.top + a.bottom - b.top - b.bottom) / 2;
    }
    place(target);
  }
  function place(target) {
    const hole = el.querySelector('.tour-hole'), card = el.querySelector('.tour-card'), view = room(target); let r = target?.getBoundingClientRect(); const on = visible(r);
    if (on && view) { const top = Math.max(r.top, view.top), bottom = Math.min(r.bottom, view.bottom); r = { left: r.left, right: r.right, width: r.width, top, bottom, height: Math.max(0, bottom - top) }; }
    hole.hidden = !on; el.classList.toggle('free', !!aim.free);
    const w = card.offsetWidth, h = card.offsetHeight;
    let x = (innerWidth - w) / 2, y = 84;
    if (on) {
      const p = 6; hole.style.cssText = `left:${r.left - p}px;top:${r.top - p}px;width:${r.width + p * 2}px;height:${r.height + p * 2}px`;
      const above = r.top - p - 14 - h, below = r.bottom + p + 14, left = r.left - w - 20, right = r.right + 20;
      x = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2));
      if (!aim.free) {
        if (above >= 10) y = above; else if (below + h <= innerHeight - 10) y = below;
        else { y = Math.max(10, Math.min(innerHeight - h - 10, r.top + r.height / 2 - h / 2)); x = left >= 10 ? left : right + w <= innerWidth - 10 ? right : x; }
      } else { x = (innerWidth - w) / 2; if (y + h > r.top - p) y = Math.max(10, above); }
    }
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }

  // 안내하는 곳이 아닌 데를 누르면 막고, 누를 곳을 한 번 흔들어 보여 줍니다.
  function guard(e) {
    if (!now || !aim) return;
    const t = e.target;
    if (t.closest?.('#tour, [data-act=sound]') || find()?.contains(t) || (aim.free && t.id === 'stage')) return;
    e.stopPropagation(); if (e.type !== 'click') return;
    e.preventDefault(); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
  }
  for (const k of ['pointerdown', 'click']) addEventListener(k, guard, true);

  return {
    get on() { return !!now; }, stop,
    // face: 말하는 조수의 그림, from: 이어서 시작할 단계, alive: 거짓이면 조용히 끝냅니다. onEnd(true)는 끝까지, onEnd(false)는 그만 보기입니다.
    start(o) {
      if (!el) { el = document.createElement('div'); el.id = 'tour'; document.body.append(el); }
      el.innerHTML = `<i class="tour-hole"></i><div class="tour-card"><img src="${o.face}" alt=""><div><b>${o.name}<span class="tour-count"></span></b><p class="tour-text" role="status"></p><div class="tour-foot"><button type="button" class="link" data-tour="skip">그만 볼래요</button><button type="button" class="btn" data-tour="next" hidden></button></div></div></div>`;
      el.querySelector('[data-tour=next]').onclick = () => { if (now) now.said = true; };
      el.querySelector('[data-tour=skip]').onclick = () => { const end = now?.onEnd; stop(); end?.(false); };
      const idle = !now; now = { ...o, i: 0 }; el.hidden = true; go(Math.min(o.from || 0, o.steps.length - 1)); if (idle) requestAnimationFrame(tick);
    },
  };
})();
