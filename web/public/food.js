// What you ate, the calories you typed, and the calories your workouts burned.
// A food's kc and a day's kl, kc, kd and ky (weights, cardio, dance, yoga) are kcal. Empty means not counted, never zero.
const BURN = { lift: 'kl', cardio: 'kc', dance: 'kd', yoga: 'ky' };
const kcal = (n) => Math.round(n).toLocaleString('en-US');
// null: left empty. undefined: not a number that makes sense.
const readKcal = (t, max = 20000) => { const s = String(t ?? '').replace(/k?cal(ories)?\s*$/i, '').trim(); if (!s) return null; const n = L.number(s); return n >= 0 && n <= max ? Math.round(n) : undefined; };
// kc is for one. q says how many, and nothing saved means one.
// A food can hold parts [{n, kc, q}]. Once every part has calories they are the total. Until then the number on the whole counts, or what the parts have so far.
const oneKcal = (f) => { const p = f.parts || [], known = p.filter((x) => L.has(x.kc)), whole = L.has(f.kc) ? f.kc : null; return known.length && (known.length === p.length || whole === null) ? known.reduce((n, x) => n + x.kc * countOf(x), 0) : whole; };
const countOf = (f) => f.q || 1, kcOf = (f) => { const k = oneKcal(f); return k === null ? null : k * countOf(f); }, foodName = (f) => f.n + (countOf(f) !== 1 ? ` ×${countOf(f)}` : '');
const readCount = (t) => { const s = String(t ?? '').trim().replace(',', '.').replace('½', '.5'); if (!s) return 1; const n = L.number(s); return n > 0 && n <= 100 ? n : undefined; };
// A drink is a food, or one part of a food, with dk.
const wasDrink = (name) => { const k = name.trim().toLowerCase(), f = k && rows('foods').flatMap((x) => [x, ...(x.parts || []).map((p) => ({ ...p, t: x.t }))]).filter((x) => x.n.trim().toLowerCase() === k).sort(byTime)[0]; return !!f?.dk; };
// What was really eaten, one by one: the parts of a food in place of the food. With whole, a name that says more than its parts stays too.
const foodItems = (list, whole) => list.flatMap((f) => !f.parts?.length ? [f] : [...(whole && !f.parts.some((p) => f.n.toLowerCase().includes(p.n.toLowerCase())) ? [f] : []), ...f.parts.map((p) => ({ ...p, d: f.d, t: f.t, q: countOf(p) * countOf(f) }))]);
const foodText = (f) => foodName(f) + (f.parts?.some((p) => !f.n.toLowerCase().includes(p.n.toLowerCase())) ? `: ${f.parts.map(foodName).join(', ')}` : '');
// Meals are numbered in the order you ate them. m is only a key: m1, m2 and so on, s for snacks, and b, l, d from v26.
const onTime = (f) => L.appDay(f.t, rollover()) === f.d; // a food added on another day has no real time
const clockMeal = (t) => { const h = L.hourOf(t); return h < 9 ? 's' : h < 14 ? 'b' : h < 19 ? 'l' : 'd'; };
const mealOf = (f) => f.m || (onTime(f) ? clockMeal(f.t) : null);
const onDayFoods = (d) => rows('foods').filter((f) => f.d === d);
// The keys of a day's meals, first to last.
function mealKeys(foods) {
  const by = new Map(), old = 'bld';
  foods.forEach((f) => { const k = mealOf(f); if (!k || k === 's') return; const o = by.get(k) || { k, t: Infinity, on: false }; o.t = Math.min(o.t, f.t); o.on = o.on || onTime(f); by.set(k, o); });
  const l = [...by.values()], was = l.filter((o) => old.includes(o.k)), num = (o) => +o.k.slice(1);
  was.sort(was.every((o) => o.on) ? (a, b) => a.t - b.t : (a, b) => old.indexOf(a.k) - old.indexOf(b.k));
  return [...was, ...l.filter((o) => !old.includes(o.k)).sort((a, b) => num(a) - num(b))].map((o) => o.k);
}
const nextMeal = (foods) => 'm' + (1 + foods.reduce((n, f) => Math.max(n, +(/^m(\d+)$/.exec(f.m || '') || [])[1] || 0), 0));
const SAMEMEAL = 90 * 6e4;
// The one that's picked beside the add box. Your tap stays for half an hour, or for as long as you are on a past day. Otherwise food soon after a meal belongs to that meal.
function eatMeal(d) {
  if (S.eatM && S.eatM.d === d && (d !== today() || Date.now() - S.eatM.t < 18e5)) return S.eatM.k;
  const foods = onDayFoods(d), last = foods.filter((f) => !['s', null].includes(mealOf(f)) && (d !== today() || (onTime(f) && Date.now() - f.t < SAMEMEAL))).sort(byTime)[0];
  return last ? mealOf(last) : nextMeal(foods);
}
// Only the meals that day already has, the next one, and snacks.
const mealChoices = (d, value) => { const foods = onDayFoods(d), keys = mealKeys(foods), next = value && value !== 's' && !keys.includes(value) ? value : nextMeal(foods); return [...[...keys, next].map((k, n) => [k, `Meal ${n + 1}`]), ['s', 'Snacks']]; };
const mealWord = (d, k) => mealChoices(d, k).find((m) => m[0] === k)?.[1];
const MealPick = ({ value, on, d, list }) => { const l = list || mealChoices(d, value); return html`<div class="pick mealpick" role="group" aria-label="Meal" style=${`--n:${l.length > 5 ? 4 : l.length}`}>${l.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${value === k} onClick=${() => on(k)}>${t}</button>`)}</div>`; };
// A day's meals, one card each. A meal with nothing in it isn't shown, except the one you're adding.
// add is the id for the box you type in. Without it the cards only show.
function ByMeal({ foods, fold, add, d }) {
  const day = d || foods[0].d, keys = mealKeys(onDayFoods(day)), at = add ? eatingAt(day) : undefined;
  const cards = [...keys.map((k, n) => [k, `Meal ${n + 1}`]), ['s', 'Snacks'], [null, 'No meal picked']].map(([k, t]) => [k, t, foods.filter((f) => mealOf(f) === k)]).filter(([, , l]) => l.length);
  const fresh = at !== undefined && !cards.some(([k]) => k === at), snacks = cards.some(([k]) => k === 's'), next = [nextMeal(foods), `Meal ${keys.length + 1}`];
  return html`${cards.map(([k, t, l]) => { const sum = eaten(l), first = Math.min(...l.filter(onTime).map((f) => f.t)); return html`<div class="mealcard" key=${t} data-meal=${t}><div class="mealhead"><b>${t}</b>${first < Infinity && html`<small>${L.clock(first)}</small>`}${sum > 0 && html`<strong>${kcal(sum)}<small> kcal</small></strong>`}</div>
      ${[...l.filter((f) => !f.dk), ...l.filter((f) => f.dk)].map((f) => html`<${FoodRow} key=${f.id} f=${f} fold=${fold}/>`)}
      ${add && k !== null && (at === k ? html`<${FoodForm} id=${add} d=${day} m=${k} meal=${t} done/>` : html`<div class="mealadd"><button class="soft" aria-label=${`Add food to ${t}`} onClick=${() => openEat(add, day, k)}><${Icon} n="plus" s="16"/>Food</button><button class="soft" aria-label=${`Add a drink to ${t}`} onClick=${() => openEat(add, day, k, true)}><${Icon} n="glass" s="16"/>Drink</button></div>`)}</div>`; })}
    ${add && (fresh ? html`<div class="mealcard fresh"><div class="mealhead">${snacks ? html`<b>${next[1]}</b>` : html`<${MealPick} value=${at} on=${(k) => { set({ eatAt: { d: day, k }, eatM: { k, d: day, t: Date.now() } }); focusEat(add); }} list=${[next, ['s', 'Snacks']]}/>`}</div><${FoodForm} id=${add} d=${day} m=${at} meal=${at === 's' ? 'Snacks' : next[1]} done=${foods.length > 0}/></div>`
      : html`<button class="newmeal" onClick=${() => openEat(add, day, next[0])}><${Icon} n="plus" s="18"/>New meal</button>`)}`;
}
// The meal you're adding to. A day with nothing yet starts with its first meal open.
const eatingAt = (d) => S.eatAt?.d === d ? S.eatAt.k : onDayFoods(d).length ? undefined : eatMeal(d);
const focusEat = (id) => setTimeout(() => document.getElementById(id)?.focus({ preventScroll: true }), 30);
const openEat = (id, d, k, drink) => { set({ eatAt: { d, k, drink }, eatM: { k, d, t: Date.now() }, fe: FE(drink) }); setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' }), 40); focusEat(id); };
// Food or drink. A glass beside a name you type or a part, and a line with words for a whole food.
const Glass = ({ id, on, value, label }) => html`<button type="button" class="glass" id=${id} aria-pressed=${!!value} aria-label=${label} title="It's a drink" onClick=${() => on(!value)}><${Icon} n="glass" s="18"/></button>`;
const DrinkPick = ({ id, on, value }) => html`<label class="check1 isdrink"><input id=${id} type="checkbox" checked=${!!value} onChange=${(e) => on(e.target.checked)}/><${Icon} n="glass" s="16"/><span>It's a drink</span></label>`;

// The parts of a food. While you type, calories are text.
const partsIn = (list) => (list || []).map((p) => ({ n: p.n, q: String(countOf(p)), kc: L.has(p.kc) ? String(p.kc) : '', dk: !!p.dk, set: !!p.dk }));
// undefined: a number that doesn't make sense. null: no parts.
const partsOut = (list) => { const l = (list || []).filter((p) => p.n.trim()).map((p) => { const q = readCount(p.q); return { n: p.n.trim(), kc: readKcal(p.kc), ...(q !== 1 ? { q } : {}), ...(p.dk ? { dk: true } : {}) }; }); return l.some((p) => p.kc === undefined || ('q' in p && p.q === undefined)) ? undefined : l.length ? l : null; };
const lastDish = (name) => { const k = name.trim().toLowerCase(); return k ? rows('foods').filter((f) => f.parts?.length && f.n.trim().toLowerCase() === k).sort(byTime)[0] : null; };
// "Tilapia and rice" is two. It's only offered, because "mac and cheese" is one.
const splitName = (name) => { const l = name.split(/\s*(?:,(?!\d)|\+|&|\n|\band\b|\bwith\b|\bw\/)\s*/i).map((t) => t.trim()).filter(Boolean).slice(0, 12); return l.length > 1 ? l.map((t) => t[0].toUpperCase() + t.slice(1)) : []; };
const offerParts = (name) => { const was = lastDish(name); return was ? partsIn(was.parts) : splitName(name).map((n) => { const k = lastKcal(n); return { n, q: '1', kc: k === null ? '' : String(k), dk: wasDrink(n) }; }); };
// What the parts add up to, for one. all: every part has a number, so nothing is typed on the whole.
const partsSum = (list) => { const p = partsOut(list); if (!p) return { sum: null, all: false }; return { sum: oneKcal({ parts: p }), all: p.every((x) => L.has(x.kc)) }; };
// A food while you type it: { n, q, kc, dk, parts, add, own, many }. add is the line for one more part, own means the calories are yours and not remembered.
const FE = (drink) => ({ n: '', q: '1', kc: '', dk: drink ? true : null, parts: [], add: null, own: false, many: false, bad: false });
// "Gravy, 50 kcal" as a part. A food that had its own calories becomes the first part, so they still count.
function addPart(w) {
  const f = Sorter.asFood(w.add || ''); if (!f.n) return w;
  const kc = f.kc ?? lastKcal(f.n), part = { n: f.n, q: String(f.q), kc: kc === null ? '' : String(kc), dk: f.dk || wasDrink(f.n) };
  if (w.parts.length || !w.n.trim() || !(readKcal(w.kc) > 0)) return { ...w, add: '', parts: [...w.parts, part] };
  return { ...w, add: '', q: '1', kc: '', dk: null, own: false, many: false, parts: [{ n: w.n.trim(), q: w.q, kc: w.kc, dk: !!w.dk }, part] };
}
// What gets saved. A part still in the line counts too. undefined: a number that doesn't make sense.
function foodOut(typed) {
  const w = typed.add?.trim() ? addPart(typed) : typed, parts = partsOut(w.parts), q = readCount(w.q), kc = partsSum(w.parts).all ? null : readKcal(w.kc);
  return parts === undefined || q === undefined || kc === undefined ? undefined : { parts, q, kc, dk: !!w.dk };
}
const Each = ({ id, value, on, label, onKey }) => html`<label class="each"><input class="kcal" id=${id} aria-label=${label} inputmode="numeric" placeholder="0" autocomplete="off" aria-invalid=${readKcal(value) === undefined} value=${value} onKeyDown=${onKey} onInput=${(e) => on(e.target.value)}/><small>kcal<i> each</i></small></label>`;
const LineSum = ({ q, kc }) => { const n = readCount(q), k = readKcal(kc); return html`<b class="linesum" role="status">${n > 0 && k > 0 ? kcal(n * k) : ''}</b>`; };
// How many, the calories and the parts, the same when you add a food and when you change one.
function FoodFields({ pre, w, on }) {
  const list = w.parts, sum = partsSum(list), offer = list.length ? [] : offerParts(w.n), change = (p) => on({ ...p, bad: false }), put = (n, p) => change({ parts: list.map((x, i) => i === n ? { ...x, ...p } : x) }), many = (q) => change({ q, many: true });
  // Enter goes to the next box, and only saves from the last one.
  const next = (e) => { if (e.key !== 'Enter') return; const all = [...e.currentTarget.closest('.parts').querySelectorAll('.partname, .kcal, .partadd')], to = all[all.indexOf(e.currentTarget) + 1]; if (to) { e.preventDefault(); to.focus(); } };
  const line = () => { change(addPart(w)); setTimeout(() => document.getElementById(pre + '-part')?.focus(), 30); };
  return html`${!list.length && html`<div class="part2"><${Amount} id=${pre + '-count'} value=${w.q} on=${many}/><${Each} id=${pre + '-kcal'} label="Calories for one, if you know them" value=${w.kc} on=${(kc) => change({ kc, own: !!kc.trim() })}/><${LineSum} q=${w.q} kc=${w.kc}/></div>`}
    <div class="parts">${list.map((p, n) => html`<div class="partrow" key=${n}><div class="part1"><${Glass} label=${`Part ${n + 1} is a drink`} value=${p.dk} on=${(dk) => put(n, { dk, set: true })}/><input class="partname" aria-label=${`Part ${n + 1}`} placeholder="Rice" autocomplete="off" maxlength="80" value=${p.n} onKeyDown=${next} onInput=${(e) => { const t = e.target.value, k = lastKcal(t); put(n, { n: t, ...(p.set ? {} : { dk: wasDrink(t) }), ...(p.own ? {} : k !== null ? { kc: String(k), auto: true } : p.auto ? { kc: '', auto: false } : {}) }); }}/><button type="button" class="help" aria-label=${`Remove part ${n + 1}`} title="Remove" onClick=${() => change({ parts: list.filter((_, i) => i !== n) })}><${Icon} n="x" s="18"/></button></div>
      <div class="part2"><${Amount} label=${`How many, part ${n + 1}`} value=${p.q} on=${(q) => put(n, { q })} onKey=${next}/><${Each} label=${`Calories, part ${n + 1}`} value=${p.kc} onKey=${next} on=${(kc) => put(n, { kc, own: true })}/><${LineSum} q=${p.q} kc=${p.kc}/></div></div>`)}
      ${offer.length > 0 && html`<button type="button" class="line full splitoffer" onClick=${() => change({ parts: offer, ...(w.own ? {} : { kc: '' }) })}><${Icon} n="food" s="16"/><span>Split into ${offer.map((p) => p.n).join(' + ')}</span></button>`}
      ${w.add === null && !list.length ? html`<button type="button" class="link quiet" onClick=${() => { change({ add: '' }); setTimeout(() => document.getElementById(pre + '-part')?.focus(), 30); }}>Add a part</button>`
      : html`<div class="addline"><input class="partadd" id=${pre + '-part'} aria-label="Add a part" placeholder="Add: gravy, 50 kcal" autocomplete="off" maxlength="120" value=${w.add || ''} onInput=${(e) => change({ add: e.target.value })} onKeyDown=${(e) => { if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); line(); } }}/><button type="button" class="help" aria-label="Add this part" title="Add this part" disabled=${!w.add?.trim()} onClick=${line}><${Icon} n="plus" s="18"/></button></div>`}</div>
    ${list.length > 0 && html`${(w.many || readCount(w.q) !== 1) && html`<div class="between"><span>How many of all this</span><${Amount} id=${pre + '-count'} value=${w.q} on=${many}/></div>`}
      ${sum.all ? html`<div class="between foodtotal"><span>Total</span><b role="status">${kcal(sum.sum * (readCount(w.q) || 1))} kcal</b></div>` : html`<label class="between foodtotal" for=${pre + '-kcal'}><span>Total<small>Know only the total? Type it here.</small></span><span class="kg"><input class="kcal" id=${pre + '-kcal'} aria-label="Total calories, if you know them" inputmode="numeric" placeholder=${sum.sum === null ? '0' : kcal(sum.sum)} autocomplete="off" aria-invalid=${readKcal(w.kc) === undefined} value=${w.kc} onInput=${(e) => change({ kc: e.target.value, own: !!e.target.value.trim() })}/> kcal</span></label>`}`}
    ${w.bad && html`<p role="alert">${BADFOOD}</p>`}`;
}
const eaten = (list) => list.reduce((n, f) => n + (kcOf(f) || 0), 0), uncounted = (list) => list.reduce((n, f) => n + (f.parts?.length && !L.has(f.kc) ? f.parts.filter((p) => !L.has(p.kc)).length : kcOf(f) === null ? 1 : 0), 0);
// Only workouts that are still ticked count.
const burned = (x) => x ? Object.keys(BURN).reduce((n, k) => n + (x[k] && x[BURN[k]] || 0), 0) : 0;
const burnedIn = (r) => [...Store.data.days].reduce((n, [d, x]) => n + (L.inside(d, r) ? burned(x) : 0), 0);
const foodGoal = () => Store.data.prefs.get('main')?.kgoal || null, addBurned = () => !!Store.data.prefs.get('main')?.kburn;
// The calories you last gave a food with this name.
function lastKcal(name) {
  const k = name.trim().toLowerCase(); let best = null;
  if (k) rows('foods').forEach((f) => [f, ...(f.parts || [])].forEach((x) => { const kc = oneKcal(x); if (kc !== null && x.n.trim().toLowerCase() === k && (!best || f.t > best.t)) best = { kc, t: f.t }; }));
  return best ? best.kc : null;
}
function FoodForm({ id, d, m, meal, done }) {
  const w = S.fe, on = (p) => set({ fe: { ...S.fe, bad: false, ...p } }), name = (n) => { const kc = /\d\s*k?cal/i.test(n) ? Sorter.asFood(n).kc : lastKcal(n); on({ n, ...(S.fe.own ? {} : { kc: kc === null ? '' : String(kc) }) }); };
  const add = (e) => {
    e.preventDefault(); let x = S.fe; const line = /\d\s*k?cal/i.test(x.n) ? Sorter.asFood(x.n) : null; if (line) x = { ...x, n: line.n, kc: String(line.kc), q: line.q !== 1 ? String(line.q) : x.q };
    const n = x.n.trim(); if (!n) return; const out = foodOut(x), dk = x.dk ?? wasDrink(n); if (!out) return on({ bad: true });
    const drink = S.eatAt?.k === m && S.eatAt.drink; Object.assign(S, { fe: FE(drink), eatAt: { d, k: m, drink }, eatM: { k: m, d, t: Date.now() } });
    Store.put('foods', uid(), { n, d, t: Date.now(), kc: out.kc, m, ...(out.parts ? { parts: out.parts } : {}), ...(dk ? { dk } : {}), ...(out.q !== 1 ? { q: out.q } : {}) }); focusEat(id);
  };
  const drink = w.dk ?? wasDrink(w.n);
  return html`<form class="eat" onSubmit=${add}><div class="add"><${Glass} id=${id + '-drink'} label="It's a drink" value=${drink} on=${(dk) => on({ dk })}/><${Suggest} id=${id} col="foods" aria-label=${`${drink ? 'What did you drink?' : 'What did you eat?'} ${meal}`} placeholder=${w.dk ? 'Iced coffee, 90 kcal' : 'Adobo, 300 kcal'} value=${w.n} onText=${name} onPick=${(f) => { name(f.n); const was = lastDish(f.n); if (was) on({ parts: partsIn(was.parts), ...(L.has(was.kc) || S.fe.own ? {} : { kc: '' }) }); }} note=${(f) => { const k = lastKcal(f.n); return k === null ? '' : kcal(k) + ' kcal'; }}/><button class="line" aria-label="Add food" title="Add it"><${Icon} n="plus"/></button></div>
    ${(w.n.trim() || w.parts.length > 0) && html`<${FoodFields} pre=${id} w=${w} on=${on}/>`}${w.parts.length > 0 && html`<button class="main">Add</button>`}${done && html`<button type="button" class="link quiet" onClick=${() => set({ eatAt: null, fe: FE() })}>Done</button>`}</form>`;
}
const BADFOOD = 'Use numbers, like 2 or 1.5 for how many and 450 for calories. You can leave the calories empty.';
// How many you had. Halves can be typed.
function Amount({ id, value, on, label = 'How many', onKey }) {
  const n = readCount(value) || 1, step = (by) => on(String(Math.max(1, Math.min(100, Math.round((n + by) * 100) / 100))));
  return html`<span class="step amount"><button type="button" aria-label="One less" title="One less" disabled=${n <= 1} onClick=${() => step(-1)}><${Icon} n="minus" s="18"/></button><input id=${id} aria-label=${label} onKeyDown=${onKey} inputmode="decimal" autocomplete="off" aria-invalid=${readCount(value) === undefined} value=${value} onFocus=${(e) => e.target.select()} onInput=${(e) => on(e.target.value)}/><button type="button" aria-label="One more" title="One more" onClick=${() => step(1)}><${Icon} n="plus" s="18"/></button></span>`;
}
// Enter goes to the next food without calories.
const nextBlank = (el) => { const all = [...document.querySelectorAll('.foodkc')], to = all.slice(all.indexOf(el) + 1).find((x) => !x.value.trim()); to ? to.focus() : el.blur(); };
const foodEdit = (f) => ({ col: 'foods', ...f, ...FE(), n: f.n, dk: !!f.dk, dkWas: !!f.dk, kc: L.has(f.kc) ? String(f.kc) : '', own: L.has(f.kc), q: String(countOf(f)), many: countOf(f) !== 1, m: mealOf(f), mWas: mealOf(f), parts: partsIn(f.parts), add: '' });
// The window for one food you logged.
function FoodDialog() {
  const ref = useRef(), e = S.edit, on = (p) => set({ edit: { ...S.edit, bad: false, ...p } });
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { ev.preventDefault(); const n = e.n.trim(); if (!n) return; const x = e.add.trim() ? addPart(e) : e, out = foodOut(x); if (!out) return on({ bad: true }); Store.put('foods', e.id, { n, kc: out.kc, parts: out.parts, q: out.q === 1 ? null : out.q, dk: out.dk || null, ...(e.m && e.m !== e.mWas ? { m: e.m } : {}) }); set({ edit: null }); };
  const drop = () => { const x = Store.data.foods.get(e.id); x ? removeItem('foods', { id: e.id, ...x }) : set({ edit: null }); };
  return html`<dialog ref=${ref} aria-label="Edit" onClose=${() => set({ edit: null })}><form class="stack fooddialog" onSubmit=${save}><div class="foodtitle"><${MarkdownEditor} id="edit-text" data-plain aria-label="Name" rows=${Math.max(1, Math.ceil(e.n.length / 21))} maxlength="200" value=${e.n} onInput=${(ev) => on({ n: ev.target.value.replace(/\n/g, ' ') })} onKeyDown=${(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.currentTarget.form.requestSubmit(); } }}/><button type="button" class="help" aria-label="Close" title="Close" onClick=${() => ref.current.close()}><${Icon} n="x"/></button></div>
    <${MealPick} d=${e.d} value=${e.m} on=${(m) => on({ m })}/><${FoodFields} pre="edit" w=${e} on=${on}/>${(!e.parts.length || e.dkWas || e.dk) && html`<${DrinkPick} id="edit-drink" value=${e.dk} on=${(dk) => on({ dk })}/>`}
    <button class="main">Save</button><button type="button" class="link quiet fooddrop" onClick=${drop}><${Icon} n="bin" s="16"/>Delete</button></form></dialog>`;
}
// One food in its meal, with its parts under it. Tap it to change it. Calories are only a box while they're empty.
function FoodRow({ f, fold }) {
  const n = countOf(f), all = kcOf(f), parts = f.parts || [], sum = partsSum(partsIn(parts)), edit = () => set({ edit: foodEdit(f) }), top = all !== null && (!parts.length || fold || !sum.all || n !== 1), name = (x) => html`<${Rich} text=${x.n} inline/>${countOf(x) !== 1 && html` <em>×${countOf(x)}</em>`}`;
  const savePart = (i, kc) => { const now = Store.data.foods.get(f.id)?.parts || parts; Store.put('foods', f.id, { parts: now.map((p, x) => x === i ? { ...p, kc } : p) }); };
  const blank = (label, q, save) => html`<${Auto} class="foodkc" aria-label=${label} inputmode="numeric" placeholder=${q !== 1 ? 'kcal each' : 'add kcal'} autocomplete="off" value=${null} check=${(v) => readKcal(v)} save=${save} onEnter=${nextBlank}/>`;
  return html`<div class="dish"><div class="foodrow"><button class="item" onClick=${edit}>${f.dk && html`<${Icon} n="glass" s="16"/>`}<span>${name(f)}${fold && parts.length > 0 && html`<small>${parts.map((p, i) => html`${i ? ', ' : ''}${name(p)}`)}</small>`}</span>${top && html`<b>${kcal(all)}</b>`}</button>${all === null && !parts.length && blank(`Calories for one, ${f.n}`, n, (kc) => Store.put('foods', f.id, { kc }))}</div>
    ${!fold && parts.map((p, i) => html`<div class="foodrow partline" key=${i}><button class="item" aria-label=${`${foodName(p)}${L.has(p.kc) ? `, ${kcal(p.kc * countOf(p))} kcal` : ''}. Part of ${f.n}`} onClick=${edit}>${p.dk && html`<${Icon} n="glass" s="15"/>`}<span>${name(p)}</span>${L.has(p.kc) && html`<b>${kcal(p.kc * countOf(p))}</b>`}</button>${!L.has(p.kc) && !L.has(f.kc) && blank(`Calories for one, ${p.n} in ${f.n}`, countOf(p), (kc) => savePart(i, kc))}</div>`)}</div>`;
}
// The calories box for each workout you ticked, and what they add up to.
const BurnBox = ({ d, x, k }) => { const [, t, i] = WORK.find((w) => w[0] === k), f = BURN[k], sent = L.has(x[f + 'h']) && x[f + 'h'] === x[f]; return html`<label class="between burn"><span><span class=${'name' + hue('work', k)}><${Icon} n=${i} s="18"/>${t}</span>${sent && html`<small>From Apple Health</small>`}</span><span class="kg"><${Auto} key=${d + k} aria-label=${`Calories burned, ${t}`} inputmode="numeric" placeholder="0" autocomplete="off" value=${x[f]} check=${(v) => readKcal(v)} save=${(v) => putDay(d, { [f]: v })}/> kcal</span></label>`; };
function Burned({ d, x }) {
  const week = burnedIn(L.week(d, 0)), day = burned(x);
  return html`${WORK.filter(([k]) => x[k]).map(([k]) => html`<${BurnBox} key=${k} d=${d} x=${x} k=${k}/>`)}
    ${week > 0 && html`<small class="burnsum">Burned: ${day > 0 ? kcal(day) + ' kcal this day, ' : ''}${kcal(week)} kcal this week</small>`}`;
}
// Until v16 the song and artist shared one box (ds), and before that a dance only had a class name (dc).
const cutSong = (s) => { const m = String(s || '').match(/^(.*?)\s+[-–—]\s+(.+)$/); return m ? [m[1].trim(), m[2].trim()] : [String(s || '').trim() || null, null]; };
const danceOf = (x) => ({ song: 'dt' in x ? x.dt : cutSong(x.ds)[0], artist: 'da' in x ? x.da : cutSong(x.ds)[1], coach: x.dco || null, studio: x.dst || null, note: 'dn' in x ? x.dn : x.dc || null });
const DANCE = [['dt', 'song', 'Song title', 'Touch'], ['da', 'artist', 'Artist', 'KATSEYE'], ['dco', 'coach', 'Coach', 'Who taught it'], ['dst', 'studio', 'Studio', 'Where it was'], ['dn', 'note', 'Note', 'Anything about it']];
function DanceDetails({ d, x }) {
  const now = danceOf(x), days = [...Store.data.days.values()].filter((y) => y.dance).sort((a, b) => a.d < b.d ? 1 : -1), past = (k) => [...new Set(days.map((y) => danceOf(y)[k]).filter(Boolean))].slice(0, 12);
  return DANCE.map(([f, k, t, hint]) => html`<label class="class" key=${f} for=${'dance-' + f}><span>${t}</span><${Auto} key=${d} id=${'dance-' + f} list=${k === 'note' ? null : 'dances-' + f} placeholder=${hint} autocomplete="off" value=${now[k]} check=${(v) => v.trim() || null} save=${(v) => putDay(d, { [f]: v })}/>${k !== 'note' && html`<datalist id=${'dances-' + f}>${past(k).map((c) => html`<option value=${c}/>`)}</datalist>`}</label>`);
}

function FoodWeek({ range, all }) {
  const list = all.filter((f) => L.inside(f.d, range)), sum = eaten(list), goal = foodGoal(), plus = goal && addBurned() ? burnedIn(range) : 0, top = goal + plus, blank = uncounted(list);
  return html`<div class="stack" id="food-week"><div><div class="between"><${Name} i="food">${S.fw ? 'That week' : 'This week'}<//><div class="arrows"><button aria-label="Week before" title="Week before" onClick=${() => set({ fw: S.fw - 1 })}><${Icon} n="left"/></button><button aria-label="Week after" title="Week after" disabled=${!S.fw} onClick=${() => set({ fw: S.fw + 1 })}><${Icon} n="right"/></button></div></div><small>${L.short(range.from)} to ${L.short(range.to)}</small><strong class="weeksum">${kcal(sum)} <small>${goal ? `of ${kcal(top)} kcal` : 'kcal'}</small></strong>
      ${goal ? html`<div class="track" role="img" aria-label=${`${kcal(sum)} of ${kcal(top)} kcal`}><u style=${`width:${Math.min(100, sum / top * 100)}%`}></u></div><small>${sum <= top ? `${kcal(top - sum)} left for the week` : `${kcal(sum - top)} past your goal`}${plus ? `. Goal ${kcal(goal)} + ${kcal(plus)} burned` : ''}</small>` : html`<button class="link" onClick=${() => { set({ arrange: 'food' }); setTimeout(() => document.getElementById('food-goal')?.focus(), 50); }}>Set a weekly goal</button>`}
      ${blank > 0 && html`<small>${blank} ${blank === 1 ? 'food has' : 'foods have'} no calories, so ${blank === 1 ? "it isn't" : "they aren't"} counted.</small>`}</div>
    ${sum > 0 && html`<${Bars} say=${kcal} list=${[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = L.addDays(range.from, n); return [L.say(d, { weekday: 'short' }) + ' ' + L.parse(d).getDate(), eaten(list.filter((f) => f.d === d))]; })}/>`}</div>`;
}
// The day Food is on: today, or the one you tapped in the row at the top. Adding goes to that day.
const foodDay = () => S.eatD && S.eatD < today() ? S.eatD : today();
const daysBetween = (a, b) => Math.round((L.parse(b) - L.parse(a)) / 864e5);
const pickFoodDay = (d) => { const t = today(), day = d && d < t ? d : ''; set({ eatD: day, fs: day ? Math.min(0, -Math.floor(daysBetween(day, t) / 14)) : 0, fw: day ? Math.round(daysBetween(L.week(t, 0).from, L.week(day, 0).from) / 7) : 0 }); };
// Fourteen days in a row, with a dot under the ones that have something.
const DayRow = ({ at, end, has, what, on, label = 'Pick a day' }) => { const t = today(); return html`<div class="fooddays" role="group" aria-label=${label}>${[...Array(14)].map((_, n) => { const d = L.addDays(end, n - 13); return html`<button key=${d} aria-pressed=${d === at} aria-label=${`${L.dayName(d, t)}${has.has(d) ? `, ${what}` : ''}`} title=${L.short(d)} onClick=${() => on(d)}><small>${L.say(d, { weekday: 'narrow' })}</small><b>${L.parse(d).getDate()}</b><i class=${has.has(d) ? 'on' : ''}></i></button>`; })}</div>`; };
const FoodDays = ({ all }) => html`<${DayRow} at=${foodDay()} end=${L.addDays(today(), S.fs * 14)} has=${new Set(all.map((f) => f.d))} what="has food" on=${pickFoodDay}/>`;
// On Today: the fourteen days around the one you're on. A dot is a day you logged something, whatever it was.
function TodayDays({ d }) {
  const t = today(), has = new Set([...rows('foods'), ...rows('spends')].map((x) => x.d));
  Store.data.days.forEach((x, k) => { if (Object.entries(x).some(([f, v]) => !['d', 't', 'id'].includes(f) && L.has(v) && v !== false && v !== '' && !(Array.isArray(v) && !v.length))) has.add(k); });
  return html`<div class="todaydays"><${DayRow} at=${d} end=${L.addDays(t, -14 * Math.floor(daysBetween(d, t) / 14))} has=${has} what="has something logged" on=${(day) => set({ day: day === t ? null : day, done: null })}/></div>`;
}
// Today and Yesterday with their date too.
const dayWords = (d, t) => { const n = L.dayName(d, t); return n === 'Today' || n === 'Yesterday' ? html`${n}<small class="unit"> ${L.say(d, { weekday: 'short', month: 'short', day: 'numeric' })}</small>` : n; };
function Food() {
  const t = today(), range = L.week(t, S.fw), all = rows('foods').sort((a, b) => a.d === b.d ? a.t - b.t : a.d < b.d ? 1 : -1), q = S.fq.trim().toLowerCase(), d = foodDay(), mine = all.filter((f) => f.d === d), sumOf = eaten(mine), first = L.addDays(t, S.fs * 14 - 13);
  const hit = q ? all.filter((f) => [f, ...(f.parts || [])].some((x) => x.n.toLowerCase().includes(q))) : all, dates = [...new Set(hit.map((f) => f.d))].filter((x) => q || x !== d), top = usualFoods().slice(0, 12);
  return html`<header><${HealthViews}/><div class="between"><h1>Food</h1><div class="arrows">${d !== t && html`<button class="back" onClick=${() => pickFoodDay(t)}>Today</button>`}<button aria-label="Earlier days" title="Earlier days" onClick=${() => set({ fs: S.fs - 1 })}><${Icon} n="left"/></button><button aria-label="Later days" title="Later days" disabled=${!S.fs} onClick=${() => set({ fs: S.fs + 1 })}><${Icon} n="right"/></button><${Arrange} tab="food"/></div></div><p>${L.short(first)} to ${L.short(L.addDays(first, 13))}</p><${FoodDays} all=${all}/></header>
  <${Cards} tab="food" cards=${{
    fday: html`<div id="food-day"><div class="between dayband"><b>${dayWords(d, t)}</b>${sumOf > 0 && html`<b>${kcal(sumOf)}<small class="unit"> kcal</small></b>`}</div><${ByMeal} foods=${mine} d=${d} add="food"/><${MealLink} foods=${mine}/><label class="between"><small>Another day</small><input id="food-date" class="date" type="date" max=${t} value=${d} onInput=${(e) => pickFoodDay(e.target.value)}/></label></div>`,
    week: html`<${FoodWeek} range=${range} all=${all}/>`,
    often: top.length > 0 && html`<div><b>What you eat most often</b><small>In the last 60 days. Tap one to add it to ${mealWord(d, eatMeal(d))}${d === t ? '' : `, ${L.short(d)}`}.</small><${Often} list=${top} d=${d}/></div>`, meals: html`<${MealList} d=${d}/>`,
    log: html`<div class="log"><input id="food-find" type="search" aria-label="Search what you ate" placeholder="Search, adobo" value=${S.fq} onInput=${(e) => set({ fq: e.target.value })}/>${!dates.length && html`<p>${q ? 'Nothing matches that.' : 'Your other days will show here.'}</p>`}
      ${dates.slice(0, S.fmore).map((day) => { const l = hit.filter((f) => f.d === day), sum = eaten(l); return html`<div class="foodday" key=${day}><div class="between dayband"><b>${dayWords(day, t)}</b>${sum > 0 && html`<b>${kcal(sum)}<small class="unit"> kcal</small></b>`}</div><${ByMeal} foods=${l} fold=${!q}/>${!q && html`<${MealLink} foods=${l}/>`}</div>`; })}
      ${dates.length > S.fmore && html`<button class="line full" onClick=${() => set({ fmore: S.fmore + 20 })}>Show earlier days</button>`}</div>`,
  }}/>`;
}
const GoalSetting = () => html`<div class="stack"><label class="between" for="food-goal"><span>Weekly calorie goal</span><span class="kg"><${Auto} id="food-goal" inputmode="numeric" placeholder="None" autocomplete="off" value=${foodGoal()} check=${(v) => { const n = readKcal(v, 200000); return n === 0 ? null : n; }} save=${(kgoal) => Store.put('prefs', 'main', { kgoal, t: Date.now() })}/> kcal</span></label><small>For the whole week, Monday to Sunday. Leave it empty to turn it off.</small>
  <label class="check1"><input id="add-burned" type="checkbox" role="switch" checked=${addBurned()} onChange=${(e) => Store.put('prefs', 'main', { kburn: e.target.checked, t: Date.now() })}/><span>Add burned calories to it</span></label></div>`;

// A month to jump to any past day from.
function DayGrid({ off, move, open, at }) {
  const t = today(), m = L.month(t, off), D = daysObj(), blanks = L.wday(m.from), count = L.parse(m.to).getDate();
  return html`<div><div class="between"><b>${L.say(m.from, { month: 'long', year: 'numeric' })}</b><div class="arrows"><button type="button" aria-label="Month before" onClick=${() => move(off - 1)}><${Icon} n="left"/></button><button type="button" aria-label="Month after" disabled=${!off} onClick=${() => move(off + 1)}><${Icon} n="right"/></button></div></div>
    <div class="month">${L.weekNames(['M', 'T', 'W', 'T', 'F', 'S', 'S']).map((w, n) => html`<small key=${'w' + n}>${w}</small>`)}${[...Array(blanks)].map((_, n) => html`<i key=${'b' + n}></i>`)}${[...Array(count)].map((_, n) => { const d = L.addDays(m.from, n), v = Insight.mood(D[d]); return html`<button type="button" key=${d} disabled=${d > t} aria-label=${'Open ' + L.short(d)} aria-current=${d === at ? 'date' : null} class=${(L.has(v) ? 'felt' : D[d] ? 'on' : '') + (d === t ? ' t' : '')} style=${L.has(v) ? `background:var(--m${Math.round(v) + 4})` : ''} onClick=${() => open(d)}>${n + 1}</button>`; })}</div>
    <small style="margin-top:10px">Color is that day's mood. Grey means logged without a mood.</small></div>`;
}
const monthsTo = (d) => { const a = today(); return (+d.slice(0, 4) - +a.slice(0, 4)) * 12 + +d.slice(5, 7) - +a.slice(5, 7); };
// The date in Today's header. It opens the days before and after, and the whole month.
const dayLine = (d) => L.say(d, { weekday: 'short', month: 'short', day: 'numeric' }), goDay = (d) => { set({ day: d >= today() ? null : d, done: null }); toTop(); };
const DayPick = ({ d }) => html`<button id="pick-day" aria-label=${`${dayLine(d)}. Go to another day`} title="Go to another day" aria-haspopup="dialog" onClick=${() => { Store.need('days'); set({ jump: monthsTo(d) }); }}><span>${dayLine(d)}</span><${Icon} n="vdown" s="16"/></button>`;
function Jump() {
  const ref = useRef(), back = S.tab === 'back', at = back ? null : viewDay(), to = (d) => { ref.current.close(); back ? openDay(d) : goDay(d); };
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} aria-label="Go to a date" onClose=${() => set({ jump: null })} onClick=${(e) => { if (e.target === ref.current) ref.current.close(); }}><div class="stack">${!back && html`<div class="two"><button class="line" aria-label="Day before" onClick=${() => to(L.addDays(at, -1))}><${Icon} n="left" s="18"/>${L.short(L.addDays(at, -1))}</button><button class="line" aria-label="Day after" disabled=${at === today()} onClick=${() => to(L.addDays(at, 1))}>${L.short(L.addDays(at, 1))}<${Icon} n="right" s="18"/></button></div>`}<${DayGrid} off=${S.jump} move=${(jump) => set({ jump })} at=${at} open=${to}/><button class="line full" onClick=${() => ref.current.close()}>Close</button></div></dialog>`;
}
