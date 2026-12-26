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
// A drink is a food with dk. It sits in its meal's own Drinks list.
const wasDrink = (name) => { const k = name.trim().toLowerCase(), f = k && rows('foods').filter((x) => x.n.trim().toLowerCase() === k).sort(byTime)[0]; return !!f?.dk; };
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
const MealPick = ({ value, on, d }) => { const l = mealChoices(d, value); return html`<div class="pick mealpick" role="group" aria-label="Meal" style=${`--n:${l.length > 5 ? 4 : l.length}`}>${l.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${value === k} onClick=${() => on(k)}>${t}</button>`)}</div>`; };
// A day's foods under its meals. A meal with nothing in it isn't shown.
const ByMeal = ({ foods, fold, add }) => foods.length > 0 && [...mealKeys(onDayFoods(foods[0].d)).map((k, n) => [k, `Meal ${n + 1}`]), ['s', 'Snacks'], [null, 'No meal picked']].map(([k, t]) => { const l = foods.filter((f) => mealOf(f) === k), sum = eaten(l); return l.length > 0 && html`<div class="mealgroup" key=${t} data-meal=${t}><div class="mealhead"><b>${t}</b>${sum > 0 && html`<small>${kcal(sum)} kcal</small>`}</div>${l.filter((f) => !f.dk).map((f) => html`<${FoodRow} key=${f.id} f=${f} fold=${fold}/>`)}<${Drinks} list=${l.filter((f) => f.dk)} d=${foods[0].d} m=${k} meal=${t} add=${add}/></div>`; });
// The drinks of one meal, under its food. With none, only the button shows.
const DR = { at: null, n: '', q: '1', kc: '', own: false, bad: false }, drSet = (p) => { Object.assign(DR, p); draw(); };
function Drinks({ list, d, m, meal, add }) {
  const at = d + m, open = add && DR.at === at, id = 'drink-' + (m || 'none');
  const start = () => { drSet({ at, n: '', q: '1', kc: '', own: false, bad: false }); setTimeout(() => document.getElementById(id)?.focus(), 30); };
  const name = (n) => { const k = lastKcal(n); drSet({ n, bad: false, ...(DR.own ? {} : { kc: k === null ? '' : String(k) }) }); };
  const save = (e) => { e.preventDefault(); const n = DR.n.trim(), kc = readKcal(DR.kc), q = readCount(DR.q); if (!n) return; if (kc === undefined || q === undefined) return drSet({ bad: true }); Store.put('foods', uid(), { n, d, t: Date.now(), kc, dk: true, ...(m ? { m } : {}), ...(q !== 1 ? { q } : {}) }); start(); };
  return html`${list.length > 0 && html`<div class="drinkhead"><${Icon} n="glass" s="15"/>Drinks</div>${list.map((f) => html`<${FoodRow} key=${f.id} f=${f}/>`)}`}
    ${open ? html`<form class="drinkform stack" onSubmit=${save}><div class="add"><${Suggest} id=${id} col="foods" aria-label=${`A drink with ${meal}`} placeholder="Iced coffee" value=${DR.n} onText=${name} onPick=${(f) => name(f.n)} note=${(f) => { const k = lastKcal(f.n); return k === null ? '' : kcal(k) + ' kcal'; }}/><button class="line" aria-label="Add drink" title="Add drink"><${Icon} n="plus"/></button></div>
      <div class="between"><${Amount} id=${id + '-count'} value=${DR.q} on=${(q) => drSet({ q, bad: false })}/><label class="kg"><input class="kcal" aria-label="Calories for one drink, if you know them" inputmode="numeric" placeholder="0" autocomplete="off" aria-invalid=${readKcal(DR.kc) === undefined} value=${DR.kc} onInput=${(e) => drSet({ kc: e.target.value, own: !!e.target.value.trim(), bad: false })}/> kcal</label></div><${Times} q=${DR.q} kc=${DR.kc}/>${DR.bad && html`<p role="alert">${BADFOOD}</p>`}<button type="button" class="link quiet" onClick=${() => drSet({ at: null })}>Done</button></form>`
      : add && html`<button class="link quiet drinkadd" aria-label=${`Add a drink to ${meal}`} onClick=${start}><${Icon} n="glass" s="15"/>Add a drink</button>`}`;
}
// Food or drink, beside the box you add with and when you change one.
const DrinkPick = ({ id, on, value }) => html`<label class="check1 isdrink"><input id=${id} type="checkbox" checked=${!!value} onChange=${(e) => on(e.target.checked)}/><${Icon} n="glass" s="16"/><span>It's a drink</span></label>`;

// The parts of a food. While you type, calories are text.
const partsIn = (list) => (list || []).map((p) => ({ n: p.n, q: String(countOf(p)), kc: L.has(p.kc) ? String(p.kc) : '' }));
// undefined: a number that doesn't make sense. null: no parts.
const partsOut = (list) => { const l = (list || []).filter((p) => p.n.trim()).map((p) => { const q = readCount(p.q); return { n: p.n.trim(), kc: readKcal(p.kc), ...(q !== 1 ? { q } : {}) }; }); return l.some((p) => p.kc === undefined || ('q' in p && p.q === undefined)) ? undefined : l.length ? l : null; };
const lastDish = (name) => { const k = name.trim().toLowerCase(); return k ? rows('foods').filter((f) => f.parts?.length && f.n.trim().toLowerCase() === k).sort(byTime)[0] : null; };
// "Tilapia and rice" is two. It's only offered, because "mac and cheese" is one.
const splitName = (name) => { const l = name.split(/\s*(?:,(?!\d)|\+|&|\n|\band\b|\bwith\b|\bw\/)\s*/i).map((t) => t.trim()).filter(Boolean).slice(0, 12); return l.length > 1 ? l.map((t) => t[0].toUpperCase() + t.slice(1)) : []; };
const offerParts = (name) => { const was = lastDish(name); return was ? partsIn(was.parts) : splitName(name).map((n) => { const k = lastKcal(n); return { n, q: '1', kc: k === null ? '' : String(k) }; }); };
// What the parts add up to, for one. all: every part has a number, so nothing is typed on the whole.
const partsSum = (list) => { const p = partsOut(list); if (!p) return { sum: null, all: false }; return { sum: oneKcal({ parts: p }), all: p.every((x) => L.has(x.kc)) }; };
function PartsEdit({ name, parts, on }) {
  const list = parts || [], offer = list.length ? [] : offerParts(name), put = (n, p) => on(list.map((x, i) => i === n ? { ...x, ...p } : x));
  const add = (e) => { const box = e.currentTarget.closest('.parts'); on([...list, { n: '', q: '1', kc: '' }]); setTimeout(() => [...box.querySelectorAll('.partname')].pop()?.focus(), 30); };
  // Enter goes to the next box, and only saves from the last one.
  const next = (e) => { if (e.key !== 'Enter') return; const all = [...e.currentTarget.closest('.parts').querySelectorAll('.partname, .kcal')], to = all[all.indexOf(e.currentTarget) + 1]; if (to) { e.preventDefault(); to.focus(); } };
  return html`<div class="parts">${list.map((p, n) => html`<div class="partrow" key=${n}><div class="partamount"><${Amount} label=${`How many, part ${n + 1}`} value=${p.q} on=${(q) => put(n, { q })} onKey=${next}/></div><input class="partname" aria-label=${`Part ${n + 1}`} placeholder="Rice" autocomplete="off" maxlength="80" value=${p.n} onKeyDown=${next} onInput=${(e) => { const t = e.target.value, k = lastKcal(t); put(n, { n: t, ...(p.own ? {} : k !== null ? { kc: String(k), auto: true } : p.auto ? { kc: '', auto: false } : {}) }); }}/><input class="kcal" aria-label=${`Calories, part ${n + 1}`} inputmode="numeric" placeholder="kcal" autocomplete="off" aria-invalid=${readKcal(p.kc) === undefined} value=${p.kc} onKeyDown=${next} onInput=${(e) => put(n, { kc: e.target.value, own: true })}/><button type="button" class="help" aria-label=${`Remove part ${n + 1}`} title="Remove" onClick=${() => on(list.filter((_, i) => i !== n))}><${Icon} n="x" s="18"/></button><${Times} q=${p.q} kc=${p.kc}/></div>`)}
    ${offer.length > 0 && html`<button type="button" class="line full splitoffer" onClick=${() => on(offer)}><${Icon} n="food" s="16"/><span>Split into ${offer.map((p) => p.n).join(' + ')}</span></button>`}${(list.length > 0 || name.trim()) && html`<button type="button" class="link quiet" onClick=${add}>Add a part</button>`}</div>`;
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
const nameFood = (eat) => { const kc = lastKcal(eat); set({ eat, eatBad: false, ...(kc !== null ? (S.eatOwn ? {} : { eatK: String(kc) }) : S.eatOwn ? {} : { eatK: '' }) }); };
function FoodForm({ id, d }) {
  const add = (e) => {
    e.preventDefault(); const n = S.eat.trim(), m = eatMeal(d), parts = partsOut(S.eatP), kc = partsSum(S.eatP).all ? null : readKcal(S.eatK), q = readCount(S.eatQ), dk = S.eatDr ?? wasDrink(n); if (!n) return; if (kc === undefined || q === undefined || parts === undefined) return set({ eatBad: true });
    Object.assign(S, { eat: '', eatK: '', eatQ: '1', eatOwn: false, eatDr: null, eatBad: false, eatP: null }); Store.put('foods', uid(), { n, d, t: Date.now(), kc, m, ...(parts ? { parts } : {}), ...(dk ? { dk } : {}), ...(q !== 1 ? { q } : {}) }); document.getElementById(id)?.focus({ preventScroll: true });
  };
  const sum = partsSum(S.eatP), one = sum.all ? String(sum.sum) : S.eatK;
  return html`<form class="stack eat" onSubmit=${add}><div class="add"><${Suggest} id=${id} col="foods" aria-label="What did you eat?" placeholder="Rice and adobo" value=${S.eat} onText=${nameFood} onPick=${(f) => { nameFood(f.n); const was = lastDish(f.n); if (was) set({ eatP: partsIn(was.parts), ...(L.has(was.kc) || S.eatOwn ? {} : { eatK: '' }) }); }} note=${(f) => { const k = lastKcal(f.n); return k === null ? '' : kcal(k) + ' kcal'; }}/>
<button class="line" aria-label="Add food" title="Add food"><${Icon} n="plus"/></button></div><${PartsEdit} name=${S.eat} parts=${S.eatP} on=${(eatP) => set({ eatP: eatP.length ? eatP : null, eatBad: false, ...(S.eatOwn ? {} : { eatK: '' }) })}/><${MealPick} d=${d} value=${eatMeal(d)} on=${(k) => set({ eatM: { k, d, t: Date.now() } })}/>
      <div class="between"><${Amount} id=${id + '-count'} value=${S.eatQ} on=${(eatQ) => set({ eatQ, eatBad: false })}/><label class="kg"><input class="kcal" id=${id + '-kcal'} aria-label="Calories for one, if you know them" inputmode="numeric" placeholder="0" autocomplete="off" aria-invalid=${!!S.eatBad && readKcal(S.eatK) === undefined} disabled=${sum.all} value=${one} onInput=${(e) => set({ eatK: e.target.value, eatOwn: !!e.target.value.trim(), eatBad: false })}/> kcal</label></div>
      ${S.eat.trim() && html`<${DrinkPick} id=${id + '-drink'} value=${S.eatDr ?? wasDrink(S.eat)} on=${(eatDr) => set({ eatDr })}/>`}<${Times} q=${S.eatQ} kc=${one}/><${PartsNote} sum=${sum}/>${S.eatBad && html`<p role="alert">${BADFOOD}</p>`}</form>`;
}
const PartsNote = ({ sum }) => sum.sum !== null && html`<small role="status">${sum.all ? `The parts add up to ${kcal(sum.sum)} kcal.` : `Parts so far: ${kcal(sum.sum)} kcal. If you only know the total, type it instead.`}</small>`;
const BADFOOD = 'Use numbers, like 2 or 1.5 for how many and 450 for calories. You can leave the calories empty.';
// How many you had. Halves can be typed.
function Amount({ id, value, on, label = 'How many', onKey }) {
  const n = readCount(value) || 1, step = (by) => on(String(Math.max(1, Math.min(100, Math.round((n + by) * 100) / 100))));
  return html`<span class="step amount"><button type="button" aria-label="One less" title="One less" disabled=${n <= 1} onClick=${() => step(-1)}><${Icon} n="minus" s="18"/></button><input id=${id} aria-label=${label} onKeyDown=${onKey} inputmode="decimal" autocomplete="off" aria-invalid=${readCount(value) === undefined} value=${value} onFocus=${(e) => e.target.select()} onInput=${(e) => on(e.target.value)}/><button type="button" aria-label="One more" title="One more" onClick=${() => step(1)}><${Icon} n="plus" s="18"/></button></span>`;
}
const Times = ({ q, kc }) => { const n = readCount(q), k = readKcal(kc); return n > 0 && n !== 1 && html`<small class="times" role="status">${k > 0 ? `${n} × ${kcal(k)} = ${kcal(n * k)} kcal` : 'Calories are for one.'}</small>`; };
// Enter goes to the next food without calories.
const nextBlank = (el) => { const all = [...document.querySelectorAll('.foodkc')], to = all.slice(all.indexOf(el) + 1).find((x) => !x.value.trim()); to ? to.focus() : el.blur(); };
const foodEdit = (f) => ({ col: 'foods', ...f, kc: L.has(f.kc) ? String(f.kc) : '', q: String(countOf(f)), m: mealOf(f), mWas: mealOf(f), parts: partsIn(f.parts) });
// The box holds the calories for one. The total shows under the name when there is more than one.
function FoodRow({ f, fold }) {
  const n = countOf(f), when = onTime(f) ? L.clock(f.t) : '', parts = f.parts || [], one = oneKcal(f), sum = partsSum(partsIn(parts)), open = S.fp[f.id] ?? !fold;
  const edit = () => set({ edit: foodEdit(f) });
  const savePart = (i, kc) => { const now = Store.data.foods.get(f.id)?.parts || parts; Store.put('foods', f.id, { parts: now.map((p, x) => x === i ? { ...p, kc } : p) }); };
  return html`<div class="dish"><div class="foodrow"><button class="item" onClick=${edit}><span>${foodName(f)}<small>${when}${n !== 1 && one !== null ? `${when && ', '}×${n} = ${kcal(kcOf(f))} kcal` : ''}</small></span></button>
  ${parts.length > 0 && html`<button class="help" aria-expanded=${open} aria-label=${`Parts of ${f.n}`} title=${open ? 'Hide the parts' : 'Show the parts'} onClick=${() => set({ fp: { ...S.fp, [f.id]: !open } })}><${Icon} n=${open ? 'vup' : 'vdown'} s="18"/></button>`}
  ${sum.all ? html`<span class="kg"><b class="partsum">${kcal(sum.sum)}</b><small>kcal</small></span>` : html`<label class="kg"><${Auto} class="foodkc" aria-label=${`Calories for one, ${f.n}`} inputmode="numeric" placeholder=${sum.sum === null ? '–' : kcal(sum.sum)} autocomplete="off" value=${f.kc} check=${(v) => readKcal(v)} save=${(kc) => Store.put('foods', f.id, { kc })} onEnter=${nextBlank}/><small>kcal</small></label>`}</div>
  ${parts.length > 0 && open && html`<div class="foodparts">${parts.map((p, i) => html`<div class="partline" key=${i}><span>${foodName(p)}${countOf(p) !== 1 && L.has(p.kc) ? html`<small> = ${kcal(p.kc * countOf(p))} kcal</small>` : ''}</span><label class="kg"><${Auto} class="foodkc" aria-label=${`Calories, ${p.n} in ${f.n}`} inputmode="numeric" placeholder="–" autocomplete="off" value=${p.kc} check=${(v) => readKcal(v)} save=${(kc) => savePart(i, kc)} onEnter=${nextBlank}/><small>kcal</small></label></div>`)}</div>`}</div>`;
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
const DayRow = ({ at, end, has, what, on }) => { const t = today(); return html`<div class="fooddays" role="group" aria-label="Pick a day">${[...Array(14)].map((_, n) => { const d = L.addDays(end, n - 13); return html`<button key=${d} aria-pressed=${d === at} aria-label=${`${L.dayName(d, t)}${has.has(d) ? `, ${what}` : ''}`} title=${L.short(d)} onClick=${() => on(d)}><small>${L.say(d, { weekday: 'narrow' })}</small><b>${L.parse(d).getDate()}</b><i class=${has.has(d) ? 'on' : ''}></i></button>`; })}</div>`; };
const FoodDays = ({ all }) => html`<${DayRow} at=${foodDay()} end=${L.addDays(today(), S.fs * 14)} has=${new Set(all.map((f) => f.d))} what="has food" on=${pickFoodDay}/>`;
// On Today: the fourteen days around the one you're on. A dot is a day you logged something, whatever it was.
function TodayDays({ d }) {
  const t = today(), has = new Set([...rows('foods'), ...rows('spends')].map((x) => x.d));
  Store.data.days.forEach((x, k) => { if (Object.entries(x).some(([f, v]) => !['d', 't', 'id'].includes(f) && L.has(v) && v !== false && v !== '' && !(Array.isArray(v) && !v.length))) has.add(k); });
  return html`<div class="todaydays"><${DayRow} at=${d} end=${L.addDays(t, -14 * Math.floor(daysBetween(d, t) / 14))} has=${has} what="has something logged" on=${(day) => set({ day: day === t ? null : day, done: null })}/></div>`;
}
function Food() {
  const t = today(), range = L.week(t, S.fw), all = rows('foods').sort((a, b) => a.d === b.d ? a.t - b.t : a.d < b.d ? 1 : -1), q = S.fq.trim().toLowerCase(), d = foodDay(), mine = all.filter((f) => f.d === d), sumOf = eaten(mine), first = L.addDays(t, S.fs * 14 - 13);
  const hit = q ? all.filter((f) => [f, ...(f.parts || [])].some((x) => x.n.toLowerCase().includes(q))) : all, dates = [...new Set(hit.map((f) => f.d))].filter((x) => q || x !== d), top = usualFoods().slice(0, 12);
  return html`<header><${HealthViews}/><div class="between"><h1>Food</h1><div class="arrows">${d !== t && html`<button class="back" onClick=${() => pickFoodDay(t)}>Today</button>`}<button aria-label="Earlier days" title="Earlier days" onClick=${() => set({ fs: S.fs - 1 })}><${Icon} n="left"/></button><button aria-label="Later days" title="Later days" disabled=${!S.fs} onClick=${() => set({ fs: S.fs + 1 })}><${Icon} n="right"/></button><${Arrange} tab="food"/></div></div><p>${L.short(first)} to ${L.short(L.addDays(first, 13))}</p><${FoodDays} all=${all}/></header>
  <${Cards} tab="food" cards=${{
    fday: html`<div id="food-day"><div class="between tight"><b>${L.dayName(d, t)}</b>${sumOf > 0 && html`<b>${kcal(sumOf)}<small class="unit"> kcal</small></b>`}</div>${mine.length ? html`<${ByMeal} foods=${mine} add/><${MealLink} foods=${mine}/>` : html`<p>${d === t ? 'What you eat today will show here.' : 'No food logged on this day.'}</p>`}</div>`,
    week: html`<${FoodWeek} range=${range} all=${all}/>`,
    add: html`<div class="stack"><div><label for="food"><b>What did you eat?</b></label><${FoodForm} id="food" d=${d}/></div><label class="between"><span>Date</span><input id="food-date" class="date" type="date" max=${t} value=${d} onInput=${(e) => pickFoodDay(e.target.value)}/></label></div>`,
    often: top.length > 0 && html`<div><b>What you eat most often</b><small>In the last 60 days. Tap one to add it to ${mealWord(d, eatMeal(d))}${d === t ? '' : `, ${L.short(d)}`}.</small><${Often} list=${top} d=${d}/></div>`, meals: html`<${MealList} d=${d}/>`,
    log: html`<div class="log"><input id="food-find" type="search" aria-label="Search what you ate" placeholder="Search, adobo" value=${S.fq} onInput=${(e) => set({ fq: e.target.value })}/>${!dates.length && html`<p>${q ? 'Nothing matches that.' : 'Your other days will show here.'}</p>`}
      ${dates.slice(0, S.fmore).map((day) => { const l = hit.filter((f) => f.d === day), sum = eaten(l); return html`<div key=${day}><div class="between tight"><b>${L.dayName(day, t)}</b>${sum > 0 && html`<b>${kcal(sum)}<small class="unit"> kcal</small></b>`}</div><${ByMeal} foods=${l} fold=${!q}/>${!q && html`<${MealLink} foods=${l}/>`}</div>`; })}
      ${dates.length > S.fmore && html`<button class="line full" onClick=${() => set({ fmore: S.fmore + 20 })}>Show earlier days</button>`}</div>`,
  }}/>`;
}
const GoalSetting = () => html`<div class="stack"><label class="between" for="food-goal"><span>Weekly calorie goal</span><span class="kg"><${Auto} id="food-goal" inputmode="numeric" placeholder="None" autocomplete="off" value=${foodGoal()} check=${(v) => { const n = readKcal(v, 200000); return n === 0 ? null : n; }} save=${(kgoal) => Store.put('prefs', 'main', { kgoal, t: Date.now() })}/> kcal</span></label><small>For the whole week, Monday to Sunday. Leave it empty to turn it off.</small>
  <label class="check1"><input id="add-burned" type="checkbox" role="switch" checked=${addBurned()} onChange=${(e) => Store.put('prefs', 'main', { kburn: e.target.checked, t: Date.now() })}/><span>Add burned calories to it</span></label></div>`;

// A month to jump to any past day from.
function DayGrid({ off, move, open, at }) {
  const t = today(), m = L.month(t, off), D = daysObj(), blanks = (L.parse(m.from).getDay() + 6) % 7, count = L.parse(m.to).getDate();
  return html`<div><div class="between"><b>${L.say(m.from, { month: 'long', year: 'numeric' })}</b><div class="arrows"><button type="button" aria-label="Month before" onClick=${() => move(off - 1)}><${Icon} n="left"/></button><button type="button" aria-label="Month after" disabled=${!off} onClick=${() => move(off + 1)}><${Icon} n="right"/></button></div></div>
    <div class="month">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, n) => html`<small key=${'w' + n}>${w}</small>`)}${[...Array(blanks)].map((_, n) => html`<i key=${'b' + n}></i>`)}${[...Array(count)].map((_, n) => { const d = L.addDays(m.from, n), v = Insight.mood(D[d]); return html`<button type="button" key=${d} disabled=${d > t} aria-label=${'Open ' + L.short(d)} aria-current=${d === at ? 'date' : null} class=${(L.has(v) ? 'felt' : D[d] ? 'on' : '') + (d === t ? ' t' : '')} style=${L.has(v) ? `background:var(--m${Math.round(v) + 4})` : ''} onClick=${() => open(d)}>${n + 1}</button>`; })}</div>
    <small style="margin-top:10px">Color is that day's mood. Grey means logged without a mood.</small></div>`;
}
const monthsTo = (d) => { const a = today(); return (+d.slice(0, 4) - +a.slice(0, 4)) * 12 + +d.slice(5, 7) - +a.slice(5, 7); };
const DayPick = () => html`<button class="lowkey" aria-label="Go to a date" title="Go to a date" aria-haspopup="dialog" onClick=${() => { Store.need('days'); set({ jump: monthsTo(viewDay()) }); }}><${Icon} n="cal" s="20"/></button>`;
function Jump() {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} aria-label="Go to a date" onClose=${() => set({ jump: null })} onClick=${(e) => { if (e.target === ref.current) ref.current.close(); }}><div class="stack"><${DayGrid} off=${S.jump} move=${(jump) => set({ jump })} at=${viewDay()} open=${(d) => { set({ day: d === today() ? null : d, done: null }); ref.current.close(); document.getElementById('main').scrollTop = 0; }}/><button class="line full" onClick=${() => ref.current.close()}>Close</button></div></dialog>`;
}
