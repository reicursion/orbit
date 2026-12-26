// Talks to the helper in the person's own Google account. Changes wait here until the helper confirms them.
(function () {
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* still works, but isn't kept */ } };
  const DAY = 864e5, EMPTY = { url: '', at: 0, cals: [], events: [], deadlines: [], statuses: [], notion: 'off' };
  let conf = null, data = read('link-data') || { ...EMPTY }, queue = read('link-queue') || [], changed = () => {}, busy = false, again = null, timer, asked = {}, rev = 0;
  const flying = new Set(), after = new Map(); // changes on their way, and what was done since to an event that isn't in Google yet
  const Link = { error: null, lost: [], start(f) { changed = f; }, use, sync, soon, add, change, undoAdd, view, ask: (body, wait) => conf ? call(conf, body, wait) : Promise.reject('off'), on: () => !!conf, busy: () => busy, waiting: () => queue.length, clear, test, GOOD: /^https:\/\/script\.google\.com\/(?:a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/ };
  window.Link = Link;
  const key = (x) => x.cal + '|' + x.id + '|' + x.s;
  const save = () => {
    const from = Date.now() - 14 * DAY, to = Date.now() + 60 * DAY;
    write('link-data', { ...data, events: data.events.filter((x) => x.e > from && x.s < to) }); write('link-queue', queue.length ? queue : null);
  };

  // The days near today, and any further ones that a waiting change touches.
  const near = () => { const t = queue.flatMap((q) => [q.s0, q.s, q.e]).filter(Boolean); return [Math.min(Date.now() - 7 * DAY, ...t.map((x) => x - DAY)), Math.max(Date.now() + 35 * DAY, ...t.map((x) => x + DAY))]; };
  function use(c) { // called on every draw with what is saved for this person
    if (c?.url === null && (data.url || queue.length)) clear(); // disconnected, here or on another device
    if (c?.url === conf?.url && c?.key === conf?.key) return;
    conf = c?.url && c?.key ? { url: c.url, key: c.key } : null; asked = {};
    if (conf && data.url !== conf.url) { data = { ...EMPTY, url: conf.url }; queue = []; save(); }
    if (conf) setTimeout(() => sync(), 0);
  }
  function clear() { data = { ...EMPTY }; queue = []; conf = null; asked = {}; Link.error = null; write('link-data', null); write('link-queue', null); }

  async function call(c, body, wait = 60000) {
    let r, out;
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), wait);
    // A plain-text body and no cookies: the browser then needs no extra permission, and it doesn't matter who is signed in.
    try { r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ key: c.key, ...body }), credentials: 'omit', signal: stop.signal }); out = await r.text(); } catch { throw navigator.onLine ? 'reach' : 'offline'; } finally { clearTimeout(late); }
    try { out = JSON.parse(out); } catch { throw 'answer'; }
    if (out.error) throw out.error === 'failed' ? out.why || 'failed' : out.error;
    return out;
  }
  async function test(c) { const [from, to] = near(); return call(c, { from, to }); }

  // Sends waiting changes, then takes a fresh copy of the dates asked for.
  async function sync(from, to, fresh = true) {
    if (!conf) return;
    if (from === undefined) [from, to] = near();
    const span = Math.floor(from / DAY) + '-' + Math.floor(to / DAY);
    if (!fresh && Date.now() - (asked[span] || 0) < 300000) return;
    if (busy) { again = [from, to]; return; }
    if (!navigator.onLine) { Link.error = queue.length ? 'offline' : null; return; }
    busy = true; asked[span] = Date.now(); changed();
    const c = conf, sent = queue.map((q) => ({ ...q })); sent.forEach((q) => flying.add(q.o));
    try {
      const out = await call(c, { from, to, ops: sent, have: data.health?.sleep !== undefined ? data.health.at : 0 });
      if (c !== conf) return;
      const settled = new Set();
      sent.forEach((op) => { const r = out.results?.[op.o]; if (!r) return; settled.add(op.o); if (!r.ok) Link.lost.push({ n: op.title, why: r.why }); });
      queue = queue.filter((op) => !settled.has(op.o));
      data = { ...data, url: c.url, at: Date.now(), cals: out.cals, events: [...data.events.filter((x) => x.e <= from || x.s >= to), ...out.events], notion: out.notion || '', v: out.v || 1, health: out.health?.same ? data.health : out.health || null, tried: out.tried || null, hkey: out.hkey || '', kept: !!out.kept };
      if (out.deadlines) { data.deadlines = out.deadlines; data.done = out.done || []; data.statuses = out.statuses; }
      if (out.subjects) data.subjects = out.subjects; data.nosubs = out.nosubs || '';
      sent.forEach((op) => settle(op, out.results?.[op.o])); Link.error = null; save();
    } catch (e) { asked[span] = 0; if (c === conf) Link.error = String(e); } finally {
      busy = false; sent.forEach((q) => flying.delete(q.o)); rev++;
      const next = again; again = null; changed();
      if (next) sync(...next);
    }
  }
  function soon() { clearTimeout(timer); timer = setTimeout(() => sync(), 700); }
  function add(op) { const o = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); queue.push({ o, ...op }); rev++; save(); changed(); soon(); return o; }
  // Once a new event is in Google, what you did to it in the meantime follows.
  const made = (op) => data.events.find((x) => x.cal === op.cal && !x.all && x.n === op.n && x.s === op.s && x.e === op.e);
  function settle(op, r) {
    const p = after.get(op.o); if (!p || !r) return; after.delete(op.o); const x = r.ok && made(op); if (!x) return;
    queue.push({ o: op.o + 'b', cal: x.cal, id: x.id, s0: x.s, title: op.n, ...(p.del ? { op: 'del' } : { op: 'edit', all: false, s: p.s, e: p.e }) }); soon();
  }
  // New times for an event, also for one that is still on its way to Google.
  function change(x, s, e) {
    if (!x.id.startsWith('new-')) return add({ op: 'edit', cal: x.cal, id: x.id, s0: x.s, title: x.n, all: false, s, e });
    const o = x.id.slice(4), op = queue.find((q) => q.o === o); if (op && flying.has(o)) after.set(o, { s, e }); else if (op) Object.assign(op, { s, e }); else { const y = made(x); if (y) return change(y, s, e); }
    rev++; save(); changed(); soon();
  }
  function undoAdd(o, was) {
    if (queue.some((q) => q.o === o)) { if (flying.has(o)) after.set(o, { del: true }); else queue = queue.filter((q) => q.o !== o); rev++; save(); changed(); return; }
    const x = made(was); if (x) add({ op: 'del', cal: x.cal, id: x.id, s0: x.s, title: x.n });
  }

  // What to show: the last copy from Google and Notion, with your waiting changes laid over it.
  let last = {};
  function view() {
    const stamp = rev + queue.map((q) => q.o).join();
    if (last.data === data && last.stamp === stamp) return last.out;
    let events = [...data.events], all = [...data.deadlines, ...(data.done || [])].map((d) => ({ ...d }));
    for (const op of queue) {
      if (op.op === 'status') { const d = all.find((x) => x.id === op.id); if (d) { d.st = op.name; all = [d, ...all.filter((x) => x !== d)]; } continue; }
      if (op.op === 'add') { const p = after.get(op.o); if (!p?.del) events.push({ id: 'new-' + op.o, cal: op.cal, n: op.n, s: p?.s ?? op.s, e: p?.e ?? op.e, all: op.all, sd: op.sd, ed: op.ed, loc: op.loc, wait: true }); continue; }
      const at = events.findIndex((x) => key(x) === op.cal + '|' + op.id + '|' + op.s0);
      if (at < 0) continue;
      if (op.op === 'del') events.splice(at, 1);
      else { const x = { ...events[at] }; ['n', 'loc'].forEach((k) => { if (op[k] !== undefined) x[k] = op[k]; }); if (op.all !== undefined) Object.assign(x, { all: op.all, s: op.s, e: op.e, sd: op.sd, ed: op.ed }); events[at] = x; }
    }
    const out = { at: data.at, cals: data.cals, events, deadlines: all.filter((d) => d.st !== 'Submitted' && d.st !== 'Closed'), done: all.filter((d) => d.st === 'Submitted').slice(0, 3), statuses: data.statuses, notion: data.notion, v: data.v, health: data.health, tried: data.tried, hkey: data.hkey, kept: data.kept, subjects: data.subjects || [], nosubs: data.nosubs || '' };
    last = { data, stamp, out };
    return out;
  }
  addEventListener('online', () => sync());
  addEventListener('visibilitychange', () => { if (!document.hidden) sync(undefined, undefined, false); });
  setInterval(() => { if (!document.hidden) sync(); }, 300000);
})();
