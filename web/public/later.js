// SPayLater: a bill runs from the 25th to the 24th and is due on the 5th after that. A purchase is paid in one go, or over three bills in a row.
const onDate = (y, m, d) => L.ymd(new Date(y, m, d, 12));
const laterBill = (s, off = 0) => { const d = L.parse(s), y = d.getFullYear(), m = d.getMonth() + (d.getDate() > 24 ? 1 : 0) + off; return { from: onDate(y, m - 1, 25), to: onDate(y, m, 24), due: onDate(y, m + 1, 5) }; };
const dueAfter = (due, n) => { const d = L.parse(due); return onDate(d.getFullYear(), d.getMonth() + n, 5); };
const billOfDue = (due) => laterBill(L.addDays(due, -15)), laterKey = (due) => 'sp-' + due;
// The payments of a purchase. Each one is rounded down to the centavo, and the last one takes what is left over.
function laterParts(x) {
  const n = x.sp?.n || 1, first = x.sp?.first || laterBill(x.c).due, all = Math.round(x.a * 100), each = Math.floor(all / n);
  return [...Array(n)].map((_, i) => ({ k: i + 1, of: n, due: dueAfter(first, i), a: (i === n - 1 ? all - each * (n - 1) : each) / 100 }));
}
// An item typed in from a bill: which payment it was there, and the ones that still follow. a is one payment.
const typedParts = (x) => [...Array(x.of - x.k + 1)].map((_, i) => ({ k: x.k + i, of: x.of, due: dueAfter(x.due, i), a: x.a }));
// Every bill with what is on it. buys: purchases paid with SPayLater. typed: items typed in from a bill. marks: what was saved about a bill, by its key.
// Once you typed what the app says, that amount counts, plus what you bought after typing it.
function laterBook({ buys, typed, marks, today }) {
  const closed = laterBill(today, -1).due, open = laterBill(today).due, mark = (due) => marks.get(laterKey(due)) || {}, bills = new Map();
  const at = (due) => bills.get(due) || bills.set(due, { ...billOfDue(due), key: laterKey(due), items: [], sum: 0, extra: 0 }).get(due); at(closed); at(open);
  const all = [...buys.map((x) => ({ x, col: 'spends', parts: laterParts(x) })), ...typed.map((x) => ({ x, col: 'later', parts: typedParts(x) }))].map((e) => {
    const end = e.x.sp?.gone ? 'gone' : e.x.sp?.early ? 'early' : '', kept = e.x.sp?.kept || 0, parts = e.parts.map((p, i) => ({ ...p, off: end && i >= kept ? end : '', paid: !!mark(p.due).paid || p.due < closed }));
    return { ...e, end, parts, total: L.sum(parts), left: L.sum(parts.filter((p) => !p.off && !p.paid)), rest: L.sum(parts.filter((p) => p.off)) };
  });
  all.forEach((e) => e.parts.forEach((p) => {
    const m = mark(p.due), b = at(p.due), said = L.has(m.said); if (!p.off) { b.items.push({ e, p }); b.sum += p.a; }
    if (said && e.col === 'spends' && !p.off && e.x.t > m.saidAt && e.x.c >= m.saidOn) b.extra += p.a;
    if (said && p.off && e.x.t <= m.saidAt && e.x.sp.at > m.saidAt) b.extra -= p.a;
  }));
  marks.forEach((m, k) => { if (k.startsWith('sp-') && (L.has(m.said) || m.paid)) at(k.slice(3)); });
  const list = [...bills.values()].map((b) => { const m = mark(b.due), sum = L.cents(b.sum), said = L.has(m.said) ? m.said : null; return { ...b, sum, said, a: said === null ? sum : Math.max(0, L.cents(said + b.extra)), open: b.to >= today, paid: !!m.paid, paidAt: m.at || 0, items: b.items.sort((p, q) => q.e.x.t - p.e.x.t) }; }).sort((a, b) => a.due < b.due ? -1 : 1);
  return { all, bills: list, closed, open, coming: list.filter((b) => b.due >= closed && !b.paid && b.a > 0) };
}
if (typeof module !== 'undefined') module.exports = { laterBill, laterParts, typedParts, laterBook, dueAfter };

let bookMemo = {};
function book() {
  const { spends, later, bills } = Store.data, t = L.calDay(Date.now()); if (bookMemo.spends === spends && bookMemo.later === later && bookMemo.bills === bills && bookMemo.t === t) return bookMemo.v;
  const v = laterBook({ buys: rows('spends').filter((x) => x.p === 'SPayLater'), typed: rows('later'), marks: bills, today: t }); bookMemo = { spends, later, bills, t, v }; return v;
}
const laterOne = (due) => book().bills.find((b) => b.due === due) || { ...billOfDue(due), key: laterKey(due), items: [], sum: 0, a: 0, said: null, paid: false, open: billOfDue(due).to >= L.calDay(Date.now()) };
// What the Plan takes off: the bills to come, the ones paid, and what was paid early.
const laterBills = () => { const b = book(); return [...b.bills.filter((x) => x.paid || x.due >= b.closed), ...b.all.filter((e) => e.end === 'early' && e.rest > 0).map((e) => ({ due: e.x.sp.early, a: e.rest, paid: true, paidAt: e.x.sp.at }))]; };
// The closed bill, from five days before it is due until it is marked paid.
function laterDue() {
  if (!featureOn('money')) return null; const cal = L.calDay(Date.now()), b = laterOne(book().closed);
  return b.a > 0 && cal >= L.addDays(b.due, -5) && !b.paid ? { ...b, cal } : null;
}
const billsDue = () => [[atomeDue(), 'Atome'], [laterDue(), 'SPayLater']].filter((x) => x[0]).map(([b, p]) => ({ ...b, p })).sort((a, b) => a.due < b.due ? -1 : 1);
function payLater(b, paid = true) {
  const was = { paid: false, at: null, ...Store.data.bills.get(b.key) }, now = Date.now(); Store.put('bills', b.key, { paid, at: paid ? now : null, t: now });
  toast(paid ? 'Marked paid' : 'Not paid', () => { Store.put('bills', b.key, { paid: was.paid, at: was.at ?? null, t: Date.now() }); set({ toast: null }); });
}
function payAtome(b, paid = true) { const save = (v) => Store.put('bills', b.to, { paid: v, t: Date.now() }); save(paid); toast(paid ? 'Marked paid' : 'Not paid', () => { save(!paid); set({ toast: null }); }); }
const BillsDue = () => billsDue().map((b) => html`<div class="bill" key=${b.p}><div><b class="paid"><${PAY[b.p]}/>${b.p}, ${L.peso(b.a)}</b><small>${b.cal > b.due ? 'Was due' : b.cal === b.due ? 'Due today,' : 'Due'} ${L.short(b.due)}</small></div><button class="soft" aria-label=${`Mark the ${b.p} bill paid`} onClick=${() => (b.p === 'Atome' ? payAtome : payLater)(b)}>Mark paid</button></div>`);

// In a list of purchases: when it is paid.
const laterSays = (x) => { const l = laterParts(x); return x.sp?.gone ? 'returned' : x.sp?.early ? 'paid early' : l.length > 1 ? `${l.length} × ${L.peso(l[0].a)}, from ${L.short(l[0].due)}` : `due ${L.short(l[0].due)}`; };
// The part of the purchase form that only SPayLater has.
function LaterFields({ f, on, pre }) {
  const put = (p) => { S.bad = false; on({ ...f, ...p }); }, a = totalOf(f), list = a > 0 ? laterParts({ a, c: laterDate(f), sp: { n: f.ln || 1, first: laterFirst(f) } }) : [];
  return html`<div class="laterbox" id=${pre + 'later'}><div class="pick" role="group" aria-label="Pay over" style="--n:2">${[1, 3].map((n) => html`<button type="button" key=${n} aria-pressed=${(f.ln || 1) === n} onClick=${() => put({ ln: n })}>${n === 1 ? '1 month' : '3 months'}</button>`)}</div>
    ${list.length > 0 ? html`<div role="status">${list.map((p) => html`<div class="between" key=${p.k}><span>${L.short(p.due)}</span><b>${L.peso(p.a)}</b></div>`)}</div>` : html`<small>Type the amount to see the payments.</small>`}
    ${f.split !== 'items' && html`<label class="between feerow"><span>Fee, if there is one</span><input id=${pre + 'later-fee'} aria-label="Fee" inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${f.lf || ''} onInput=${(e) => put({ lf: e.target.value })}/></label>`}</div>`;
}
// The calendar date that decides the first bill. A new date brings back the usual first payment.
const laterDate = (f) => f.id && (!f.date || f.date === f.was) ? f.cal || f.was : !f.date || (!f.id && f.date === today()) ? L.calDay(Date.now()) : f.date;
const laterFirst = (f) => f.id && (!f.date || f.date === f.was) ? f.sp?.first || null : null;
// Every part is written each time, so nothing old lingers.
const saveLater = (f) => f.p === 'SPayLater' ? { sp: { n: f.ln || 1, fee: laterFee(f), first: laterFirst(f), early: f.sp?.early || null, gone: f.sp?.gone || null, kept: f.sp?.kept || 0, at: f.sp?.at || null } } : f.sp ? { sp: null } : {};

// The Bills view. page: what is open on a phone. A laptop shows the bill beside the list.
const BL = { page: '', due: '', id: '', off: 0, n: '', a: '', k: '1 of 3', bad: '' };
const blSet = (p) => { Object.assign(BL, { bad: '' }, p); draw(); if (p.page !== undefined) toTop(); };
const nextLater = () => { const b = book(); return b.coming[0] || laterOne(b.open); };
function atomeBill(off) {
  const b = L.bill(L.calDay(Date.now()), off), items = rows('spends').filter((x) => x.p === 'Atome' && L.inside(x.c, b)).sort((x, y) => x.c === y.c ? y.t - x.t : x.c < y.c ? 1 : -1);
  return { ...b, off, items, a: L.sum(items), paid: !!billPaid(b), open: b.to >= L.calDay(Date.now()) };
}
const nextAtome = () => { const b = atomeBill(-1); return b.a > 0 && !b.paid ? b : atomeBill(0); };
const MarkPaid = ({ b, full }) => { const pay = b.key ? payLater : payAtome; return html`<button class=${'soft markpaid' + (full ? ' full' : '')} aria-pressed=${!!b.paid} onClick=${() => pay(b, !b.paid)}><${Icon} n="check" s="16"/>${b.paid ? 'Paid' : 'Mark paid'}</button>`; };
const billWhen = (b) => b.open ? `So far, closes ${L.short(b.to)}` : `${some(b.items.length, 'item')}`;
function BillCard({ p, b, open }) {
  return html`<div class="billcard" role="group" aria-label=${p + ' bill'}><div class="between"><b class="paid"><${PAY[p]} s="24"/>${p}</b><strong>${L.peso(b.a)}</strong></div>
    <div class="between"><div><small>${billWhen(b)}</small><small>Due ${L.short(b.due)}</small></div><div class="arrows">${!b.open && b.a > 0 && html`<${MarkPaid} b=${b}/>`}<button aria-label=${`Open the ${p} bill`} title="Open" onClick=${open}><${Icon} n="right"/></button></div></div></div>`;
}
// What is still to pay in each month, on both.
function BillMonths({ atome, later }) {
  const at = new Map(), add = (b, k) => { const m = b.due.slice(0, 7), x = at.get(m) || { A: 0, S: 0 }; x[k] += b.a; at.set(m, x); };
  atome.forEach((b) => add(b, 'A')); later.forEach((b) => add(b, 'S')); if (!at.size) return null;
  const list = [...at].sort((a, b) => a[0] < b[0] ? -1 : 1), max = Math.max(...list.map(([, x]) => x.A + x.S));
  return html`<div id="bill-months"><b>Month by month</b><div class="monthbars">${list.map(([m, x]) => html`<div key=${m}><span>${L.say(m + '-01', { month: 'short' })}</span><i aria-hidden="true">${x.A > 0 && html`<u data-pay="Atome" style=${`width:${x.A / max * 100}%`}></u>`}${x.S > 0 && html`<u data-pay="SPayLater" style=${`width:${x.S / max * 100}%`}></u>`}</i><b>${L.peso(L.cents(x.A + x.S))}</b></div>`)}</div>
    <div class="keys">${later.length > 0 && html`<small><u data-pay="SPayLater"></u>SPayLater</small>`}${atome.length > 0 && html`<small><u data-pay="Atome"></u>Atome${atome.some((b) => b.open) ? ' so far' : ''}</small>`}</div></div>`;
}
function BillsView() {
  const sp = nextLater(), at = nextAtome(), atome = [atomeBill(-1), atomeBill(0)].filter((b) => b.a > 0 && !b.paid), later = book().coming, next = [[sp, 'SPayLater'], [at, 'Atome']].filter(([b]) => b.a > 0).sort((a, b) => a[0].due < b[0].due ? -1 : 1)[0], left = L.sum([...atome, ...later]);
  const body = BL.page === 'atome' ? html`<${AtomePage}/>` : BL.page === 'one' && book().all.some((e) => e.x.id === BL.id) ? html`<${OnePage} e=${book().all.find((e) => e.x.id === BL.id)}/>` : BL.page === 'type' ? html`<${TypePage}/>` : html`<${LaterPage}/>`;
  const openLater = () => blSet({ page: 'spay', due: '' }), openAtome = () => blSet({ page: 'atome', off: at.off });
  return html`<div class=${'bills' + (BL.page ? ' open' : '')}><header class="money"><${MoneyViews}/><div class="between"><p>Next to pay</p><div class="arrows"><button aria-label="Add purchase" title="Add purchase" onClick=${() => set({ edit: { col: 'spends', ...NEW(), p: 'SPayLater' }, saved: null })}><${Icon} n="plus"/></button><${Arrange} tab="money"/></div></div>
      <h1 class="sum">${L.peso(next ? next[0].a : 0)}</h1><p>${next ? `${next[1]}, ${next[0].due < L.calDay(Date.now()) ? 'was due' : 'due'} ${L.say(next[0].due, { weekday: 'short', month: 'short', day: 'numeric' })}` : 'Nothing to pay right now'}</p></header>
    <div class="cols"><section class="billlist"><div class="stack">${(at.a > 0 && at.due < sp.due ? ['Atome', 'SPayLater'] : ['SPayLater', 'Atome']).map((p) => p === 'Atome' ? html`<${BillCard} key=${p} p=${p} b=${at} open=${openAtome}/>` : html`<${BillCard} key=${p} p=${p} b=${sp} open=${openLater}/>`)}</div>
      <${BillMonths} atome=${atome} later=${later}/>${left > 0 && html`<div class="between alltopay"><span>Left to pay in all</span><b>${L.peso(left)}</b></div>`}</section>
    <section class="billpage">${body}</section></div></div>`;
}
const BillBack = ({ label = 'Back to Bills', to = '', deep }) => html`<button class=${'billback' + (deep ? ' deep' : '')} aria-label=${label} title=${label} onClick=${() => blSet({ page: to })}><${Icon} n="left"/></button>`;
const BillSteps = ({ back, on, first, last }) => html`<div class="arrows"><button aria-label="Earlier bill" title="Earlier bill" disabled=${first} onClick=${back}><${Icon} n="left"/></button><button aria-label="Later bill" title="Later bill" disabled=${last} onClick=${on}><${Icon} n="right"/></button></div>`;
const Dots3 = ({ p }) => p.of > 1 && html`<span class="parts" aria-hidden="true">${[...Array(p.of)].map((_, i) => html`<u key=${i} class=${i < p.k ? 'on' : ''}></u>`)}</span>`;
const partSays = (p) => p.of === 1 ? 'Paid in one go' : `${p.k} of ${p.of}${p.k === p.of ? ', last one' : ''}`;
const LaterIcon = ({ x }) => html`<i class=${'lead' + hue('cat', x.cat)}><${Icon} n=${ICON[x.cat] || 'bag'} s="18"/></i>`;
function LaterPage() {
  const k = book(), b = BL.due ? laterOne(BL.due) : nextLater(), move = (n) => () => blSet({ due: dueAfter(b.due, n) }), gap = b.said === null ? 0 : L.cents(b.a - b.sum);
  const first = b.due <= k.bills[0].due, last = b.due >= k.bills[k.bills.length - 1].due;
  const says = (s) => { if (!s.trim()) return null; const n = L.number(s); return n >= 0 ? n : undefined; }, save = (said) => { const now = Date.now(); Store.put('bills', b.key, { said, saidAt: now, saidOn: L.calDay(now), t: now }); };
  return html`<div class="billhead"><div class="between"><div class="billname"><${BillBack}/><b class="paid"><${SPayLater} s="24"/>SPayLater</b></div><${BillSteps} back=${move(-1)} on=${move(1)} first=${first} last=${last}/></div><h2 class="sum" id="later-sum">${L.peso(b.a)}</h2><p>${L.short(b.from)} to ${L.short(b.to)}, due ${L.short(b.due)}</p></div>
    ${(b.paid || (!b.open && b.a > 0)) && html`<${MarkPaid} b=${b} full/>`}
    <div id="later-items"><b>${b.open ? 'On this bill so far' : 'On this bill'}</b>${b.items.map(({ e, p }) => html`<button class="item" key=${e.x.id} onClick=${() => blSet({ page: 'one', id: e.x.id, due: b.due })}><${LaterIcon} x=${e.x}/><span>${e.x.n || e.x.cat}<small class="partline"><${Dots3} p=${p}/>${partSays(p)}</small></span><b>${L.peso(p.a)}</b></button>`)}${!b.items.length && html`<p>${b.a > 0 ? 'No items typed in yet.' : 'Nothing on this bill.'}</p>`}</div>
    <div class="saybox"><label class="between"><span>Your SPayLater app says</span><span class="kg money1">₱ <${Auto} key=${b.key} id="later-said" aria-label="The amount in your SPayLater app" inputmode="decimal" placeholder="0" autocomplete="off" value=${b.said} check=${says} save=${save}/></span></label>
      <small role="status">${b.said === null ? 'Type it to check if anything is missing here. Orbit then goes by that amount.' : gap === 0 ? html`<${Icon} n="check" s="15"/>Same as Orbit. Nothing is missing.` : gap > 0 ? `${L.peso(gap)} of it isn't in the list yet.` : `The list has ${L.peso(-gap)} more. A payment may belong to another bill, or something was returned.`}</small></div>
    <button class="line full" onClick=${() => blSet({ page: 'type', due: b.due, n: '', a: '' })}><${Icon} n="pencil" s="18"/>Add what is missing</button>`;
}
function AtomePage() {
  const b = atomeBill(BL.off);
  return html`<div class="billhead"><div class="between"><div class="billname"><${BillBack}/><b class="paid"><${Atome} s="24"/>Atome</b></div><${BillSteps} back=${() => { Store.need('spends'); Store.need('bills'); blSet({ off: BL.off - 1 }); }} on=${() => blSet({ off: BL.off + 1 })} last=${BL.off >= 0}/></div><h2 class="sum" id="atome-sum">${L.peso(b.a)}</h2><p>${L.short(b.from)} to ${L.short(b.to)}, due ${L.short(b.due)}</p></div>
    ${!b.open && b.a > 0 && html`<${MarkPaid} b=${b} full/>`}
    <div><b>${b.open ? 'On this bill so far' : 'On this bill'}</b>${b.items.map((x) => html`<${Spend} key=${x.id} x=${{ ...x, c: x.cat, cal: x.c }} sub=${x.cat + ', ' + L.short(x.c)}/>`)}${!b.items.length && html`<p>No Atome purchases on this bill.</p>`}</div>`;
}
// One purchase: what is paid, what comes next, and what changed about it.
function OnePage({ e }) {
  const { x, parts } = e, next = parts.find((p) => !p.off && !p.paid), typedIn = e.col === 'later', live = parts.filter((p) => !p.off), t = L.calDay(Date.now());
  const save = (sp, say) => { const was = x.sp || null; Store.put(e.col, x.id, { sp: { n: 1, fee: 0, first: null, early: null, gone: null, kept: 0, at: null, ...was, ...sp } }); toast(say, () => { Store.put(e.col, x.id, { sp: was }); set({ toast: null }); }); };
  const kept = () => parts.filter((p) => p.paid && !p.off).length, usual = laterBill(x.c || t).due, first = parts[0].due;
  const shift = (n) => () => { const to = dueAfter(first, n); save({ first: to === usual ? null : to }, `First payment on ${L.short(to)}`); };
  const row = (p, i, all) => html`<li key=${p.k} class=${p === next ? 'upnext' : p.paid ? 'past' : ''}><i></i><div><b>${L.short(p.due)}</b><small>${p.of > 1 ? partSays(p) : 'One payment'}${p.paid ? ', paid' : p === next ? ', next' : ''}</small></div><b>${L.peso(p.a)}</b></li>`;
  return html`<div class="billhead"><div class="between"><div class="billname"><${BillBack} label="Back to the bill" to="spay" deep/><b>${x.n || x.cat}</b></div>${!typedIn && html`<div class="arrows"><button aria-label="Change it" title="Change it" onClick=${() => openSpend({ ...x, c: x.cat, cal: x.c })}><${Icon} n="pencil"/></button></div>`}</div><h2 class="sum">${L.peso(e.total)}</h2><p class="paid"><${SPayLater} s="18"/>${typedIn ? 'Typed in from a bill' : `SPayLater, bought ${L.short(x.c)}`}</p></div>
    <div><div class="between"><b>${typedIn && parts.length < parts[0].of ? some(parts.length, 'payment') + ' from here' : some(parts.length, 'payment')}</b><small>${e.end ? '' : e.left > 0 ? L.peso(e.left) + ' left' : 'All paid'}</small></div>
      <ol class="paysteps">${live.map(row)}${e.end && html`<li class="past"><i></i><div><b>${L.short(x.sp.gone || x.sp.early)}</b><small>${e.end === 'gone' ? 'Returned, so the rest is off your bills' : 'Paid early, all that was left'}</small></div><b>${e.end === 'gone' ? '' : L.peso(e.rest)}</b></li>`}</ol></div>
    ${!typedIn && html`<div class="stack onedetail"><div class="between"><span class="between"><${LaterIcon} x=${x}/>${x.cat}</span><small class="between"><${Icon} n=${ICON[x.k]} s="15"/>${x.k}</small></div>${x.sp?.fee > 0 && html`<small>With a fee of ${L.peso(x.sp.fee)}.</small>`}<small>${x.sp?.gone ? "It was returned, so it doesn't count as spending." : `The whole ${L.peso(x.a)} counts as spending on ${L.short(x.d)}${x.split && x.split.how !== 'later' ? `, and your part is ${L.peso(L.cents(x.a - x.split.their))}` : ''}. The payments only show in Bills and Plan.`}</small></div>`}
    ${typedIn && html`<small>It fills in your bills and doesn't count as new spending.</small>`}
    <div class="stack">${!e.end && !typedIn && !kept() && html`<button class="line full" onClick=${shift(1)}>Move the first payment to ${L.short(dueAfter(first, 1))}</button>`}${!e.end && !typedIn && !kept() && first > usual && html`<button class="line full" onClick=${shift(-1)}>Move it back to ${L.short(dueAfter(first, -1))}</button>`}
      ${!e.end && e.left > 0 && html`<button class="line full" onClick=${() => save({ early: t, kept: kept(), at: Date.now() }, 'Paid early')}>Paid all of it early</button>`}${!e.end && html`<button class="line full" onClick=${() => save({ gone: t, kept: kept(), at: Date.now() }, 'Returned')}>Returned it</button>`}
      ${e.end && html`<button class="line full" onClick=${() => save({ early: null, gone: null, kept: 0, at: null }, 'Back on your bills')}>${e.end === 'gone' ? "I didn't return it" : "I didn't pay it early"}</button>`}${typedIn && html`<button class="line full" onClick=${() => { BL.page = 'spay'; dropTyped(x); }}>Remove</button>`}</div>`;
}
function dropTyped({ id, ...doc }) { Store.remove('later', id); toast('Removed', () => { Store.put('later', id, doc); set({ toast: null }); }); }
const TYPEAS = { '1 of 3': [1, 3], '2 of 3': [2, 3], '3 of 3': [3, 3], '1 month': [1, 1] };
// Typing in what a bill already has. It saves each item at once, so you can stop anywhere.
function TypePage() {
  const b = laterOne(BL.due || nextLater().due), [k, of] = TYPEAS[BL.k], rest = typedParts({ k, of, due: b.due, a: 0 }).slice(1).map((p) => L.short(p.due)), gap = L.cents(b.a - b.sum), said = b.said !== null;
  const add = (e) => { e.preventDefault(); const n = BL.n.trim(), a = L.number(BL.a); if (!n) return blSet({ bad: 'Type what it is.' }); if (!(a > 0)) return blSet({ bad: 'Type the amount on this bill.' }); Store.put('later', uid(), { n, a, k, of, due: b.due, t: Date.now() }); blSet({ n: '', a: '' }); document.getElementById('type-n')?.focus({ preventScroll: true }); };
  return html`<div class="billhead"><div class="between"><div class="billname"><${BillBack} label="Back to the bill" to="spay" deep/><b>Type in your bill</b></div></div><h2 id="type-left">${!said ? L.peso(b.sum) : gap > 0 ? `${L.peso(gap)} to go` : gap < 0 ? `${L.peso(-gap)} over` : 'All there'}</h2>${said && html`<i class="typebar" aria-hidden="true"><u style=${`width:${b.a ? Math.min(100, b.sum / b.a * 100) : 0}%`}></u></i>`}<p>${said ? `${L.peso(b.sum)} of ${L.peso(b.a)}` : 'In all so far'}, due ${L.short(b.due)}</p></div>
    ${!said && html`<div class="saybox"><label class="between"><span>What the whole bill is</span><span class="kg money1">₱ <${Auto} key=${b.key} id="type-said" aria-label="The amount in your SPayLater app" inputmode="decimal" placeholder="0" autocomplete="off" value=${b.said} check=${(s) => { if (!s.trim()) return null; const n = L.number(s); return n >= 0 ? n : undefined; }} save=${(v) => { const now = Date.now(); Store.put('bills', b.key, { said: v, saidAt: now, saidOn: L.calDay(now), t: now }); }}/></span></label><small>Type it once and Orbit shows how much is left to type in.</small></div>`}
    <form class="laterbox" id="type-in" onSubmit=${add}><div class="typeline"><input id="type-n" aria-label="What is it" placeholder="Item" autocomplete="off" value=${BL.n} onInput=${(e) => blSet({ n: e.target.value })}/><input id="type-a" aria-label="Amount on this bill" inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${BL.a} onInput=${(e) => blSet({ a: e.target.value })}/></div>
      <div class="typechips"><${Pick} words label="Which payment" clear=${false} opts=${Object.keys(TYPEAS)} value=${BL.k} onPick=${(v) => blSet({ k: v })}/></div>${BL.bad && html`<p role="alert">${BL.bad}</p>`}<div class="between"><small>${rest.length ? 'Then ' + rest.join(' and ') : of > 1 ? 'Last one' : 'Only this bill'}</small><button class="main" aria-label="Add item"><${Icon} n="plus" s="18"/>Add</button></div></form>
    <div id="typed">${b.items.map(({ e, p }) => html`<div class="todo" key=${e.x.id}><span class="item"><span>${e.x.n || e.x.cat}<small>${p.of === 1 ? '1 month' : `${p.k} of ${p.of}`}${e.col === 'spends' ? ', from your purchases' : e.x.due !== b.due ? ', from an earlier bill' : ''}</small></span><b>${L.peso(p.a)}</b></span>${e.col === 'later' && e.x.due === b.due && html`<button class="help" aria-label=${'Remove ' + e.x.n} title="Remove" onClick=${() => dropTyped(e.x)}><${Icon} n="x" s="16"/></button>`}</div>`)}</div>
    <small>Saved as you go, so you can stop and carry on later. These items fill in your bills and don't count as new spending.</small>`;
}
