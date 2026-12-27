// How long things usually take you, spreading subtasks over days, the free time before your next event, and study blocks on the calendar.
// "Reading: Chapter 2" and "Reading: Chapter 3" are the same kind. So are "Quiz 3" and "Quiz 4".
function kindOf(name) {
  const s = String(name || '').trim().toLowerCase(), m = s.match(/^([^:]{2,40}?)\s*(?::|\s[-–—]\s)/);
  return (m ? m[1] : s).replace(/\d+(?:[.,]\d+)*/g, ' ').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim() || null;
}
// list: finished things as { k, sub, step, id, ms }. The same subject counts first. Fewer than three is too few to say.
function usualOf(list, { k, sub, step, not }) {
  if (!k) return null;
  const same = list.filter((x) => x.k === k && !!x.step === !!step && x.id !== not), own = same.filter((x) => x.sub === sub), use = own.length >= 3 ? own : same;
  return use.length >= 3 ? L.middle(use.map((x) => x.ms)) : null;
}
// One day for each of n things, in order and evenly, from one day to the last.
function spreadDays(n, from, last) {
  const days = last < from ? 1 : Math.round((L.parse(last) - L.parse(from)) / 864e5) + 1;
  return [...Array(n)].map((_, i) => L.addDays(from, Math.floor(i * days / n)));
}
if (typeof module !== 'undefined') module.exports = { kindOf, usualOf, spreadDays };

let timesAre = {};
function doneTimes() { // every finished task and subtask you timed
  const { studies, tasks } = Store.data, view = Link.on() ? Link.view() : null;
  if (timesAre.studies === studies && timesAre.tasks === tasks && timesAre.view === view) return timesAre.list;
  const cards = new Map(cardsNow().map((c) => [c.id, c])), by = new Map(), list = [];
  rows('studies').forEach((x) => { if (!x.task) return; if (!by.has(x.task)) by.set(x.task, []); by.get(x.task).push(x); });
  by.forEach((l, id) => {
    const c = cards.get(id), kept = tasks.get(id), last = [...l].sort((a, b) => b.s - a.s)[0];
    // A Notion deadline that left the board was handed in.
    const over = c ? !!c.done || FINISHED.test(c.st) : id.startsWith('d-') ? !!view?.at : !!kept?.done;
    if (over) list.push({ k: kindOf(c?.n || kept?.n || last.tn), sub: last.sub, id, ms: studied(l) });
    const steps = new Map(); l.forEach((x) => { if (!x.step) return; if (!steps.has(x.step)) steps.set(x.step, []); steps.get(x.step).push(x); });
    steps.forEach((m, i) => { const s = (kept?.steps || []).find((y) => y.i === i); if (s ? s.done || over : over) list.push({ k: kindOf(s?.n || m[m.length - 1].sn), sub: last.sub, step: true, id: id + '|' + i, ms: studied(m) }); });
  });
  timesAre = { studies, tasks, view, list }; return list;
}
const usualFor = (c, s) => usualOf(doneTimes(), { k: kindOf(s ? s.n : c.n), sub: c.sub, step: !!s, not: s ? c.id + '|' + s.i : c.id });
const roundish = (ms) => Math.max(5, Math.round(ms / 3e5) * 5) * 6e4, usualText = (ms) => studyDur(roundish(ms));
const Usual = ({ c, s }) => { const ms = c && usualFor(c, s); return ms ? html`<small class="usual">Usually about ${usualText(ms)}</small>` : null; };

// ---- Spreading the subtasks of one task over the days before it's due. They become plans that point back to the subtask.
const stepPlans = (c) => rows('plans').filter((p) => p.task === c.id && p.step);
const planCard = (p) => p.task ? cardOf(p.task) : null;
const openSteps = (c) => c.steps.filter((s) => !s.done);
const lateSteps = (c) => { const t = today(), l = stepPlans(c); return openSteps(c).filter((s) => { const m = l.filter((p) => p.step === s.i && !p.done); return m.length > 0 && m.every((p) => p.d < t); }); };
function spreadOf(c) { const l = openSteps(c), t = today(); return spreadDays(l.length, t, c.due ? L.addDays(c.due, -1) : L.addDays(t, l.length - 1)).map((d, n) => ({ i: l[n].i, n: l[n].n, d })); }
function saveSpread(c, list) { // gives back the way to undo it
  const was = stepPlans(c), undo = [], t = Date.now();
  list.forEach((x, n) => {
    const [p, ...more] = was.filter((y) => y.step === x.i && !y.done);
    if (p) { Store.put('plans', p.id, { d: x.d, o: t + n }); undo.push(() => Store.put('plans', p.id, { d: p.d, o: p.o })); } else { const id = uid(); Store.put('plans', id, { n: x.n, d: x.d, o: t + n, t, task: c.id, step: x.i }); undo.push(() => Store.remove('plans', id)); }
    more.forEach(({ id, ...doc }) => { Store.remove('plans', id); undo.push(() => Store.put('plans', id, doc)); });
  });
  return () => undo.forEach((f) => f());
}
function spreadAgain(cards) { const undo = cards.map((c) => saveSpread(c, spreadOf(c))); toast('Spread again', () => { undo.forEach((f) => f()); set({ toast: null }); }); }
const dropStepPlans = (c, i) => stepPlans(c).filter((p) => p.step === i && !p.done).forEach((p) => Store.remove('plans', p.id));
// Ticking the plan ticks the subtask, and the other way around.
function tickPlan(p) { const c = planCard(p), s = c?.steps.find((y) => y.i === p.step); if (s && !!s.done === !!p.done) return tickSub(c, s); Store.put('plans', p.id, { done: p.done ? null : Date.now() }); }
const tickPlansOf = (c, i, done) => stepPlans(c).filter((p) => p.step === i && !!p.done !== done).forEach((p) => Store.put('plans', p.id, { done: done ? Date.now() : null }));
function SpreadBox({ c }) {
  const l = openSteps(c), late = lateSteps(c).length, has = stepPlans(c).filter((p) => !p.done), form = TK.spread?.id === c.id && TK.spread.list; if (!l.length) return null;
  const open = () => { const list = spreadOf(c); tkSet({ spread: { id: c.id, list: list.map((x) => ({ ...x, d: has.find((p) => p.step === x.i)?.d || x.d })) } }); };
  const save = (e) => { e.preventDefault(); const undo = saveSpread(c, form.filter((x) => x.d && l.some((s) => s.i === x.i))); tkSet({ spread: null }); toast('Added to your plans', () => { undo(); set({ toast: null }); }); };
  if (!form) return html`<div class="stack">${late > 0 && html`<button class="line full" onClick=${() => spreadAgain([c])}><${Icon} n="spread" s="18"/>Spread ${late === 1 ? '1 subtask' : late + ' subtasks'} again</button>`}<button class="line full" id="spread" onClick=${open}><${Icon} n="spread" s="18"/>${has.length ? 'Change the days' : 'Spread it out'}</button></div>`;
  return html`<form class="tip" id="spread-form" onSubmit=${save}><div><b>A day for each subtask</b><small>${c.due ? 'From today to the day before it’s due.' : 'One a day, because it has no due date.'} Change any of them.</small></div>
    ${form.map((x) => html`<label class="between" key=${x.i}><span>${x.n}</span><input class="date" type="date" aria-label=${'Day for ' + x.n} value=${x.d} onInput=${(e) => tkSet({ spread: { id: c.id, list: form.map((y) => y.i === x.i ? { ...y, d: e.target.value } : y) } })}/></label>`)}
    <button class="main">Save</button><button type="button" class="line full" onClick=${() => tkSet({ spread: null })}>Cancel</button></form>`;
}
// On Today, one tap for what earlier days left.
function LatePlans() {
  const ids = [...new Set(rows('plans').filter((p) => p.task && p.step && !p.done && p.d < today()).map((p) => p.task))], cards = ids.map(cardOf).filter((c) => c && !c.done && !FINISHED.test(c.st)), n = cards.reduce((a, c) => a + lateSteps(c).length, 0);
  return n > 0 && html`<button class="link" id="spread-again" onClick=${() => spreadAgain(cards.filter((c) => lateSteps(c).length))}>Spread ${n === 1 ? '1 earlier subtask' : n + ' earlier subtasks'} over the coming days</button>`;
}

// ---- The time you have before the next event, and what fits in it
const openCards = () => cardsNow().filter((c) => !c.done && !FINISHED.test(c.st) && inTerm(c.term));
function freeNow(now = Date.now()) {
  if (!Link.on()) return null;
  const next = shownEvents().filter((x) => !x.all && x.e > now).sort((a, b) => a.s - b.s)[0]; if (!next || next.s <= now) return null;
  const ms = next.s - now; return ms < 9e5 || ms > 12 * HR ? null : { ms, next };
}
const fitting = (ms) => !featureOn('study') ? [] : openCards().filter((c) => !onCard(c)?.on).map((c) => { const u = usualFor(c); return { c, left: u ? Math.max(u - spentOn(c.id), 3e5) : null }; }).filter((x) => x.left === null || x.left <= ms).slice(0, 3);
// On Calendar the tasks stay folded, so the day itself keeps its room.
function FreeTime({ fold }) {
  const f = featureOn('calendar') && freeNow(); if (!f) return null; const l = fitting(f.ms);
  return html`<div class="free">${((say) => fold ? html`<button class="briefline" aria-expanded=${!!CV.fits} onClick=${() => paint({ fits: !CV.fits })}><${Icon} n="hourglass" s="17"/>${say}${l.length > 0 && html`<${Icon} n=${CV.fits ? 'up2' : 'down2'} s="16"/>`}</button>` : html`<div class="briefline"><${Icon} n="hourglass" s="17"/>${say}</div>`)(html`<span>${studyDur(Math.floor(f.ms / 6e4) * 6e4)} free before ${f.next.n || 'your next event'}, ${L.tell(f.next.s, clockZone())}${l.length > 0 && !fold && html`<small>Tap one to start its timer.</small>`}</span>`)}
    ${l.length > 0 && (!fold || CV.fits) && html`<div class="again">${l.map(({ c, left }) => html`<button key=${c.id} aria-label=${'Start the timer for ' + c.n} onClick=${() => startCard(c)}><${Icon} n="play" s="16"/><span>${c.n}${left ? html`<small> about ${usualText(left)}</small>` : ''}</span></button>`)}</div>`}</div>`;
}

// ---- Study blocks. A block is an ordinary event in the calendar you picked. Orbit remembers which task its name stands for.
const blockPrefs = () => Store.data.prefs.get('blocks') || {}, blockTitle = (c, s) => s ? `${c.n}: ${s.n}` : c.n;
const blockOf = (x) => x.n && !x.all ? (blockPrefs().list || []).find((b) => b.n === x.n && b.cal === x.cal) : null;
const blockColor = (x) => { const b = blockOf(x); return b && SUBJECT[subOf(b.sub)?.c]; };
const blockCal = () => { const id = blockPrefs().cal; return Link.view().cals.some((c) => c.w && c.id === id) ? id : null; };
const rememberBlock = (b, n, cal) => Store.put('prefs', 'blocks', { cal, list: [{ n, cal, task: b.task, step: b.step || null, sub: b.sub || null }, ...(blockPrefs().list || []).filter((y) => y.n !== n || y.cal !== cal)].slice(0, 80), t: Date.now() });
const blockLen = (c, s) => { const u = usualFor(c, s); return u ? Math.max(15, Math.ceil(u / 9e5) * 15) : 60; };
function blockForm(c, s, d, m) {
  const own = Link.view().cals.filter((x) => x.w); if (!own.length) return toast('Still loading your calendars');
  newEvent(d, m); const end = m + blockLen(c, s); paint({ edit: { ...CV.edit, n: blockTitle(c, s), cal: blockCal() || CV.edit.cal, ed: end >= 1440 ? L.addDays(d, 1) : d, et: hhmm(end), block: { task: c.id, step: s?.i, sub: c.sub } } });
}
function putBlock(c, s, d, m) { // the first time it asks which calendar
  const cal = blockCal(); if (!cal) return blockForm(c, s, d, m);
  const n = blockTitle(c, s), at = L.stamp(d, m, zone()); rememberBlock({ task: c.id, step: s?.i, sub: c.sub }, n, cal);
  addEvent(n, cal, at, at + blockLen(c, s) * 6e4);
}
function blockSoon(c, s) { const z = zone(), at = Date.now() + 9e5, m = Math.ceil(L.minutes(at, z) / 15) * 15; blockForm(c, s, L.dayIn(at, z), Math.min(m, 1425)); }
const dayTimes = (s, e) => `${L.tell(s, zone())} to ${L.tell(e, zone())}`;
function changeTimes(x, s, e) {
  if (s === x.s && e === x.e) return; Link.change(x, s, e); const moved = s !== x.s && e !== x.e, at = dayOf(x) !== L.dayIn(s, zone()) ? L.short(L.dayIn(s, zone())) + ', ' : '';
  toast(`${moved ? 'Moved to' : 'Now'} ${at}${dayTimes(s, e)}`, () => { set({ toast: null }); const now = Link.view().events.find((y) => y.cal === x.cal && y.s === s && y.e === e && (y.id === x.id || (x.wait && y.n === x.n))); if (now) Link.change(now, x.s, x.e); });
}
function addEvent(n, cal, s, e) { const op = { op: 'add', cal, n, title: n, loc: '', all: false, s, e }, o = Link.add(op); toast('Added to your calendar', () => { set({ toast: null }); Link.undoAdd(o, op); }); }
// Where a finger or the mouse is on the calendar: the day, and minutes from midnight.
function calSpot(x, y) {
  const box = document.querySelector('.cal24')?.getBoundingClientRect(), head = document.querySelector('.calhead')?.getBoundingClientRect(); if (!box || y < head.bottom || y > box.bottom) return null;
  const c = [...document.querySelectorAll('.calcol')].find((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x < r.right; }); if (!c) return null;
  const r = c.getBoundingClientRect(); return [c.dataset.d, (y - r.top) / r.height * 1440];
}
const quarter = (m, lo, hi) => Math.min(hi, Math.max(lo, Math.round(m / 15) * 15)), dayOf = (x) => L.dayIn(x.s, zone()), spotOf = (to) => { const [d, m] = to.split('|'); return [d, +m]; };
// The same place as one moment in time, so an event can start on one day and end on the next.
const calMoment = (x, y) => { const a = calSpot(x, y); return a && L.stamp(a[0], 0, zone()) + a[1] * 6e4; };
const QUART = 9e5, snap = (t) => { const d = L.stamp(L.dayIn(t, zone()), 0, zone()); return d + Math.round((t - d) / QUART) * QUART; }, both = (to) => to.split('|').map(Number);
const DRAGCAL = { wide: '.none', scroll: '.cal24' };
const blockDrag = { ...DRAGCAL, home: () => null, find: (x, y) => { const a = calSpot(x, y); return a && `${a[0]}|${quarter(a[1], 0, 1425)}`; }, show: (x, to) => { const s = L.stamp(...spotOf(to), zone()); return { s, e: s + blockLen(x.c, x.s) * 6e4, n: x.n, sub: x.c.sub }; }, drop: (x, to) => putBlock(x.c, x.s, ...spotOf(to)) };
const timesHome = (x) => `${x.s}|${x.e}`, timesShow = (x, to) => { const [s, e] = both(to); return { s, e, n: x.n, x }; }, timesDrop = (x, to) => changeTimes(x, ...both(to));
const moveDrag = { ...DRAGCAL, home: timesHome, show: timesShow, drop: timesDrop, find: (px, py, x) => { const t = calMoment(px, py); if (!t) return null; const by = t - DG.grab, s = Math.abs(by) < 8 * 6e4 ? x.s : snap(x.s + by); return `${s}|${s + x.e - x.s}`; } };
// The bottom edge changes when it ends, the top edge when it starts. Up to a day long.
const endDrag = { ...DRAGCAL, home: timesHome, show: timesShow, drop: timesDrop, find: (px, py, x) => { const t = calMoment(px, py); return t && `${x.s}|${Math.min(x.s + 864e5, Math.max(x.s + QUART, snap(t)))}`; } };
const startDrag = { ...DRAGCAL, home: timesHome, show: timesShow, drop: timesDrop, find: (px, py, x) => { const t = calMoment(px, py); return t && `${Math.max(x.e - 864e5, Math.min(x.e - QUART, snap(t)))}|${x.e}`; } };
// Drawing a new one on an empty part. x.at is where it began.
const drawDrag = { ...DRAGCAL, home: () => null, find: (px, py, x) => { const t = calMoment(px, py); if (!t) return null; if (Math.abs(py - x.y) > 5) x.far = true; if (!x.far) return `${x.at}|${x.at + HR}`; const to = snap(t); return to > x.at ? `${x.at}|${Math.min(to, x.at + 864e5)}` : `${Math.max(to, x.at - 864e5 + QUART)}|${x.at + QUART}`; }, show: (x, to) => { const [s, e] = both(to); return { s, e, n: '' }; }, drop: (x, to) => quickOpen(...both(to)) };
function drawEvent(e) { const t = calMoment(e.clientX, e.clientY); if (!t) return; const day = L.stamp(L.dayIn(t, zone()), 0, zone()); dgDown(e, { at: day + Math.floor((t - day) / QUART) * QUART, y: e.clientY }, drawDrag); if (e.pointerType !== 'mouse') { clearTimeout(DG.wait); DG.wait = setTimeout(() => { dgLift(); dgOver(); }, 350); } }
const dragShown = () => DG.x && DG.over && DG.k.show ? DG.k.show(DG.x, DG.over) : CV.quick ? { s: CV.quick.s, e: CV.quick.e, n: CV.quick.n, pend: true } : null;
const isDragCal = () => !!DG.x && DG.k.scroll === '.cal24';
const canMove = (x) => !x.all && x.w !== false && !!calOf(x.cal)?.w;
function grabEvent(e, x) { if (!canMove(x)) return; DG.grab = calMoment(e.clientX, e.clientY); if (DG.grab) dgDown(e, x, moveDrag); }
const grabEdge = (e, x, k) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dgDown(e, x, k); };

// ---- The small box beside a new event: type a name or pick a task.
const quickCal = () => { const own = Link.view().cals.filter((c) => c.w), last = keep.get('last-cal'); return (own.find((c) => c.id === last) || own[0])?.id; };
function quickOpen(s, e) { if (!quickCal()) return toast('Still loading your calendars'); Link.lost = []; paint({ quick: { s, e, n: '', cal: quickCal() } }); }
function QuickEvent() {
  const ref = useRef(), q = CV.quick, own = Link.view().cals.filter((c) => c.w), on = (p) => paint({ quick: { ...CV.quick, ...p } }), close = () => ref.current.close(), z = zone();
  useEffect(() => {
    const el = ref.current; el.showModal(); if (innerWidth < 900) return;
    // Beside the event, or on its other side when there's no room. The page can be zoomed, so a step is measured first.
    const ev = document.querySelector('.ev.held')?.getBoundingClientRect(); if (!ev) return; el.style.margin = '0'; el.style.left = '0px'; el.style.top = '0px'; const a = el.getBoundingClientRect(); el.style.left = '100px'; const by = (el.getBoundingClientRect().left - a.left) / 100 || 1;
    const left = ev.right + 10 + a.width < innerWidth ? ev.right + 10 : Math.max(10, ev.left - a.width - 10); el.style.left = left / by + 'px'; el.style.top = Math.max(10, Math.min(ev.top, innerHeight - a.height - 10)) / by + 'px';
  }, []);
  const task = (c, s) => { const n = blockTitle(c, s), { s: a, e } = CV.quick, cal = CV.quick.cal; rememberBlock({ task: c.id, step: s?.i, sub: c.sub }, n, cal); addEvent(n, cal, a, e); close(); };
  const save = () => { const { n, cal, s, e } = CV.quick; keep.set('last-cal', cal); addEvent(n.trim(), cal, s, e); };
  const more = () => { const { n, cal, s, e } = CV.quick; CV.quick = null; newEvent(L.dayIn(s, z), 0); paint({ edit: { ...CV.edit, n, cal, sd: L.dayIn(s, z), ed: L.dayIn(e, z), st: L.hm(s, z), et: L.hm(e, z) } }); };
  const typed = q.n.trim().toLowerCase(), hits = openCards().flatMap((c) => [[c], ...(typed ? openSteps(c).map((s) => [c, s]) : [])]).filter(([c, s]) => !typed || blockTitle(c, s).toLowerCase().includes(typed)).slice(0, 4), d = L.dayIn(q.s, z);
  // A tap outside keeps what you typed.
  return html`<dialog class="quick" ref=${ref} aria-label="New event" onClose=${() => paint({ quick: null })} onClick=${(e) => { if (e.target !== ref.current) return; const r = ref.current.getBoundingClientRect(); if ((e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom)) return; if (CV.quick.n.trim()) save(); close(); }}><form class="stack" onSubmit=${(e) => { e.preventDefault(); if (!CV.quick.n.trim()) return document.getElementById('quick-name').focus(); save(); close(); }}>
    <small>${L.say(d, { weekday: 'short', month: 'short', day: 'numeric' })}, ${dayTimes(q.s, q.e)}</small><input id="quick-name" aria-label="Name" autocomplete="off" maxlength="200" placeholder="Name, or pick a task" value=${q.n} onInput=${(e) => on({ n: e.target.value })}/>
    ${hits.length > 0 && html`<div class="quicktasks" role="group" aria-label="Your tasks">${hits.map(([c, s]) => html`<button type="button" key=${c.id + (s?.i || '')} onClick=${() => task(c, s)}>${c.sub && html`<${Tone} id=${c.sub}/>`}<span>${blockTitle(c, s)}</span></button>`)}</div>`}
    <label class="between"><span class="dot tint" style=${eventStyle({ cal: q.cal })}></span><select id="quick-cal" aria-label="Calendar" value=${q.cal} onChange=${(e) => on({ cal: e.target.value })}>${own.map((c) => html`<option value=${c.id}>${c.n}</option>`)}</select></label>
    <div class="two"><button class="main">Add</button><button type="button" class="line" onClick=${more}>More</button></div></form></dialog>`;
}
const quietHold = { onContextMenu: (e) => DG.from && e.preventDefault(), onDragStart: (e) => e.preventDefault() };
// Your open tasks and subtasks, to drag onto a time. Beside the calendar on a laptop, a row above it on a phone.
function Shelf({ strip }) {
  const all = openCards(), show = strip || CV.shelfAll ? all : all.slice(0, 6), row = (c, s) => html`<button key=${c.id + (s?.i || '')} class=${s ? 'sub' : ''} aria-label=${`${blockTitle(c, s)}. Drag onto a time, or tap to open`} onPointerDown=${(e) => dgDown(e, { c, s, n: blockTitle(c, s) }, blockDrag)} ...${quietHold} onClick=${() => { if (!justDragged()) tkSet({ open: c.id, step: '' }); }}>${s ? '' : c.sub && html`<${Tone} id=${c.sub}/>`}<span>${s ? s.n : c.n}</span></button>`;
  return html`<div class=${'shelf' + (strip ? ' strip' : '')} id="shelf">${!strip && html`<div><b class="ih"><${Icon} n="board" s="16"/>Tasks</b><small>Drag one onto a time.</small></div>`}${strip && html`<small>Hold one, then drag it onto a time.</small>`}<div class="shelfrows">${show.map((c) => html`${row(c)}${openSteps(c).map((s) => row(c, s))}`)}${!all.length && html`<p>No open tasks.</p>`}</div>${!strip && all.length > 6 && html`<button class="link" onClick=${() => paint({ shelfAll: !CV.shelfAll })}>${CV.shelfAll ? 'Show fewer' : `Show all ${all.length}`}</button>`}</div>`;
}
const startBlock = (x) => { const b = blockOf(x), c = b && cardOf(b.task); if (c) startCard(c, b.step && c.steps.some((s) => s.i === b.step && !s.done) ? b.step : null); };
const blockLive = (x) => { const b = blockOf(x), c = b && cardOf(b.task); return !!c && !c.done && !onCard(c, b.step)?.on; };
