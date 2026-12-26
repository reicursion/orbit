// Keeps the app itself on the device so it opens without internet. Your data is kept separately by Firestore.
const NAME = 'app-31', FILES = ['/', '/boot.js', '/bullets.js', '/logic.js', '/sort.js', '/insight.js', '/icons.js', '/pair.js', '/store.js', '/colors.js', '/link.js', '/calendar.js', '/meds.js', '/cards.js', '/mind.js', '/plans.js', '/fit.js', '/events.js', '/signs.js', '/meals.js', '/split.js', '/split-pdf.js', '/shared.js', '/food.js', '/review.js', '/health.js', '/study.js', '/tick.js', '/drag.js', '/tasks.js', '/school.js', '/plan-money.js', '/reset.js', '/backup.js', '/health-tab.js', '/habits.js', '/report.js', '/synced.js', '/ask.js', '/astro.js', '/tarot.js', '/profile.js', '/settings.js', '/catch.js', '/find.js', '/app.js', '/manifest.json', '/icon-192.png', '/lib/preact.js', '/lib/firebase-app-compat.js', '/lib/firebase-auth-compat.js', '/lib/firebase-firestore-compat.js', '/lib/astronomy.js', '/lib/cities.json', '/lib/mono.woff2', '/lib/mono-ext.woff2', '/lib/split-regular.ttf', '/lib/split-bold.ttf'], SETUP = ['/__/firebase/init.json', '/config.json']; // an address has at least one of these
addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES).then(() => Promise.all(SETUP.map((u) => c.add(u).catch(() => {}))))).then(() => skipWaiting())); });
addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())); });
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), key = e.request.mode === 'navigate' ? '/' : u.pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || ![...FILES, ...SETUP].includes(key)) return;
  e.respondWith(answer(key));
});
// Newest version first; the saved copy only when offline or slow. It always answers with something readable.
async function answer(key) {
  const c = await caches.open(NAME).catch(() => null), old = await c?.match(key).catch(() => null);
  const net = fetch(key, { cache: 'no-cache' }).then((r) => { if (r.ok) { c?.put(key, r.clone()).catch(() => {}); return r; } return old || r; });
  const late = old && new Promise((r) => setTimeout(() => r(old), 4000));
  try { return await (late ? Promise.race([net, late]) : net); } catch {
    return old || new Response('<!DOCTYPE html><meta name="viewport" content="width=device-width"><p style="font:16px monospace;padding:40px 20px">You seem to be offline. Connect to the internet, then close and reopen the app.', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
