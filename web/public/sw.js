// Keeps the app itself on the device, so it opens at once and without internet. Your data is kept separately by Firestore.
// Every change needs a new NAME: that is how a device learns that there is something new.
const NAME = 'app-66', FILES = ['/', '/boot.js', '/old.js', '/small.css', '/markdown.js', '/bullets.js', '/logic.js', '/sort.js', '/insight.js', '/icons.js', '/pair.js', '/store.js', '/colors.js', '/link.js', '/calendar.js', '/meds.js', '/cards.js', '/mind.js', '/plans.js', '/fit.js', '/events.js', '/signs.js', '/meals.js', '/split.js', '/split-pdf.js', '/shared.js', '/food.js', '/review.js', '/health.js', '/study.js', '/decks.js', '/tick.js', '/drag.js', '/tasks.js', '/school.js', '/plan-money.js', '/later.js', '/reset.js', '/backup.js', '/health-tab.js', '/habits.js', '/period.js', '/countdown.js', '/park.js', '/lists.js', '/dates.js', '/recap.js', '/features.js', '/calm.js', '/leave.js', '/appoint.js', '/report.js', '/ai.js', '/synced.js', '/ask.js', '/astro.js', '/tarot.js', '/profile.js', '/settings.js', '/catch.js', '/find.js', '/app.js', '/sounds.js', '/manifest.json', '/icon-192.png', '/lib/preact.js', '/lib/firebase-app-compat.js', '/lib/firebase-auth-compat.js', '/lib/firebase-firestore-compat.js', '/lib/firebase-app.js', '/lib/firebase-app-check.js', '/lib/firebase-ai.js', '/lib/astronomy.js', '/lib/cities.json', '/lib/mono.woff2', '/lib/mono-ext.woff2', '/lib/split-regular.ttf', '/lib/split-bold.ttf'], SETUP = ['/__/firebase/init.json', '/config.json']; // an address has at least one of these
// The whole set comes from the server together, so old and new files never mix.
addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' }))).then(() => Promise.all(SETUP.map((u) => c.add(u).catch(() => {})))))); });
addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())); });
// A newer version waits until the open page says it is a good moment (app.js).
addEventListener('message', (e) => { if (e.data === 'go') skipWaiting(); else if (e.data === 'version') e.ports[0]?.postMessage(NAME); }); // Settings shows the number
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), key = e.request.mode === 'navigate' ? '/' : u.pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || ![...FILES, ...SETUP].includes(key)) return;
  e.respondWith(answer(key));
});
// The saved copy first. It always answers with something readable.
async function answer(key) {
  const old = await caches.open(NAME).then((c) => c.match(key)).catch(() => null); if (old) return old;
  try { return await fetch(key, { cache: 'no-cache' }); } catch {
    return new Response('<!DOCTYPE html><meta name="viewport" content="width=device-width"><p style="font:16px monospace;padding:40px 20px">You seem to be offline. Connect to the internet, then close and reopen the app.', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
