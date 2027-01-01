// Countdowns to days or exact times you name, such as an exam or a weekly limit reset. They show on Study and Today, and the iPhone app's widget reads them too.
// Days are counted by the calendar, so a date-only countdown starts at midnight; a countdown with a time ticks live to the second.
const daysTo = (d, now) => Math.round((Date.parse(d + 'T12:00Z') - Date.parse(now + 'T12:00Z')) / 864e5);
const leftSay = (n) => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`;
const tmMins = (tm) => { const [h, m] = String(tm).split(':').map(Number); return h * 60 + m; };
const countLive = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60, p = (v) => String(v).padStart(2, '0');
  const clock = `${p(h)}:${p(m)}:${p(sec)}`;
  return { d, h, m, sec, clock, text: d ? `${d}d ${clock}` : clock };
};
function nextCountDay(x, now, nowMs, tz) {
  let d = x.d;
  if (x.rep !== 'week') return d;
  if (x.tm && nowMs != null) {
    let at = L.stamp(d, tmMins(x.tm), tz);
    if (at <= nowMs) {
      const weeks = Math.floor((nowMs - at) / 6048e5) + 1;
      d = L.addDays(d, weeks * 7);
      while (L.stamp(d, tmMins(x.tm), tz) <= nowMs) d = L.addDays(d, 7);
    }
    return d;
  }
  if (d < now) {
    const weeks = Math.floor((daysTo(now, d) + 6) / 7);
    d = L.addDays(d, weeks * 7);
  }
  return d;
}
// Still ahead, soonest first. Repeating countdowns roll forward automatically; one-off ones leave after their day passes.
function aheadOf(list, now, nowMs = null, tz) {
  return list.map((x) => {
    const d = nextCountDay(x, now, nowMs, tz);
    if (d < now) return null;
    const left = daysTo(d, now), at = x.tm && nowMs != null ? L.stamp(d, tmMins(x.tm), tz) : null, ms = at !== null ? Math.max(0, at - nowMs) : null;
    return { id: x.i, n: x.n, d, tm: x.tm || null, sub: x.sub || null, rep: x.rep || null, left, say: leftSay(left), at, ms };
  }).filter(Boolean).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.tm || '') < (b.tm || '') ? -1 : 1);
}
if (typeof module !== 'undefined') module.exports = { aheadOf, daysTo, countLive };

const CD = { edit: null, bad: '' }, cdSet = (p) => { Object.assign(CD, p); draw(); };
const countList = () => Store.data.prefs.get('countdown')?.list || [], countdowns = (nowMs = Date.now()) => featureOn('countdown') ? aheadOf(countList(), L.calDay(nowMs), nowMs, clockZone()) : [];
// Saving also clears out one-off ones that passed more than a month ago; repeating ones always stay.
const saveCounts = (list) => { const old = L.addDays(L.calDay(Date.now()), -31); Store.put('prefs', 'countdown', { list: list.filter((x) => x.rep || x.d >= old), t: Date.now() }); };
const openCount = (x) => cdSet({ bad: '', edit: x ? { i: x.id, n: x.n, d: x.d, tm: x.tm ? L.tm(x.tm) : '', sub: x.sub || '', rep: x.rep || '' } : { n: '', d: '', tm: '', sub: '', rep: '' } });
const countWhen = (x) => (x.rep === 'week' ? 'Every week · ' : '') + L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' }) + (x.tm ? ', ' + L.tm(x.tm) : '');
function CountRow({ x, big }) {
  const live = x.tm && x.ms !== null ? countLive(x.ms) : null;
  const badge = live
    ? (x.ms === 0 ? html`<b class="word">Now</b>` : live.d > 0 ? html`<b>${live.d}d</b><small class="live">${live.clock}</small>` : html`<b class="live">${live.clock}</b><small>left</small>`)
    : (x.left > 1 ? html`<b>${x.left}</b><small>days</small>` : html`<b class="word">${x.say}</b>`);
  return html`<button class=${'item count' + (big ? ' first' : '')} aria-label=${`${x.n}, ${live ? live.text : x.say}. Change it`} onClick=${() => openCount(x)}><span class="countleft">${badge}</span><span>${x.sub && subOf(x.sub) && html`<${Tone} id=${x.sub}/>`}${x.n}<small>${countWhen(x)}</small></span></button>`;
}
function Countdown({ add }) {
  const [, setTick] = useState(0);
  const list = countdowns(), hasTimed = list.some((x) => x.tm);
  useEffect(() => {
    if (!hasTimed) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [hasTimed]);
  if (!add && !list.length) return null;
  return html`<div id=${add ? 'countdowns' : 'count-today'}><div class="between"><${Name} i="hourglass">Countdown<//><button class="line" aria-label="Add a countdown" title="Add a countdown" onClick=${() => openCount(null)}><${Icon} n="plus"/></button></div>
    ${list.map((x, n) => html`<${CountRow} key=${x.id} x=${x} big=${!n}/>`)}${!list.length && html`<small>Days or live minutes and seconds left until an exam, a weekly reset, or anything else. It shows on Today too.</small>`}</div>`;
}
function CountDialog() {
  const ref = useRef(), e = CD.edit, on = (p) => cdSet({ bad: '', edit: { ...CD.edit, ...p } }), close = () => ref.current.close(), t = L.calDay(Date.now()), subs = subjects().filter((x) => (!x.off && inTerm(x.term)) || x.id === e.sub);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault(); const n = e.n.trim(), m = e.tm.trim() ? cleanTime(e.tm) : null; if (!n) return cdSet({ bad: 'Give it a name.' }); if (!e.d) return cdSet({ bad: 'Pick the day.' }); if (e.d < t && !e.rep) return cdSet({ bad: 'That day has passed.' }); if (e.tm.trim() && m === null) return cdSet({ bad: `Type the time like ${L.tm('09:30')}, or leave it empty.` });
    const x = { i: e.i || uid(), n, d: e.d, tm: m === null ? null : hhmm(m), sub: e.sub ? keepSub(e.sub) : null, ...(e.rep ? { rep: e.rep } : {}) }, list = countList(); saveCounts(e.i ? list.map((y) => y.i === x.i ? x : y) : [...list, x]); close();
  };
  const drop = () => { const was = countList(); saveCounts(was.filter((y) => y.i !== e.i)); close(); toast('Removed', () => { saveCounts(was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Countdown" onClose=${() => cdSet({ edit: null, bad: '' })} onClick=${(ev) => { if (ev.target === ref.current) close(); }}><form class="stack" onSubmit=${save}><label for="count-n"><b>Count down to</b></label><input id="count-n" autocomplete="off" maxlength="80" placeholder="Midterm exam or weekly reset" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <label class="between"><span>Day</span><input id="count-d" class="date" type="date" min=${e.rep ? undefined : t} value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label><label class="between"><span>Time (for live min & sec)</span><${TimeBox} id="count-t" value=${e.tm} on=${(v) => on({ tm: v })}/></label>
    <${Pick} label="Repeats" clear=${false} opts=${['Once', 'Every week']} value=${e.rep === 'week' ? 'Every week' : 'Once'} onPick=${(v) => on({ rep: v === 'Every week' ? 'week' : '' })}/>
    ${subs.length > 0 && html`<label class="between"><span>Subject</span><select id="count-sub" value=${e.sub} onChange=${(ev) => on({ sub: ev.target.value })}><option value="">None</option>${subs.map((x) => html`<option value=${x.id}>${subName(x.id)}</option>`)}</select></label>`}
    ${CD.bad && html`<p role="alert">${CD.bad}</p>`}<button class="main">Save</button><div class=${e.i ? 'two' : 'stack'}>${e.i && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
