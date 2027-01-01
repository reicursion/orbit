// Runs before anything else: this device's look, and a visible message if the app can't open.
(function () {
  const KEY = 'look', iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let look = {};
  try { look = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage can be blocked; defaults still work */ }
  // A phone's Home Screen app starts at 90%. Everything else starts at 100%.
  const start = installed && Math.min(screen.width, screen.height) < 600 ? 90 : 100;
  const works = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
  function apply() {
    const root = document.documentElement, dark = Look.theme === 'dark' || (Look.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    if (Look.theme === 'auto') delete root.dataset.theme; else root.dataset.theme = Look.theme;
    root.style.zoom = Look.size / 100;
    document.querySelector('meta[name=theme-color]').content = dark ? '#191919' : '#ffffff';
    window.Old?.paint(dark); // older iOS, see old.js
  }
  const Look = window.Look = {
    theme: ['light', 'dark'].includes(look.theme) ? look.theme : 'auto',
    zone: typeof look.zone === 'string' && works(look.zone) ? look.zone : 'auto',
    size: look.size >= 70 && look.size <= 130 ? look.size : start,
    clock: look.clock === '12' ? '12' : '24',
    set(p) { Object.assign(Look, p); try { localStorage.setItem(KEY, JSON.stringify({ theme: Look.theme, size: Look.size, zone: Look.zone, clock: Look.clock })); } catch { /* not kept */ } apply(); },
  };
  apply();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  // Stops iPhone and iPad from zooming in whenever a text box is tapped.
  if (iOS) document.querySelector('meta[name=viewport]').content += ',maximum-scale=1';

  const open = () => ['ready', 'signedout', 'offline', 'lost'].includes(window.Store?.state);
  const problems = [];
  function note(text) { if (open()) return; problems.push(text); if (problems.length < 6) show(); }
  // Only Orbit's own files count. It opens fine without anything from another address.
  const own = (n) => n?.tagName === 'SCRIPT' && n.src.startsWith(location.origin + '/');
  addEventListener('error', (e) => (e.message || own(e.target)) && note(e.message ? e.message + ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : 'Could not load ' + e.target.src.split('/').pop()), true);
  addEventListener('unhandledrejection', (e) => note(String(e.reason?.message || e.reason)));
  setTimeout(() => { if (!open()) { problems.push('Waited 15 seconds, stage: ' + (window.Store ? Store.stage : 'files')); show(); } }, 15000);

  function show() {
    let box = document.getElementById('trouble');
    if (!box) {
      box = document.createElement('div'); box.id = 'trouble'; box.setAttribute('role', 'alert');
      const say = (tag, text) => { const n = document.createElement(tag); n.textContent = text; box.append(n); return n; };
      say('b', "Orbit didn't open properly"); say('p', "Your entries are safe. Try Repair. If it happens again, send Claude a screenshot of this.");
      say('small', ''); const go = say('button', 'Repair and reopen'); go.className = 'main'; go.onclick = repair;
      document.body.append(box);
    }
    box.querySelector('small').textContent = problems.join(' | ') + ' | ' + (installed ? 'Home Screen' : 'browser') + ', ' + innerWidth + 'x' + innerHeight + ', ' + (navigator.userAgent.match(/Version\/[\d.]+/) || [''])[0];
  }
  window.hideTrouble = () => document.getElementById('trouble')?.remove();
  // Clears the saved copy of the app's files, never your entries.
  async function repair() {
    try { sessionStorage.setItem('plain', '1'); } catch { /* fine */ }
    const wait = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 3000))]);
    try { await wait((async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); })()); } catch { /* reopen anyway */ }
    location.reload();
  }
})();
