// Plans for tomorrow. Once the next day starts, they show on Today as that day's checklist.
// A subtask's plan goes away with its task once that is handed in.
const plansOn = (d) => rows('plans').filter((p) => p.d === d && (p.done || !p.task || !planGone(p))).sort((a, b) => a.o - b.o);
const planGone = (p) => { const c = planCard(p); return !!c && (!!c.done || FINISHED.test(c.st)); };
const PL = { text: '', edit: null, draft: '' };
const planSet = (p) => { Object.assign(PL, p); draw(); };
const dropPlan = (p) => { const { id, ...doc } = p; Store.remove('plans', id); toast('Removed', () => { Store.put('plans', id, doc); set({ toast: null }); }); };
function Plan({ p, tick, children }) {
  if (PL.edit === p.id) {
    const save = (e) => { e?.preventDefault(); if (PL.edit !== p.id) return; const n = PL.draft.trim(); PL.edit = null; if (n && n !== p.n) Store.put('plans', p.id, { n }); draw(); };
    return html`<form class="add plan" onSubmit=${save}><input aria-label="Change this plan" autocomplete="off" value=${PL.draft} ref=${(el) => { if (el && document.activeElement !== el) el.focus(); }} onInput=${(e) => planSet({ draft: e.target.value })} onBlur=${save}/><button class="line" aria-label="Save plan"><${Icon} n="check"/></button></form>`;
  }
  return html`<div class=${'todo' + (p.done ? ' done' : '')}>${tick && html`<button class="tick" role="checkbox" aria-checked=${!!p.done} aria-label=${p.n} onClick=${() => tickPlan(p)}><i><${Icon} n="check" s="16"/></i></button>`}<button class="item" onClick=${() => p.task && cardOf(p.task) ? tkSet({ open: p.task, step: '' }) : planSet({ edit: p.id, draft: p.n })}><span>${p.n}${p.task && taskNamed(p.task) && html`<small>${taskNamed(p.task)}</small>`}</span></button>${children}</div>`;
}
function Plans({ d, now }) {
  const list = plansOn(d), to = now ? L.addDays(d, 1) : today();
  const move = (p) => { Store.put('plans', p.id, { d: to }); toast(now ? 'Moved to tomorrow' : 'Moved to today', () => { Store.put('plans', p.id, { d }); set({ toast: null }); }); };
  if (!list.length) return now ? html`<${LatePlans}/>` : null;
  return html`<div id="plans"><${Name} i="todo">${now ? 'Plans for today' : 'Plans for this day'}<//>${list.map((p) => html`<${Plan} key=${p.id} p=${p} tick>${!p.done && html`<button class="help" aria-label=${`Move ${p.n} to ${now ? 'tomorrow' : 'today'}`} title=${now ? 'Move to tomorrow' : 'Move to today'} onClick=${() => move(p)}><${Icon} n="next" s="18"/></button>`}<//>`)}${now && list.filter((p) => !p.done).length > 1 && html`<${PickOne}/>`}${now && html`<${LatePlans}/>`}</div>`;
}
function Tomorrow({ now }) {
  if (!now) return null; // a past day only shows what was planned for it
  const d = L.addDays(today(), 1), add = (e) => { e.preventDefault(); const n = PL.text.trim(), t = Date.now(); if (!n) return; PL.text = ''; Store.put('plans', uid(), { n, d, o: t, t }); };
  return html`<div id="tomorrow"><${Name} i="next">Plans for tomorrow<//><small>${L.say(d, { weekday: 'long', month: 'short', day: 'numeric' })}. They show on Today when that day starts.</small><form class="add" onSubmit=${add}><input id="plan" aria-label="Plan for tomorrow" placeholder="Finish the case study" autocomplete="off" value=${PL.text} onInput=${(e) => planSet({ text: e.target.value })}/><button class="line" aria-label="Add plan"><${Icon} n="plus"/></button></form>
    ${plansOn(d).map((p) => html`<${Plan} key=${p.id} p=${p}><button class="help" aria-label=${'Remove ' + p.n} title="Remove" onClick=${() => dropPlan(p)}><${Icon} n="x" s="16"/></button><//>`)}</div>`;
}
