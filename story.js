// 게임을 처음 열 때 나오는 네 컷 이야기. 글은 data.js의 TALE, 넘기는 단추는 ui.js의 talenext와 taleskip입니다.
// 그림은 480×480 자리에 놓고 화면 크기에 맞춰 함께 커지거나 작아집니다.
const taleArt = (() => {
  const at = (x, y, w, h) => `left:calc(var(--u)*${x});top:calc(var(--u)*${y});width:calc(var(--u)*${w})${h ? `;height:calc(var(--u)*${h})` : ''}`;
  const pic = (key, x, y, w, cls = '') => `<img src="assets/${key}.webp" alt="" class="${cls}" style="${at(x, y, w)}">`;
  const box = (cls, x, y, w, h) => `<i class="${cls}" style="${at(x, y, w, h)}"></i>`;
  const mark = (t, x, y, size, cls) => `<b class="${cls}" style="${at(x, y, size)};font-size:calc(var(--u)*${size})">${t}</b>`;
  const ground = y => box('ground', -3000, y, 6500, 4000);
  const seed = `<svg class="bob" style="${at(318, 170, 92)}" viewBox="0 0 100 130" aria-hidden="true"><path d="M50 5C82 45 95 70 95 88a45 38 0 0 1-90 0C5 70 18 45 50 5Z" fill="#ffd34f" stroke="#e0a21f" stroke-width="5"/><path d="M50 52l10 21 23 3-17 16 4 23-20-11-20 11 4-23-17-16 23-3z" fill="#fff"/></svg>`;
  return [
    ground(330) + box('glow', 60, -10, 360, 360) + [[40, 90, 26], [100, 170, 16], [400, 60, 24], [350, 20, 14], [440, 180, 16]].map(([x, y, z]) => mark('★', x, y, z, 'tale-star')).join('') + box('tale-isle', 60, 320, 360, 110) + pic('decor/lighthouse', 120, 100, 240) + pic('land/boat', 350, 370, 110, 'bob'),
    ground(320) + pic('land/ruin', 10, 210, 230, 'dim') + pic('land/ruin', 260, 235, 200, 'dim') + mark('?', 70, 90, 60, 'ask') + mark('?', 370, 70, 76, 'ask') + mark('?', 425, 190, 44, 'ask') + mark('?', 25, 190, 40, 'ask') + pic('battle/boss', 130, 40, 215, 'bob') + box('fog', -120, 380, 440, 90) + box('fog', 200, 400, 440, 90),
    ground(370) + box('glow', 214, 80, 300, 300) + box('tale-isle', 0, 350, 480, 110) + pic('buddy/teacher', 40, 130, 280) + seed,
    ground(270) + pic('hall/stone', 100, 30, 280) + pic('buddy/terra', 345, 150, 115) + pic('buddy/solar', 0, 185, 145) + pic('building/fire', 165, 275, 150) + pic('buddy/athena', 55, 310, 140) + pic('buddy/hanul', 262, 325, 135),
  ].map((h, i) => h + (i === 3 ? pic('buddy/nordic', 350, 245, 128) : ''));
})();

// i번째 컷을 보여 줍니다. 처음 열 때 네 컷을 한꺼번에 만들어 그림을 미리 받습니다.
function showTale(el, i) {
  if (el.hidden) {
    el.innerHTML = taleArt.map((h, n) => `<div class="cut cut${n + 1}" aria-hidden="true"><div class="tale-art">${h}</div></div>`).join('')
      + '<button type="button" class="btn alt" data-act="taleskip">건너뛰기</button><div class="tale-card"><p aria-live="polite"></p><div class="tale-foot"><span class="dots"></span><button type="button" class="btn" data-act="talenext"></button></div></div>';
    el.hidden = false;
  }
  el.querySelectorAll('.cut').forEach((c, n) => c.classList.toggle('on', n === i));
  el.querySelector('p').innerHTML = TALE[i].join('<br>');
  el.querySelector('.dots').innerHTML = TALE.map((_, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('');
  const next = el.querySelector('.tale-foot .btn'); next.textContent = i < TALE.length - 1 ? '다음' : '별씨앗 받기'; next.focus({ preventScroll: true });
}
