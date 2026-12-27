// Your own habits. A day holds the ids you ticked (days.hab), and each habit can have a number of days a week. There are no streaks, and a day without a tick says nothing.
const HB = { edit: null };
const habits = () => Store.data.prefs.get('habits')?.list || [], saveHabits = (list) => Store.put('prefs', 'habits', { list, t: Date.now() }), habitsOf = (x) => x?.hab || [];
// How many days of a week had it, up to the day you're looking at.
const habitWeek = (id, r) => [...Array(7)].map((_, n) => habitsOf(Store.data.days.get(L.addDays(r.from, n))).includes(id));
const habitText = (h, n, now) => `${h.g ? n >= h.g ? `${some(n, 'day')}, that's your ${h.g}` : `${n} of ${some(h.g, 'day')}` : some(n, 'day')} ${now ? 'this week' : 'that week'}`;
const flipHabit = (d, id) => { const l = habitsOf(Store.data.days.get(d)); putDay(d, { hab: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] }); };
const editHabit = (e) => { HB.edit = e; draw(); if (e) setTimeout(() => document.getElementById('habit-name')?.focus(), 30); };
function HabitForm() {
  const e = HB.edit, on = (p) => { Object.assign(e, p); draw(); }, old = habits().find((h) => h.i === e.i);
  const save = (ev) => { ev.preventDefault(); const n = e.n.trim(); if (!n) return document.getElementById('habit-name').focus(); const h = { i: e.i || uid(), n, g: e.g || null }; saveHabits(old ? habits().map((x) => x.i === h.i ? h : x) : [...habits(), h]); editHabit(null); };
  const drop = () => { const was = habits(); saveHabits(was.filter((x) => x.i !== e.i)); editHabit(null); toast('Removed. Past days keep it', () => { saveHabits(was); set({ toast: null }); }); };
  return html`<form class="stack habitform" onSubmit=${save}><input id="habit-name" aria-label="Habit" placeholder="Stretch before bed" autocomplete="off" maxlength="80" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <div class="between"><span>Days a week<small>${e.g ? 'Shown as progress, nothing more' : 'No number, just a count'}</small></span><div class="step"><button type="button" aria-label="Fewer days" disabled=${!e.g} onClick=${() => on({ g: e.g - 1 })}><${Icon} n="minus"/></button><output aria-label="Days a week">${e.g || '–'}</output><button type="button" aria-label="More days" disabled=${e.g >= 7} onClick=${() => on({ g: e.g + 1 })}><${Icon} n="plus"/></button></div></div>
    <button class="main">${old ? 'Save' : 'Add'}</button><div class=${old ? 'two' : 'stack'}>${old && html`<button type="button" class="line" onClick=${drop}>Remove</button>`}<button type="button" class="line" onClick=${() => editHabit(null)}>Cancel</button></div></form>`;
}
function Habits({ d, x, now }) {
  const r = L.week(d, 0), list = habits(), had = habitsOf(x);
  return html`<div id="habits"><div class="between"><${Name} i="habit">Habits<//>${!HB.edit && html`<button class="line" aria-label="Add a habit" title="Add a habit" onClick=${() => editHabit({ n: '', g: 3 })}><${Icon} n="plus"/></button>`}</div>${!list.length && !HB.edit && html`<small>Anything you'd like to do more often. No streaks.</small>`}
    ${list.map((h) => { if (HB.edit?.i === h.i) return html`<${HabitForm} key=${h.i}/>`; const week = habitWeek(h.i, r), n = week.filter(Boolean).length, done = had.includes(h.i); return html`<div class="todo" key=${h.i}><button class="tick" role="checkbox" aria-checked=${done} aria-label=${h.n} title=${done ? 'Take it off' : 'Did it'} onClick=${() => flipHabit(d, h.i)}><i><${Icon} n="check" s="14"/></i></button><button class="item" aria-label=${`Change ${h.n}`} onClick=${() => editHabit({ ...h })}><span>${h.n}<small>${habitText(h, n, now || L.inside(today(), r))}</small></span><span class="weekdots" aria-hidden="true">${week.map((on, k) => html`<i key=${k} class=${(on ? 'on' : '') + (L.addDays(r.from, k) === d ? ' at' : '')}></i>`)}</span></button></div>`; })}
    ${HB.edit && !HB.edit.i && html`<${HabitForm}/>`}</div>`;
}
// Look back: one row of days for each habit.
const HabitGrids = ({ days, get }) => html`${habits().filter((h) => days.some((d) => habitsOf(get(d)).includes(h.i))).map((h) => html`<${Grid} key=${h.i} i="habit" title=${h.n} days=${days} cls="cells">${(d) => { const on = habitsOf(get(d)).includes(h.i); return html`<${Cell} key=${d} d=${d} spot="habits" say=${on && h.n} cls=${on ? 'on' : ''}>${on && html`<${Icon} n="check" s="14"/>`}<//>`; }}<//>`)}`;
const habitLine = (r) => habits().map((h) => [h, habitWeek(h.i, r).filter(Boolean).length]).filter(([, n]) => n).map(([h, n]) => `${h.n} ${n}${h.g ? ` of ${h.g}` : ''}`).join(', ');
