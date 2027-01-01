// Purchases shared with someone. The amount stays what was paid; "their" is the part they owe back.
const SPLIT = 'Split with my wife', NOSPLIT = { split: null, items: [], disc: '', fee: '', back: null, paid: null }, HOW = { '50/50': 'half', 'By item': 'items', 'Split later': 'later' }, WHO = { Mine: 'me', Theirs: 'them', Shared: 'both' };
const Love = ({ s = 14, later }) => html`<svg class=${'love' + (later ? ' later' : '')} role="img" aria-label=${later ? 'To split with my wife' : SPLIT} width=${s} height=${s} viewBox="0 0 24 24"><path d=${I.heart}/></svg>`;
const openSplit = (s) => s ? { split: s.how, items: (s.items || []).map((i) => ({ ...i, a: L.has(i.a) ? String(i.a) : '' })), disc: s.disc ? String(s.disc) : '', fee: s.fee ? String(s.fee) : '' } : NOSPLIT;
const typed = (v) => String(v || '').trim() ? L.number(v) : 0;
const usedItems = (f) => f.items.filter((i) => i.n.trim() || String(i.a).trim());
// What a form adds up to: { total, their, mine }, or bad when a number can't be read.
// SPayLater's own fee is part of the price. By item has its own box for fees.
const laterFee = (f) => f.p === 'SPayLater' && f.split !== 'items' ? typed(f.lf) : 0, priceOf = (f) => L.cents(L.number(f.a) + laterFee(f));
const splitOf = (f) => f.split === 'items' ? L.split(usedItems(f).map((i) => ({ w: i.w, a: L.number(i.a) })), typed(f.disc), typed(f.fee)) : f.split === 'later' ? { total: priceOf(f), their: 0, mine: priceOf(f) } : L.half(priceOf(f));
const totalOf = (f) => f.split === 'items' ? splitOf(f).total : priceOf(f);
// The amount to go back to when you leave By item: what you typed as paid, or what the items came to.
const wasPaid = (f) => f.split !== 'items' ? f.a : f.paid ? String(f.paid) : totalOf(f) > 0 ? String(totalOf(f)) : f.a;
function saveSplit(f) { // every part is written each time, so an old breakdown can't linger
  if (!f.split) return { split: null, back: null };
  const by = f.split !== 'half', r = splitOf(f), n = (v) => v >= 0 ? v : null; // Split later keeps what you already listed
  return { split: { how: f.split, their: r.their, items: by ? usedItems(f).map((i) => ({ n: i.n.trim(), a: n(L.number(i.a)), w: i.w })) : [], disc: by ? n(typed(f.disc)) || 0 : 0, fee: by ? n(typed(f.fee)) || 0 : 0 }, back: f.split === 'later' ? null : f.back || null };
}
// Your own part of each purchase, for everything that is about your spending. The bills use the full amount, and something you returned costs nothing.
const spent = () => rows('spends').map((x) => x.sp?.gone ? { ...x, full: x.a, a: 0 } : x.split && x.split.how !== 'later' ? { ...x, full: x.a, a: L.cents(x.a - x.split.their) } : x);

function SplitFields({ f, on, pre }) {
  const go = (p) => { S.bad = false; on({ ...f, ...p }); }, line = () => ({ n: '', a: '', w: 'me' });
  const start = (how) => { if (how !== f.split) go(splitBy(f, how)); };
  const item = (n, p) => go({ items: f.items.map((x, i) => i === n ? { ...x, ...p } : x) }), r = f.split && splitOf(f), short = f.split === 'items' && f.paid ? L.cents(f.paid - (r.total || 0)) : 0, blank = f.split === 'items' && usedItems(f).some((i) => !(L.number(i.a) >= 0));
  return html`${f.split && html`<div class="split stack"><div class="how3"><${Pick} words label="How to split" clear=${false} opts=${Object.keys(HOW)} value=${Object.keys(HOW).find((k) => HOW[k] === f.split)} onPick=${(v) => start(HOW[v])}/></div>${f.split === 'later' && html`<small>Goes on your To split list in Money. The full amount counts as yours until then.</small>`}
      ${f.split === 'items' && html`${f.items.map((x, n) => html`<div class="splititem" key=${n}><div class="splitline"><input aria-label=${`Item ${n + 1}`} placeholder="Sisig" autocomplete="off" value=${x.n} onInput=${(e) => item(n, { n: e.target.value })}/><input aria-label=${`Price of item ${n + 1}`} inputmode="decimal" placeholder="₱" autocomplete="off" aria-invalid=${S.bad && !(L.number(x.a) >= 0) && !!(x.n.trim() || x.a)} value=${x.a} onInput=${(e) => item(n, { a: e.target.value })}/><button type="button" class="line" aria-label=${`Remove item ${n + 1}`} title="Remove" onClick=${() => go({ items: f.items.filter((_, i) => i !== n) })}><${Icon} n="x" s="16"/></button></div>
          <${Pick} words label=${`Who had item ${n + 1}`} clear=${false} opts=${Object.keys(WHO)} value=${Object.keys(WHO).find((k) => WHO[k] === x.w)} onPick=${(v) => item(n, { w: WHO[v] })}/></div>`)}
        <button type="button" class="line full" onClick=${() => { go({ items: [...f.items, line()] }); setTimeout(() => document.querySelector(`[data-split=${pre || 'main'}] .splititem:last-of-type input`)?.focus(), 30); }}><${Icon} n="plus" s="18"/>Add an item</button>
        <div class="two"><label><small>Whole discount</small><input inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${f.disc} onInput=${(e) => go({ disc: e.target.value })}/></label><label><small>Delivery or fees</small><input inputmode="decimal" placeholder="₱ 0" autocomplete="off" value=${f.fee} onInput=${(e) => go({ fee: e.target.value })}/></label></div>
        <small>Half of each goes to you, half to your wife.</small>
        ${short !== 0 && !blank && html`<div class="tip stack"><p>${short > 0 ? `You paid ${L.peso(f.paid)}, so ${L.peso(short)} isn't listed yet.` : `This is ${L.peso(-short)} more than the ${L.peso(f.paid)} you paid. Check the prices and discount.`}</p>${short > 0 && html`<button type="button" class="line full" onClick=${() => go({ items: [...usedItems(f), { n: 'The rest', a: String(short), w: 'both' }] })}>Count it as shared</button>`}</div>`}`}
      ${r.total > 0 && f.split !== 'later' && html`<div class="shares" role="status"><div class="between"><span>You</span><b>${L.peso(r.mine)}</b></div><div class="between"><span>Your wife</span><b>${L.peso(r.their)}</b></div>${f.split === 'items' && html`<div class="between"><span>Total paid</span><b>${L.peso(r.total)}</b></div>`}</div>`}
      ${f.id && f.split !== 'later' && html`<label class="check1"><input type="checkbox" checked=${!!f.back} onChange=${(e) => go({ back: e.target.checked ? Date.now() : null })}/><span>Paid back</span></label>`}</div>`}`;
}
// The heart beside Planned and Impulse.
function SplitHeart({ f, on }) {
  const go = (p) => { S.bad = false; on({ ...f, ...p }); };
  return html`<button type="button" class="soft heartbtn" aria-label=${SPLIT} title=${SPLIT} aria-pressed=${!!f.split} onClick=${() => go(f.split ? { ...NOSPLIT, a: wasPaid(f) } : splitBy(f, f.c === 'Food' ? 'later' : 'half'))}><${Icon} n="heart" s="18"/></button>`;
}
const splitBy = (f, how) => ({ ...f, split: how, a: wasPaid(f), paid: how === 'items' ? L.number(wasPaid(f)) || null : null, items: how === 'items' && !f.items.length ? [{ n: '', a: '', w: 'me' }] : f.items });
// Marked for splitting, still waiting for the details.
function ToSplit() {
  const list = rows('spends').filter((x) => x.split?.how === 'later' && !x.sp?.gone).sort(byTime), [all, setAll] = useState(false);
  return list.length > 0 && html`<div id="tosplit"><span class="name"><${Love} s="18" later/>To split</span><small>Tap one when you're ready to work it out.</small>${(all ? list : list.slice(0, 5)).map((x) => html`<button class="item" key=${x.id} onClick=${() => { openSpend(x); set({ edit: splitBy(S.edit, x.cat === 'Transport' ? 'half' : 'items') }); }}><span>${x.n || x.cat}<small>${L.short(x.d)}, ${x.p}</small></span><b>${L.peso(x.a)}</b></button>`)}${list.length > 5 && html`<button class="link" onClick=${() => setAll(!all)}>${all ? 'Show fewer' : 'See all ' + list.length}</button>`}</div>`;
}
// What is still owed to you, with a check for each one.
const owedList = () => rows('spends').filter((x) => x.split && !x.sp?.gone && !x.back && x.split.their > 0).sort(byTime);
function Owed() {
  const list = owedList(), [all, setAll] = useState(false);
  if (!list.length) return null;
  const mark = (some) => { const now = Date.now(); some.forEach((x) => Store.put('spends', x.id, { back: now })); toast(some.length > 1 ? 'All marked paid back' : 'Marked paid back', () => { some.forEach((x) => Store.put('spends', x.id, { back: null })); set({ toast: null }); }); };
  const total = L.sum(list.map((x) => ({ a: x.split.their })));
  return html`<div id="owed"><div class="between"><div><span class="name"><${Love} s="18"/>Your wife owes you</span><strong>${L.peso(total)}</strong></div>${list.length > 1 && html`<button class="soft" onClick=${() => mark(list)}>All paid back</button>`}</div>
    ${(all ? list : list.slice(0, 5)).map((x) => html`<div class="todo" key=${x.id}><button class="tick" role="checkbox" aria-checked="false" aria-label=${`Paid back: ${x.n || x.cat}`} title="Paid back" onClick=${() => mark([x])}><i><${Icon} n="check" s="14"/></i></button><button class="item" onClick=${() => openSpend(x)}><span>${x.n || x.cat}<small>${L.short(x.d)}, ${x.split.how === 'half' ? 'half of' : 'her part of'} ${L.peso(x.a)}</small></span><b>${L.peso(x.split.their)}</b></button></div>`)}
    ${list.length > 5 && html`<button class="link" onClick=${() => setAll(!all)}>${all ? 'Show fewer' : 'See all ' + list.length}</button>`}</div>`;
}
