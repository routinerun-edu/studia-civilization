// 로그인과 기록 저장. 화면은 ui.js, 서버의 규칙은 firestore.rules에 있습니다.
// 기록은 언제나 기기에 먼저 저장하고 조금 뒤 서버에 올립니다. 그래서 인터넷이 끊겨도 놀 수 있습니다.
// 아래 설정값은 비밀이 아닙니다. 기록은 firestore.rules가 지킵니다.
const FIREBASE = {
  apiKey: 'AIzaSyBoU6G97hXVWfrkpYjYF9DS4BTx8DgtjRU', authDomain: 'studia-civilization.firebaseapp.com', projectId: 'studia-civilization',
  storageBucket: 'studia-civilization.firebasestorage.app', messagingSenderId: '700937775788', appId: '1:700937775788:web:be2768c5a7064c6dc28d09',
};
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const ID_MAIL = '@studia.invalid'; // 아이디를 파이어베이스가 요구하는 이메일 모양으로 바꿀 때 붙입니다. 실제로 없는 주소입니다.
const PUSH_WAIT = 8000, RETRY_WAIT = 60000;

const online = (() => {
  const USER_KEY = 'studia.civ.user.v1', DEVICE_KEY = 'studia.civ.device.v1';
  let user = store.get(USER_KEY), sdk = null, timer = 0, busy = null, held = false, cleared = false, problem = '';
  let device = store.get(DEVICE_KEY);
  if (!device) store.set(DEVICE_KEY, device = Math.random().toString(36).slice(2, 12));

  const key = () => (user ? `${KEY}.${user.uid}` : KEY);
  // rev: 이 기기가 마지막으로 맞춘 서버 기록의 번호, dirty: 아직 올리지 못한 변화가 있는지
  const sync = () => store.get(key() + '.sync') || { rev: 0, dirty: false };
  const setSync = o => store.set(key() + '.sync', { ...sync(), ...o });
  const load = () => (sdk ||= Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${FIREBASE_SDK}firebase-${n}.js`))).then(([a, u, f]) => {
    const app = a.initializeApp(FIREBASE); return { u, f, auth: u.initializeAuth(app, { persistence: [u.indexedDBLocalPersistence, u.browserLocalPersistence] }), db: f.getFirestore(app) };
  }).catch(e => { sdk = null; throw e; }));

  // 로그인이 살아 있는지 확인하고 내 기록의 자리를 돌려줍니다.
  async function mine() {
    const { u, f, auth, db } = await load(); await auth.authStateReady();
    if (auth.currentUser?.uid !== user.uid) throw Object.assign(new Error('login'), { code: 'auth/again' });
    return { u, f, auth, ref: f.doc(db, 'saves', user.uid) };
  }
  async function fetchSave() {
    const { f, ref } = await mine(), d = (await f.getDoc(ref)).data();
    return d ? { rev: d.rev, device: d.device, state: JSON.parse(d.body) } : null;
  }
  const noteOf = e => (/auth\/(again|user-disabled|user-token-expired|user-not-found|invalid-user-token)/.test(e.code) ? 'login' : 'net');

  // 서버와 이 기기의 기록을 맞춥니다. 돌려주는 값: ok, newer(다른 기기가 이어서 함), choose(둘이 갈라져 고르기가 필요함)
  async function meet() {
    const far = await fetchSave(), my = sync(), here = store.get(key());
    if (!far) { if (here) setSync({ rev: 0, dirty: true }); return { is: 'ok' }; }
    if (far.rev === my.rev && here) return { is: 'ok' };
    if (here && my.dirty) {
      // 올리기는 끝났는데 답을 받지 못했던 경우: 내가 올린 것이므로 이어서 올립니다.
      if (far.device === device && far.rev === my.rev + 1) { setSync({ rev: far.rev }); return { is: 'ok' }; }
      return { is: 'choose', far };
    }
    return { is: 'newer', far };
  }
  const keep = far => { store.set(key(), far.state); setSync({ rev: far.rev, dirty: false }); };

  async function send() {
    const { f, ref } = await mine(), slot = key(), state = store.get(slot), rev = sync().rev + 1;
    if (!state) return;
    await f.setDoc(ref, { body: JSON.stringify(state), growth: state.growth, rev, device, at: f.serverTimestamp() });
    if (slot === key()) setSync({ rev, dirty: JSON.stringify(store.get(slot)) !== JSON.stringify(state) });
  }

  // 한 번에 하나씩만 서버와 이야기합니다.
  async function run(job) {
    while (busy) await busy;
    let done; busy = new Promise(r => { done = r; });
    try { const r = await job(); problem = ''; return r; } finally { busy = null; done(); }
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(push, ms); };
  async function push() {
    clearTimeout(timer); if (!user || held || !sync().dirty) return;
    try {
      const r = await run(async () => {
        try { await send(); return null; } catch (e) {
          // 다른 기기가 먼저 올렸으면 서버가 거절합니다. 두 기록을 견주어 봅니다.
          if (e.code !== 'permission-denied') throw e;
          const before = sync().rev, r = await meet(); if (r.is === 'ok' && sync().rev === before) throw e;
          return r;
        }
      });
      if (r) tell(r); if (!held && sync().dirty) later(PUSH_WAIT);
    } catch (e) { problem = noteOf(e); if (problem === 'net') later(RETRY_WAIT); }
  }
  // held: 화면이 settle로 답할 때까지 올리지 않고 기다립니다.
  const tell = r => { held = r.is !== 'ok'; if (held) api.on(r); };

  const api = {
    on() {}, key, get id() { return user?.id; }, get problem() { return problem; }, get waiting() { return !!user && sync().dirty; },
    // 게임이 기기에 저장한 뒤 부릅니다.
    changed() { if (!user) return; cleared = false; if (!sync().dirty) { setSync({ dirty: true }); } if (!held) later(PUSH_WAIT); },
    // 처음 열 때와 화면으로 돌아왔을 때 다른 기기의 기록이 있는지 봅니다.
    async check() { if (!user || held || cleared) return; try { tell(await run(meet)); if (sync().dirty) later(PUSH_WAIT); } catch (e) { problem = noteOf(e); if (sync().dirty) later(RETRY_WAIT); } },
    push,
    async login(id, pw) {
      const { u, auth } = await load(), name = id.trim().toLowerCase(), c = await u.signInWithEmailAndPassword(auth, name + ID_MAIL, pw);
      user = { uid: c.user.uid, id: name }; store.set(USER_KEY, user); held = false; problem = '';
      const r = await run(meet); held = r.is === 'choose'; if (r.is === 'newer') keep(r.far); return r;
    },
    // 처음부터 다시 할 때. 새 문명을 시작하면 서버의 기록도 바뀝니다.
    clear() { store.del(key()); cleared = !!user; if (user) setSync({ dirty: false }); },
    // use면 서버의 기록을, 아니면 이 기기의 기록을 이어 갑니다.
    settle(far, use) { held = false; if (use) keep(far); else { setSync({ rev: far.rev, dirty: true }); push(); } },
    // 올리지 못한 기록이 있으면 false. force면 기록을 기기에 남긴 채 나갑니다.
    async logout(force) {
      if (sync().dirty) await push();
      if (sync().dirty && !force) return false;
      if (!sync().dirty) { store.del(key()); store.del(key() + '.sync'); }
      clearTimeout(timer); held = false; user = null; store.del(USER_KEY);
      try { const { u, auth } = await load(); await u.signOut(auth); } catch { /* 다음 로그인 때 새 아이디로 바뀝니다 */ }
      return true;
    },
  };
  addEventListener('online', () => push());
  document.addEventListener('visibilitychange', () => (document.hidden ? push() : api.check()));
  return api;
})();
