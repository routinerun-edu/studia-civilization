// 배경 음악과 효과음. 소리 파일은 assets/sound에 있고 tools/sound/make.py로 만듭니다.
// 브라우저는 화면을 한 번 누른 뒤에만 소리를 내므로, 첫 누르기를 기다렸다가 시작합니다.
const sound = (() => {
  const DIR = 'assets/sound/', PAD = .25; // PAD: 음악 파일 앞뒤에 겹쳐 둔 길이(make.py와 같아야 함)
  const LONG = { title: 48, town: 58.775510204, world: 50.526315789, battle: 43.636363636 }; // 한 바퀴의 길이(초)
  const LOUD = { title: .5, town: .36, world: .42, battle: .42 }, BIG = { win: 2.4, era: 4.2, lose: 1.5, login: 1.8, discover: 2 }; // BIG: 이 소리가 나는 동안 음악을 줄입니다.
  const SHORT = ['tap', 'tick', 'open', 'close', 'coin', 'flag', 'build', 'learn', 'hit', 'guard', 'spc', 'dice', 'oops', ...Object.keys(BIG)];
  let ac = null, musicOut, effectOut, level = { music: 1, effect: 1 }, want = null, now = null;
  const bytes = {}, clips = {}, songs = {}, last = {};
  const get = k => (bytes[k] ||= fetch(`${DIR}${k}.mp3`).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).catch(e => { delete bytes[k]; throw e; }));
  const decode = k => get(k).then(b => new Promise((ok, no) => ac.decodeAudioData(b.slice(0), ok, no)));
  const fade = (g, v, sec) => { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + sec); };

  function wake() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ac = new AC(); musicOut = ac.createGain(); effectOut = ac.createGain(); 
        const guard = ac.createDynamicsCompressor(); guard.threshold.value = -9; guard.ratio.value = 12; guard.attack.value = .002; guard.release.value = .15; // 소리가 여럿 겹쳐도 찢어지지 않게
        musicOut.connect(guard); effectOut.connect(guard); guard.connect(ac.destination);
        musicOut.gain.value = level.music; effectOut.gain.value = level.effect;
        if (level.effect) load(); tune();
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume()?.catch(() => {});
    } catch { ac = null; }
  }
  const load = () => SHORT.forEach(k => { clips[k] ||= decode(k).catch(() => { delete clips[k]; }); });

  // 지금 화면에 맞는 음악으로 부드럽게 바꿉니다. 메모리를 아끼려고 방금 듣던 한 곡만 더 남겨 둡니다.
  async function tune() {
    const name = level.music ? want : null; if (!ac || now?.name === name) return;
    const old = now; now = null;
    if (old) { fade(old.gain, 0, .9); old.src.stop(ac.currentTime + 1); }
    if (!name) return;
    let buf; try { buf = await (songs[name] ||= decode(name)); } catch { delete songs[name]; return; }
    if (now || name !== (level.music ? want : null)) return;
    for (const k in songs) if (k !== name && k !== old?.name) delete songs[k];
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LONG[name];
    gain.gain.value = 0; src.connect(gain).connect(musicOut); src.start(0, PAD); fade(gain, LOUD[name], old ? 1.2 : .6);
    now = { name, src, gain };
  }

  async function play(k) {
    if (!level.effect || !ac || document.hidden) return;
    const asked = ac.currentTime, clip = await (clips[k] ||= decode(k).catch(() => { delete clips[k]; }));
    // 늦게 받아진 소리와 거의 동시에 겹친 같은 소리는 내지 않습니다.
    if (!clip || ac.currentTime - asked > .6 || ac.currentTime - (last[k] ?? -1) < .05) return;
    last[k] = ac.currentTime; const src = ac.createBufferSource(); src.buffer = clip; src.connect(effectOut); src.start();
    if (BIG[k] && level.music) { const t = ac.currentTime, g = musicOut.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level.music * .3, t + .12); g.setValueAtTime(level.music * .3, t + BIG[k] - .5); g.linearRampToValueAtTime(level.music, t + BIG[k] + .5); }
  }

  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  // 다른 앱이나 다른 탭으로 가면 소리를 멈춥니다.
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume()?.catch(() => {}); });
  addEventListener('pagehide', () => ac?.suspend());

  return {
    play: k => { play(k).catch(() => {}); },
    // 음악 이름: title(첫 화면), town(내 도시), world(대륙과 다른 섬), battle(대전)
    music(name) { if (want === name) return; want = name; if (level.music) get(name).catch(() => {}); tune(); },
    // 크기는 0(끔)부터 1까지
    set(music, effect) {
      level = { music, effect };
      if (ac) { fade(musicOut, music, .2); fade(effectOut, effect, .05); if (effect) load(); }
      if (music && want) get(want).catch(() => {}); tune();
    },
    get playing() { return ac?.state === 'running' ? now?.name ?? null : null; },
  };
})();
