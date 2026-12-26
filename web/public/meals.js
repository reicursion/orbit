// One-tap foods, saved meals, when you last ate, and eating regularly beside how you felt.
const MEAL = { edit: null, open: null, out: [] };
const mealSet = (p) => { Object.assign(MEAL, p); draw(); };
const meals = () => rows('meals').sort((a, b) => a.n.localeCompare(b.n));
const addFoods = (list, d) => { const t = Date.now(), m = eatMeal(d), ids = list.map((f, n) => { const id = uid(); Store.put('foods', id, { n: f.n, d, t: t + n, kc: L.has(f.kc) ? f.kc : null, m, ...(f.parts?.length ? { parts: f.parts } : {}), ...(f.dk ? { dk: true } : {}), ...(f.q && f.q !== 1 ? { q: f.q } : {}) }); return id; }); return () => { ids.forEach((id) => Store.remove('foods', id)); set({ toast: null }); }; };
const logFood = (n, d = today()) => toast(`Added ${n}`, addFoods([lastDish(n) ? { n, kc: lastDish(n).kc, parts: lastDish(n).parts, dk: lastDish(n).dk } : { n, kc: lastKcal(n), dk: wasDrink(n) }], d));
// A saved meal goes in as one food with its parts, drinks too. Only one part left is just that food.
const logMeal = (m, items, d = today()) => { if (!items.length) return; mealSet({ open: null, out: [] }); toast(`Added ${m.n}`, addFoods(items.length > 1 ? [{ n: m.n, kc: items.length === m.items.length ? m.kc : null, dk: items.every((x) => x.dk), parts: items.map(({ n, kc, q, dk }) => ({ n, kc: L.has(kc) ? kc : null, ...(q && q !== 1 ? { q } : {}), ...(dk ? { dk: true } : {}) })) }] : items, d)); };
// What you had at least twice in the last 60 days, most often first.
function usualFoods() {
  const since = L.addDays(today(), -60), often = new Map();
  foodItems(rows('foods').filter((f) => f.d > since).sort(byTime), true).forEach((f) => { const k = f.n.trim().toLowerCase(), o = often.get(k) || { n: f.n.trim(), c: 0, times: 0 }; o.times++; o.c = Math.round((o.c + countOf(f)) * 100) / 100; often.set(k, o); });
  return [...often.values()].filter((o) => o.times > 1).sort((a, b) => b.c - a.c);
}
const Often = ({ list, d }) => html`<div class="tags taps">${list.map((o) => html`<button key=${o.n} aria-label=${`Add ${o.n} now`} onClick=${() => logFood(o.n, d)}><${Icon} n="plus" s="14"/>${o.n}<small>${o.c}</small></button>`)}</div>`;
// On Today, under the box: your meals, then the usual foods you haven't had yet that day.
function QuickFoods({ d, foods }) {
  const had = new Set(foodItems(foods, true).map((f) => f.n.trim().toLowerCase())), l = usualFoods().filter((o) => !had.has(o.n.toLowerCase())).slice(0, 5), m = meals().slice(0, 4); if (!l.length && !m.length) return null;
  return html`<div id="quick-foods"><small>Usual, one tap adds it to ${mealWord(d, eatMeal(d))}</small><div class="tags taps">${m.map((x) => html`<button key=${x.id} aria-label=${`Add the meal ${x.n}`} onClick=${() => logMeal(x, x.items, d)}><${Icon} n="food" s="14"/>${x.n}</button>`)}${l.map((o) => html`<button key=${o.n} aria-label=${`Add ${o.n}`} onClick=${() => logFood(o.n, d)}><${Icon} n="plus" s="14"/>${o.n}</button>`)}</div></div>`;
}
const saveAsMeal = (foods) => mealSet({ edit: { ...(foods.length === 1 ? { n: foods[0].n, kc: foods[0].kc ?? null, q: foods[0].parts.length } : { n: '' }), items: foodItems(foods).map((f) => ({ n: f.n, kc: L.has(f.kc) ? f.kc : null, q: countOf(f), ...(f.dk ? { dk: true } : {}), on: true })) } });
const MealLink = ({ foods }) => foodItems(foods).length > 1 && html`<button class="link quiet" onClick=${() => saveAsMeal(foods)}>Save as a meal</button>`;
function MealList({ d }) {
  const l = meals();
  return html`<div id="meals"><${Name} i="food">Saved meals<//>${l.map((m) => { const open = MEAL.open === m.id, items = m.items.filter((_, n) => !MEAL.out.includes(n)), kc = oneKcal({ parts: open ? items : m.items, kc: open && items.length < m.items.length ? null : m.kc });
    return html`<div class="meal" key=${m.id}><div class="todo"><button class="item" aria-expanded=${open} onClick=${() => mealSet({ open: open ? null : m.id, out: [] })}><span>${m.n}<small>${m.items.map(foodName).join(', ')}${kc ? `. ${kcal(kc)} kcal` : ''}</small></span></button><button class="line" aria-label=${`Add ${m.n}`} title="Add all of it" onClick=${() => logMeal(m, m.items, d)}><${Icon} n="plus"/></button></div>
      ${open && html`<div class="tip">${m.items.map((f, n) => html`<label class="check1" key=${n}><input type="checkbox" checked=${!MEAL.out.includes(n)} onChange=${() => mealSet({ out: MEAL.out.includes(n) ? MEAL.out.filter((x) => x !== n) : [...MEAL.out, n] })}/><span>${foodName(f)}</span></label>`)}<button class="main" disabled=${!items.length} onClick=${() => logMeal(m, items, d)}>Add these</button><button class="link quiet" onClick=${() => mealSet({ edit: { id: m.id, n: m.n, kc: m.kc ?? null, q: m.items.length, items: m.items.map((f) => ({ ...f, on: true })) } })}>Change this meal</button></div>`}</div>`; })}
    ${!l.length && html`<p>Log what you had, then choose “Save as a meal” under that day. Next time it’s one tap.</p>`}</div>`;
}
function MealDialog() {
  const ref = useRef(), e = MEAL.edit, on = (p) => mealSet({ edit: { ...MEAL.edit, bad: '', ...p } }), close = () => ref.current.close(), was = e.id && Store.data.meals.get(e.id);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { ev.preventDefault(); const n = e.n.trim(), items = e.items.filter((f) => f.on).map(({ on: _, ...f }) => f); if (!n) return on({ bad: 'Give it a name.' }); if (!items.length) return on({ bad: 'Keep at least one food.' }); Store.put('meals', e.id || uid(), { n, items, kc: items.length === e.q && L.has(e.kc) ? e.kc : null, t: was?.t || Date.now() }); close(); if (!e.id) toast('Meal saved'); };
  const drop = () => { Store.remove('meals', e.id); close(); toast('Deleted', () => { Store.put('meals', e.id, was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Meal" onClose=${() => mealSet({ edit: null })}><form class="stack" onSubmit=${save}><label for="meal-name"><b>Meal</b></label><input id="meal-name" autocomplete="off" maxlength="60" placeholder="Tilapia and rice" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <div>${e.items.map((f, n) => html`<label class="check1" key=${n}><input type="checkbox" checked=${f.on} onChange=${() => on({ items: e.items.map((y, m) => m === n ? { ...y, on: !y.on } : y) })}/><span>${foodName(f)}${L.has(f.kc) ? html`<small class="unit"> ${kcal(kcOf(f))} kcal</small>` : ''}</span></label>`)}</div>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
// Only from foods logged on the day itself, because one added later has no real time.
function lastAte() {
  const t = today(), l = rows('foods').filter((f) => f.d === t && !f.dk && L.appDay(f.t, rollover()) === t); if (!l.length || Store.data.prefs.get('main')?.noate) return null;
  const min = Math.floor((Date.now() - Math.max(...l.map((f) => f.t))) / 6e4); return min < 1 ? 'Last ate just now' : `Last ate ${min < 60 ? min + ' min' : Math.floor(min / 60) + ' h'} ago`;
}
const AteSetting = () => html`<label class="check1"><input id="show-ate" type="checkbox" checked=${!Store.data.prefs.get('main')?.noate} onChange=${(e) => Store.put('prefs', 'main', { noate: e.target.checked ? null : true, t: Date.now() })}/><span>Show when you last ate</span></label>`;
// Look back, Analysis: days without a long gap between foods, against days with one of six hours or more.
function EatingRegularly() {
  const r = Insight.regular({ days: daysObj(), foods: rows('foods').filter((f) => !f.dk), today: today(), span: Math.max(S.span, 30), rollover: rollover() }), show = r.even >= 5 && r.gappy >= 5;
  return html`<div id="regular"><${Name} i="food">Eating regularly<//>${show ? html`<div class="facts"><i>Average</i><i>Regular</i><i>6 h+ gap</i>${r.rows.map((x) => html`<span class="factname"><${Rated} k=${x.k === 'nextSleep' ? 'sleep' : x.k} s="16"/>${{ en: 'Energy', mood: 'Mood', nextSleep: 'Sleep after' }[x.k]}</span><b>${x.a === null ? '–' : avg(x.k, x.a)}</b><b>${x.b === null ? '–' : avg(x.k, x.b)}</b>`)}</div><small class="under">${r.even} regular days, ${r.gappy} with six hours or more between two foods, from days with at least two logged. Together, not cause.</small>` : html`<p>This compares days you ate regularly with days that had a gap of six hours or more. It needs about 5 of each. So far: ${r.even} and ${r.gappy}.</p>`}</div>`;
}
