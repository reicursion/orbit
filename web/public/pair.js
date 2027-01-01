// Shared splits: two Orbit accounts linked once with a code. Each side publishes a copy of its own split purchases, and the other can only look at it.
// Only those copies are shared. firestore.rules keeps everything else, and every change, to the owner.
(function () {
  const P = window.Pair = { state: 'off', code: '', until: 0, blocked: false, items: new Map(), use, see: follow, again, make, join, unlink, push };
  let db, me, changed = () => {}, inner = [], mine = null, other = '', busy = false, hold = false; // hold: a new code is still on its way to the server, so listening to it waits
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', tidy = (t) => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const end = (list) => list.splice(0).forEach((f) => f()), share = (id) => db.collection('shares').doc(id), codeAt = (c) => db.collection('codes').doc(c), link = () => db.doc(`users/${me}/prefs/pair`), save = (code, partner = null) => ({ code, with: partner, t: Date.now() });
  const say = (p) => { Object.assign(P, p); changed(); }, denied = (e) => e?.code === 'permission-denied';
  // Called when someone signs in, and with nothing when they sign out.
  function use(at, uid, onChange) {
    end(inner); db = at; me = uid; other = ''; mine = null; if (onChange) changed = onChange; Object.assign(P, { state: 'off', code: '', until: 0, items: new Map() });
  }
  // A listener can say something is gone a moment before the server's newest answer, so ending a link asks the server itself first.
  const sure = (at) => at.get({ source: 'server' }).then((s) => s.exists ? s.data() : null, () => undefined);
  // code: the one saved with your own entries, or nothing. The screens call this whenever they redraw.
  function follow(code) {
    if (code === P.code || hold) return;
    end(inner); other = ''; mine = null; say({ state: code ? 'opening' : P.blocked ? 'rules' : 'off', code, until: 0, items: new Map() }); if (!code) return;
    inner.push(codeAt(code).onSnapshot({ includeMetadataChanges: true }, (s) => {
      if (!s.exists) { if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) sure(codeAt(code)).then((v) => { if (v === null && P.code === code) gone(); }); return; }
      const v = s.data(), who = v.by === me ? v.used : v.by;
      if (!who) return say({ state: 'waiting', until: v.until }); if (who === other || s.metadata.hasPendingWrites) return;
      other = who; say({ state: 'on', blocked: false });
      if (Store.data.prefs.get('pair')?.with !== who) link().set(save(code, who), { merge: true }).catch(() => {});
      const look = (tries) => inner.push(share(who).collection('items').onSnapshot((l) => say({ items: new Map(l.docs.map((d) => [d.id, d.data()])) }), () => { say({ items: new Map() }); if (tries) setTimeout(() => { if (P.code === code && P.state === 'on') look(tries - 1); }, 3000); }));
      look(5);
      inner.push(share(me).collection('items').onSnapshot((l) => { mine = new Map(l.docs.map((d) => [d.id, d.data()])); changed(); }, () => {}));
    }, (e) => say(denied(e) ? { state: 'rules', blocked: true } : { state: 'off' })));
  }
  function again() { end(inner); say({ state: 'off', code: '', blocked: false }); }
  const fail = (e) => { if (denied(e)) say({ state: 'rules', blocked: true }); throw e; };
  async function make() {
    const code = [...crypto.getRandomValues(new Uint32Array(12))].map((n) => LETTERS[n % LETTERS.length]).join(''), old = P.code, b = db.batch();
    b.set(codeAt(code), { by: me, used: null, until: Date.now() + 864e5 }); b.set(link(), save(code)); if (old && P.state === 'waiting') b.delete(codeAt(old));
    hold = true; try { await b.commit(); } catch (e) { fail(e); } finally { hold = false; changed(); }
  }
  // Answers with what went wrong, or nothing when it worked.
  async function join(text) {
    const code = tidy(text); if (code.length !== 12) return 'A code has 12 letters and numbers.';
    let s; try { s = await codeAt(code).get({ source: 'server' }); } catch (e) { if (denied(e)) return P.blocked ? 'One step is left in Firebase first.' : 'That code was already used.'; return "Couldn't check the code. Check your internet."; }
    const v = s.data(); if (!v) return "That code doesn't exist. Check each letter."; if (v.by === me) return 'This is your own code. It goes into the other Orbit.'; if (v.used) return 'That code was already used.'; if (v.until < Date.now()) return 'That code has expired. Ask for a new one.';
    const b = db.batch(); b.update(codeAt(code), { used: me }); b.set(link(), save(code, v.by)); if (P.state === 'waiting') b.delete(codeAt(P.code));
    hold = true; try { await b.commit(); } catch { return "That didn't work. Ask for a new code."; } finally { hold = false; changed(); } return '';
  }
  // Takes back every copy, so the other side sees nothing more. The purchases themselves stay.
  async function clear() {
    const l = await share(me).collection('items').get(); for (let n = 0; n < l.docs.length; n += 400) { const b = db.batch(); l.docs.slice(n, n + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
  }
  async function unlink() { const { code } = P; await link().set(save(null)); if (code) await codeAt(code).delete().catch(() => {}); await clear(); }
  async function gone() { if (busy) return; busy = true; try { await link().set(save(null)); await clear(); } catch { /* the next start tries again */ } busy = false; }
  // want: every split purchase that should be out there. Writes only what is different.
  const flat = (v) => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x);
  function push(want, whole, still) {
    if (P.state !== 'on' || !mine || busy) return;
    const at = share(me).collection('items'), put = [...want].filter(([id, v]) => flat(v) !== flat(mine.get(id))), drop = whole ? [...mine.keys()].filter((id) => !want.has(id)) : [];
    if (!put.length && !drop.length) return; busy = true;
    (async () => {
      for (let n = 0; n < put.length; n += 400) { const b = db.batch(); put.slice(n, n + 400).forEach(([id, v]) => { mine.set(id, v); b.set(at.doc(id), v); }); await b.commit(); }
      for (const id of drop) if (!await still(id)) { mine?.delete(id); await at.doc(id).delete(); } // asks the server first, in case this device is behind
    })().catch(() => {}).then(() => { busy = false; });
  }
})();
