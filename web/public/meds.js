// Medicines, how many are left, and what was taken. It counts and reminds. It never suggests doses.
const MK = { meds: ['Daily meds', 'pill'], vit: ['Vitamins', 'leaf'], adhd: ['ADHD meds, as needed', 'bolt'] };
const MS = { edit: null, refill: null };
const medSet = (p) => { Object.assign(MS, p); draw(); };
const medList = (kind) => rows('meds').filter((m) => !kind || m.kind === kind).sort((a, b) => a.t - b.t);
// How many times this medicine was logged on one day.
const doses = (m, x) => !x ? 0 : m.kind === 'adhd' ? (x.adhd || []).length : (x[m.kind] === 'Taken' || x[m.kind] === 'Late') && !(x.not || []).includes(m.id) ? 1 : 0;
// Pills left: your last count, minus everything logged since. Fixing an old entry fixes the count too.
function pillsLeft(m) {
  if (!L.has(m.base)) return null;
  let used = -(m.had || 0);
  for (const x of Store.data.days.values()) if (x.d >= m.since) used += doses(m, x);
  return Math.max(0, Math.round((m.base - used * m.per) * 100) / 100);
}
function supply(m) {
  const left = pillsLeft(m);
  if (left === null) return null;
  const n = Math.floor(left / m.per + 1e-9), x = Store.data.days.get(today());
  // For daily ones, today's dose is still to come if it isn't logged, so the last day counts today.
  const last = m.kind === 'adhd' ? null : L.addDays(today(), n - (doses(m, x) || x?.[m.kind] === 'Skipped' ? 0 : 1));
  return { left, n, last, low: n <= (m.warn ?? 7) };
}
const pills = (n) => `${n} ${n === 1 ? 'pill' : 'pills'}`;
const supplyText = (m, s) => s.n <= 0 ? `${s.left ? pills(s.left) + ' left, less than one dose' : 'None left'}` : m.kind === 'adhd' ? `${pills(s.left)} left, ${s.n} ${s.n === 1 ? 'dose' : 'doses'}` : `${pills(s.left)} left, ${s.n === 1 ? 'the last dose' : `about ${s.n} days`}`;
const lowMeds = () => !featureOn('meds') ? [] : medList().map((m) => ({ m, s: supply(m) })).filter((y) => y.s?.low);
const setCount = (id, base, more = {}) => { const m = { ...Store.data.meds.get(id), id }; Store.put('meds', id, { base, since: today(), had: doses(m, Store.data.days.get(today())), ...more }); };
const Refills = () => { const low = lowMeds(); return low.length > 0 && html`<div><${Name} i="pill">Refill soon<//>${low.map(({ m, s }) => html`<div class="between refill" key=${m.id}><span>${m.n}<small>${supplyText(m, s)}</small></span><button class="line" onClick=${() => medSet({ refill: { id: m.id, n: m.pack ? String(m.pack) : '' } })}>Refilled</button></div>`)}</div>`; };
// When several are taken together, one tap logs them all and a tap on a name leaves that one out.
function Which({ k, d, x }) {
  const list = medList(k), not = x.not || [];
  if (list.length < 2 || (x[k] !== 'Taken' && x[k] !== 'Late')) return null;
  return html`<div class="again" role="group" aria-label="Which ones">${list.map((m) => html`<button key=${m.id} aria-pressed=${!not.includes(m.id)} onClick=${() => putDay(d, { not: not.includes(m.id) ? not.filter((i) => i !== m.id) : [...not, m.id] })}><${Icon} n=${not.includes(m.id) ? 'x' : 'check'} s="14"/>${m.n}</button>`)}</div>`;
}
function Meds() {
  const list = medList(), t = today(), D = daysObj(), days = [...Array(30)].map((_, n) => L.addDays(t, -n)).filter((d) => D[d] && (D[d].meds || D[d].vit || D[d].adhd?.length));
  const daily = [...Array(30)].map((_, n) => D[L.addDays(t, -n)]?.meds).filter(Boolean), took = daily.filter((v) => v !== 'Skipped').length;
  const add = () => medSet({ edit: { n: '', dose: '', kind: 'meds', per: '1', left: '', warn: '7' } });
  const open = (m) => { const s = supply(m); medSet({ edit: { id: m.id, n: m.n, dose: m.dose || '', kind: m.kind, per: String(m.per), left: s ? String(s.left) : '', was: s ? String(s.left) : '', warn: String(m.warn ?? 7) } }); };
  return html`<header><div class="between"><h1>My meds</h1><div class="arrows"><button class="back" onClick=${() => go('today')}>Back to today</button></div></div></header><div class="cols"><section>
    ${!list.length && html`<p>Add each medicine once. Orbit counts down as you log it, and tells you on Urgent before you run out.</p>`}
    ${Object.keys(MK).map((k) => { const of = medList(k); return of.length > 0 && html`<div key=${k}><${Name} i=${MK[k][1]} h=${hue('meds', k)}>${MK[k][0]}<//>${of.map((m) => { const s = supply(m); return html`<div class="between refill" key=${m.id}><button class="item" onClick=${() => open(m)}><span>${m.n}${m.dose ? ' ' + m.dose : ''}<small class=${s?.low ? 'due' : ''}>${s ? supplyText(m, s) + (s.last && s.n > 1 ? `, until ${L.short(s.last)}` : '') : 'Add how many you have to get reminders'}</small></span></button><button class="line" onClick=${() => medSet({ refill: { id: m.id, n: m.pack ? String(m.pack) : '' } })}>Refilled</button></div>`; })}</div>`; })}
    <button class=${list.length ? 'line full' : 'main'} onClick=${add}><${Icon} n="plus" s="18"/>Add a medicine</button></section>
  <section><div><b>Last 30 days</b>${daily.length > 0 && html`<p>Daily meds taken on ${took} of the ${daily.length} ${daily.length === 1 ? 'day' : 'days'} you logged them.</p>`}${days.length ? days.map((d) => { const x = D[d]; return html`<button class="item" key=${d} onClick=${() => { S.day = d === t ? null : d; go('today'); }}><span>${L.dayName(d, t)}<small>${[x.meds && `Daily meds ${x.meds.toLowerCase()}${x.mt ? ' ' + L.clock(x.mt) : ''}`, x.vit && `vitamins ${x.vit.toLowerCase()}`, x.adhd?.length && `ADHD med ${x.adhd.map((a) => a ? L.clock(a) : 'logged').join(', ')}`].filter(Boolean).join('; ')}</small></span></button>`; }) : html`<p>What you log on Today shows here.</p>`}</div></section></div>`;
}
const count = (s) => { const n = L.number(s); return n >= 0 && n <= 10000 ? n : null; };
function MedDialog() {
  const ref = useRef(), e = MS.edit, on = (p) => medSet({ edit: { ...e, bad: '', ...p } }), taken = medList('adhd').some((m) => m.id !== e.id);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault();
    const n = e.n.trim(), per = count(e.per), left = e.left.trim() ? count(e.left) : null, id = e.id || uid();
    if (!n) return on({ bad: 'Add its name.' });
    if (!per) return on({ bad: 'Pills each time should be a number, like 1 or 0.5.' });
    if (e.left.trim() && left === null) return on({ bad: 'Pills left should be a number.' });
    const doc = { n, dose: e.dose.trim(), kind: e.kind, per, warn: +e.warn, ...(e.id ? {} : { t: Date.now() }) }, old = Store.data.meds.get(id);
    // A new count, dose size or kind starts counting again from today.
    if (left === null) Object.assign(doc, { base: null }); else if (!e.id || e.left !== e.was || per !== old?.per || e.kind !== old?.kind) Object.assign(doc, { base: left, since: today(), had: doses({ ...doc, id }, Store.data.days.get(today())) });
    Store.put('meds', id, doc); medSet({ edit: null });
  };
  const drop = () => { const m = Store.data.meds.get(e.id); Store.remove('meds', e.id); medSet({ edit: null }); toast('Deleted', () => { Store.put('meds', e.id, m); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Medicine" onClose=${() => medSet({ edit: null })}><form class="stack" onSubmit=${save}>
    <label for="med-name"><b>Name</b></label><input id="med-name" autocomplete="off" value=${e.n} onInput=${(v) => on({ n: v.target.value })}/>
    <label for="med-dose"><b>Dose on the label</b></label><input id="med-dose" autocomplete="off" placeholder="100 mg" value=${e.dose} onInput=${(v) => on({ dose: v.target.value })}/>
    <label class="between"><span>Goes with</span><select id="med-kind" value=${e.kind} onChange=${(v) => on({ kind: v.target.value })}>${Object.keys(MK).map((k) => html`<option value=${k} disabled=${k === 'adhd' && taken}>${MK[k][0]}</option>`)}</select></label>
    <label class="between"><span>Pills each time</span><input id="med-per" class="hour" inputmode="decimal" autocomplete="off" value=${e.per} onInput=${(v) => on({ per: v.target.value })}/></label>
    <label class="between"><span>Pills you have now</span><input id="med-left" class="hour" inputmode="decimal" autocomplete="off" value=${e.left} onInput=${(v) => on({ left: v.target.value })}/></label>
    <label class="between"><span>Remind me at</span><select id="med-warn" value=${e.warn} onChange=${(v) => on({ warn: v.target.value })}>${[3, 5, 7, 10, 14, 21].map((n) => html`<option value=${n}>${n} ${e.kind === 'adhd' ? 'doses' : 'days'} left</option>`)}</select></label>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">${e.id ? 'Save' : 'Add'}</button><div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${() => ref.current.close()}>Cancel</button></div></form></dialog>`;
}
function RefillDialog() {
  const ref = useRef(), e = MS.refill, m = Store.data.meds.get(e.id);
  useEffect(() => { ref.current?.showModal(); }, []);
  if (!m) return null;
  const left = pillsLeft({ ...m, id: e.id }) || 0, n = count(e.n);
  const save = (ev) => { ev.preventDefault(); if (!n) return medSet({ refill: { ...e, bad: true } }); setCount(e.id, left + n, { pack: n }); medSet({ refill: null }); toast(`${m.n}: ${pills(left + n)}`); };
  return html`<dialog ref=${ref} aria-label="Refilled" onClose=${() => medSet({ refill: null })}><form class="stack" onSubmit=${save}><label for="refill-n"><b>How many ${m.n} pills did you get?</b></label><input id="refill-n" class="big" inputmode="decimal" autocomplete="off" value=${e.n} onInput=${(v) => medSet({ refill: { id: e.id, n: v.target.value } })}/>
    <small>${n ? `${left} left now, so ${pills(left + n)} in all.` : `You have ${pills(left)} left now.`}</small>${e.bad && html`<p role="alert">Write a number, like 30.</p>`}<button class="main">Add</button><button type="button" class="line" onClick=${() => ref.current.close()}>Cancel</button></form></dialog>`;
}
