// Catch it: one line, and where it goes. The guess is in sort.js. Tap the line above the bar to send it somewhere else.
const PLACES = [['food', 'Food', 'food'], ['spend', 'Money', 'wallet'], ['event', 'Calendar', 'cal']];
const placeOf = (k) => PLACES.find((x) => x[0] === k) || groupOf(k);
const RIDES = /\b(grab|angkas|joyride|move it|taxi|jeep(ney)?|tricycle|mrt|lrt|bus|beep|parking|toll|gas|fare)\b/, EATS = /\b(coffee|latte|tea|milk|rice|chicken|lunch|dinner|breakfast|snacks?|burger|pizza|jollibee|mcdo(nalds)?|starbucks|food|foodpanda|grabfood|water|juice|bread|cake|ice cream|noodles|siomai)\b/;
let namesAre = {};
function knownNames() {
  const { foods, spends } = Store.data; if (namesAre.foods === foods && namesAre.spends === spends && namesAre.size === foods.size + '|' + spends.size) return namesAre.out;
  const low = (x) => x.n?.trim().toLowerCase(), out = { food: new Set(rows('foods').flatMap((f) => [f, ...(f.parts || [])]).map(low).filter(Boolean)), spend: new Set(rows('spends').map(low).filter(Boolean)) };
  namesAre = { foods, spends, size: foods.size + '|' + spends.size, out }; return out;
}
// A purchase takes its category and how you paid from the last time you bought it, or else from your last purchase.
function spendFrom(text) {
  const m = Sorter.asSpend(text), k = m.n.toLowerCase(), all = rows('spends').sort(byTime), was = all.find((x) => x.n?.trim().toLowerCase() === k), pay = [m.p, was?.p, all[0]?.p, 'Atome'].find((p) => PAYS.includes(p));
  return { n: m.n, a: m.a, cat: was?.cat || (/grab ?food/.test(k) ? 'Food' : RIDES.test(k) ? 'Transport' : EATS.test(k) || knownNames().food.has(k) ? 'Food' : 'Other'), p: pay, k: was?.k || 'Planned' };
}
function foodFrom(text) { const f = Sorter.asFood(text); return { ...f, kc: f.kc ?? lastKcal(f.n), dk: f.dk || wasDrink(f.n) }; }
// A part you turned off is never guessed, so its lines go to the Bucket.
const PLACEFEAT = { food: 'food', spend: 'money', event: 'calendar' }, placeOn = (k) => !PLACEFEAT[k] || featureOn(PLACEFEAT[k]);
const guessPlace = (n, t) => { const k = Sorter.place(n, t, knownNames()); return placeOn(k) ? k : sortNote({ n, t: Date.now() }).kind; };
// What the line says, and what saving it does.
function caughtAs(text) {
  const n = text.trim(), t = today(), k = S.noteTo || guessPlace(n, t), [, name, icon] = placeOf(k);
  if (k === 'food') { const f = foodFrom(n), m = eatMeal(t); return { k, icon, say: [f.dk ? `Drinks, ${mealWord(t, m)}` : `Food, ${mealWord(t, m)}`, foodName(f) + (f.kc === null ? '' : `, ${kcal(f.kc)} kcal${f.q !== 1 ? ' each' : ''}`)].join(': ') }; }
  if (k === 'spend') { const x = spendFrom(n); return { k, icon, say: `Money: ${[x.n || x.cat, x.a > 0 ? L.peso(x.a) : 'no amount yet', x.cat, x.p].join(', ')}` }; }
  if (k === 'event') return { k, icon, say: 'Calendar: opens so you can check it' };
  const is = sortNote({ n, t: Date.now(), g: S.noteTo || undefined }); return { k, icon, say: name + (is.due ? ', ' + dueText(is) : '') };
}
const places = () => [...(Link.on() ? PLACES : PLACES.slice(0, 2)).filter((x) => placeOn(x[0])), ...GROUPS.filter((g) => g[0] !== 'ask' || featureOn('mind'))];
const typeNote = (note) => set({ note, ...(note.trim() ? {} : { noteTo: null, notePick: false }) });
function catchIt(e) {
  e.preventDefault(); const n = S.note.trim(); if (!n) { S.cv = 'Bucket'; return go('caught'); }
  const { k } = caughtAs(n), id = uid(), now = Date.now(), t = today(), picked = S.noteTo, undo = (col) => () => { Store.remove(col, id); set({ toast: null }); }, clear = () => Object.assign(S, { note: '', noteTo: null, notePick: false });
  if (k === 'food') { const f = foodFrom(n), m = eatMeal(t), was = f.q === 1 && Sorter.asFood(n).kc === null ? lastDish(f.n) : null; clear(); Store.put('foods', id, { n: f.n, d: t, t: now, kc: was ? was.kc ?? null : f.kc, m, ...(was ? { parts: was.parts } : {}), ...(f.dk ? { dk: true } : {}), ...(f.q !== 1 ? { q: f.q } : {}) }); return toast(`${f.dk ? 'Drinks' : 'Food'}: ${foodName(f)}`, undo('foods')); }
  if (k === 'spend') {
    const x = spendFrom(n); clear(); if (!(x.a > 0)) return set({ edit: { col: 'spends', ...NEW(), n: x.n, c: x.cat, p: x.p, k: x.k }, saved: null });
    Store.put('spends', id, { ...x, d: t, c: L.calDay(now), t: now }); return toast(`Money: ${x.n || x.cat}, ${L.peso(x.a)}, ${x.p}`, undo('spends'));
  }
  if (k === 'event') {
    const s = n.toLowerCase(), day = Sorter.dateIn(s, t) || L.calDay(now), at = Sorter.timeIn(s); newEvent(day, at ? +at.slice(0, 2) * 60 + +at.slice(3) : 720); if (!CV.edit) return;
    clear(); return paint({ edit: { ...CV.edit, n, all: !at, ed: at ? CV.edit.ed : day } });
  }
  const doc = { n, t: now, ...(picked ? { g: picked } : {}) }, is = sortNote(doc);
  clear(); Store.put('notes', id, doc); toast(groupOf(is.kind)[1] + (is.due ? ', ' + dueText(is) : ''), undo('notes'));
}
function CatchBar({ due }) {
  const has = S.note.trim(), to = has && caughtAs(S.note), pick = (k) => { set({ noteTo: k, notePick: false }); document.getElementById('catch')?.focus(); };
  return html`<form class="catch" onSubmit=${catchIt} onKeyDown=${(e) => { if (e.key === 'Escape' && S.notePick) set({ notePick: false }); }}>
    ${has && html`<div class="catchto">${S.notePick && html`<div class="catchpick" role="group" aria-label="Where it goes">${places().map(([k, t, i]) => html`<button type="button" key=${k} class=${hue('bucket', k).trim() || null} aria-pressed=${to.k === k} onClick=${() => pick(k)}><${Icon} n=${i} s="17"/><span>${t}</span></button>`)}</div>`}
      <button type="button" class="catchsay" aria-expanded=${S.notePick} title="Change where it goes" onClick=${() => set({ notePick: !S.notePick })}><${Icon} n=${to.icon} s="17"/><span role="status">${to.say}</span><${Icon} n=${S.notePick ? 'vdown' : 'vup'} s="16"/></button></div>`}
    <button type="button" class="line bell" aria-label="Urgent" title="Urgent" aria-haspopup="dialog" aria-description=${due > 0 ? `${due} waiting` : null} onClick=${() => set({ urgent: true, arrange: null })}><${Icon} n="bell"/>${due > 0 && html`<em>${due}</em>`}</button>
    <button type="button" class="line" id="find-all" aria-label="Search everything" title="Search everything" aria-haspopup="dialog" onClick=${openSearch}><${Icon} n="search"/></button>
    <input id="catch" aria-label="Catch a thought" placeholder=${matchMedia('(max-device-width:320px)').matches ? 'Catch it' : 'Catch it: keys, ideas, to-dos'} autocomplete="off" value=${S.note} onInput=${(e) => typeNote(e.target.value)}/><button class="line" aria-label=${has ? 'Catch it' : 'Open your Bucket'} title=${has ? 'Catch it' : 'Bucket'}><${Icon} n="plus"/></button></form>`;
}
