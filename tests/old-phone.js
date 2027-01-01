// Shows Orbit with sample entries and no account, to try it on a practice iPhone with an old iOS. Each page that opens reports what went wrong.
// node tests/old-phone.js 5055, then open http://localhost:5055/?screen=…
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../web/public');
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain' };
// Runs in the page, before the app's own files: a store in memory, and a note of everything that goes wrong.
const STORE = `(${function () {
  const LISTS = ['days', 'spends', 'foods', 'notes', 'bills', 'meds', 'sessions', 'plans', 'studies', 'subjects', 'tasks', 'flows', 'answers', 'events', 'meals', 'tries', 'later', 'prefs'];
  let changed = () => {};
  const S = window.Store = { state: 'ready', stage: '', slow: false, error: null, data: {}, email: 'you@example.com', start(f) { changed = f; f(); }, put(c, i, p) { const m = new Map(S.data[c]); m.set(i, { ...m.get(i), ...p }); S.data[c] = m; changed(); }, remove(c, i) { const m = new Map(S.data[c]); m.delete(i); S.data[c] = m; changed(); }, retry() {}, need() {}, follow: () => () => {}, whole: () => true, fresh: async () => {}, all: async () => ({}), busy: () => false, kept: () => true, exists: async () => true };
  LISTS.forEach((c) => { S.data[c] = new Map(); });
  window.practice = (shown) => {
    const now = Date.now();
    S.put('prefs', 'reset', { w: resetWeek().from, step: 0, off: true, t: now });
    for (let i = 0; i < 14; i++) putDay(L.addDays(today(), -i), { sleep: 7 + i % 3 / 2, slk: 'Recorded', hi: i % 4, lo: i % 3 - 1, en: 3, fa: 2, ir: 1, ax: 1, meds: 'Taken', vit: 'Taken' });
    [['Milk tea', 120, 'Food'], ['Notebook', 180, 'School'], ['Plant pot', 240, 'Shopping']].forEach(([n, a, cat], k) => S.put('spends', 's' + k, { n, a, cat, p: 'GCash', k: 'Planned', d: today(), c: today(), t: now - k }));
    S.put('foods', 'f1', { n: 'Garlic rice and egg', kc: 420, m: 'm1', d: today(), t: now }); S.put('plans', 'p1', { n: 'Water the plants', d: today(), o: now, t: now, done: null });
    S.put('tasks', 't1', { n: 'Flash cards', ...firstCol(), pr: 2, t: now }); go(shown === 'start' ? 'today' : shown);
  };
}})()`;
const WATCH = `(${function () {
  const bad = []; addEventListener('error', (e) => bad.push(e.message ? e.message + ' ' + e.filename + ':' + e.lineno : 'Could not load ' + e.target.src), true); addEventListener('unhandledrejection', (e) => bad.push('Promise: ' + (e.reason?.message || e.reason)));
  addEventListener('load', () => setTimeout(() => {
    const shown = new URLSearchParams(location.search).get('screen') || 'start';
    try { window.practice(shown); } catch (e) { bad.push(String(e)); }
    setTimeout(() => {
      const left = [document.querySelector('style').textContent, ...[...document.querySelectorAll('[style],[fill]')].map((e) => e.style.cssText + ' ' + e.getAttribute('fill'))].some((s) => /light-dark|color-mix/.test(s)), main = document.getElementById('main');
      const wide = [...document.querySelectorAll('main,header,nav')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.tagName);
      fetch('/report', { method: 'POST', body: JSON.stringify({ shown, ios: (navigator.userAgent.match(/Version\/[\d.]+/) || [''])[0], screen: screen.width + 'x' + screen.height, old: !!window.Old, left, wide, text: (main?.innerText || '').length, bar: getComputedStyle(document.querySelector('nav button, nav a') || document.body).color, bad }) });
    }, 1500);
  }, 1500));
}})()`;
http.createServer((q, r) => {
  const u = q.url.split('?')[0], send = (type, body) => r.writeHead(200, { 'Content-Type': TYPE[type], 'Cache-Control': 'no-store' }).end(body);
  if (u === '/report') { let s = ''; q.on('data', (x) => { s += x; }); q.on('end', () => { console.log(s); r.end(); }); return; }
  if (u === '/store.js') return send('js', STORE); if (u === '/watch.js') return send('js', WATCH); if (u === '/sw.js') return r.writeHead(404).end();
  const f = path.join(root, u === '/' ? 'index.html' : u); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
  const body = fs.readFileSync(f); send(path.extname(f).slice(1), u === '/' ? String(body).replace('<script src="/boot.js">', '<script src="/watch.js"></script><script src="/boot.js">') : body);
}).listen(+process.argv[2] || 5055);
