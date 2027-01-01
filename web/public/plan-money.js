// The Plan in Money: what you have now, what comes in, what goes out, and what is left after each.
// A flow is an income or a bill: { n, a, in, d: first date, rep, p: account, did: { date: time you ticked it }, end }.
const REPEATS = { '': 'Once', week: 'Every week', weeks2: 'Every 2 weeks', month: 'Every month' };
function timesOf(f, to) {
  const out = []; let d = f.d;
  for (let n = 0; d <= to && n < 400; n++) { out.push(d); if (!f.rep) break; d = nextTime(d, f.rep, f.d); }
  return out;
}
// bal: { account: { a, t, d } }, typed by hand at time t on date d. Anything logged from that account after that comes off it.
function planMoney({ bal, spends, flows, atome, later = [], owed = 0, to, today, tries = [] }) {
  const accounts = Object.keys(bal).filter((p) => L.has(bal[p]?.a)), first = accounts[0], since = (p) => bal[p];
  const parts = accounts.map((p) => {
    const b = since(p), off = spends.filter((x) => x.p === p && x.t > b.t && x.c >= b.d).reduce((n, x) => n + x.a, 0);
    const ticked = flows.filter((f) => (accounts.includes(f.p) ? f.p : first) === p).reduce((n, f) => n + Object.values(f.did || {}).filter((t) => t > b.t).length * f.a * (f.in ? 1 : -1), 0), card = p === first ? [...atome, ...later].filter((x) => x.paid && x.paidAt > b.t).reduce((n, x) => n + x.a, 0) : 0;
    return { p, typed: b.a, d: b.d, off: L.cents(off), a: L.cents(b.a - off + ticked - card) };
  });
  const start = L.cents(parts.reduce((n, x) => n + x.a, 0)), day0 = accounts.length ? accounts.map((p) => bal[p].d).sort()[0] : today, lines = [];
  flows.forEach((f) => timesOf(f, to).forEach((d) => { if (f.did?.[d] || (f.rep && d < day0) || (f.end && d > f.end)) return; lines.push({ id: f.id, key: f.id + d, d, n: f.n, a: f.in ? f.a : -f.a, rep: f.rep, kind: 'flow' }); }));
  atome.forEach((x) => { if (!x.paid && x.a > 0 && x.due <= to) lines.push({ key: 'atome' + x.to, d: x.due, n: 'Atome bill', a: -x.a, kind: 'atome', open: x.open, to: x.to }); });
  later.forEach((x) => { if (!x.paid && x.a > 0 && x.due <= to) lines.push({ key: x.key, d: x.due, n: 'SPayLater bill', a: -x.a, kind: 'later', open: x.open, bill: x }); });
  if (owed > 0) lines.push({ key: 'owed', d: today, n: 'Your wife pays you back', a: owed, kind: 'owed' });
  tries.forEach((x) => { if (x.a > 0 && x.d <= to) lines.push({ key: x.id, id: x.id, d: x.d, n: x.n || 'What if', a: -x.a, kind: 'try' }); });
  lines.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : b.a - a.a); // on the same day, money coming in goes first
  let now = start, low = { a: start, d: null }; lines.forEach((x) => { now = L.cents(now + x.a); x.left = now; if (now < low.a) low = { a: now, d: x.d }; });
  return { parts, start, lines, end: now, low };
}
// What is left for each day until the next income: what you have, minus the bills due before it.
// An income whose day has come but isn't ticked yet doesn't count, because it may not have arrived. days counts today.
function dailyLeft({ start, lines, today, to }) {
  const gap = (d) => Math.round((Date.parse(d + 'T12:00Z') - Date.parse(today + 'T12:00Z')) / 864e5), next = lines.find((x) => x.kind === 'flow' && x.a > 0 && x.d > today), until = next ? next.d : L.addDays(to, 1);
  const out = lines.filter((x) => x.a < 0 && x.d < until).reduce((n, x) => n + x.a, 0), left = L.cents(start + out), days = Math.max(1, gap(until));
  return { left, days, bills: L.cents(-out), next: next || null, until, each: Math.floor(Math.max(0, left) / days) };
}
if (typeof module !== 'undefined') module.exports = { timesOf, planMoney, dailyLeft };

const PM = { edit: null, tr: null, tn: '', ta: '', td: '', bad: '' };
const pmSet = (p) => { Object.assign(PM, p); draw(); };
const planPrefs = () => Store.data.prefs.get('plan') || {}, savePlan = (p) => Store.put('prefs', 'plan', { ...p, t: Date.now() }), OWN = ['MariBank', 'GCash', 'Cash'];
const planEnd = () => { const t = L.calDay(Date.now()), to = planPrefs().to; return to && to >= t ? to : L.addDays(t, 30); };
function atomeBills() { // the closed bill, and the one still filling up
  const cal = L.calDay(Date.now()), all = rows('spends').filter((x) => x.p === 'Atome');
  return [-1, 0].map((n) => { const b = L.bill(cal, n), mark = Store.data.bills.get(b.to) || Store.data.bills.get(L.addDays(b.to, 1)); return { ...b, a: L.sum(all.filter((x) => L.inside(x.c, b))), open: n === 0, paid: !!mark?.paid, paidAt: mark?.t || 0 }; });
}
// The what ifs. They stay until you remove or buy them, and never count as purchases. One whose day has passed counts as today.
const tryList = () => rows('tries').sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.t - b.t);
const tryDay = (x) => { const t = L.calDay(Date.now()); return x.d < t ? t : x.d; };
const triesOn = () => tryList().filter((x) => !x.off).map((x) => ({ ...x, d: tryDay(x) }));
function dropTry(id) { const { id: _, ...was } = { ...Store.data.tries.get(id) }; Store.remove('tries', id); toast('Removed', () => { Store.put('tries', id, was); set({ toast: null }); }); }
const buyTry = (x) => { pmSet({ tr: null, bad: '' }); set({ edit: { col: 'spends', ...NEW(), n: x.n, a: String(x.a), tryId: x.id }, saved: null, bad: false }); };
const openTry = (id) => { const x = Store.data.tries.get(id); if (x) pmSet({ bad: '', tr: { id, n: x.n, a: String(x.a), d: x.d } }); };
function TryRow({ x, to }) {
  const name = x.n || 'What if', late = x.d < L.calDay(Date.now());
  return html`<div class=${'todo tryrow' + (x.off ? ' out' : '')}><button type="button" class="tick" role="checkbox" aria-checked=${!x.off} aria-label=${`Count ${name}`} title=${x.off ? 'Count it' : 'Leave it out'} onClick=${() => Store.put('tries', x.id, { off: x.off ? null : true })}><i><${Icon} n="check" s="14"/></i></button>
    <div class="grow"><button type="button" class="item" aria-label=${`Change ${name}`} onClick=${() => openTry(x.id)}><span>${name}<small>${L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' })}${late ? ', counts as today' : tryDay(x) > to ? `, after ${L.short(to)}, so not in the total yet` : ''}</small></span><b>${L.peso(x.a)}</b></button><button type="button" class="link quiet" aria-label=${`Bought ${name}`} onClick=${() => buyTry(x)}>Bought it</button></div>
    <button type="button" class="help" aria-label=${'Remove ' + name} title="Remove" onClick=${() => dropTry(x.id)}><${Icon} n="x" s="16"/></button></div>`;
}
function TryDialog() {
  const ref = useRef(), e = PM.tr, on = (p) => pmSet({ bad: '', tr: { ...PM.tr, ...p } }), close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  const read = () => { const a = L.number(e.a); if (!(a > 0)) return pmSet({ bad: 'Type how much it costs.' }); if (!e.d) return pmSet({ bad: 'Pick the date.' }); return { n: e.n.trim(), a, d: e.d }; };
  const save = (ev) => { ev.preventDefault(); const x = read(); if (x) { Store.put('tries', e.id, x); close(); } };
  const buy = () => { const x = read(); if (x) { Store.put('tries', e.id, x); buyTry({ id: e.id, ...x }); } };
  return html`<dialog ref=${ref} aria-label="What if" onClose=${() => pmSet({ tr: null, bad: '' })}><form class="stack" onSubmit=${save}><h2>Change this what if</h2>
    <input id="try-edit-n" aria-label="What you might buy" placeholder="New headphones" autocomplete="off" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/><input id="try-edit-a" class="big" aria-label="How much" inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${e.a} onInput=${(ev) => on({ a: ev.target.value })}/>
    <label class="between"><span>When</span><input id="try-edit-d" class="date" type="date" value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label>
    ${PM.bad && html`<p role="alert">${PM.bad}</p>`}<button class="main">Save</button><button type="button" class="line full" onClick=${buy}><${Icon} n="bag" s="18"/>Bought it</button><div class="two"><button type="button" class="line" onClick=${() => { close(); dropTry(e.id); }}>Remove</button><button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
function moneyPlan(tries = triesOn()) {
  const v = planPrefs(), owe = v.owe ? L.sum(owedList().map((x) => ({ a: x.split.their }))) : 0;
  return planMoney({ bal: v.bal || {}, spends: rows('spends'), flows: rows('flows'), atome: atomeBills(), later: laterBills(), owed: owe, to: planEnd(), today: L.calDay(Date.now()), tries });
}
// Looks two months ahead for the next income, whatever date the plan ends on.
function perDay() {
  const v = planPrefs(), t = L.calDay(Date.now()); if (!Object.values(v.bal || {}).some((b) => L.has(b?.a))) return null;
  const m = planMoney({ bal: v.bal, spends: rows('spends'), flows: rows('flows'), atome: atomeBills(), later: laterBills(), to: L.addDays(t, 62), today: t }), look = dailyLeft({ ...m, today: t, to: planEnd() }); return look;
}
function PerDay() {
  const x = perDay(); if (!x) return null; const until = x.next ? `${x.next.n || 'your next income'} on ${L.short(x.next.d)}` : L.short(L.addDays(x.until, -1));
  return html`<div id="per-day" class="card"><small>Left for each day</small><strong>${L.peso(x.each)}</strong><small>${x.left > 0 ? `${L.peso(x.left)} over ${some(x.days, 'day')}, until ${until}` : `The bills before ${until} use what you have now`}${x.left > 0 && x.bills > 0 ? `. ${L.peso(x.bills)} for bills is already taken off` : ''}.</small>${!x.next && html`<small>Add your next income in Plan to count to that day.</small>`}</div>`;
}
const newFlow = (inn) => pmSet({ bad: '', edit: { n: '', a: '', in: inn, d: L.calDay(Date.now()), rep: '', p: 'MariBank' } });
function tickFlow(x) {
  if (x.kind === 'later') return payLater(x.bill);
  if (x.kind === 'atome') { const was = Store.data.bills.get(x.to) || { paid: false }; Store.put('bills', x.to, { paid: true, t: Date.now() }); return toast('Marked paid', () => { Store.put('bills', x.to, { paid: !!was.paid, t: was.t || Date.now() }); set({ toast: null }); }); }
  const f = () => Store.data.flows.get(x.id)?.did || {}; Store.put('flows', x.id, { did: { ...f(), [x.d]: Date.now() } });
  toast(x.a > 0 ? 'Marked received' : 'Marked paid', () => { Store.put('flows', x.id, { did: { ...f(), [x.d]: null } }); set({ toast: null }); });
}
function PlanLine({ x }) {
  const can = x.kind === 'flow' || ((x.kind === 'atome' || x.kind === 'later') && !x.open), open = () => { if (x.kind === 'try') return openTry(x.id); if (x.kind !== 'flow') return; const { id, ...f } = { id: x.id, ...Store.data.flows.get(x.id) }; pmSet({ bad: '', edit: { id, ...f, a: String(f.a), rep: f.rep || '', on: x.d } }); };
  const note = [(x.kind === 'atome' || x.kind === 'later') && (x.open ? 'so far' : 'closed'), x.kind === 'try' && 'what if', x.rep && REPEATS[x.rep].toLowerCase()].filter(Boolean).join(', ');
  return html`<div class=${'todo planline' + (x.kind === 'try' ? ' try' : '')}>${can ? html`<button class="tick" role="checkbox" aria-checked="false" aria-label=${`${x.a > 0 ? 'Received' : 'Paid'}: ${x.n}, ${L.short(x.d)}`} title=${x.a > 0 ? 'Received' : 'Paid'} onClick=${() => tickFlow(x)}><i><${Icon} n="check" s="14"/></i></button>` : html`<span class="tick"></span>`}
    <button class="item" disabled=${x.kind !== 'flow' && x.kind !== 'try'} onClick=${open}><span>${x.n}<small>${L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' })}${note && ', ' + note}</small></span><span class="amounts"><b>${x.a > 0 ? '+' : '−'}${L.peso(Math.abs(x.a))}</b><small>${pesoLeft(x.left)}</small></span></button></div>`;
}
const pesoLeft = (n) => (n < 0 ? '−' : '') + L.peso(Math.abs(n));
function PlanView() {
  const v = planPrefs(), bal = v.bal || {}, t = L.calDay(Date.now()), m = moneyPlan(), to = planEnd(), mine = tryList(), plain = m.lines.some((x) => x.kind === 'try') ? moneyPlan([]) : null, any = m.parts.length > 0, owing = L.sum(owedList().map((x) => ({ a: x.split.their })));
  const put = (p) => (a) => savePlan({ bal: { ...planPrefs().bal, [p]: a === null ? null : { a, t: Date.now(), d: L.calDay(Date.now()) } } }), money = (s) => { if (!s.trim()) return null; const n = L.number(s); return n >= 0 ? n : undefined; };
  const tryIt = (e) => { e.preventDefault(); const a = L.number(PM.ta); if (!(a > 0)) return pmSet({ bad: 'Type how much it costs.' }); Store.put('tries', uid(), { n: PM.tn.trim(), a, d: PM.td || t, t: Date.now() }); pmSet({ tn: '', ta: '', td: '', bad: '' }); };
  return html`<header class="money"><${MoneyViews}/><div class="between"><p>${any ? `Left on ${L.short(to)}` : 'Your plan'}</p><${Arrange} tab="money"/></div><h1 class="sum" id="plan-end">${any ? pesoLeft(m.end) : '–'}</h1>
      <p id="plan-low">${any ? `${m.low.d ? `Lowest: ${pesoLeft(m.low.a)}, on ${L.short(m.low.d)}` : `Lowest: ${pesoLeft(m.low.a)}, today`}${plain ? `. Without the what ifs, ${pesoLeft(plain.end)}` : ''}` : 'Type what you have now to start.'}</p></header>
  <div class="cols"><section><${PerDay}/><div class="stack" id="plan-now"><div><${Name} i="wallet">What you have now<//><small>Type it from your bank app. Purchases you log after that come off by themselves.</small></div>
      ${OWN.map((p) => { const x = m.parts.find((y) => y.p === p); return html`<div key=${p}><label class="between"><span class="paid"><${PAY[p]} s="20"/>${p}</span><span class="kg money1">₱ <${Auto} aria-label=${`Money in ${p}`} inputmode="decimal" placeholder="0" autocomplete="off" value=${x ? x.a : null} check=${money} save=${put(p)}/></span></label>${x && html`<small>${x.a !== x.typed ? `You typed ${L.peso(x.typed)} on ${L.short(x.d)}` : `Typed ${x.d === t ? 'today' : 'on ' + L.short(x.d)}`}</small>`}</div>`; })}</div>
    <label class="between"><span>Look ahead to</span><input id="plan-to" class="date" type="date" min=${t} value=${to} onChange=${(e) => e.target.value >= t && savePlan({ to: e.target.value })}/></label>
    ${owing > 0 && html`<label class="check1"><input id="plan-owe" type="checkbox" checked=${!!v.owe} onChange=${(e) => savePlan({ owe: e.target.checked })}/><span>Count what your wife owes you, ${L.peso(owing)}</span></label>`}
    <form class="stack" id="plan-try" onSubmit=${tryIt}><div><${Name} i="idea">What if I buy…<//><small>It stays here so you can plan ahead, and never counts as a purchase. Untick one to leave it out.</small></div><input aria-label="What you might buy" placeholder="New headphones" autocomplete="off" value=${PM.tn} onInput=${(e) => pmSet({ tn: e.target.value })}/><div class="two"><input id="try-a" aria-label="How much" inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${PM.ta} onInput=${(e) => pmSet({ ta: e.target.value, bad: '' })}/><input id="try-d" aria-label="When" type="date" min=${t} value=${PM.td || t} onInput=${(e) => pmSet({ td: e.target.value })}/></div>${PM.bad && !PM.edit && !PM.tr && html`<p role="alert">${PM.bad}</p>`}<button class="line full">Add to plan</button>${mine.length > 0 && html`<div id="tries">${mine.map((x) => html`<${TryRow} key=${x.id} x=${x} to=${to}/>`)}</div>`}</form></section>
  <section><div class="two"><button class="line" onClick=${() => newFlow(true)}><${Icon} n="plus" s="18"/>Income</button><button class="line" onClick=${() => newFlow(false)}><${Icon} n="plus" s="18"/>Bill</button></div>
    <div id="plan-lines">${any && html`<div class="between tight"><b>Now</b><b>${pesoLeft(m.start)}</b></div>`}${m.lines.map((x) => html`<${PlanLine} key=${x.key} x=${x}/>`)}${!m.lines.length && html`<p>Add your next income and the bills coming up. Your Atome and SPayLater bills fill in by themselves.</p>`}</div>
    ${m.lines.length > 0 && html`<small>The smaller number is what's left after each one. Tick one when it comes in or gets paid. Everyday spending isn't guessed.</small>`}</section></div>`;
}
function FlowDialog() {
  const ref = useRef(), e = PM.edit, on = (p) => pmSet({ bad: '', edit: { ...PM.edit, ...p } }), close = () => ref.current.close(), word = e.in ? 'income' : 'bill';
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { ev.preventDefault(); const a = L.number(e.a), n = e.n.trim(); if (!n) return pmSet({ bad: 'Give it a name.' }); if (!(a > 0)) return pmSet({ bad: 'Type the amount.' }); if (!e.d) return pmSet({ bad: 'Pick the date.' }); Store.put('flows', e.id || uid(), { n, a, in: e.in, d: e.d, rep: e.rep || null, p: e.p || 'MariBank', ...(e.id ? {} : { t: Date.now() }) }); close(); };
  const back = (doc, id) => () => { Store.put('flows', id, doc); set({ toast: null }); };
  const drop = () => { const doc = Store.data.flows.get(e.id); Store.remove('flows', e.id); close(); toast('Deleted', back(doc, e.id)); }, stop = () => { const was = Store.data.flows.get(e.id).end || null; Store.put('flows', e.id, { end: L.addDays(e.on, -1) }); close(); toast('Stopped from ' + L.short(e.on), back({ end: was }, e.id)); }, skip = () => { const did = Store.data.flows.get(e.id).did || {}; Store.put('flows', e.id, { did: { ...did, [e.on]: 1 } }); close(); toast('Skipped once', back({ did: { ...did, [e.on]: null } }, e.id)); };
  return html`<dialog ref=${ref} aria-label=${e.in ? 'Income' : 'Bill'} onClose=${() => pmSet({ edit: null, bad: '' })}><form class="stack" onSubmit=${save}><h2>${e.id ? 'Change this ' + word : 'Add ' + (e.in ? 'an income' : 'a bill')}</h2>
    <input id="flow-n" aria-label="Name" placeholder=${e.in ? 'Salary' : 'Internet'} autocomplete="off" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/><input id="flow-a" class="big" aria-label="Amount" inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${e.a} onInput=${(ev) => on({ a: ev.target.value })}/>
    <label class="between"><span>${e.rep ? 'First date' : 'Date'}</span><input id="flow-d" class="date" type="date" value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label><label class="between"><span>Repeat</span><select id="flow-rep" value=${e.rep || ''} onChange=${(ev) => on({ rep: ev.target.value })}>${Object.keys(REPEATS).map((k) => html`<option value=${k}>${REPEATS[k]}</option>`)}</select></label>
    <label class="between"><span>${e.in ? 'Goes into' : 'Comes from'}</span><select id="flow-p" value=${e.p || 'MariBank'} onChange=${(ev) => on({ p: ev.target.value })}>${OWN.map((p) => html`<option value=${p}>${p}</option>`)}</select></label>
    ${PM.bad && html`<p role="alert">${PM.bad}</p>`}<button class="main">${e.id ? 'Save' : 'Add'}</button>${e.id && e.rep && html`<div class="two"><button type="button" class="line" onClick=${skip}>Skip ${L.short(e.on)}</button><button type="button" class="line" onClick=${stop}>Stop from here</button></div>`}<div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${drop}>Delete${e.rep ? ' all' : ''}</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
