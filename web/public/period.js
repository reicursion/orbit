// The period tracker. A day has pf (how much), ps (symptoms) and pfh (what Apple Health sent for it).
// "some" is a day Health knows about without saying how much. "none" is a day from Health you took off here.
const FLOWS = [['spot', 'Spotting'], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']], FLOWNAME = { ...Object.fromEntries(FLOWS), some: 'Had flow' }, FLOWTALL = { spot: 14, some: 34, light: 34, medium: 56, heavy: 80 };
const SYMPTOMS = [['cramps', 'Cramps'], ['headache', 'Headache'], ['bloated', 'Bloated'], ['back', 'Back pain'], ['chest', 'Sore chest'], ['skin', 'Breakouts'], ['nausea', 'Nausea'], ['craving', 'Cravings'], ['tired', 'Extra tired']], symptomText = (x) => (x?.ps || []).map((k) => SYMPTOMS.find((s) => s[0] === k)?.[1]).filter(Boolean).join(', ').toLowerCase();
// Spotting shows, but it doesn't start or stretch a period.
const isFlow = (v) => v === 'some' || v === 'light' || v === 'medium' || v === 'heavy', FLOWGAP = 7;
const flowText = (x) => FLOWNAME[x?.pf] || null;
const dayGap = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5);
// Every period in days = { date: { pf } }, oldest first. After seven days without flow, the next flow is a new one.
function periodsIn(days) {
  const out = []; Object.keys(days).filter((d) => isFlow(days[d]?.pf)).sort().forEach((d) => { const p = out[out.length - 1]; if (p && dayGap(p.e, d) <= FLOWGAP) p.e = d; else out.push({ s: d, e: d }); });
  out.forEach((p, n) => { p.days = dayGap(p.s, p.e) + 1; p.len = out[n + 1] ? dayGap(p.s, out[n + 1].s) : null; });
  return out;
}
// A rough range for the next start, from the last six cycles. It needs three, and leaves out gaps that look like days nobody logged.
function cycleLook(periods) {
  const lens = periods.map((p) => p.len).filter((n) => n >= 15 && n <= 60).slice(-6), last = periods[periods.length - 1]; if (lens.length < 3) return { n: lens.length, last };
  const lo = Math.min(...lens), hi = Math.max(...lens), wide = Math.max(0, 2 - (hi - lo) / 2);
  return { n: lens.length, last, lo, hi, from: L.addDays(last.s, Math.floor(lo - wide)), to: L.addDays(last.s, Math.ceil(hi + wide)) };
}
// The five days before each period, the period, and the five days after. Each number needs three days, over at least two periods.
function aroundPeriods({ days, periods, spends, today }) {
  const get = { mood: (d) => Insight.mood(days[d]), sleep: (d) => days[d]?.sleep, en: (d) => days[d]?.en, fa: (d) => days[d]?.fa, ir: (d) => days[d]?.ir, ax: (d) => days[d]?.ax }, first = spends.reduce((a, s) => s.d < a ? s.d : a, '9999'), sum = new Map();
  spends.forEach((s) => sum.set(s.d, (sum.get(s.d) || 0) + s.a)); get.spent = (d) => d >= first && d <= today ? sum.get(d) || 0 : null;
  const run = (from, to) => { const l = []; for (let d = from; d <= to && d <= today; d = L.addDays(d, 1)) l.push(d); return l; }, on = new Set(periods.flatMap((p) => run(p.s, p.e)));
  const during = [...on], before = [...new Set(periods.flatMap((p) => run(L.addDays(p.s, -5), L.addDays(p.s, -1))))].filter((d) => !on.has(d)), was = new Set(before), after = [...new Set(periods.flatMap((p) => run(L.addDays(p.e, 1), L.addDays(p.e, 5))))].filter((d) => !on.has(d) && !was.has(d));
  const mean = (l, f) => { const v = l.map(f).filter(L.has); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return periods.length < 2 ? [] : Object.keys(get).map((k) => ({ k, before: mean(before, get[k]), during: mean(during, get[k]), after: mean(after, get[k]) })).filter((r) => [r.before, r.during, r.after].filter((v) => v !== null).length > 1);
}
if (typeof module !== 'undefined') module.exports = { periodsIn, cycleLook, aroundPeriods, isFlow };

const PT = { more: false, d: null, add: null, all: false, bad: '' }, ptSet = (p) => { Object.assign(PT, p); draw(); };
let cyclesAre = {};
function cycles() { // worked out again only when a day changed
  const k = JSON.stringify([...Store.data.days].filter(([, x]) => isFlow(x.pf)).map(([d]) => d).sort()); if (cyclesAre.k !== k) cyclesAre = { k, v: periodsIn(Object.fromEntries([...Store.data.days].map(([d, x]) => [d, x]))) }; return cyclesAre.v;
}
const periodStart = (d) => cycles().some((p) => p.s === d), periodAt = (d) => cycles().find((p) => d >= p.s && d <= p.e);
const periodDay = (d) => isFlow(Store.data.days.get(d)?.pf), periodMark = (d) => featureOn('period') && periodDay(d) ? ' pd' : '';
// Taking off a day that Health sent has to be remembered, or the next send would bring it back.
const putFlow = (d, v) => { const x = Store.data.days.get(d) || {}; putDay(d, { pf: v || (x.pfh ? 'none' : null) }); };
const flipSymptom = (d, k) => { const l = Store.data.days.get(d)?.ps || [], next = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; putDay(d, { ps: next.length ? next : null }); };
function PeriodCard({ d, x }) {
  const at = periodAt(d), some1 = x.pf === 'some', open = PT.more === d || x.ps?.length > 0 || (x.pf && x.pf !== 'none');
  return html`<div id="period"><div class="between"><div><${Name} i="drop">Period<//><small>${at ? `Day ${dayGap(at.s, d) + 1}` : x.pf === 'spot' ? 'Spotting' : 'Only on days you have something'}</small></div></div>
    <div class="pick flow" role="group" aria-label="Period" style="--n:4">${FLOWS.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${x.pf === k} onClick=${() => putFlow(d, x.pf === k ? null : k)}>${t}</button>`)}</div>
    ${some1 && html`<small>Apple Health says you had flow, not how much. <button type="button" class="link quiet" onClick=${() => putFlow(d, null)}>Take it off</button></small>`}
    ${open ? html`<div class="chips flowsigns" role="group" aria-label="Symptoms">${SYMPTOMS.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${!!x.ps?.includes(k)} onClick=${() => flipSymptom(d, k)}>${t}</button>`)}</div>` : html`<button type="button" class="link quiet" onClick=${() => ptSet({ more: d })}>Symptoms</button>`}</div>`;
}
// Look back: how much on each day.
const PeriodGrid = ({ days, get }) => days.some((d) => FLOWNAME[get(d).pf] || get(d).ps?.length) && html`<${Grid} i="drop" title="Period" days=${days} cls="sleepg flowg">${(d) => { const x = get(d), t = flowText(x); return html`<${Cell} key=${d} d=${d} spot="period" say=${[t && t.toLowerCase(), symptomText(x)].filter(Boolean).join(', ')}>${t && html`<u class=${x.pf === 'spot' ? 'spot' : ''} style=${`height:${FLOWTALL[x.pf]}px`}></u>`}<//>`; }}<//>${days.some(periodDay) && html`<small>On the charts, a line under a day marks a period day.</small>`}`;
function AroundPeriod() {
  const list = cycles().slice(-13), r = aroundPeriods({ days: daysObj(), periods: list, spends: spent(), today: today() }), name = (k) => k === 'spent' ? 'Spent a day' : k === 'sleep' ? 'Sleep' : GUIDE[k].t, v = (k, n) => n === null ? '–' : avg(k, n);
  return html`<div id="around-period"><b>Before, during and after your period</b>${r.length ? html`<div class="facts four"><i>Average</i><i>Before</i><i>During</i><i>After</i>${r.map((x) => html`<span class="factname"><${Rated} k=${x.k} s="16"/>${name(x.k)}</span><b>${v(x.k, x.before)}</b><b>${v(x.k, x.during)}</b><b>${v(x.k, x.after)}</b>`)}</div><small class="under">The five days before and after, over ${some(list.length, 'period')}. These happened at the same time. That doesn't mean one caused the other.</small>` : html`<p>This fills in after two logged periods, with check-ins around them.</p>`}</div>`;
}
const savePast = (e) => {
  e.preventDefault(); const { s, z } = PT.add, t = today(); if (!s || !z) return ptSet({ bad: 'Pick the first and the last day.' }); if (z < s || z > t || dayGap(s, z) > 14) return ptSet({ bad: 'The last day comes after the first, within two weeks, and not in the future.' });
  const was = []; for (let d = s; d <= z; d = L.addDays(d, 1)) { const x = Store.data.days.get(d); if (!isFlow(x?.pf)) { was.push([d, x?.pf ?? null]); putDay(d, { pf: 'some' }); } }
  ptSet({ add: null, bad: '' }); toast('Added', () => { was.forEach(([d, pf]) => putDay(d, { pf })); set({ toast: null }); });
};
function PeriodPage() {
  const t = today(), list = cycles(), look = cycleLook(list), now = periodAt(t), last = look.last, d = PT.d && PT.d <= t ? PT.d : t, x = Store.data.days.get(d) || {}, past = [...list].reverse(), most = Math.max(28, ...list.map((p) => p.len || 0).filter((n) => n <= 60));
  const count = new Map(); list.slice(-6).forEach((p) => { for (let y = L.addDays(p.s, -5); y <= p.e; y = L.addDays(y, 1)) (Store.data.days.get(y)?.ps || []).forEach((k) => count.set(k, (count.get(k) || 0) + 1)); });
  const often = [...count].sort((a, b) => b[1] - a[1]).map(([k, n]) => [SYMPTOMS.find((s) => s[0] === k)?.[1], n]).filter((y) => y[0]), y2 = (q) => q.slice(0, 4) !== t.slice(0, 4) ? ', ' + q.slice(0, 4) : '';
  return html`<header><${HealthViews}/><div class="between"><h1>Period</h1><div class="arrows"><${Arrange} tab="period"/></div></div></header>
  <${Cards} tab="period" cards=${{
    pnow: html`<div id="period-now"><${Name} i="drop">Your cycle<//>${last ? html`<strong class="weeksum">Day ${dayGap(last.s, t) + 1}</strong><small>${now ? 'Your period started ' : 'Counted from '}${L.say(last.s, { weekday: 'short', month: 'short', day: 'numeric' })}</small>
      ${look.from ? html`<p>${look.to >= t ? `The next one may start around ${L.short(look.from)} to ${L.short(look.to)}.` : 'Cycles vary, so there is no range to show right now.'} Your last ${look.n} cycles were ${look.lo === look.hi ? look.lo : `${look.lo} to ${look.hi}`} days.</p><small>A rough range from what you logged. It can't tell you when you can or can't get pregnant.</small>` : html`<p>After three full cycles, this shows a rough range for the next one. You have ${look.n}.</p>`}` : html`<p>Nothing logged yet. Pick a day below, or add a past period.</p>`}</div>`,
    pday: html`<div class="stack"><${PeriodCard} d=${d} x=${x}/><label class="between"><small>${d === t ? 'Today. Another day' : 'This day'}</small><input id="period-date" class="date" type="date" max=${t} value=${d} onInput=${(e) => ptSet({ d: e.target.value })}/></label></div>`,
    ppast: html`<div id="period-past"><div class="between"><${Name} i="cal">Past cycles<//>${!PT.add && html`<button class="line" aria-label="Add a past period" title="Add a past period" onClick=${() => ptSet({ add: { s: '', z: '' }, bad: '' })}><${Icon} n="plus"/></button>`}</div>
      ${PT.add && html`<form class="stack" onSubmit=${savePast}><label class="between"><span>First day</span><input id="past-from" class="date" type="date" max=${t} value=${PT.add.s} onInput=${(e) => ptSet({ add: { ...PT.add, s: e.target.value } })}/></label><label class="between"><span>Last day</span><input id="past-to" class="date" type="date" max=${t} value=${PT.add.z} onInput=${(e) => ptSet({ add: { ...PT.add, z: e.target.value } })}/></label>${PT.bad && html`<p role="alert">${PT.bad}</p>`}<div class="two"><button class="soft">Add</button><button type="button" class="line" onClick=${() => ptSet({ add: null, bad: '' })}>Cancel</button></div></form>`}
      ${past.slice(0, PT.all ? 200 : 6).map((p) => html`<button class="item cycle" key=${p.s} onClick=${() => openDay(p.s, 'period')}><span>${L.short(p.s)}${p.e !== p.s ? ' to ' + L.short(p.e) : ''}${y2(p.s)}<small>${some(p.days, 'day')} of period${p.len ? `, ${p.len} days until the next` : ''}</small><i class="cyclebar"><u style=${`width:${Math.min(100, (p.len || dayGap(p.s, t) + 1) / most * 100)}%`}></u><u class="on" style=${`width:${Math.min(100, p.days / most * 100)}%`}></u></i></span></button>`)}${!past.length && !PT.add && html`<p>Your past cycles will show here.</p>`}${past.length > 6 && html`<button class="link" onClick=${() => ptSet({ all: !PT.all })}>${PT.all ? 'Show fewer' : `Show all ${past.length}`}</button>`}</div>`,
    psigns: often.length > 0 && html`<div><${Name} i="pulse">Symptoms<//><small>Days with each one, in ${list.length > 1 ? `your last ${Math.min(6, list.length)} periods` : 'your last period'} and the five days before</small><${Tags} list=${often}/></div>`,
    paround: html`<${AroundPeriod}/>`,
  }}/>`;
}
// For one stretch of days in a report: when it started and how long it was.
const periodLine = (r) => !featureOn('period') ? '' : cycles().filter((p) => p.s <= r.to && p.e >= r.from).map((p) => `${L.short(p.s)}${p.e > p.s ? ' to ' + L.short(p.e) : ''}`).join(', ');
