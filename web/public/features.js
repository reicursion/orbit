// Parts of Orbit you can turn off for your account. Turning one off hides it everywhere and deletes nothing.
// k: its key, which the iPhone app reads too. of: the part it belongs to, so it goes off together with that one.
const FEATURES = [
  { k: 'meds', t: 'Daily meds and refills', g: 'Today' }, { k: 'vit', t: 'Vitamins', g: 'Today' }, { k: 'adhd', t: 'ADHD meds', g: 'Today' }, { k: 'weight', t: 'Weight', g: 'Today' }, { k: 'habits', t: 'Habits', g: 'Today' }, { k: 'smoke', t: 'Cigarettes', g: 'Today' }, { k: 'signs', t: 'Early signs', g: 'Today' }, { k: 'calm', t: "I'm overwhelmed", g: 'Today' },
  { k: 'food', t: 'Food', g: 'Health' }, { k: 'workouts', t: 'Workouts', g: 'Health' }, { k: 'period', t: 'Period', g: 'Health' }, { k: 'mind', t: 'Mental health', g: 'Health' },
  { k: 'study', t: 'Study', g: 'Study and plans' }, { k: 'countdown', t: 'Countdown', g: 'Study and plans', of: 'study' }, { k: 'grades', t: 'Grades', g: 'Study and plans', of: 'study' }, { k: 'decks', t: 'Comet decks', g: 'Study and plans', of: 'study' }, { k: 'studyplan', t: 'Comet study plan', g: 'Study and plans', of: 'study' }, { k: 'calendar', t: 'Calendar', g: 'Study and plans' }, { k: 'leave', t: 'When to leave', g: 'Study and plans', of: 'calendar' },
  { k: 'money', t: 'Money', g: 'More' }, { k: 'pickone', t: 'Pick one for me', g: 'More' }, { k: 'lists', t: 'Checklists', g: 'More' }, { k: 'dates', t: 'Important dates', g: 'More' }, { k: 'life', t: 'Life events', g: 'More' }, { k: 'recap', t: 'Monthly recap', g: 'More' }, { k: 'profile', t: 'Profile, horoscope and tarot', g: 'More' },
];
const featureIn = (off, k) => { const f = FEATURES.find((x) => x.k === k); return !f || (!off.includes(k) && (!f.of || featureIn(off, f.of))); };
if (typeof module !== 'undefined') module.exports = { FEATURES, featureIn };

const featuresOff = () => Store.data.prefs.get('features')?.off || [], featureOn = (k) => featureIn(featuresOff(), k);
// What each part takes with it: cards on a tab, a whole tab, or one of the views at the top of a tab.
const FEATCARD = {
  today: { leave: 'leave', count: 'countdown', lists: 'lists', signs: 'signs', meds: 'meds', vit: 'vit', adhd: 'adhd', weight: 'weight', food: 'food', spent: 'money', workout: 'workouts', habits: 'habits', smoke: 'smoke', period: 'period', horo: 'profile', tarot: 'profile' },
  urgent: { due: 'calendar', next: 'calendar', refill: 'meds', atome: 'money' }, study: { count: 'countdown', decks: 'decks', plan: 'studyplan' },
  back: { life: 'life', meds: 'meds', weight: 'weight', habits: 'habits', smoke: 'smoke', period: 'period' },
};
const cardOn = (tab, k) => { const f = FEATCARD[tab]?.[k]; return !f || featureOn(f); };
const TABFEAT = { study: 'study', calendar: 'calendar', money: 'money', me: 'profile' }, tabOn = (k) => !TABFEAT[k] || featureOn(TABFEAT[k]);
const VIEWFEAT = { Food: 'food', Workouts: 'workouts', Period: 'period', Mental: 'mind', Grades: 'grades', Checklists: 'lists', Dates: 'dates' }, viewsOn = (list) => list.filter((v) => !VIEWFEAT[v] || featureOn(VIEWFEAT[v]));
// Moves off a view that was turned off, here or on another device.
function settleViews() {
  if (Store.state !== 'ready') return; const fix = (at, list) => { const on = viewsOn(list); return on.includes(at) ? at : on[0]; };
  S.hv = fix(S.hv, HEALTHVIEWS); S.cv = fix(S.cv, BUCKETVIEWS); ST.view = fix(ST.view, STUDYVIEWS); if (!tabOn(S.tab)) S.tab = 'today';
}
function FeatureSetting() {
  const flip = (k) => { const off = featuresOff(); Store.put('prefs', 'features', { off: off.includes(k) ? off.filter((x) => x !== k) : [...off, k], t: Date.now() }); };
  return html`<div class="stack" id="features"><div><b>What you use</b><small>Turn off what you don't want. It's hidden on all your devices, nothing is deleted, and other accounts keep their own choices.</small></div>
    ${[...new Set(FEATURES.map((f) => f.g))].map((g) => html`<div key=${g} role="group" aria-label=${g}><small class="featname">${g}</small><div class="feats">${FEATURES.filter((f) => f.g === g).map((f) => html`<label class="check1" key=${f.k}><input type="checkbox" role="switch" data-feature=${f.k} checked=${featureOn(f.k)} disabled=${!!f.of && !featureOn(f.of)} onChange=${() => flip(f.k)}/><span>${f.t}</span></label>`)}</div></div>`)}
    ${featuresOff().length > 0 && html`<button class="line" onClick=${() => Store.put('prefs', 'features', { off: [], t: Date.now() })}>Turn everything on</button>`}</div>`;
}
