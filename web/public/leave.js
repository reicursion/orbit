// When to leave: counts back from an event's start, with the travel and getting-ready time you typed.
// It is remembered per place, or per name for an event without a place, so a class only needs it once.
const leaveKey = (x) => { const s = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); return s(x.loc) ? 'p:' + s(x.loc) : 'n:' + s(x.n); };
// go: minutes to get there. rd: minutes to get ready. With both at 0, that place needs no reminder.
function leavesIn(events, by, from, to) {
  return events.filter((x) => !x.all && x.s > from && x.s < to).map((x) => { const v = by[leaveKey(x)]; if (!v || (!v.go && !v.rd)) return null; const at = x.s - (v.go || 0) * 6e4; return { id: `${x.cal}|${x.id}|${x.s}`, n: x.n || 'Busy', at, s: x.s, where: (x.loc || '').trim() || null, ready: v.rd ? at - v.rd * 6e4 : null }; }).filter(Boolean).sort((a, b) => a.at - b.at);
}
if (typeof module !== 'undefined') module.exports = { leavesIn, leaveKey };

const LV = { edit: null }, lvSet = (p) => { Object.assign(LV, p); draw(); };
const leaveBy = () => Store.data.prefs.get('leave')?.by || {}, saveLeave = (k, v) => Store.put('prefs', 'leave', { by: { ...leaveBy(), [k]: v }, t: Date.now() });
const leaveEvents = () => featureOn('leave') && Link.on() ? shownEvents() : [];
// The iPhone app makes its reminders from this. Only what is still ahead, for eight days.
const leaveTimes = () => { const now = Date.now(); return leavesIn(leaveEvents(), leaveBy(), now, now + 8 * 864e5).filter((x) => x.at > now); };
const dayEnds = () => L.stamp(L.addDays(today(), 1), rollover() * 60, zone()), leaveNext = () => leavesIn(leaveEvents(), leaveBy(), Date.now(), dayEnds())[0] || null;
// The next event today with a place you haven't been asked about yet.
const leaveAsk = () => { const now = Date.now(), end = dayEnds(), by = leaveBy(); return leaveEvents().filter((x) => !x.all && x.s > now && x.s < end && (x.loc || '').trim() && !/^https?:/i.test(x.loc.trim()) && !by[leaveKey(x)]).sort((a, b) => a.s - b.s)[0] || null; };
const leaveClock = (t) => L.tell(t, clockZone()), openLeave = (x) => { const e = { n: x.n, loc: x.loc || x.where || '', s: x.s }, v = leaveBy()[leaveKey(e)] || Store.data.prefs.get('leave')?.last || {}; lvSet({ edit: { x: e, go: v.go ? String(v.go) : '', rd: v.rd ? String(v.rd) : '' } }); };
function LeaveCard() {
  const x = leaveNext(), a = !x && leaveAsk(), skip = () => { const k = leaveKey(a); saveLeave(k, { go: 0, rd: 0 }); toast("Orbit won't ask for this place again", () => { saveLeave(k, null); set({ toast: null }); }); };
  if (a) return html`<div id="leave"><${Name} i="door">When to leave<//><small>${a.n}, ${leaveClock(a.s)}, ${a.loc}</small><div class="two"><button class="line" onClick=${() => openLeave(a)}>Set the time</button><button class="line" onClick=${skip}>Not needed</button></div></div>`;
  if (!x) return null; const now = Date.now();
  return html`<div id="leave"><${Name} i="door">When to leave<//><button class="item" aria-label=${`Change when to leave for ${x.n}`} onClick=${() => openLeave(x)}><span>${x.at > now ? html`Leave at <b>${leaveClock(x.at)}</b>` : html`Time to go. You planned to leave at ${leaveClock(x.at)}`}<small>${x.ready && x.at > now ? `Start getting ready at ${leaveClock(x.ready)}. ` : ''}${x.n}, ${leaveClock(x.s)}${x.where ? `, ${x.where}` : ''}</small></span></button></div>`;
}
// The line in an event's window.
function LeaveLine({ x }) {
  if (!featureOn('leave') || x.all) return null; const v = leaveBy()[leaveKey(x)], set1 = v && (v.go || v.rd);
  return html`<button type="button" class="line full" id="ev-leave" onClick=${() => openLeave(x)}><${Icon} n="door" s="18"/>${set1 ? `Leave at ${leaveClock(x.s - (v.go || 0) * 6e4)}` : 'Set when to leave'}</button>`;
}
function LeaveDialog() {
  const ref = useRef(), e = LV.edit, close = () => ref.current.close(), on = (p) => lvSet({ edit: { ...LV.edit, bad: '', ...p } }), mins = (s) => { if (!s.trim()) return 0; const n = L.number(s); return Number.isInteger(n) && n >= 0 && n <= 600 ? n : null; };
  useEffect(() => { ref.current.showModal(); }, []);
  const go1 = mins(e.go), rd = mins(e.rd), ok = go1 !== null && rd !== null, at = e.x.s - (go1 || 0) * 6e4, place = e.x.loc.trim();
  const save = (ev) => { ev.preventDefault(); if (!ok) return on({ bad: 'Use whole minutes, up to 600.' }); saveLeave(leaveKey(e.x), { go: go1, rd }); if (go1 || rd) Store.put('prefs', 'leave', { last: { go: go1, rd } }); close(); };
  const box = (k, t, hint) => html`<label class="between"><span>${t}</span><span class="hm"><input id=${'leave-' + k} inputmode="numeric" autocomplete="off" placeholder=${hint} value=${e[k]} onInput=${(v) => on({ [k]: v.target.value })}/><small>min</small></span></label>`;
  return html`<dialog ref=${ref} aria-label="When to leave" onClose=${() => lvSet({ edit: null })}><form class="stack" onSubmit=${save}><div><h2>When to leave</h2><small>${e.x.n || 'Busy'}, ${leaveClock(e.x.s)}</small></div>
    ${box('go', 'Getting there', '30')}${box('rd', 'Getting ready', '20')}${ok && (go1 || rd) ? html`<p role="status">${rd ? `Get ready at ${leaveClock(at - rd * 6e4)}, leave` : 'Leave'} at ${leaveClock(at)}.</p>` : ''}
    <small>Used for every event ${place ? `at ${place}` : `named ${e.x.n || 'Busy'}`}. Leave both empty if you don't need it.</small>${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><button type="button" class="line" onClick=${close}>Cancel</button></form></dialog>`;
}
