// Countdowns to days you name, such as an exam. They are made in Study and show on Today, and the iPhone app's widget reads them too.
// Days are counted by the calendar, so the day itself starts at midnight.
const daysTo = (d, now) => Math.round((Date.parse(d + 'T12:00Z') - Date.parse(now + 'T12:00Z')) / 864e5);
const leftSay = (n) => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`;
// Still ahead, soonest first. One whose day has passed leaves the list by itself.
const aheadOf = (list, now) => list.filter((x) => x.d >= now).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.tm || '') < (b.tm || '') ? -1 : 1).map((x) => { const left = daysTo(x.d, now); return { id: x.i, n: x.n, d: x.d, tm: x.tm || null, sub: x.sub || null, left, say: leftSay(left) }; });
if (typeof module !== 'undefined') module.exports = { aheadOf, daysTo };

const CD = { edit: null, bad: '' }, cdSet = (p) => { Object.assign(CD, p); draw(); };
const countList = () => Store.data.prefs.get('countdown')?.list || [], countdowns = () => featureOn('countdown') ? aheadOf(countList(), L.calDay(Date.now())) : [];
// Saving also clears out the ones that passed more than a month ago.
const saveCounts = (list) => { const old = L.addDays(L.calDay(Date.now()), -31); Store.put('prefs', 'countdown', { list: list.filter((x) => x.d >= old), t: Date.now() }); };
const openCount = (x) => cdSet({ bad: '', edit: x ? { i: x.id, n: x.n, d: x.d, tm: x.tm ? L.tm(x.tm) : '', sub: x.sub || '' } : { n: '', d: '', tm: '', sub: '' } });
const countWhen = (x) => L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' }) + (x.tm ? ', ' + L.tm(x.tm) : '');
const CountRow = ({ x, big }) => html`<button class=${'item count' + (big ? ' first' : '')} aria-label=${`${x.n}, ${x.say}. Change it`} onClick=${() => openCount(x)}><span class="countleft">${x.left > 1 ? html`<b>${x.left}</b><small>days</small>` : html`<b class="word">${x.say}</b>`}</span><span>${x.sub && subOf(x.sub) && html`<${Tone} id=${x.sub}/>`}${x.n}<small>${countWhen(x)}</small></span></button>`;
function Countdown({ add }) {
  const list = countdowns(); if (!add && !list.length) return null;
  return html`<div id=${add ? 'countdowns' : 'count-today'}><div class="between"><${Name} i="hourglass">Countdown<//>${add && html`<button class="line" aria-label="Add a countdown" title="Add a countdown" onClick=${() => openCount(null)}><${Icon} n="plus"/></button>`}</div>
    ${list.map((x, n) => html`<${CountRow} key=${x.id} x=${x} big=${!n}/>`)}${!list.length && html`<small>Days left until an exam or anything else. It shows on Today too.</small>`}</div>`;
}
function CountDialog() {
  const ref = useRef(), e = CD.edit, on = (p) => cdSet({ bad: '', edit: { ...CD.edit, ...p } }), close = () => ref.current.close(), t = L.calDay(Date.now()), subs = subjects().filter((x) => (!x.off && inTerm(x.term)) || x.id === e.sub);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault(); const n = e.n.trim(), m = e.tm.trim() ? cleanTime(e.tm) : null; if (!n) return cdSet({ bad: 'Give it a name.' }); if (!e.d) return cdSet({ bad: 'Pick the day.' }); if (e.d < t) return cdSet({ bad: 'That day has passed.' }); if (e.tm.trim() && m === null) return cdSet({ bad: `Type the time like ${L.tm('09:30')}, or leave it empty.` });
    const x = { i: e.i || uid(), n, d: e.d, tm: m === null ? null : hhmm(m), sub: e.sub ? keepSub(e.sub) : null }, list = countList(); saveCounts(e.i ? list.map((y) => y.i === x.i ? x : y) : [...list, x]); close();
  };
  const drop = () => { const was = countList(); saveCounts(was.filter((y) => y.i !== e.i)); close(); toast('Removed', () => { saveCounts(was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Countdown" onClose=${() => cdSet({ edit: null, bad: '' })} onClick=${(ev) => { if (ev.target === ref.current) close(); }}><form class="stack" onSubmit=${save}><label for="count-n"><b>Count down to</b></label><input id="count-n" autocomplete="off" maxlength="80" placeholder="Midterm exam" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <label class="between"><span>Day</span><input id="count-d" class="date" type="date" min=${t} value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label><label class="between"><span>Time, if it has one</span><${TimeBox} id="count-t" value=${e.tm} on=${(v) => on({ tm: v })}/></label>
    ${subs.length > 0 && html`<label class="between"><span>Subject</span><select id="count-sub" value=${e.sub} onChange=${(ev) => on({ sub: ev.target.value })}><option value="">None</option>${subs.map((x) => html`<option value=${x.id}>${subName(x.id)}</option>`)}</select></label>`}
    ${CD.bad && html`<p role="alert">${CD.bad}</p>`}<button class="main">Save</button><div class=${e.i ? 'two' : 'stack'}>${e.i && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
