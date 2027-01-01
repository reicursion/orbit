// Decks from Comet, the flashcard app that shares this account. Orbit only reads them. Comet times the studying and saves it to Study itself.
const COMET = 'https://hello-comet.web.app/', DK = { list: null, stop: null, who: '' };
// How many cards a deck has, how many of them are due again, and how many you haven't studied yet.
function deckCount(deck, day, dayOf) {
  const l = Object.values(deck.cards || {}).filter(Boolean);
  return { n: l.length, due: l.filter((c) => c.r > 0 && dayOf(c.due) <= day).length, fresh: l.filter((c) => !(c.r > 0)).length };
}
if (typeof module !== 'undefined') module.exports = { deckCount };
const deckNamed = (id) => (id && DK.list?.find((d) => d.id === id)?.n) || 'Comet flashcards';
function watchDecks() {
  if (Store.state !== 'ready' || !Store.email) { DK.stop?.(); DK.stop = null; DK.who = ''; DK.list = null; return; }
  if (DK.who === Store.email && DK.stop) return;
  DK.stop?.(); DK.who = Store.email;
  DK.stop = Store.follow('cometDecks', (list) => { DK.list = list.filter((d) => !d.arch).sort((a, b) => (a.o || 0) - (b.o || 0)); draw(); });
}
function cometDue() {
  if (!DK.list?.length) return { due: 0, decks: 0 };
  const t = today(), dayOf = (ms) => L.appDay(ms, rollover());
  let due = 0, decks = 0;
  DK.list.forEach((d) => { const n = deckCount(d, t, dayOf).due; if (n > 0) { due += n; decks++; } });
  return { due, decks };
}
function Decks() {
  useEffect(() => { watchDecks(); }, []);
  const sub = pickedSub(); if (!sub || !DK.list?.length) return null;
  const mine = DK.list.filter((d) => d.sub === sub), say = (d) => { const c = deckCount(d, today(), (t) => L.appDay(t, rollover())); return [some(c.n, 'card'), c.due && `${c.due} ready to review`, c.fresh && `${c.fresh} new`].filter(Boolean).join(', '); };
  return html`<div id="decks"><${Name} i="cards">Comet decks<//><small class="under">${subName(sub)}</small>
    ${mine.map((d) => html`<a class="item" key=${d.id} href=${COMET + '#go/' + encodeURIComponent(d.id)} target="_blank" rel="noopener"><${Tone} id=${sub}/><span>${d.n}<small>${say(d)}</small></span><${Icon} n="right" s="18"/></a>`)}
    ${mine.length ? html`<small class="under">${running()?.on ? "Your timer is running, so Orbit counts this time and Comet doesn't." : 'Comet times you while you study and saves it here.'}</small>` : html`<p>No decks for this subject yet.</p><a class="line full" href=${COMET + '#s/' + encodeURIComponent(sub)} target="_blank" rel="noopener"><${Icon} n="cards" s="18"/>Open Comet</a>`}</div>`;
}
