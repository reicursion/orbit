// The weekly reset: five small steps, each one can be skipped, and it picks up where you stopped.
const WR = { open: false, step: 0, text: '', day: '', kept: new Set() };
const wrSet = (p) => { Object.assign(WR, p); draw(); };
// On the last day of a week it gets the coming one ready. Any other day it's about the week you are in.
const resetWeek = () => { const t = today(); return L.week(t, L.wday(t) === 6 ? 1 : 0); };
const resetNow = () => { const v = Store.data.prefs.get('reset') || {}, w = resetWeek(); return v.w === w.from ? v : { w: w.from, step: 0 }; };
const saveReset = (p) => Store.put('prefs', 'reset', { off: null, done: null, ...resetNow(), ...p, t: Date.now() });
const openReset = () => { Store.need('days'); const v = resetNow(); wrSet({ open: true, step: v.done ? 0 : v.step || 0, text: '', day: '', kept: new Set() }); };
// It shows on Today every Sunday from 18:00 until that day ends, unless it's done or you closed it.
const resetDue = () => { const v = resetNow(), h = Math.floor(L.minutes(Date.now(), zone()) / 60); return L.parse(today()).getDay() === 0 && (h >= 18 || h < rollover()) && !v.done && !v.off; };
function ResetCard() {
  if (!resetDue()) return null; const v = resetNow();
  return html`<div class="card resetcard" id="reset-card"><div class="between"><${Name} i="sync">Weekly reset<//><button class="help" aria-label="Not this week" title="Not this week" onClick=${() => { saveReset({ off: true }); toast('Hidden for this week', () => { saveReset({ off: null }); set({ toast: null }); }); }}><${Icon} n="x" s="16"/></button></div><small>Five short steps to get the week ready. Skip any of them.</small><button class="line full" onClick=${openReset}>${v.step ? 'Continue' : 'Start'}</button></div>`;
}
function weekShort(r) {
  const D = daysObj(), dates = [...Array(7)].map((_, n) => L.addDays(r.from, n)).filter((d) => d <= today()), mean = (f) => { const v = dates.map((d) => D[d] && f(D[d])).filter(L.has); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const mood = mean(Insight.mood), sleep = mean((x) => x.sleep), moved = dates.filter((d) => Insight.moved(D[d])).length, study = studied(studyList().filter((x) => L.inside(x.d, r))), money = L.sum(spent().filter((x) => L.inside(x.d, r))), plans = rows('plans').filter((x) => x.done && L.inside(x.d, r)).length, notes = rows('notes').filter((n) => n.done && L.inside(L.appDay(n.done, rollover()), r)).length;
  return [mood !== null && ['smile', `Mood averaged ${avg('mood', mood)}`], sleep !== null && ['moon', `About ${L.dur(sleep)} of sleep a night`], moved > 0 && ['gym', `Moved on ${some(moved, 'day')}`], study > 0 && ['book', `Studied ${studyDur(study)}`], plans + notes > 0 && ['check', `Finished ${some(plans + notes, 'thing')}`], money > 0 && ['wallet', `Spent ${L.peso(money)}`]].filter(Boolean);
}
// Plans whose day has passed, then what waits in the Bucket: overdue first, then the newest.
function leftovers() {
  const t = today(), from = L.addDays(t, -21), plans = rows('plans').filter((p) => !p.done && p.d < t && p.d >= from).map((p) => ({ col: 'plans', id: p.id, n: p.n, note: 'Planned for ' + L.short(p.d) }));
  const notes = rows('notes').map(sorted).filter((n) => !n.is.done && ['todo', 'buy'].includes(n.is.kind) && !(n.is.due && n.is.due > t)).sort((a, b) => (b.is.due ? 1 : 0) - (a.is.due ? 1 : 0) || b.t - a.t).map((n) => ({ col: 'notes', id: n.id, n: n.n, note: n.is.due ? dueText(n.is) : 'In your Bucket' }));
  return [...plans, ...notes].filter((x) => !WR.kept.has(x.id));
}
function Leftover({ x, days }) {
  const doc = () => Store.data[x.col].get(x.id), keepIt = () => { WR.kept.add(x.id); draw(); }, back = (d) => () => { Store.put(x.col, x.id, d); set({ toast: null }); };
  const move = (d) => { const was = doc(); if (x.col === 'plans') { Store.put('plans', x.id, { d }); toast('Moved to ' + L.say(d, { weekday: 'long' }), back({ d: was.d })); } else { Store.put('notes', x.id, { du: d }); WR.kept.add(x.id); toast('Set for ' + L.say(d, { weekday: 'long' }), back({ du: was.du ?? null })); } };
  const drop = () => { const was = { ...doc() }; Store.remove(x.col, x.id); toast('Let go', back(was)); };
  return html`<div class="leftover"><div><b>${x.n}</b><small>${x.note}</small></div><div class="three"><button class="soft" onClick=${keepIt}>Keep</button><select aria-label=${`Move ${x.n} to a day`} value="" onChange=${(e) => e.target.value && move(e.target.value)}><option value="">Move to…</option>${days.map((d) => html`<option value=${d}>${L.say(d, { weekday: 'long' })}</option>`)}</select><button class="soft" onClick=${drop}>Let go</button></div></div>`;
}
const RESET = ['Last week', 'Leftovers', 'The week ahead', 'What matters most', 'Refills and bills'];
function ResetDialog() {
  const ref = useRef(), w = resetWeek(), t = today(), n = WR.step, close = () => ref.current.close(), days = [...Array(7)].map((_, i) => L.addDays(w.from, i)).filter((d) => d >= t);
  useEffect(() => { ref.current.showModal(); }, []);
  useEffect(() => { ref.current.scrollTop = 0; }, [n]);
  const go2 = (step) => { saveReset({ step }); wrSet({ step }); }, end = () => { saveReset({ done: true, step: 0 }); close(); toast('Your week is ready'); };
  const mine = rows('plans').filter((p) => p.big === w.from).sort((a, b) => a.t - b.t);
  const add = (e) => { e.preventDefault(); const text = WR.text.trim(), now = Date.now(); if (!text || mine.length > 2) return; Store.put('plans', uid(), { n: text, d: WR.day || days[0], o: now, t: now, big: w.from }); wrSet({ text: '', day: '' }); };
  const body = [
    () => { const l = weekShort(L.week(w.from, -1)); return l.length ? html`${l.map(([i, s]) => html`<div class="briefline" key=${i}><${Icon} n=${i} s="17"/><span>${s}</span></div>`)}` : html`<p>Nothing was logged last week. That's fine, this week starts here.</p>`; },
    () => { const l = leftovers(); return l.length ? html`<p>Keep it, give it a day, or let it go.</p>${l.slice(0, 8).map((x) => html`<${Leftover} key=${x.id} x=${x} days=${days}/>`)}${l.length > 8 && html`<small>${l.length - 8} more after these.</small>`}` : html`<p>Nothing left over.</p>`; },
    () => html`${days.map((d) => { const ev = Link.on() ? shownEvents().filter((x) => !briefSkips(x.cal) && (x.all ? onDay(x, d) : L.dayIn(x.s, zone()) === d)).sort((a, b) => (b.all ? 1 : 0) - (a.all ? 1 : 0) || a.s - b.s) : [], due = Link.on() ? openDue().filter((x) => dueDay(x) === d) : [], own = rows('tasks').filter((x) => !x.id.startsWith('d-') && !x.done && x.due === d), pl = plansOn(d).filter((p) => !p.done); return html`<div class="syncday" key=${d}><b>${L.say(d, { weekday: 'long', month: 'short', day: 'numeric' })}</b>${ev.map((x, i) => html`<div class="syncline" key=${'e' + i}><u class="dot tint" style=${eventStyle(x) + 'margin-top:4px'}></u><span>${x.n || 'Busy'}<small>${x.all ? 'All day' : span(x)}</small></span></div>`)}${[...due, ...own].map((x) => html`<div class="syncline" key=${x.id}><${Icon} n="flag" s="16"/><span>${x.n}<small>Due</small></span></div>`)}${pl.map((p) => html`<div class="syncline" key=${p.id}><${Icon} n="todo" s="16"/><span>${p.n}</span></div>`)}${!ev.length && !due.length && !own.length && !pl.length && html`<small>Open</small>`}</div>`; })}${!Link.on() && html`<small>Connect Google Calendar in the Calendar tab’s settings to see your events here too.</small>`}`,
    () => html`<p>Up to three things. Each one goes on its day's plans.</p>${mine.map((p) => html`<div class="todo" key=${p.id}><span class="item"><span>${p.n}<small>${L.say(p.d, { weekday: 'long' })}</small></span></span><button class="help" aria-label=${'Remove ' + p.n} title="Remove" onClick=${() => dropPlan(p)}><${Icon} n="x" s="16"/></button></div>`)}${mine.length < 3 && html`<form class="stack" onSubmit=${add}><input id="reset-text" aria-label="Something that matters this week" placeholder="Submit the case study" autocomplete="off" value=${WR.text} onInput=${(e) => wrSet({ text: e.target.value })}/><div class="two"><select id="reset-day" aria-label="Which day" value=${WR.day || days[0]} onChange=${(e) => wrSet({ day: e.target.value })}>${days.map((d) => html`<option value=${d}>${L.say(d, { weekday: 'long' })}</option>`)}</select><button class="line">Add</button></div></form>`}`,
    () => lowMeds().length || billsDue().length ? html`<${Refills}/><${BillsDue}/>` : html`<p>No refills or bills need you this week.</p>`,
  ][n];
  return html`<dialog class="roomy reset" ref=${ref} aria-label="Weekly reset" onClose=${() => wrSet({ open: false })}><div class="stack"><div class="between"><small>Weekly reset, ${n + 1} of 5</small><button class="help" aria-label="Close" title="Close, and carry on later" onClick=${close}><${Icon} n="x"/></button></div><div class="dots" aria-hidden="true">${RESET.map((_, i) => html`<i key=${i} class=${i <= n ? 'on' : ''}></i>`)}</div>
    <h2>${RESET[n]}</h2>${body()}<div class="two resetnav">${n ? html`<button class="line" onClick=${() => go2(n - 1)}>Back</button>` : html`<button class="line" onClick=${close}>Later</button>`}${n < 4 ? html`<button class="main" onClick=${() => go2(n + 1)}>Next</button>` : html`<button class="main" onClick=${end}>Finish</button>`}</div></div><${Toast}/></dialog>`;
}
