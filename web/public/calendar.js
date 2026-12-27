// The Calendar tab, the "Next up" and deadline lists, and connecting Google and Notion.
const HOUR = 44, MIN = 60000;
const CV = { doneOpen: false, dueAll: false, pickCals: false, side: false, mini: null, view: null, day: null, edit: null, due: null, setup: false, conf: { db: '', token: '', url: '' }, copied: false, testing: false, say: '', at: '' };
const paint = (p) => { Object.assign(CV, p); draw(); };
const hidden = () => Store.data.prefs.get('link')?.hide || [];
const otherAxis = () => { const c = clockZone(); return c !== zone() ? c : zone() === 'America/New_York' ? 'Asia/Manila' : 'America/New_York'; };
const axisName = (z) => ({ 'Asia/Manila': 'PH', 'America/New_York': 'ET' }[z] || z.split('/').pop().slice(0, 3).toUpperCase());
const calOf = (id) => Link.view().cals.find((c) => c.id === id);
const shownEvents = () => { const off = new Set(hidden()); return Link.view().events.filter((x) => !off.has(x.cal)); };
const paintOf = (x) => { const c = calOf(x.cal)?.c; return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#e6b3c0'; };
// A study block wears its subject's color.
const eventStyle = (x) => `--c:${blockColor(x) || paintOf(x)};`; // the stylesheet softens it
// Notion's icon colors, for the dot beside a deadline.
const SUBJECT = { gray: '#a6a299', lightgray: '#c7c4bd', brown: '#9f6b53', yellow: '#cb912f', orange: '#d9730d', green: '#448361', blue: '#337ea9', purple: '#9065b0', pink: '#c14c8a', red: '#d44c47' };
// A color picked in Orbit wins over the icon's own.
const colorOf = (x) => SUBJECT[Store.data.prefs.get('link')?.sub?.[x.sub]] || SUBJECT[x.col];
const Dot = ({ x }) => x.sub && html`<u class=${'dot round' + (colorOf(x) ? ' vivid' : ' none')} style=${colorOf(x) ? `--c:${colorOf(x)}` : ''}></u>`;
const pickColor = (x, k) => { const old = Store.data.prefs.get('link')?.sub || {}; Store.put('prefs', 'link', { sub: { ...old, [x.sub]: old[x.sub] === k ? null : k }, t: Date.now() }); };
// The last three handed in, closed until you open it.
function DoneList() {
  const list = Link.view().done;
  return list.length > 0 && html`<div class="donelist"><button class="drop" aria-expanded=${CV.doneOpen} onClick=${() => paint({ doneOpen: !CV.doneOpen })}><${Icon} n=${CV.doneOpen ? 'up2' : 'down2'} s="18"/>Last ${list.length} completed</button>
    ${CV.doneOpen && list.map((x) => html`<div class="between refill" key=${x.id}><button class="item" onClick=${() => paint({ due: x.id })}><span><${Dot} x=${x}/>${x.n}<small>${[x.sub, dueDay(x) && 'due ' + L.short(dueDay(x))].filter(Boolean).join(' · ')}</small></span></button><button class="line" aria-label=${'Undo ' + x.n} onClick=${() => setStatus(x, Link.view().statuses.includes('Completed') ? 'Completed' : 'In progress')}>Undo</button></div>`)}</div>`;
}
const span = (x) => x.all ? 'All day' : `${L.tell(x.s, zone())} to ${L.tell(x.e, zone())}`;
const onDay = (x, d) => x.all ? d >= x.sd && d < x.ed : x.s < L.stamp(L.addDays(d, 1), 0, zone()) && (x.e > L.stamp(d, 0, zone()) || x.s === x.e && x.s >= L.stamp(d, 0, zone()));

// Notion deadlines
const dueDay = (x) => !x.due ? null : x.due.length > 10 ? L.dayIn(new Date(x.due).getTime(), zone()) : x.due;
const openDue = () => Link.view().deadlines.filter((x) => x.st !== 'Submitted' && x.st !== 'Closed');
const daysLeft = (d) => Math.round((L.parse(d) - L.parse(L.calDay(Date.now()))) / 864e5);
const leftText = (d) => { const n = daysLeft(d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `${n} days left` : `${-n} ${n === -1 ? 'day' : 'days'} ago`; };
const setStatus = (x, name) => Link.add({ op: 'status', id: x.id, name, title: x.n });
const submit = (x) => { const was = x.st; setStatus(x, 'Submitted'); toast('Submitted', () => { setStatus(x, was); set({ toast: null }); }); };
const Deadline = (x) => { const d = dueDay(x), near = d && daysLeft(d) <= 7; return html`<div class="todo" key=${x.id}><button class="tick" role="checkbox" aria-checked="false" aria-label=${'Submitted: ' + x.n} onClick=${() => submit(x)}><i><${Icon} n="check" s="16"/></i></button><button class="item" onClick=${() => paint({ due: x.id })}><span><${Dot} x=${x}/>${x.n}${d && html`<small class=${'beside' + (near ? ' due' : '')}>${L.say(d, { weekday: 'short', month: 'short', day: 'numeric' })}</small>`}<small>${[x.sub, x.st === 'Completed' ? 'Ready to submit' : x.st, d && leftText(d)].filter(Boolean).join(' · ')}</small></span></button></div>`; };
function DueDialog() {
  const ref = useRef(), v = Link.view(), x = [...v.deadlines, ...v.done].find((y) => y.id === CV.due);
  useEffect(() => { ref.current?.showModal(); }, []);
  if (!x) return null;
  const d = dueDay(x);
  return html`<dialog ref=${ref} aria-label="Deadline" onClose=${() => paint({ due: null })}><div class="stack"><b><${Dot} x=${x}/>${x.n}</b><p>${[d ? `Due ${L.say(d, { weekday: 'long', month: 'long', day: 'numeric' })}, ${leftText(d)}` : 'No due date', x.sub, x.term].filter(Boolean).join('. ')}</p>
    <div><b>Status in Notion</b><div class="pick" role="group" aria-label="Status" style="--n:2;margin-top:8px">${v.statuses.map((s) => html`<button key=${s} aria-pressed=${x.st === s} onClick=${() => { if (s !== x.st) setStatus(x, s); ref.current.close(); }}>${s}</button>`)}</div></div>
    ${x.sub && html`<div><b>Color for ${x.sub}</b><div class="swatches" role="group" aria-label="Subject color">${Object.keys(SUBJECT).map((k) => html`<button key=${k} aria-label=${k} title=${k} class="vivid" aria-pressed=${colorOf(x) === SUBJECT[k]} style=${`--c:${SUBJECT[k]}`} onClick=${() => pickColor(x, k)}></button>`)}</div></div>`}
    ${/^https:\/\/(www\.|app\.)?notion\.(so|com)\//.test(x.url || '') && html`<a class="line" href=${x.url} target="_blank" rel="noopener noreferrer">Open in Notion</a>`}
    <button class="line" onClick=${() => { ref.current.close(); tkSet({ open: 'd-' + x.id, step: '' }); }}><${Icon} n="board" s="18"/>Subtasks and timer</button><button class="line" onClick=${() => ref.current.close()}>Close</button></div></dialog>`;
}

// On the Urgent tab
const dueSoon = () => Link.on() && featureOn('calendar') ? openDue().filter((x) => { const y = dueDay(x); return y && daysLeft(y) <= 7; }).sort((a, b) => dueDay(a) < dueDay(b) ? -1 : 1) : [];
const DueSoon = () => { const due = dueSoon(); return Link.on() && (due.length > 0 || Link.view().done.length > 0) && html`<div><${Name} i="flag">Deadlines<//>${due.map(Deadline)}${!due.length && html`<p>None in the next 7 days.</p>`}<${DoneList}/></div>`; };
// Urgent has its own list of calendars. Until you change it, it follows the Calendar tab.
const urgentHidden = () => Store.data.prefs.get('link')?.uhide || hidden();
function NextUp() {
  if (!Link.on()) return null;
  const now = Date.now(), d = L.calDay(now), off = new Set(urgentHidden()), list = Link.view().events.filter((x) => !off.has(x.cal)), all = list.filter((x) => x.all && onDay(x, d)), next = list.filter((x) => !x.all && x.e > now && x.s < now + 864e5).sort((a, b) => a.s - b.s).slice(0, 8);
  const flip = (id) => { off.has(id) ? off.delete(id) : off.add(id); Store.put('prefs', 'link', { uhide: [...off], t: Date.now() }); };
  return html`<div><div class="between"><${Name} i="cal">Next 24 hours<//><button class="help" aria-expanded=${CV.pickCals} aria-label="Choose calendars for Urgent" title="Choose calendars" onClick=${() => paint({ pickCals: !CV.pickCals })}><${Icon} n="sliders" s="18"/></button></div>
    ${CV.pickCals && html`<div class="tip calpick"><small>Show these here. Your Calendar tab doesn't change.</small>${Link.view().cals.map((c) => html`<label class="check1" key=${c.id}><input type="checkbox" class="tinted" style=${eventStyle({ cal: c.id })} checked=${!off.has(c.id)} onChange=${() => flip(c.id)}/><span>${c.n}</span></label>`)}</div>`}${!all.length && !next.length && html`<p>Nothing from the calendars you picked.</p>`}${[...all, ...next].map((x) => html`<button class="item" key=${x.cal + x.id + x.s} onClick=${() => { CV.day = x.all ? d : L.dayIn(x.s, zone()); CV.view = 'Day'; go('calendar'); }}><u class="dot tint" style=${eventStyle(x)}></u><span>${x.n || 'Busy'}<small>${x.all ? 'All day' : (x.s <= now ? 'Now, until ' + L.tell(x.e, clockZone()) : (L.dayIn(x.s, zone()) !== d ? 'Tomorrow, ' : '') + `${L.tell(x.s, clockZone())} to ${L.tell(x.e, clockZone())}`)}</small></span></button>`)}</div>`;
}

// Puts events that overlap side by side.
function lanes(list) {
  const out = [], sorted = [...list].sort((a, b) => a.top - b.top || b.end - a.end);
  let group = [], until = -1;
  const close = () => { const n = Math.max(...group.map((g) => g.lane), 0) + 1; group.forEach((g) => out.push({ ...g, of: n })); group = []; };
  for (const x of sorted) {
    if (group.length && x.top >= until) { close(); until = -1; }
    const taken = new Set(group.filter((g) => g.end > x.top).map((g) => g.lane)); let lane = 0; while (taken.has(lane)) lane++;
    group.push({ ...x, lane }); until = Math.max(until, x.end);
  }
  if (group.length) close();
  return out;
}
function Grid24({ days }) {
  const z = zone(), other = otherAxis(), now = Date.now(), t = L.calDay(now), events = shownEvents(), top = useRef();
  useEffect(() => { const h = days.includes(t) ? L.minutes(Date.now(), zone()) / 60 - 2 : 9; top.current.scrollTop = Math.max(0, h * HOUR); }, [days.join()]);
  // Seven days on a phone leave room for the hour only.
  const narrow = days.length > 1 && innerWidth < 900, tick = (s, y) => L.twelve() ? narrow ? L.tell(s, y, true).replace(' AM', 'a').replace(' PM', 'p') : L.tell(s, y, true) : narrow ? L.hm(s, y).replace(':00', '') : L.hm(s, y);
  const due = openDue();
  const cols = days.map((d) => {
    const from = L.stamp(d, 0, z), to = L.stamp(L.addDays(d, 1), 0, z);
    return { d, all: events.filter((x) => x.all && onDay(x, d)), yearly: datesOn(d).length, due: due.filter((x) => dueDay(x) === d), timed: lanes(events.filter((x) => !x.all && onDay(x, d)).map((x) => { const a = Math.max(0, (x.s - from) / MIN), b = Math.min((to - from) / MIN, (x.e - from) / MIN); return { x, top: a, end: Math.max(b, a + 25), starts: x.s >= from, ends: x.e <= to }; })), from, to };
  });
  const held = dragShown(), tall = cols.some((c) => c.all.length || c.due.length || c.yearly), first = days[0];
  return html`<div class=${'cal24' + (days.length > 1 ? ' seven' : '')} ref=${top} tabindex="0" role="region" aria-label="Schedule" style=${`--d:${days.length}`}>
    <div class="calhead"><small class="ax">${axisName(other)}</small><small class="ax">${axisName(z)}</small>${days.map((d) => html`<button key=${d} class=${d === t ? 'on' : ''} aria-label=${'Open ' + L.short(d)} onClick=${() => paint({ day: d, view: 'Day' })}><small>${L.say(d, { weekday: 'short' })}</small><b>${L.parse(d).getDate()}</b></button>`)}
    ${tall && html`<i class="ax"></i><i class="ax"></i>${cols.map((c) => html`<div class="allday" key=${'a' + c.d}><${DateChips} d=${c.d}/>${c.all.map((x) => html`<button key=${x.cal + x.id} style=${eventStyle(x)} onClick=${() => openEvent(x)}>${x.n}</button>`)}${c.due.map((x) => html`<button class="dl" key=${x.id} onClick=${() => paint({ due: x.id })}><${Dot} x=${x}/>${x.n}</button>`)}</div>`)}`}</div>
    <div class="calbody" style=${`height:${24 * HOUR}px`}>${[...Array(24)].map((_, h) => { const s = L.stamp(first, h * 60, z); return html`<small class="ax" style=${`top:${h * HOUR}px`} key=${'o' + h}>${h ? tick(s, other) : ''}</small><small class="ax two" style=${`top:${h * HOUR}px`} key=${'h' + h}>${h ? tick(s, z) : ''}</small>`; })}
      ${cols.map((c, n) => html`<div class="calcol" key=${c.d} data-d=${c.d} style=${`--c:${n}`}>${[...Array(24)].map((_, h) => html`<button class="slot" key=${h} style=${`top:${h * HOUR}px`} tabindex="-1" aria-label=${`Add at ${L.tm(String(h).padStart(2, '0') + ':00')}, ${L.short(c.d)}`} onPointerDown=${drawEvent} ...${quietHold} onClick=${() => { if (!justDragged()) { const s = L.stamp(c.d, h * 60, z); quickOpen(s, s + HR); } }}></button>`)}
        ${c.timed.map((p) => { const x = p.x, can = canMove(x), high = (p.end - p.top) / 60 * HOUR - 2, brief = p.end - p.top < 50, lines = Math.max(1, Math.floor((high - 20) / 15)); return html`<button class=${'ev' + (x.wait ? ' wait' : '') + (brief ? ' brief' : '') + (DG.x && DG.x.id === x.id && DG.x.s === x.s ? ' lifted' : '')} key=${x.cal + x.id + x.s} style=${`${eventStyle(x)}top:${p.top / 60 * HOUR}px;height:${high}px;left:${p.lane / p.of * 100}%;width:calc(${100 / p.of}% - 2px);--l:${lines}`} title=${`${x.n}, ${span(x)}`} data-block=${blockOf(x) ? '' : null} data-can=${can ? '' : null} onPointerDown=${(e) => { if (!e.target.closest('.evedge')) grabEvent(e, x); }} ...${quietHold} onClick=${() => { if (!justDragged()) openEvent(x); }}>${can && p.starts && html`<i class="evedge up" title="Drag to change when it starts" onPointerDown=${(e) => grabEdge(e, x, startDrag)}></i>`}<b>${x.n || 'Busy'}</b><small>${span(x)}</small>${can && p.ends && html`<i class="evedge" title="Drag to change when it ends" onPointerDown=${(e) => grabEdge(e, x, endDrag)}></i>`}</button>`; })}${held && held.s < c.to && held.e > c.from && (() => { const a = Math.max(0, (held.s - c.from) / MIN), b = Math.min(1440, (held.e - c.from) / MIN); return html`<div class=${'ev held' + (b - a < 50 ? ' brief' : '')} style=${`${held.x ? eventStyle(held.x) : `--c:${held.pend ? paintOf({ cal: CV.quick.cal }) : SUBJECT[subOf(held.sub)?.c] || '#e6b3c0'};`}top:${a / 60 * HOUR}px;height:${(b - a) / 60 * HOUR - 2}px;left:0;width:calc(100% - 2px)`}><b>${held.n || 'New event'}</b><small>${dayTimes(held.s, held.e)}</small></div>`; })()}
        ${c.d === t && html`<hr style=${`top:${L.minutes(now, z) / 60 * HOUR}px`}/>`}</div>`)}</div></div>`;
}
function MonthGrid({ day }) {
  const m = L.month(day, 0), start = L.addDays(m.from, -(L.wday(m.from))), t = L.calDay(Date.now()), events = shownEvents(), due = openDue(), weeks = Math.ceil((L.parse(m.to) - L.parse(start)) / 864e5 / 7 + 0.01);
  return html`<div class="calmonth">${L.weekNames(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map((w) => html`<small key=${w}>${w}</small>`)}${[...Array(weeks * 7)].map((_, n) => {
    // Each timed event sits on the day it starts, so night shifts show once.
    const d = L.addDays(start, n), list = [...datesOn(d).map((x) => ({ n: dateSay(x), yearly: x })), ...due.filter((x) => dueDay(x) === d).map((x) => ({ n: x.n, col: x.col, sub: x.sub, dl: true })), ...events.filter((x) => x.all ? onDay(x, d) : L.dayIn(x.s, zone()) === d).sort((a, b) => (b.all ? 1 : 0) - (a.all ? 1 : 0) || a.s - b.s)];
    return html`<button key=${d} class=${(d < m.from || d > m.to ? 'out' : '') + (d === t ? ' on' : '')} aria-label=${`${L.short(d)}, ${list.length} ${list.length === 1 ? 'item' : 'items'}`} onClick=${() => paint({ day: d, view: 'Day' })}><b>${L.parse(d).getDate()}</b>${list.slice(0, 4).map((x, i) => html`<span key=${i} class=${x.yearly ? 'yearly' : x.dl ? 'dl' : ''} style=${x.dl || x.yearly ? '' : eventStyle(x)}>${x.yearly ? '' : x.dl ? html`<${Dot} x=${x}/>` : x.all ? '' : L.tell(x.s, zone(), true) + ' '}${x.n}</span>`)}${list.length > 4 && html`<small>+${list.length - 4}</small>`}</button>`; })}</div>`;
}
// The panel on the left: a small month to jump around, and which calendars show.
function MiniMonth({ day, days, onDay: pick }) {
  const at = CV.mini || day, m = L.month(at, 0), start = L.addDays(m.from, -(L.wday(m.from))), t = L.calDay(Date.now());
  return html`<div class="mini"><div class="between"><b>${L.say(m.from, { month: 'long', year: 'numeric' })}</b><div class="arrows"><button aria-label="Month before" onClick=${() => paint({ mini: L.month(at, -1).from })}><${Icon} n="left" s="16"/></button><button aria-label="Month after" onClick=${() => paint({ mini: L.month(at, 1).from })}><${Icon} n="right" s="16"/></button></div></div>
    <div class="days">${L.weekNames(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map((w) => html`<small key=${w}>${w}</small>`)}${[...Array(42)].map((_, n) => { const d = L.addDays(start, n); return html`<button key=${d} class=${(d < m.from || d > m.to ? 'out' : '') + (days.includes(d) ? ' in' : '') + (d === t ? ' on' : '')} aria-label=${L.say(d, { month: 'long', day: 'numeric' })} onClick=${() => pick(d)}>${L.parse(d).getDate()}</button>`; })}</div></div>`;
}
function Panel({ day, days, onDay: pick }) {
  const off = new Set(hidden()), flip = (id) => { off.has(id) ? off.delete(id) : off.add(id); Store.put('prefs', 'link', { hide: [...off], t: Date.now() }); };
  return html`<${MiniMonth} day=${day} days=${days} onDay=${pick}/>${days.length > 0 && innerWidth >= 900 && html`<${Shelf}/>`}<div><b class="ih"><${Icon} n="cal" s="16"/>Calendars</b>${Link.view().cals.map((c) => html`<label class="check1" key=${c.id}><input type="checkbox" class="tinted" style=${eventStyle({ cal: c.id })} checked=${!off.has(c.id)} onChange=${() => flip(c.id)}/><span>${c.n}</span></label>`)}</div>`;
}
function Drawer({ children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog class="drawer" ref=${ref} aria-label="Calendars" onClose=${() => paint({ side: false })} onClick=${(e) => { if (e.target === ref.current) ref.current.close(); }}><div class="calside"><button class="line" onClick=${() => ref.current.close()}><${Icon} n="panel" s="18"/>Hide</button>${children}</div></dialog>`;
}
function Calendar() {
  if (!Link.on()) return html`<header><h1>Calendar</h1></header><div class="cols one"><section><p>See and change your Google Calendar here, with your Notion deadlines beside it. It takes one setup on your laptop.</p><button class="main" onClick=${() => { CV.setup = true; set({ arrange: 'calendar' }); }}>Set it up</button></section></div>`;
  const wide = innerWidth >= 900, view = CV.view || (wide ? 'Week' : 'Day'), t = L.calDay(Date.now()), day = CV.day || t, wk = L.week(day, 0), v = Link.view();
  const days = view === 'Day' ? [day] : [...Array(7)].map((_, n) => L.addDays(wk.from, n)), m = L.month(day, 0);
  const from = view === 'Month' ? L.addDays(m.from, -6) : days[0], to = view === 'Month' ? L.addDays(m.to, 7) : L.addDays(days[days.length - 1], 1);
  useEffect(() => { const near = L.addDays(t, 34), a = L.stamp(from, 0, zone()), b = L.stamp(to, 0, zone()); if (from < L.addDays(t, -6) || to > near) Link.sync(a, b, false); else Link.sync(undefined, undefined, false); }, [from, to]);
  useEffect(() => dgClear, []);
  const move = (n) => paint({ mini: null, day: view === 'Month' ? L.month(day, n).from : L.addDays(day, n * (view === 'Week' ? 7 : 1)) });
  const title = view === 'Day' ? L.say(day, { weekday: 'short', month: 'short', day: 'numeric' }) : view === 'Week' ? `${L.short(days[0])} to ${L.short(days[6])}` : L.say(day, { month: 'long', year: 'numeric' });
  const open = wide ? keep.get('cal-side') !== false : !!CV.side, side = () => { if (wide) { keep.set('cal-side', !open); draw(); } else paint({ side: !open }); };
  const jump = (d) => paint({ day: d, mini: null, side: false, view: view === 'Month' ? 'Day' : view }), panel = html`<${Panel} day=${day} days=${view === 'Month' ? [] : days} onDay=${jump}/>`;
  const later = openDue().sort((a, b) => (dueDay(a) || '9999') < (dueDay(b) || '9999') ? -1 : 1);
  const deadlines = !cardsOff('calendar').has('due') && html`<div class="cols one topdue"><section><div><${Name} i="flag">Deadlines<//>${v.notion === 'off' ? html`<p>Notion isn't connected. You can add it in this tab’s settings.</p>` : v.notion ? html`<p role="alert">${v.notion}</p>` : later.length ? (CV.dueAll ? later : later.slice(0, 3)).map(Deadline) : html`<p>Nothing left to submit.</p>`}${later.length > 3 && html`<button class="link" onClick=${() => paint({ dueAll: !CV.dueAll })}>${CV.dueAll ? 'Show fewer' : 'Show all ' + later.length}</button>`}<${DoneList}/></div></section></div>`, first = cardOrder('calendar')[0] === 'due';
  return html`<div class=${'calpage' + (wide && open ? ' open' : '')}>${wide && open && html`<aside class="calside" aria-label="Calendars">${panel}</aside>`}${!wide && open && html`<${Drawer}>${panel}<//>`}<div class="calmain">
  ${first && deadlines}<header><${Pick} top over label="Calendar view" clear=${false} opts=${['Day', 'Week', 'Month']} value=${view} onPick=${(x) => paint({ view: x })}/>
    <div class="between"><h1>${title}</h1><div class="arrows">${(view === 'Day' ? day !== t : view === 'Month' ? t < m.from || t > m.to : t < days[0] || t > days[6]) && html`<button class="back" onClick=${() => paint({ day: null, mini: null })}>Today</button>`}<button aria-label="Earlier" onClick=${() => move(-1)}><${Icon} n="left"/></button><button aria-label="Later" onClick=${() => move(1)}><${Icon} n="right"/></button><${Arrange} tab="calendar"/></div></div>
    <div class="between"><button class="line" aria-expanded=${open} aria-label=${open ? 'Hide calendars' : 'Show calendars'} title=${open ? 'Hide calendars' : 'Show calendars'} onClick=${side}><${Icon} n="panel" s="18"/></button><small class="grow" role="status">${syncText(v)}</small><button class="line" onClick=${() => newEvent(day, Math.min(1380, (Math.floor(L.minutes(Date.now(), zone()) / 60) + 1) * 60))}><${Icon} n="plus" s="18"/>Event</button></div>${!wide && view !== 'Month' && html`<button class="line full" id="show-shelf" aria-expanded=${!!CV.shelf} onClick=${(e) => { const el = e.currentTarget; paint({ shelf: !CV.shelf }); if (CV.shelf) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }}><${Icon} n="board" s="18"/>${CV.shelf ? 'Hide tasks' : 'Plan a task'}</button>`}</header>${!wide && CV.shelf && view !== 'Month' && html`<${Shelf} strip/>`}<${FreeTime} fold/>${isDragCal() && DG.x.c && html`<div id="ghost"><b>${DG.x.n}</b></div>`}
  ${view === 'Month' ? html`<${MonthGrid} day=${day}/>` : html`<${Grid24} days=${days}/>`}${!first && deadlines}</div></div>`;
}
const TROUBLE = { offline: "You're offline. Changes will sync later.", reach: "Couldn't reach your Google helper. Orbit will try again.", key: 'The helper has a different key. Copy the script again in the Calendar tab’s settings.', answer: 'The helper gave an answer Orbit can\'t read. In its deployment, "Who has access" should be "Anyone".', busy: 'Google is busy. Orbit will try again.' };
const syncText = (v) => Link.lost.length ? `Not saved: ${Link.lost[0].n}. ${Link.lost[0].why}` : Link.error ? TROUBLE[Link.error] || Link.error : Link.busy() ? 'Syncing…' : Link.waiting() ? 'Waiting to sync' : v.at ? `Synced ${L.clock(v.at)}` : '';

// Adding and changing events. Times are in the zone your days follow.
const cleanTime = (s) => {
  const m = String(s).trim().match(/^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?(?:m\.?)?)?$/i), half = m?.[3]?.toLowerCase(); if (!m || +(m[2] || 0) > 59) return null;
  const h = half ? +m[1] >= 1 && +m[1] <= 12 ? +m[1] % 12 + (half === 'p' ? 12 : 0) : 24 : +m[1]; return h < 24 ? h * 60 + +(m[2] || 0) : null;
};
// A box for a time. You can type 21:30 or 9:30 pm on any device, and it settles into this device's own format when you leave it.
function TimeBox({ value, on, ...rest }) {
  const [typed, setTyped] = useState(null);
  return html`<input class=${'hour' + (L.twelve() ? ' long' : '')} inputmode=${L.twelve() ? 'text' : 'numeric'} autocomplete="off" placeholder=${L.tm('21:30')} ...${rest} value=${typed ?? L.tm(value)} onInput=${(e) => { const t = e.target.value, m = cleanTime(t); setTyped(t); on(m === null ? t : hhmm(m)); }} onBlur=${() => setTyped(null)}/>`;
}
const hhmm = (n) => String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
function newEvent(d, mins) {
  const own = Link.view().cals.filter((c) => c.w), end = mins + 60;
  if (!own.length) return toast('Still loading your calendars');
  Link.lost = [];
  paint({ edit: { n: '', cal: keep.get('last-cal') && own.some((c) => c.id === keep.get('last-cal')) ? keep.get('last-cal') : own[0].id, all: false, sd: d, ed: end >= 1440 ? L.addDays(d, 1) : d, st: hhmm(mins), et: hhmm(end), loc: '' } });
}
function openEvent(x) {
  if (x.wait) return toast('Still saving. Try again in a moment');
  Link.lost = [];
  const z = zone();
  paint({ edit: { was: x, n: x.n, cal: x.cal, all: !!x.all, sd: x.all ? x.sd : L.dayIn(x.s, z), ed: x.all ? L.addDays(x.ed, -1) : L.dayIn(x.e, z), st: x.all ? '09:00' : L.hm(x.s, z), et: x.all ? '10:00' : L.hm(x.e, z), loc: x.loc || '' } });
}
function EventDialog() {
  const ref = useRef(), e = CV.edit, x = e.was, can = !x || x.w, own = Link.view().cals.filter((c) => c.w), on = (p) => paint({ edit: { ...e, bad: '', ...p } }), z = zone();
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault();
    const n = e.n.trim(), a = cleanTime(e.st), b = cleanTime(e.et);
    if (!n) return on({ bad: 'Give it a name.' });
    if (!e.sd || !e.ed) return on({ bad: 'Pick the dates.' });
    if (!e.all && (a === null || b === null)) return on({ bad: `Write times like ${L.tm('14:30')}.` });
    const w = e.all ? { all: true, sd: e.sd, ed: L.addDays(e.ed, 1), s: L.stamp(e.sd, 0, z), e: L.stamp(L.addDays(e.ed, 1), 0, z) } : { all: false, s: L.stamp(e.sd, a, z), e: L.stamp(e.ed, b, z) };
    if (w.e <= w.s) return on({ bad: 'The end has to be after the start.' });
    if (!x) { if (e.block) rememberBlock(e.block, n, e.cal); else keep.set('last-cal', e.cal); Link.add({ op: 'add', cal: e.cal, n, title: n, loc: e.loc.trim(), ...w }); }
    else {
      const p = {};
      if (n !== x.n) { p.n = n; const was = blockOf(x); if (was) rememberBlock(was, n, x.cal); }
      if (e.loc.trim() !== (x.loc || '')) p.loc = e.loc.trim();
      if (w.all !== !!x.all || (w.all ? w.sd !== x.sd || w.ed !== x.ed : w.s !== x.s || w.e !== x.e)) Object.assign(p, w);
      if (Object.keys(p).length) Link.add({ op: 'edit', cal: x.cal, id: x.id, s0: x.s, title: x.n, ...p });
    }
    CV.edit = null; draw();
  };
  const [sure, setSure] = useState(false);
  const drop = () => { if (!sure) return setSure(true); Link.add({ op: 'del', cal: x.cal, id: x.id, s0: x.s, title: x.n }); CV.edit = null; draw(); };
  return html`<dialog ref=${ref} aria-label=${x ? 'Event' : 'New event'} onClose=${() => paint({ edit: null })}><form class="stack" onSubmit=${save}>
    <label for="ev-name"><b>${x ? 'Event' : 'New event'}</b></label><input id="ev-name" autocomplete="off" placeholder="Study group" disabled=${!can} value=${e.n} onInput=${(v) => on({ n: v.target.value })}/>
    ${x ? html`<small>${calOf(x.cal)?.n || ''}${!can ? '. You can look, but only its owner can change it.' : ''}</small>` : html`<label class="between"><span>Calendar</span><select id="ev-cal" value=${e.cal} onChange=${(v) => on({ cal: v.target.value })}>${own.map((c) => html`<option value=${c.id}>${c.n}</option>`)}</select></label>`}
    <label class="check1"><input id="ev-all" type="checkbox" disabled=${!can} checked=${e.all} onChange=${(v) => on({ all: v.target.checked })}/><span>All day</span></label>
    ${[['Starts', 'sd', 'st'], ['Ends', 'ed', 'et']].map(([t, d, h]) => html`<div class="between when" key=${d}><span>${t}</span><div><input id=${'ev-' + d} class="date" type="date" aria-label=${t + ' on'} disabled=${!can} value=${e[d]} onInput=${(v) => on(d === 'sd' && e.sd && e.ed && v.target.value ? { sd: v.target.value, ed: L.addDays(v.target.value, Math.max(0, Math.round((L.parse(e.ed) - L.parse(e.sd)) / 864e5))) } : { [d]: v.target.value })}/>${!e.all && html`<${TimeBox} id=${'ev-' + h} aria-label=${t + ' at'} placeholder="" disabled=${!can} value=${e[h]} on=${(v) => on({ [h]: v })}/>`}</div></div>`)}
    ${!e.all && html`<small>${zoneName(z)}</small>`}
    <input id="ev-loc" aria-label="Place" placeholder="Place, if you want" autocomplete="off" disabled=${!can} value=${e.loc} onInput=${(v) => on({ loc: v.target.value })}/>
    ${e.block && html`<small>Study blocks go in this calendar from now on. You can pick another one here any time.</small>`}${x && blockLive(x) && html`<button type="button" class="line full" onClick=${() => { ref.current.close(); startBlock(x); }}><${Icon} n="play" s="18"/>Start the timer</button>`}
    ${x && html`<${LeaveLine} x=${x}/>`}${x?.r && can && html`<small>This repeats. Changes here only touch this one date. To change all of them, use Google Calendar.</small>`}
    ${e.bad && html`<p role="alert">${e.bad}</p>`}
    ${can && html`<button class="main">${x ? 'Save' : 'Add'}</button>`}<div class=${x && can ? 'two' : 'stack'}>${x && can && html`<button type="button" class="line" onClick=${drop}>${sure ? 'Tap again to delete' : 'Delete'}</button>`}<button type="button" class="line" onClick=${() => ref.current.close()}>${can ? 'Cancel' : 'Close'}</button></div></form></dialog>`;
}

// Settings: connecting once connects every device, because the address and key are saved with your account.
const notionId = (s) => (String(s).split(/[?#]/)[0].match(/[0-9a-f]{32}/i) || String(s).replace(/-/g, '').match(/[0-9a-f]{32}/i) || [''])[0].toLowerCase();
async function copyHelper() {
  CV.at = 'script'; CV.say = '';
  const c = CV.conf, saved = Store.data.prefs.get('link') || {}, key = saved.key || saved.draft || hex(crypto.getRandomValues(new Uint8Array(24))), db = notionId(c.db), token = c.token.trim();
  if (c.db.trim() && !db) return paint({ say: "That Notion link doesn't look right. Copy it from the database page." });
  if (token && !/^[\w-]{20,}$/.test(token)) return paint({ say: "That Notion token doesn't look right. Copy it again." });
  if (!!db !== !!token) return paint({ say: 'Notion needs both the link and the token. Leave both empty to skip it.' });
  if (Link.on() && !db && !Link.view().kept && Link.view().notion !== 'off') return paint({ say: 'Paste the Notion link and token too, or your deadlines would stop syncing.' });
  if (!helperText) return paint({ say: "The script didn't load. Check your internet and try again." });
  if (!saved.key) Store.put('prefs', 'link', { draft: key, t: Date.now() });
  const text = helperText.replace('__KEY__', key).replace('__TOKEN__', token).replace('__DATABASE__', db);
  try { await navigator.clipboard.writeText(text); paint({ copied: true }); paint({ say: 'Copied. Paste it over everything in the Google script page.' }); } catch { paint({ say: "Couldn't copy here. Try it in Chrome or Edge on your laptop." }); }
}
let helperText = '';
async function connect(e) {
  e.preventDefault(); CV.at = 'connect'; CV.say = '';
  const url = CV.conf.url.trim(), saved = Store.data.prefs.get('link') || {}, key = saved.key || saved.draft;
  if (!key) return paint({ say: 'Copy the script first.' });
  if (!Link.GOOD.test(url)) return paint({ say: 'The address should start with https://script.google.com and end with /exec.' });
  paint({ testing: true }); paint({ say: '' });
  try {
    const r = await Link.test({ url, key });
    Store.put('prefs', 'link', { url, key, draft: null, t: Date.now() });
    CV.conf = { db: '', token: '', url: '' }; CV.setup = false; CV.copied = false; CV.at = 'done';
    paint({ say: `Connected. Found ${r.cals.length} calendars${r.deadlines ? ` and ${r.deadlines.length} open deadlines` : r.notion && r.notion !== 'off' ? `. ${r.notion}` : ''}.` });
  } catch (x) { paint({ say: TROUBLE[x] || String(x) }); } finally { paint({ testing: false }); }
}
function LinkSetting() {
  const now = Link.view(), old = now.at > 0 && (now.v || 1) < 8, noSubjects = (now.v || 1) >= 4 && now.deadlines.length > 0 && !now.deadlines.some((x) => x.sub);
  const on = Link.on(), c = CV.conf, put = (p) => paint({ conf: { ...c, ...p } }), out = (href, t) => html`<a href=${href} target="_blank" rel="noopener noreferrer">${t}</a>`;
  useEffect(() => { if ((!on || CV.setup) && !helperText) fetch('/helper.txt').then((r) => r.ok ? r.text() : '').then((t) => { helperText = t; }, () => {}); }, [on, CV.setup]);
  return html`<div class="stack" id="connect"><div><b>Google Calendar and Notion</b><small>${on ? 'Connected on all your devices.' : 'One setup, on your laptop. It then works on every device.'}</small></div>
    ${CV.at === 'done' && CV.say && html`<p role="status">${CV.say}</p>`}
    ${on && html`<small role="status">${syncText(Link.view())}</small>${old && !CV.setup && html`<p>Your Google script needs an update for your Notion subjects, your grades sheet and the daily backup. ${now.notion === 'off' || now.kept ? '' : 'From then on it also remembers your Notion link and token. '}Choose Change setup.</p>`}${noSubjects && html`<p>Orbit can't see your subjects yet. In Notion, open the Subjects database, choose •••, Connections, and add the same connection.</p>`}<div class="two"><button class="line" onClick=${() => Link.sync()}>Sync now</button><button class="line" onClick=${() => paint({ setup: !CV.setup })}>${CV.setup ? 'Close setup' : 'Change setup'}</button></div>`}
    ${!on && !CV.setup && html`<button class="line full" onClick=${() => paint({ setup: true })}>Start setup</button>`}
    ${CV.setup && html`<ol class="steps">
      <li><b>Notion</b>${now.kept && !CV.renotion ? html`<p>Your Google script remembers your link and token, so there's nothing to paste.</p><button type="button" class="link" onClick=${() => paint({ renotion: true })}>Use a different link or token</button>` : html`<p>${on ? 'Paste the token and database link one more time. Your script remembers them after this. ' : 'Skip this if you only want Google Calendar. '}On ${out('https://app.notion.com/developers/connections', 'Notion connections')}, ${on ? 'open your connection to copy its token.' : 'create an internal connection, then give it access to your deadlines and subjects databases. Paste its token and the deadlines database link here.'}</p>
        <input aria-label="Notion database link" id="n-db" autocomplete="off" placeholder="Database link" value=${c.db} onInput=${(e) => put({ db: e.target.value })}/><input aria-label="Notion token" id="n-token" type="password" autocomplete="off" placeholder="Token" value=${c.token} onInput=${(e) => put({ token: e.target.value })}/><small>The token stays in your own Google script. Orbit doesn't keep it.</small>`}</li>
      <li><b>Script</b><p>Copy the script, open ${on ? out('https://script.google.com/home', 'your Google scripts') : out('https://script.google.com/home/projects/create', 'a new Google script')}, ${on ? 'choose the one you made for Orbit, ' : ''}and paste it over everything there. Press Ctrl+S.</p><p>Then, at the top of that page, pick <b>allow</b> in the list beside Debug and press Run. Tick every box Google shows. It asks for Drive and Sheets: Drive is for the backups folder, Sheets is for your grades.</p><button type="button" class="line full" onClick=${copyHelper}><${Icon} n=${CV.copied ? 'check' : 'note'} s="18"/>${CV.copied ? 'Copied' : 'Copy the script'}</button>${CV.at === 'script' && CV.say && html`<p role="status">${CV.say}</p>`}</li>
      <li><b>Deploy</b>${on ? html`<p>There, choose Deploy, Manage deployments, then the pencil. Under Version, pick New version and press Deploy. The address stays the same, so skip step 4. Then press Sync now above.</p>` : html`<p>There, choose Deploy, New deployment, and Web app as the type. Set "Execute as" to Me and "Who has access" to Anyone, then deploy and allow access.</p><small>Google may warn that it hasn't verified the app. That's because it's your own script. Choose Advanced, then continue.</small>`}</li>
      <li><b>Connect</b><p>Copy the web app address and paste it here.</p><form class="add" onSubmit=${connect}><input id="helper-url" aria-label="Web app address" autocomplete="off" placeholder="https://script.google.com/…/exec" value=${c.url} onInput=${(e) => put({ url: e.target.value })}/><button class="line" disabled=${CV.testing}>${CV.testing ? 'Testing…' : 'Connect'}</button></form>${CV.at === 'connect' && CV.say && html`<p role="status">${CV.say}</p>`}</li></ol>
      <small>"Anyone" means the address can be reached from any of your devices. The script only answers when Orbit sends your secret key.</small>`}
    ${on && CV.setup && html`<button class="line full" onClick=${() => { Store.put('prefs', 'link', { url: null, key: null, draft: null, t: Date.now() }); Link.clear(); CV.setup = false; CV.at = 'done'; paint({ say: 'Disconnected. Your calendar and Notion keep everything.' }); }}>Disconnect</button>`}</div>`;
}
