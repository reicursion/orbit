// Your next appointment: the date, what you want to ask, and the last 30 days in a few lines.
function monthFacts(days, dates) { // plain numbers from what was logged, with no word on what they mean
  const mid = (l) => { const v = [...l].sort((a, b) => a - b), n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; }, has = (v) => v !== null && v !== undefined, on = dates.map((d) => days[d]).filter(Boolean), of = (k) => on.map((x) => x[k]).filter(has);
  const sleep = of('sleep'), lows = on.map((x) => x.lo ?? x.hi).filter(has), highs = on.map((x) => x.hi ?? x.lo).filter(has), meds = of('meds');
  return { n: on.length, sleep: sleep.length ? { v: mid(sleep), n: sleep.length } : null, mood: lows.length ? { lo: Math.min(...lows), hi: Math.max(...highs) } : null, levels: Object.fromEntries(['en', 'fa', 'ir', 'ax'].map((k) => [k, of(k)]).filter(([, l]) => l.length).map(([k, l]) => [k, Math.round(l.reduce((a, b) => a + b, 0) / l.length * 10) / 10])), meds: meds.length ? { took: meds.filter((v) => v !== 'Skipped').length, n: meds.length } : null };
}
if (typeof module !== 'undefined') module.exports = { monthFacts };

const AP = { edit: null }, apSet = (p) => { Object.assign(AP, p); draw(); };
// One whose day has passed makes room for the next.
const appoint = () => { const a = Store.data.prefs.get('appoint'); return a?.d && a.d >= L.calDay(Date.now()) ? a : null; };
const apptWhen = (a) => L.say(a.d, { weekday: 'long', month: 'short', day: 'numeric' }) + (a.tm ? ', ' + L.tm(a.tm) : '');
const openAppt = () => { const a = appoint(); apSet({ edit: a ? { d: a.d, tm: a.tm || '', n: a.n || '', old: true } : { d: '', tm: '', n: '' } }); };
// Your day says so from two days before.
function apptLine() {
  const a = featureOn('mind') && appoint(), left = a && daysTo(a.d, L.calDay(Date.now())), n = asks().length; if (!a || left > 2) return [];
  return [['brief', `${a.n || 'Appointment'} ${left ? leftFor(left) : 'today'}${a.tm ? ', ' + L.tm(a.tm) : ''}.${n ? ` ${some(n, 'question')} to bring.` : ''}`, () => { S.hv = 'Mental'; go('health'); }]];
}
function ApptCard() {
  const a = appoint(); if (!a) return html`<div id="appoint"><${Name} i="brief">Next appointment<//><p>Keeps the date, your questions and your last 30 days together.</p><button class="line full" onClick=${openAppt}><${Icon} n="plus" s="18"/>Add the date</button></div>`;
  const t = today(), left = daysTo(a.d, L.calDay(Date.now())), f = monthFacts(daysObj(), [...Array(30)].map((_, n) => L.addDays(t, -n))), levels = Object.entries(f.levels), page = () => { S.withAsk = true; S.at = 'appt'; S.msg = ''; report(); };
  const line = (i, name, text) => html`<div class="report" key=${name}><${Icon} n=${i} s="18"/><span><b>${name}</b><small>${text}</small></span></div>`;
  return html`<div id="appoint" class="stack"><div><${Name} i="brief">Next appointment<//><button class="item" aria-label="Change the appointment" onClick=${openAppt}><span>${apptWhen(a)}${a.n && html`<small>${a.n}</small>`}</span><b>${leftSay(left)}</b></button></div><${AskList}/>
    <div id="appt-month"><b>Your last 30 days</b>${!f.n ? html`<p>Nothing logged yet.</p>` : html`<small>From ${some(f.n, 'logged day')}</small>${f.sleep && line('moon', 'Sleep', `Usually about ${L.dur(f.sleep.v)}, from ${some(f.sleep.n, 'night')}`)}${f.mood && line('smile', 'Mood', f.mood.lo === f.mood.hi ? `${signed(f.mood.lo)} each time` : `From ${signed(f.mood.lo)} to ${signed(f.mood.hi)}`)}${levels.length > 0 && line('pulse', 'Averages, 0 to 5', levels.map(([k, v], n) => `${n ? GUIDE[k].t.toLowerCase() : GUIDE[k].t} ${v}`).join(', '))}${featureOn('meds') && f.meds && line('pill', 'Daily meds', `Taken on ${f.meds.took} of the ${some(f.meds.n, 'day')} you logged them`)}`}</div>
    ${f.n > 0 && html`<button class="line full" onClick=${page}><${Icon} n="save" s="18"/>Page to bring</button><small>All 30 days with your questions, to print or show. The gear above has more to include.</small><${Said} at="appt"/>`}</div>`;
}
function ApptDialog() {
  const ref = useRef(), e = AP.edit, on = (p) => apSet({ edit: { ...AP.edit, bad: '', ...p } }), close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { ev.preventDefault(); const m = e.tm.trim() ? cleanTime(e.tm) : undefined; if (!e.d) return on({ bad: 'Pick the day.' }); if (e.d < L.calDay(Date.now())) return on({ bad: 'Pick a day that is still ahead.' }); if (m === null) return on({ bad: `Write the time like ${L.tm('14:30')}.` }); Store.put('prefs', 'appoint', { d: e.d, tm: m === undefined ? null : hhmm(m), n: e.n.trim() || null, t: Date.now() }); close(); };
  const drop = () => { const was = { ...Store.data.prefs.get('appoint') }; Store.put('prefs', 'appoint', { d: null, tm: null, n: null, t: Date.now() }); close(); toast('Removed. Your questions stay', () => { Store.put('prefs', 'appoint', was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Next appointment" onClose=${() => apSet({ edit: null })}><form class="stack" onSubmit=${save}><h2>Next appointment</h2><label class="between"><span>Date</span><input id="appt-d" class="date" type="date" value=${e.d} onInput=${(v) => on({ d: v.target.value })}/></label><div class="between when"><span>Time, if you know it</span><div><${TimeBox} id="appt-tm" aria-label="Time" placeholder=${L.tm('14:30')} value=${e.tm} on=${(tm) => on({ tm })}/></div></div><input id="appt-n" aria-label="Who or where" placeholder="Who or where, if you want" autocomplete="off" maxlength="80" value=${e.n} onInput=${(v) => on({ n: v.target.value })}/>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><div class=${e.old ? 'two' : 'stack'}>${e.old && html`<button type="button" class="line" onClick=${drop}>Remove</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
