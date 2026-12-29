// Sign-in, saving and syncing with Firebase. The screens only use what is on Store.
// Each person's data sits under users/<their id>, and firestore.rules lets nobody else in.
(function () {
  const COLS = { days: 'd', spends: 't', foods: 't', notes: 't', bills: 't', meds: 't', sessions: 't', plans: 't', studies: 't', subjects: 't', tasks: 't', flows: 't', answers: 't', events: 't', meals: 't', tries: 't', prefs: 't' }; // collection: its sort field
  const PAGE = 500; // newest items kept live; older ones are fetched only when you look back that far
  let auth, db, base, cfg = null, changed = () => {}, stops = [], kept = false;
  const live = {}, older = {}, asked = {}, failed = [];
  let pending = 0;
  const unsent = new Set(); // changes made here that the server hasn't confirmed yet, oldest first
  const Store = { state: 'opening', stage: 'start', slow: false, error: null, data: {}, email: '', start, put, remove, retry, need, config: () => cfg, exists: async (col, id) => (await base.collection(col).doc(id).get({ source: 'server' })).exists, whole: (col) => live[col].size < PAGE || older[col].size > 0, fresh, all, swap, signIn, signUp, forgot, signOut, follow, busy: () => pending > 0, kept: () => kept };
  window.Store = Store;
  const reset = () => { for (const c in COLS) { live[c] = new Map(); older[c] = new Map(); asked[c] = false; Store.data[c] = new Map(); } };
  reset();
  const touch = (c) => { Store.data[c] = new Map([...older[c], ...live[c]]); changed(); };

  // Firestore shows a write at once, keeps it on this device, and sends it when there is internet.
  function put(col, id, patch) {
    if (older[col].has(id)) older[col].set(id, { ...older[col].get(id), ...patch });
    else live[col].set(id, { ...live[col].get(id), ...patch }); // shown at once, so two quick entries can't miss each other
    write(col, () => base.collection(col).doc(id).set(patch, { merge: true }), { col, id, patch });
  }
  function remove(col, id) { older[col].delete(id); live[col].delete(id); write(col, () => base.collection(col).doc(id).delete(), { col, id }); }
  function write(col, go, change) {
    pending++; if (change) unsent.add(change);
    go().then(() => { pending--; unsent.delete(change); if (!failed.length) Store.error = null; changed(); }, (e) => {
      pending--; unsent.delete(change); failed.push([col, go]); Store.error = e?.code === 'resource-exhausted' ? 'full' : 'unsaved'; changed();
    });
    touch(col);
  }
  const relay = (col) => unsent.forEach((u) => { if (u.col !== col || older[col].has(u.id)) return; if (u.patch) live[col].set(u.id, { ...live[col].get(u.id), ...u.patch }); else live[col].delete(u.id); });
  function retry() { const again = failed.splice(0); Store.error = null; again.forEach(([c, go]) => write(c, go)); }

  async function pages(col, last, from) {
    const key = COLS[col], out = new Map();
    for (;;) {
      let q = base.collection(col).orderBy(key, 'desc');
      if (last !== undefined) q = q.where(key, '<=', last);
      const s = await q.limit(PAGE).get(from), fresh = s.docs.filter((d) => !out.has(d.id));
      fresh.forEach((d) => out.set(d.id, d.data()));
      if (s.size < PAGE || !fresh.length) return out;
      last = s.docs[s.size - 1].data()[key];
    }
  }
  function need(col) { // called when you look back past the newest items
    if (asked[col] || live[col].size < PAGE) return;
    asked[col] = true;
    const last = [...live[col].values()].map((d) => d[COLS[col]]).sort((a, b) => a < b ? -1 : 1)[0], mine = base;
    pages(col, last).then((m) => { if (base === mine) { older[col] = m; touch(col); } }, () => { asked[col] = false; });
  }
  async function fresh(col, id) { // one entry as the server has it now
    const mine = base, s = await base.collection(col).doc(id).get({ source: 'server' });
    if (base !== mine) throw 0;
    if (s.exists) { (older[col].has(id) ? older : live)[col].set(id, s.data()); relay(col); touch(col); }
  }
  async function all() { // everything, straight from the server, for "Save a copy"
    const out = {};
    for (const c in COLS) out[c] = [...await pages(c, undefined, { source: 'server' })].map(([id, d]) => ({ id, ...d }));
    return out;
  }

  // Writes many entries straight to the server, for bringing back a copy. doc null means remove it.
  async function swap(list) {
    for (let n = 0; n < list.length; n += 400) {
      const b = db.batch();
      list.slice(n, n + 400).forEach(({ col, id, doc }) => { const at = base.collection(col).doc(id); doc ? b.set(at, doc) : b.delete(at); });
      await b.commit();
    }
  }

  const CORE = ['days', 'meds', 'plans', 'prefs', 'foods', 'spends', 'notes']; // needed to show Today right away; the rest stream in behind
  function open(user) {
    stops.forEach((f) => f()); stops = []; reset(); unsent.clear();
    Store.email = user.email; Store.state = 'opening';
    base = db.collection('users').doc(user.uid);
    Pair.use(db, user.uid, changed);
    const waiting = new Set(CORE), slow = setTimeout(() => { Store.slow = true; changed(); }, 10000);
    for (const col in COLS) stops.push(base.collection(col).orderBy(COLS[col], 'desc').limit(PAGE).onSnapshot((s) => {
      // Something that left the newest page was either pushed out by newer items (keep it) or deleted (drop it).
      const end = s.size === PAGE ? s.docs[PAGE - 1].data()[COLS[col]] : null;
      s.docChanges().forEach((c) => {
        if (c.type !== 'removed') return;
        if (end !== null && c.doc.data()[COLS[col]] <= end) older[col].set(c.doc.id, c.doc.data()); else older[col].delete(c.doc.id);
      });
      live[col] = new Map(s.docs.map((x) => [x.id, x.data()]));
      // This copy can be a moment older than your last tap, so what isn't confirmed yet goes back on top.
      relay(col);
      waiting.delete(col);
      if (!waiting.size && Store.state === 'opening') { clearTimeout(slow); Store.slow = false; Store.state = 'ready'; }
      touch(col);
    }, (e) => { clearTimeout(slow); Store.lostReason = e?.code || e?.message || ''; if (auth.currentUser) Store.state = 'lost'; changed(); }));
    changed();
  }

  // Comet's decks, only read and only while something shows them. They aren't Orbit's, so they stay out of its copies.
  function follow(col, got) {
    if (!base) return () => {}; const mine = base;
    return mine.collection(col).onSnapshot((s) => { if (base === mine) got(s.docs.map((d) => ({ ...d.data(), id: d.id }))); }, () => {});
  }

  function flag(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { return null; } }
  async function start(onChange) {
    changed = onChange;
    try {
      Store.stage = 'setup file';
      // A second address may not have Firebase's own setup file, so setup.sh leaves a copy beside the app.
      let r = await fetch('/__/firebase/init.json').catch(() => null);
      if (!r?.ok || !/json/.test(r.headers.get('content-type') || '')) r = await fetch('/config.json');
      if (!r.ok) throw 0;
      const { authDomain, ...setup } = await r.json(), app = firebase.initializeApp(setup), local = location.hostname === 'localhost';
      cfg = setup;
      if (!local && typeof AI_RECAPTCHA !== 'undefined' && AI_RECAPTCHA && firebase.appCheck) {
        try { firebase.appCheck().activate(AI_RECAPTCHA, true); } catch {}
      }
      auth = app.auth(); db = app.firestore();
      // On iPhones Firebase otherwise waits for Google's pop-up sign-in file on every start. Orbit only uses email and password.
      auth._delegate._popupRedirectResolver = null;
      if (local) { auth.useEmulator('http://localhost:9099', { disableWarnings: true }); db.useEmulator('localhost', 8080); }
      // iPhone storage can occasionally freeze. If it does, open once without the offline copy instead of waiting forever.
      Store.stage = 'device storage';
      const plain = flag('plain'); flag('plain', null);
      if (!plain) {
        const got = await Promise.race([db.enablePersistence({ synchronizeTabs: true }).then(() => 'yes', () => 'no'), new Promise((r) => setTimeout(() => r('stuck'), 7000))]);
        if (got === 'stuck') { flag('plain', '1'); return location.reload(); }
        kept = got === 'yes';
      }
      Store.stage = 'sign-in';
      auth.onAuthStateChanged((u) => { Store.stage = 'entries'; if (u) open(u); else { stops.forEach((f) => f()); stops = []; base = null; reset(); Pair.use(); Store.state = 'signedout'; changed(); } });
    } catch { Store.state = 'offline'; changed(); }
  }
  function signIn(email, pass) { return auth.signInWithEmailAndPassword(email, pass); }
  function signUp(email, pass) { return auth.createUserWithEmailAndPassword(email, pass); }
  function forgot(email) { return auth.sendPasswordResetEmail(email); }
  // Signing out also clears the copy kept on this device, so it waits until everything is synced.
  async function signOut(before) {
    if (pending) return false;
    before?.();
    stops.forEach((f) => f()); stops = []; Pair.use();
    await auth.signOut(); await db.terminate(); await db.clearPersistence().catch(() => {});
    location.reload(); return true;
  }
})();
