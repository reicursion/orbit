// Semesters, the subjects from Notion, and the Tasks board. The timer itself is in study.js.
// "Y1 - 2nd Term" and "second semester, 1st year" both become 1-2. Midyear comes third.
function termKey(text) {
  const s = String(text || '').toLowerCase(), y = s.match(/\by(?:ear)?\s*-?\s*(\d)/) || s.match(/(\d)\s*(?:st|nd|rd|th)?\s*(?:year|yr)/); if (!y) return null;
  const rest = s.replace(y[0], ' '), k = /mid|summer/.test(rest) ? 3 : /2nd|second|\b2\b/.test(rest) ? 2 : /1st|first|\b1\b/.test(rest) ? 1 : 0; return k ? `${y[1]}-${k}` : null;
}
const termSort = (a, b) => (termKey(a) || '9' + a) < (termKey(b) || '9' + b) ? -1 : 1;
// The next time a repeating task or payment comes around. from is the day it was first set for, so the 31st stays the 31st.
function nextTime(d, rep, from = d) {
  if (rep === 'day') return L.addDays(d, 1); if (rep === 'week') return L.addDays(d, 7); if (rep === 'weeks2') return L.addDays(d, 14);
  const [y, m] = d.split('-').map(Number), day = +from.slice(8), last = new Date(y, m + 1, 0, 12).getDate(); return L.ymd(new Date(y, m, Math.min(day, last), 12));
}
// Your saved subjects with the ones from Notion laid over them. One in both is a single subject: the same page, or the same name.
function mergeSubjects(mine, notion, term) {
  const taken = new Set(), out = mine.map((x) => {
    const same = (y) => !taken.has(y.id) && !mine.some((z) => z !== x && (z.nid === y.id || z.id === 'n-' + y.id)) && y.n.trim().toLowerCase() === x.n.trim().toLowerCase();
    const s = notion.find((y) => y.id === x.nid || 'n-' + y.id === x.id) || (x.nid ? null : notion.filter(same).sort((a, b) => (b.term === term) - (a.term === term) || -termSort(a.term, b.term))[0]);
    if (!s) return x; taken.add(s.id); return { ...x, n: s.n, code: s.code, term: s.term, c: x.c || s.c, nid: s.id, from: true };
  });
  return [...out, ...notion.filter((y) => !taken.has(y.id)).map((y) => ({ id: 'n-' + y.id, n: y.n, code: y.code, term: y.term, c: y.c, nid: y.id, from: true, fresh: true, t: 0 }))];
}
if (typeof module !== 'undefined') module.exports = { termKey, termSort, nextTime, mergeSubjects };

const school = () => Store.data.prefs.get('school') || {}, saveSchool = (p) => Store.put('prefs', 'school', { ...p, t: Date.now() });
const notionSubs = () => Link.on() ? Link.view().subjects || [] : [];
// The semester most of your open deadlines are in, until you pick one.
let subsAre = {};
function allSubs() {
  const data = Store.data.subjects, view = Link.on() ? Link.view() : null, pick = school().term || '';
  if (subsAre.data === data && subsAre.view === view && subsAre.pick === pick) return subsAre;
  const notion = notionSubs(), count = new Map(), of = (x) => notion.find((y) => y.id === x.sid) || notion.find((y) => y.n === x.sub);
  if (view) openDue().forEach((x) => { const t = of(x)?.term; if (t) count.set(t, (count.get(t) || 0) + 1); });
  const auto = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || [...new Set(notion.map((x) => x.term).filter(Boolean))].sort(termSort).pop() || 'All';
  const list = mergeSubjects(rows('subjects').sort((a, b) => a.t - b.t), notion, pick && pick !== 'All' ? pick : auto);
  return subsAre = { data, view, pick, auto, list, by: new Map(list.map((x) => [x.id, x])) };
}
const subOf = (id) => allSubs().by.get(id);
const sheetTerms = () => typeof gradeTerms === 'function' ? gradeTerms() : [];
function terms() { // from Notion, your own subjects and the grades sheet, each semester once
  const out = [...new Set(allSubs().list.map((x) => x.term).filter(Boolean))], keys = new Set(out.map(termKey));
  sheetTerms().forEach((k) => { if (!keys.has(k)) out.push(termName(k)); }); return out.sort(termSort);
}
const termName = (k) => `Y${k[0]} - ${{ 1: '1st Term', 2: '2nd Term', 3: 'Midyear' }[k[2]]}`;
const term = () => { const a = allSubs(); return a.pick || a.auto; };
// What you added by hand has no semester, so it shows in every one.
const inTerm = (t) => { const now = term(); return now === 'All' || !t || t === now || (termKey(t) !== null && termKey(t) === termKey(now)); };
const subIn = (id) => inTerm(subOf(id)?.term);
// A subject from Notion is only saved here once you do something with it.
function keepSub(id, p) { const x = subOf(id); if (x?.fresh || p) Store.put('subjects', id, { ...(x?.fresh ? { n: x.n, nid: x.nid, code: x.code || null, term: x.term || null, t: Date.now() } : {}), ...p }); return id; }
// Ties a subject you typed to its Notion page, so renaming it there later doesn't split it in two.
function tieSubs() { if (Store.state !== 'ready' || !notionSubs().length) return; allSubs().list.forEach((x) => { if (x.from && !x.fresh && !Store.data.subjects.get(x.id)?.nid) Store.put('subjects', x.id, { nid: x.nid, code: x.code || null, term: x.term || null }); }); }
function TermPick() {
  const all = terms(), now = term(); if (!all.length) return null;
  return html`<label class="between termpick"><span>Semester</span><select id="term" value=${now} onChange=${(e) => { saveSchool({ term: e.target.value }); }}><option value="All">All</option>${all.map((t) => html`<option value=${t}>${t}</option>`)}${now !== 'All' && !all.includes(now) && html`<option value=${now}>${now}</option>`}</select></label>`;
}
function StudySetting() {
  const list = allSubs().list.filter((x) => inTerm(x.term)), old = Link.on() && Link.view().v < 8, hide = (x) => keepSub(x.id, { off: x.off ? null : true });
  return html`<div class="stack" id="subjects-set"><div><b>Subjects</b><small>Hiding one takes it off the Timer and the pickers. Its time and deadlines stay.</small></div><${TermPick}/>
    ${old ? html`<small>To bring your subjects in from Notion, update your Google script in the Calendar tab’s settings.</small>` : Link.on() && Link.view().nosubs && html`<p>Orbit can't read your Notion subjects. In Notion, open the Subjects database, choose •••, Connections, and add the same connection.</p>`}
    <div>${list.map((x) => html`<div class=${'between move' + (x.off ? ' off' : '')} key=${x.id}><span><${Tone} id=${x.id}/> ${x.n}${x.code && html`<small>${x.code}</small>`}</span><div class="arrows"><button aria-label=${`${x.off ? 'Show' : 'Hide'} ${x.n}`} title=${x.off ? 'Show' : 'Hide'} onClick=${() => hide(x)}><${Icon} n=${x.off ? 'eyeoff' : 'eye'} s="18"/></button></div></div>`)}${!list.length && html`<p>No subjects in this semester yet.</p>`}</div></div>`;
}

// ---- The board. Notion deadlines are cards by themselves, and moving one changes its status in Notion.
// Kept only here: subtasks, priority, time spent, and the tasks you add yourself.
const TK = { open: null, step: '', name: '', edit: false, paint: null, gone: null, add: null, spread: null };
const tkSet = (p) => { Object.assign(TK, p); draw(); };
const OVER = ['Submitted', 'Closed', 'Done'], PRI = { High: 3, Medium: 2, Low: 1 }, REP = { '': "Doesn't repeat", day: 'Every day', week: 'Every week', weeks2: 'Every 2 weeks', month: 'Every month' };
const boardCols = () => { const s = Link.on() ? Link.view().statuses || [] : []; if (!s.length) return ['To do', 'Doing', 'Done']; return [...s.filter((x) => !OVER.includes(x)), ...s.filter((x) => x === 'Submitted' || x === 'Done')]; };
const endCol = () => { const c = boardCols(); return c.find((x) => OVER.includes(x)) || c[c.length - 1]; };
// The columns you see. Each status is a column you can rename, color, move or hide. The ones you add (they hold st) stand for one of the statuses.
const boardPrefs = () => Store.data.prefs.get('board') || {};
function savedCols() {
  const raw = boardCols(), out = (boardPrefs().cols || []).map((c) => ({ ...c }));
  raw.forEach((s, i) => { if (!out.some((c) => c.id === s)) out.splice(i ? out.findIndex((c) => c.id === raw[i - 1]) + 1 : 0, 0, { id: s }); }); return out;
}
const board = () => { const raw = boardCols(); return savedCols().filter((c) => c.st || raw.includes(c.id)).map((c) => ({ id: c.id, name: c.n || c.id, c: c.c === 'plain' ? null : c.c || (c.st ? null : columnColor(c.id, c.id === raw[0])), off: !!c.off, own: !!c.st, st: !c.st ? c.id : raw.includes(c.st) ? c.st : raw[0] })); };
const saveCols = (f) => { const l = savedCols(); Store.put('prefs', 'board', { cols: f(l) || l, t: Date.now() }); };
const changeCol = (id, p) => saveCols((l) => l.map((c) => c.id === id ? { ...c, ...p } : c));
const firstCol = () => { const end = endCol(), c = board().find((x) => !x.off && x.st !== end); return c ? { st: c.st, col: c.own ? c.id : null } : { st: boardCols()[0], col: null }; };
const PARTS = [['sub', 'Subject'], ['due', 'Due date'], ['pr', 'Priority'], ['steps', 'Subtasks']], partsOff = () => new Set(boardPrefs().hide || []);
const deadlineSub = (x) => { const l = allSubs().list; return (x.sid && l.find((y) => y.nid === x.sid)) || (x.sub && (l.filter((y) => y.n.toLowerCase() === x.sub.toLowerCase()).sort((a, b) => inTerm(b.term) - inTerm(a.term))[0])) || null; };
function cardsNow() {
  const cols = boardCols(), end = endCol(), v = Link.view(), mine = new Map(board().filter((c) => c.own).map((c) => [c.id, c.st])), put = (c, col) => ({ ...c, col: mine.get(col) === c.st ? col : c.st }), done = new Set((v.done || []).map((x) => x.id));
  const due = Link.on() ? [...v.deadlines, ...v.done].map((x) => { const id = 'd-' + x.id, e = Store.data.tasks.get(id) || {}, s = deadlineSub(x); return put({ id, x, n: x.n, due: dueDay(x), st: cols.includes(x.st) ? x.st : cols[0], sub: s?.id || e.sub || null, name: s?.sn || s?.n || x.sub, term: s?.term || (termKey(x.term) ? x.term : ''), pr: e.pr || 0, steps: e.steps || [], done: done.has(x.id) }, e.col); }) : [];
  const own = rows('tasks').filter((x) => !x.id.startsWith('d-')).map((x) => put({ ...x, due: x.due || null, st: x.done ? end : cols.includes(x.st) && x.st !== end ? x.st : cols[0], name: subOf(x.sub)?.sn || subOf(x.sub)?.n, term: subOf(x.sub)?.term, pr: x.pr || 0, steps: x.steps || [] }, x.col));
  const old = own.filter((x) => x.done).sort((a, b) => b.done - a.done).slice(0, 3), all = [...due, ...own.filter((x) => !x.done), ...old];
  return all.sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : b.pr - a.pr);
}
const cardOf = (id) => cardsNow().find((c) => c.id === id);
const spentOn = (id, step) => studied(studyList().filter((x) => x.task === id && (!step || x.step === step)));
// Puts a card in a column and gives back the way to undo it.
function putCard(c, t) {
  if (c.x) {
    const was = c.x.st, col = Store.data.tasks.get(c.id)?.col || null, moved = t.st !== was; if (moved) setStatus(c.x, t.st);
    if (col || t.own) keepCard(c, { col: t.own ? t.id : null }); return { undo: () => { if (moved) setStatus(c.x, was); if (col || t.own) Store.put('tasks', c.id, { col }); } };
  }
  const over = t.st === endCol(), was = { st: c.st, done: c.done || null, col: c.col === c.st ? null : c.col }; Store.put('tasks', c.id, { st: t.st, col: t.own ? t.id : null, done: over ? c.done || Date.now() : null });
  // A repeating one leaves a fresh copy behind for next time.
  const again = over && c.rep && !c.done ? uid() : null, due = again && nextTime(c.due || L.calDay(Date.now()), c.rep, c.from || c.due || undefined);
  if (again) Store.put('tasks', again, { n: c.n, sub: c.sub || null, pr: c.pr, rep: c.rep, from: c.from || c.due || null, due, ...firstCol(), steps: c.steps.map((s) => ({ ...s, done: false })), t: Date.now() });
  return { due, undo: () => { Store.put('tasks', c.id, was); if (again) Store.remove('tasks', again); } };
}
function moveCard(c, to) {
  if (c.col === to) return; const t = board().find((x) => x.id === to) || { id: to, name: to, st: to }, { due, undo } = putCard(c, t);
  toast(due ? `Done. Next one is due ${L.short(due)}` : 'Moved to ' + t.name, () => { undo(); set({ toast: null }); });
}
const keepCard = (c, p) => Store.put('tasks', c.id, { ...(c.x && !Store.data.tasks.has(c.id) ? { t: Date.now() } : {}), ...p });
const freshSteps = (c) => Store.data.tasks.get(c.id)?.steps || [];
const onCard = (c, step) => { const r = running(); return r?.task === c.id && (!step || r.step === step) ? r : null; };
function startCard(c, step) {
  if (onCard(c, step)?.on) return pauseForBreak();
  if (!c.sub) { tkSet({ open: c.id }); return toast('Pick a subject first, so the time has a place to go'); }
  beginStudy(keepSub(c.sub), Date.now(), c.id, step || null); toast(`Timer started, ${subName(c.sub)}`);
}
const StartCard = ({ c, step, name }) => { const on = onCard(c, step)?.on; return html`<button class="help startcard" aria-pressed=${!!on} aria-label=${`${on ? 'Pause' : 'Start the timer for'} ${name || c.n}`} title=${on ? 'Pause' : 'Start the timer'} onClick=${() => startCard(c, step)}><${Icon} n=${on ? 'pause' : 'play'} s="20"/></button>`; };
const Spent = ({ id, step }) => { const f = () => studyDur(spentOn(id, step)), r = running(), on = r?.on && r.task === id && (!step || r.step === step); return on ? html`<${Ticking} f=${f}/>` : f(); };
const cardDrag = { over: '[data-col]', at: 'col', wide: '.board', still: true, home: (c) => c.col, drop: (c, to) => { const now = cardOf(c.id); if (now) moveCard(now, to); } };
function TaskCard({ c, off }) {
  const did = c.steps.filter((s) => s.done).length, late = c.due && !c.done && daysLeft(c.due) <= 3, ms = spentOn(c.id);
  const pri = !off.has('pr') && hueOn('board') && priName(c.pr);
  const foot = [pri && html`<span class=${'pri' + hue('board', pri)} title=${pri + ' priority'}><${Icon} n="flag" s="13"/>${pri}</span>`, c.due && !off.has('due') && html`<span class=${late ? 'due' : ''}>${L.short(c.due)}${c.done ? '' : ', ' + leftText(c.due)}</span>`, c.steps.length > 0 && !off.has('steps') && html`<span>${did}/${c.steps.length}</span>`, (ms > 0 || onCard(c)?.on) && html`<span><${Spent} id=${c.id}/></span>`, c.rep && html`<span>${REP[c.rep]}</span>`].filter(Boolean);
  return html`<div class=${'taskcard' + (DG.x?.id === c.id ? ' drag' : '')} data-pri=${(!off.has('pr') && c.pr) || null} data-hue=${hueOn('board') ? '' : null} onPointerDown=${(e) => { if (!e.target.closest('.startcard')) dgDown(e, c, cardDrag); }} onContextMenu=${(e) => DG.from && e.preventDefault()} onDragStart=${(e) => e.preventDefault()}>
    <div class="taskline"><button class="taskname" onClick=${() => { if (!justDragged()) tkSet({ open: c.id, step: '' }); }}><b>${c.n}</b>${c.name && !off.has('sub') && html`<small>${c.sub && html`<${Tone} id=${c.sub}/>`}${c.name}</small>`}</button>${!c.done && html`<${StartCard} c=${c}/>`}</div>
    ${foot.length > 0 && html`<div class="taskfoot"><small>${foot}</small></div>`}</div>`;
}
const tint = (c) => c ? `--c:${SUBJECT[c]}` : '';
function Tasks() {
  const cols = board(), shown = cols.filter((c) => !c.off), all = cardsNow().filter((c) => inTerm(c.term)), off = partsOff(), away = cols.filter((c) => c.off && all.some((x) => x.col === c.id)), edit = () => tkSet({ edit: true, paint: null, gone: null, add: null });
  const add = (e) => { e.preventDefault(); const n = TK.name.trim(); if (!n) return; const id = uid(); Store.put('tasks', id, { n, ...firstCol(), pr: 0, steps: [], t: Date.now() }); tkSet({ name: '', open: id, step: '' }); };
  useEffect(() => dgClear, []);
  const held = DG.k === cardDrag && DG.x, name = held && cols.find((c) => c.id === DG.over)?.name;
  return html`<header class="study"><${StudyViews}><${Arrange} tab="study"/><//></header><div class="boardpage"><form class="add" onSubmit=${add}><input id="new-task" aria-label="New task" placeholder="Read chapter 4" autocomplete="off" value=${TK.name} onInput=${(e) => tkSet({ name: e.target.value })}/><button class="line" aria-label="Add task"><${Icon} n="plus"/></button></form>
    <div class="between boardtop"><small>${Link.on() && Link.view().statuses?.length ? 'Your Notion deadlines are here by themselves. Moving one changes its status in Notion. Tasks you add stay in Orbit.' : 'Connect Notion in the Calendar tab’s settings and your deadlines show here too.'} ${matchMedia('(pointer: coarse)').matches ? 'Hold a card, then drag it.' : 'Drag a card to move it.'}</small><button class="line" id="edit-cols" onClick=${edit}>Edit columns</button></div>
    ${away.length > 0 && html`<button class="link" onClick=${edit}>Hidden: ${away.map((c) => `${c.name} ${all.filter((x) => x.col === c.id).length}`).join(', ')}</button>`}
    <div class="board" style=${`--n:${shown.length || 1}`}>${shown.map((s) => { const l = all.filter((c) => c.col === s.id); return html`<section class=${'boardcol' + (s.c ? ' tinted' : '') + (held && DG.over === s.id ? ' over' : '')} style=${tint(s.c)} key=${s.id} data-col=${s.id} aria-label=${s.name}><h2>${s.name}<small>${l.length}</small></h2>${l.map((c) => html`<${TaskCard} key=${c.id} c=${c} off=${off}/>`)}${!l.length && html`<small class="none">Nothing here</small>`}</section>`; })}${!shown.length && html`<p>Every column is hidden. Use Edit columns to bring one back.</p>`}</div>
    ${held && html`<div class=${'dropbar' + (DG.from.at[1] > innerHeight / 2 ? ' above' : '')}>${shown.map((s) => html`<div key=${s.id} data-col=${s.id} class=${(s.c ? 'tinted' : '') + (DG.over === s.id ? ' over' : '') + (held.col === s.id ? ' here' : '')} style=${tint(s.c)}>${s.name}</div>`)}</div><div id="ghost" role="status"><b>${held.n}</b>${name && DG.over !== held.col && html`<small>${name}</small>`}</div>`}</div>`;
}
// Renaming, coloring, moving, hiding, adding and removing columns, and what the cards show.
const colDrag = { over: '#cols [data-row]', at: 'row', wide: '.none', now: true, home: (c) => c.id, drop: (c, to) => saveCols((l) => { const from = l.findIndex((x) => x.id === c.id), n = l.findIndex((x) => x.id === to), [x] = l.splice(from, 1); l.splice(n, 0, x); }) };
function BoardDialog() {
  const ref = useRef(), cols = board(), raw = boardCols(), notion = Link.on() && Link.view().statuses?.length > 0, close = () => ref.current.close(), off = partsOff(), inCol = (id) => cardsNow().filter((c) => c.col === id), g = TK.gone, held = DG.k === colDrag && DG.x;
  useEffect(() => { ref.current.showModal(); return dgClear; }, []);
  // Reads the order afresh, skipping any saved column that isn't on the board right now.
  const step = (id, by) => { const l = board(), n = l.findIndex((c) => c.id === id); if (l[n + by]) colDrag.drop(l[n], l[n + by].id); };
  const drop = (c, to) => { const was = savedCols(), t = cols.find((x) => x.id === to), undo = inCol(c.id).map((x) => putCard(x, t).undo); saveCols((l) => l.filter((x) => x.id !== c.id)); tkSet({ gone: null }); toast(c.name + ' removed', () => { saveCols(() => was); undo.forEach((f) => f()); set({ toast: null }); }); };
  const relink = (c, st) => { const l = inCol(c.id), undo = l.map((x) => putCard(x, { ...c, st }).undo); changeCol(c.id, { st }); if (l.length) toast(`${some(l.length, 'task')} changed to ${st}`, () => { changeCol(c.id, { st: c.st }); undo.forEach((f) => f()); set({ toast: null }); }); };
  const add = (e) => { e.preventDefault(); const n = TK.add.n.trim(); if (!n) return; const st = TK.add.st; saveCols((l) => { const at = l.findIndex((c) => c.id === st); l.splice(at + 1, 0, { id: 'c-' + uid(), n, st }); }); tkSet({ add: null }); };
  const part = (k) => { const v = partsOff(); v.has(k) ? v.delete(k) : v.add(k); Store.put('prefs', 'board', { hide: [...v], t: Date.now() }); };
  const pick = (id, label, value, on) => html`<label class="between"><small>${label}</small><select id=${id} value=${value} onChange=${(e) => on(e.target.value)}>${raw.map((s) => html`<option value=${s}>${s}</option>`)}</select></label>`, ask = notion ? 'Status in Notion' : 'Counts as';
  return html`<dialog class="roomy" ref=${ref} aria-label="Edit columns" onClose=${() => tkSet({ edit: false })} onClick=${(e) => { if (e.target === ref.current) close(); }}><div class="stack"><div><h2>Edit columns</h2><small>The same on every device.${notion ? ' Your Notion statuses keep their own names.' : ''}</small></div>
    <div id="cols">${cols.map((c, n) => html`<div class=${'colrow' + (c.off ? ' off' : '') + (held && held.id === c.id ? ' held' : '') + (held && DG.over === c.id && held.id !== c.id ? ' over' : '')} key=${c.id} data-row=${c.id}><div class="colline">
        <button class="grip" aria-label=${`Move ${c.name}, use the arrow keys or drag`} title="Drag to move" onPointerDown=${(e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dgDown(e, c, colDrag); }} onKeyDown=${(e) => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by) { e.preventDefault(); step(c.id, by); } }}><${Icon} n="grip" s="18"/></button>
        <${Auto} aria-label=${'Name of ' + c.name} autocomplete="off" maxlength="40" value=${c.name} check=${(v) => v.trim() || (c.own ? undefined : c.id)} save=${(v) => changeCol(c.id, { n: v.trim() === c.id ? null : v.trim() })}/>
        <button class="help" aria-label=${'Color of ' + c.name} title="Color" aria-expanded=${TK.paint === c.id} onClick=${() => tkSet({ paint: TK.paint === c.id ? null : c.id })}><i class=${'coldot' + (c.c ? '' : ' plain')} style=${tint(c.c)}></i></button>
        <button class="help" aria-label=${`${c.off ? 'Show' : 'Hide'} ${c.name}`} title=${c.off ? 'Show' : 'Hide'} onClick=${() => changeCol(c.id, { off: c.off ? null : true })}><${Icon} n=${c.off ? 'eyeoff' : 'eye'} s="18"/></button>
        ${c.own && html`<button class="help" aria-label=${'Remove ' + c.name} title="Remove" onClick=${() => inCol(c.id).length ? tkSet({ gone: { id: c.id, to: c.st } }) : drop(c, c.st)}><${Icon} n="x" s="18"/></button>`}</div>
      ${!c.own && c.name !== c.id && html`<small class="colnote">${c.id}${notion ? ' in Notion' : ''}</small>`}
      ${c.own && html`<div class="colnote">${pick('st-' + n, ask, c.st, (st) => relink(c, st))}</div>`}
      ${TK.paint === c.id && html`<div class="swatches colnote" role="group" aria-label="Column color">${COLORS.map((k) => html`<button type="button" key=${k} aria-label=${k} title=${k} aria-pressed=${c.c === k} class="vivid" style=${tint(k)} onClick=${() => changeCol(c.id, { c: c.c === k ? 'plain' : k })}></button>`)}</div>`}
      ${g?.id === c.id && html`<div class="tip colnote"><label class="stack slim"><span>Move its ${some(inCol(c.id).length, 'task')} to</span><select id="gone-to" value=${g.to} onChange=${(e) => tkSet({ gone: { ...g, to: e.target.value } })}>${cols.filter((x) => x.id !== c.id).map((x) => html`<option value=${x.id}>${x.name}</option>`)}</select></label><div class="two"><button class="line" onClick=${() => tkSet({ gone: null })}>Keep it</button><button class="line" onClick=${() => drop(c, g.to)}>Remove</button></div></div>`}</div>`)}</div>
    ${TK.add ? html`<form class="stack" onSubmit=${add}><input id="col-n" aria-label="Name of the new column" placeholder="Waiting on groupmates" autocomplete="off" maxlength="40" value=${TK.add.n} onInput=${(e) => tkSet({ add: { ...TK.add, n: e.target.value } })}/>${pick('col-st', ask, TK.add.st, (st) => tkSet({ add: { ...TK.add, st } }))}<button class="line">Add</button></form>` : html`<button class="line full" onClick=${() => { tkSet({ add: { n: '', st: raw[1] || raw[0] } }); setTimeout(() => document.getElementById('col-n')?.focus()); }}><${Icon} n="plus" s="18"/>Add a column</button>`}
    <div><b>On each card</b><div class="pick" role="group" aria-label="On each card" style="--n:2;margin-top:8px">${PARTS.map(([k, n]) => html`<button type="button" key=${k} aria-pressed=${!off.has(k)} onClick=${() => part(k)}>${n}</button>`)}</div></div>
    <button class="main" onClick=${close}>Done</button></div>${held && html`<div id="ghost"><b>${held.name}</b></div>`}<${Toast}/></dialog>`;
}
function TaskDialog() {
  const ref = useRef(), c = cardOf(TK.open), close = () => ref.current.close();
  useEffect(() => { ref.current?.showModal(); if (!c) tkSet({ open: null }); }, []);
  if (!c) return null;
  const own = !c.x, steps = c.steps, change = (f) => keepCard(c, { steps: f(freshSteps(c)) }), pri = Object.keys(PRI).find((k) => PRI[k] === c.pr);
  const add = (e) => { e.preventDefault(); const n = TK.step.trim(); if (!n) return; change((l) => [...l, { i: uid(), n, done: false }]); tkSet({ step: '' }); };
  const drop = () => { const { id, ...doc } = { id: c.id, ...Store.data.tasks.get(c.id) }; Store.remove('tasks', id); close(); toast('Deleted', () => { Store.put('tasks', id, doc); set({ toast: null }); }); };
  const pickable = allSubs().list.filter((x) => x.id === c.sub || (!x.off && inTerm(x.term)));
  return html`<dialog class="roomy" ref=${ref} aria-label="Task" onClose=${() => tkSet({ open: null, step: '', spread: null })} onClick=${(e) => { if (e.target === ref.current) close(); }}><div class="stack task">
    ${own ? html`<label class="stack slim"><small>Task</small><${Auto} id="task-name" autocomplete="off" value=${c.n} check=${(v) => v.trim() || undefined} save=${(n) => keepCard(c, { n })}/></label>` : html`<div><h2>${c.n}</h2><small>${[c.name, c.due ? `due ${L.say(c.due, { weekday: 'long', month: 'long', day: 'numeric' })}` : 'no due date'].filter(Boolean).join(', ')}</small></div>`}
    <div class="between"><span><b><${Spent} id=${c.id}/></b> <small class="unit">spent</small><${Usual} c=${c}/></span><button class=${onCard(c)?.on ? 'line' : 'main'} style="width:auto;min-height:46px" onClick=${() => startCard(c)}><${Icon} n=${onCard(c)?.on ? 'pause' : 'play'} s="18"/>${onCard(c)?.on ? 'Pause' : 'Start'}</button></div>
    <div><b>Subtasks</b>${steps.map((s) => html`<div class=${'todo' + (s.done ? ' done' : '')} key=${s.i}><button class="tick" role="checkbox" aria-checked=${!!s.done} aria-label=${s.n} onClick=${() => tickSub(c, s)}><i><${Icon} n="check" s="16"/></i></button><div class="item"><span>${s.n}${spentOn(c.id, s.i) > 0 && html`<small><${Spent} id=${c.id} step=${s.i}/></small>`}${!s.done && html`<${Usual} c=${c} s=${s}/>`}</span></div>${!s.done && Link.on() && html`<button class="help" aria-label=${'Add to calendar: ' + s.n} title="Add to calendar" onClick=${() => { close(); blockSoon(c, s); }}><${Icon} n="cal" s="16"/></button>`}${!s.done && html`<${StartCard} c=${c} step=${s.i} name=${s.n}/>`}<button class="help" aria-label=${'Remove ' + s.n} title="Remove" onClick=${() => { change((l) => l.filter((y) => y.i !== s.i)); dropStepPlans(c, s.i); }}><${Icon} n="x" s="16"/></button></div>`)}
      <form class="add" onSubmit=${add}><input id="new-step" aria-label="New subtask" placeholder="Find three sources" autocomplete="off" value=${TK.step} onInput=${(e) => tkSet({ step: e.target.value })}/><button class="line" aria-label="Add subtask"><${Icon} n="plus"/></button></form></div>
    <label class="stack slim"><small>Where I left off</small><${Auto} id="task-left" autocomplete="off" maxlength="200" placeholder="Page 42, question 3 next" value=${leftOff({ task: c.id })} check=${(v) => v.trim() || null} save=${(n) => saveLeft({ task: c.id }, n)}/></label>
    <${SpreadBox} c=${c}/>${Link.on() && !c.done && html`<button class="line full" id="to-calendar" onClick=${() => { close(); blockSoon(c); }}><${Icon} n="cal" s="18"/>Add to calendar</button>`}
    <div><b>Priority</b><div style="margin-top:8px"><${Pick} label="Priority" part="board" opts=${Object.keys(PRI)} value=${pri} onPick=${(v) => keepCard(c, { pr: PRI[v] || 0 })}/></div></div>
    <label class="between"><span>Status</span><select id="task-st" value=${c.col} onChange=${(e) => { moveCard(c, e.target.value); }}>${[...board(), ...(c.x && Link.view().statuses?.includes('Closed') ? [{ id: 'Closed', name: 'Closed' }] : [])].map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select></label>
    ${(own || !c.name) && html`<label class="between"><span>Subject</span><select id="task-sub" value=${c.sub || ''} onChange=${(e) => keepCard(c, { sub: e.target.value ? keepSub(e.target.value) : null })}><option value="">None</option>${pickable.map((x) => html`<option value=${x.id}>${subName(x.id)}</option>`)}</select></label>`}
    ${own && html`<label class="between"><span>Due</span><input id="task-due" class="date" type="date" value=${c.due || ''} onInput=${(e) => keepCard(c, { due: e.target.value || null, from: e.target.value || null })}/></label><label class="between"><span>Repeat</span><select id="task-rep" value=${c.rep || ''} onChange=${(e) => keepCard(c, { rep: e.target.value || null })}>${Object.keys(REP).map((k) => html`<option value=${k}>${REP[k]}</option>`)}</select></label>`}
    ${!own && /^https:\/\/(www\.|app\.)?notion\.(so|com)\//.test(c.x.url || '') && html`<a class="line" href=${c.x.url} target="_blank" rel="noopener noreferrer">Open in Notion</a>`}
    <button class="main" onClick=${close}>Done</button>${own && html`<button class="line full" onClick=${drop}>Delete</button>`}</div></dialog>`;
}
