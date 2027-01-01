// Decks from Comet, the flashcard app that shares this account. Orbit only reads them. Comet times the studying and saves it to Study itself.
const COMET = 'https://hello-comet.web.app/', DK = { list: null, plan: null, stop: null, who: '' };
// How many cards a deck has, how many of them are due again, and how many you haven't studied yet.
function deckCount(deck, day, dayOf) {
  const l = Object.values(deck.cards || {}).filter(Boolean);
  return { n: l.length, due: l.filter((c) => c.r > 0 && dayOf(c.due) <= day).length, fresh: l.filter((c) => !(c.r > 0)).length };
}
if (typeof module !== 'undefined') module.exports = { deckCount, planAhead };
// Comet's study plan covers two weeks from when Comet was last open. Days that have passed are left out, and never counted as missed.
function planAhead(days, from, n) { const to = L.addDays(from, n - 1); return (days || []).filter((x) => x.d >= from && x.d <= to && (x.l?.length || x.free)); }
const deckNamed = (id) => (id && DK.list?.find((d) => d.id === id)?.n) || 'Comet flashcards';
function watchDecks() {
  if (Store.state !== 'ready' || !Store.email) { DK.stop?.(); DK.stop = null; DK.who = ''; DK.list = DK.plan = null; return; }
  if (DK.who === Store.email && DK.stop) return;
  DK.stop?.(); DK.who = Store.email;
  const stops = [Store.follow('cometDecks', (list) => { DK.list = list.filter((d) => !d.arch).sort((a, b) => (a.o || 0) - (b.o || 0)); draw(); }), Store.follow('cometPrefs', (list) => { DK.plan = list.find((x) => x.id === 'main')?.plan?.days || null; draw(); })];
  DK.stop = () => stops.forEach((f) => f());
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

// Comet's study plan for your exams: today's part in Your day, and the next 7 days in Study. Only read here. A tap opens it in Comet.
const planLink = (id) => COMET + '#plan/' + (id ? encodeURIComponent(id) : 'all'), planWeek = () => featureOn('studyplan') ? planAhead(DK.plan, today(), 7) : [];
const planSays = (x) => x.k === 'review' ? `Review for ${x.e}` : x.n || 'Study', planUnder = (x) => x.k === 'review' ? 'The weakest cards first' : x.k === 'mock' ? x.e : [x.c > 0 && some(x.c, 'new card'), x.e].filter(Boolean).join(', ');
const planInBrief = () => !Store.data.prefs.get('main')?.noplan;
function planToday() {
  const x = planInBrief() && planWeek().find((y) => y.d === today()); if (!x) return [];
  return x.l?.length ? x.l.map((y) => ({ t: planSays(y), s: planUnder(y), to: planLink(y.t) })) : [{ t: 'No studying today', s: `It's the day before ${x.free}`, to: planLink() }];
}
function StudyPlan() {
  useEffect(() => { watchDecks(); }, []);
  const list = planWeek(), t = today(); if (!list.length) return null;
  return html`<div id="study-plan"><${Name} i="flag">Comet study plan<//><small class="under">The next 7 days, from Comet</small>
    ${list.map((x) => html`<div class="plandayrow" key=${x.d}><b>${x.d === t ? 'Today' : x.d === L.addDays(t, 1) ? 'Tomorrow' : L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' })}</b>${x.l?.length ? x.l.map((y, n) => html`<a class="item" key=${n} href=${planLink(y.t)} target="_blank" rel="noopener"><span>${planSays(y)}<small>${planUnder(y)}</small></span><${Icon} n="right" s="18"/></a>`) : html`<a class="item" href=${planLink()} target="_blank" rel="noopener"><span>No studying<small>It's the day before ${x.free}</small></span><${Icon} n="right" s="18"/></a>`}</div>`)}
    <small class="under">Comet updates it when you open Comet.</small></div>`;
}
