// Grades and the curriculum, kept in step with your university sheet. Nothing from the sheet is in this file.
// The GPA Calculator tab is final. The CURRICULUM PLAN tab is a what-if. Neither one ever changes the other.
const POINTS = { A: 4, 'B+': 3.5, B: 3, 'C+': 2.5, C: 2, 'D+': 1.5, D: 1, F: 0 }, LETTERS = [['A', 92], ['B+', 85], ['B', 78], ['C+', 71], ['C', 64], ['D+', 57], ['D', 50], ['F', 0]];
const HONORS = { term: [['First Honors', 3.51, 4], ['Second Honors', 3.35, 3.5]], all: [['Summa Cum Laude', 3.8, 4], ['Magna Cum Laude', 3.6, 3.79], ['Cum Laude', 3.4, 3.59]] };
// What has to come first, from the school's curriculum page.
const BEFORE = { NST0102: ['NST0101'], PFT0102: ['PFT0101'], PFT0103: ['PFT0102'], PFT0104: ['PFT0103'], PSY1102: ['PSY1101'], PSY1201: ['PSY1101'], PSY1202: ['PSY1101'], PSY1208: ['PSY1101'], PSY1211: ['PSY1101'], PSY1302: ['PSY1101'], PSY1213: ['PSY1101'], PSY1203: ['PSY1102'], PSY1204: ['PSY1201'], PSY1312: ['PSY1201'], PSY1205: ['PSY1203'], PSY1206: ['PSY1204'], PSY1207: ['PSY1204'], BIO2212: ['BIO2202'], PSY1214: ['PSY1206', 'PSY1205'], PSY1303: ['PSY1206', 'PSY1207'], PSY1313: ['PSY1206'], PSY1311: ['PSY1208'], PSY1314: ['PSY1303', 'PSY1206', 'PSY1208'] };
const cellText = (v) => String(v ?? '').trim(), codeOf = (v) => cellText(v).toUpperCase().replace(/\s+/g, '');
// Finds each semester by its headings: CODE, COURSE, UNITS, GRADE in a row, the semester's name above it, its year further up.
function readTerms(tab) {
  if (!tab) return []; const { v, f, n: name } = tab, at = (r, c) => cellText(v[r]?.[c]), out = [], fx = (r, c) => f[r]?.[c] === '1';
  v.forEach((row, r) => row.forEach((_, c) => {
    if (!/^code$/i.test(at(r, c)) || !/^course/i.test(at(r, c + 1)) || !/^units?$/i.test(at(r, c + 2)) || !/^grade$/i.test(at(r, c + 3))) return;
    let y = null; for (let k = r - 1; k >= 0 && !y; k--) y = at(k, c).match(/(\d)(?:st|nd|rd|th)\s*year/i); const key = y && termKey(`Y${y[1]} ${at(r - 1, c)}`); if (!key) return;
    let end = r + 1; while (end < v.length && !/gpa|total/i.test(at(end, c))) end++;
    if (end === v.length) return;
    const blank = (k) => [0, 1, 2, 3, 4, 5].every((j) => !at(k, c + j) && !fx(k, c + j)); if (blank(end - 1)) end--; // the empty line above the totals
    const list = []; for (let k = r + 1; k < end; k++) list.push({ tab: name, r: k, c, term: key, code: codeOf(at(k, c)), rawCode: v[k][c] ?? '', n: at(k, c + 1), u: Number(v[k][c + 2]) || 0, g: at(k, c + 3).toUpperCase(), fx: { u: fx(k, c + 2), g: fx(k, c + 3), q: fx(k, c + 4), w: fx(k, c + 5) }, q: v[k][c + 4] ?? '', w: v[k][c + 5] ?? '', raw: [0, 1, 2, 3].map((j) => v[k][c + j] ?? ''), full: !!(at(k, c) || at(k, c + 1)) });
    out.push({ key, r: r - 1, c, title: v[r - 1][c], year: y.input.trim(), rows: list });
  }));
  return out.sort((a, b) => a.key < b.key ? -1 : 1);
}
const coursesIn = (blocks) => blocks.flatMap((b) => b.rows.filter((x) => x.full));
// Pass and blank have no grade point, so they stay out.
function gpaOf(list) { const l = list.filter((x) => x.g in POINTS && x.u > 0), u = l.reduce((n, x) => n + x.u, 0); return { u, all: list.reduce((n, x) => n + x.u, 0), gpa: u ? l.reduce((n, x) => n + x.u * POINTS[x.g], 0) / u : null }; }
const honorOf = (kind, g) => g === null ? null : HONORS[kind].find((h) => Math.round(g * 100) / 100 >= h[1])?.[0] || null;
// Each course that sits in the same semester as something it needs, or before it. One with a grade is already done.
function planOrder(blocks) {
  return coursesIn(blocks).filter((x) => !x.g).flatMap((x) => { const late = needsOf(blocks, x, x.term).filter((y) => !y.ok); return late.length ? [{ x, late }] : []; });
}
const passed = (x) => !!x.g && x.g !== 'F';
// What a course needs, and whether each one is done by the time a semester starts: passed already, or planned earlier.
function needsOf(blocks, x, key) {
  const all = coursesIn(blocks);
  return (BEFORE[x.code] || []).map((code) => { const same = all.filter((y) => y.code === code), y = same[0]; return { code, n: y?.n || '', term: y?.term || null, ok: same.some((z) => passed(z) || (!z.g && z.term < key)) }; });
}
const named = (y) => y.n ? `${y.n} (${y.code})` : y.code;
// Why a course can't go in a semester, or nothing if it can. x can be a course that isn't in the plan yet.
function whyNotThere(blocks, x, key) {
  const miss = needsOf(blocks, x, key).filter((y) => !y.ok), gone = miss.filter((y) => !y.term);
  if (gone.length) return `Add ${gone.map(named).join(' and ')} to your plan first.`;
  if (miss.length) return `Take ${miss.map(named).join(' and ')} first.`;
  const after = passed(x) ? [] : coursesIn(blocks).filter((y) => !y.g && y.code !== x.code && (BEFORE[y.code] || []).includes(x.code) && y.term <= key);
  return after.length ? `${after.map(named).join(' and ')} needs it earlier. Move ${after.length === 1 ? 'that' : 'those'} first.` : '';
}
const finishedTerm = (b) => b.rows.some((x) => x.full) && b.rows.every((x) => !x.full || x.g);
// Puts back exactly what a change replaced.
const undoOp = (op) => ({ w: op.w.map((x) => ({ r: x.r, c: x.c, v: x.was, was: x.v })), k: op.k.filter((k) => !op.w.some((x) => x.r === k.r && x.c === k.c)) });
// The grade calculator's blocks: FORMATIVES and SUMMATIVES side by side, highest scores in one row and yours below.
function readCalcs(tab) {
  if (!tab) return []; const { v, f, n: name } = tab, at = (r, c) => cellText(v[r]?.[c]), num = (r, c) => { const x = v[r]?.[c]; return x === '' || x === undefined || x === null || Number.isNaN(Number(x)) ? null : Number(x); }, out = [];
  v.forEach((row, r) => row.forEach((_, c) => {
    if (!/^formatives?$/i.test(at(r, c)) || r < 1) return; let e = c + 1; while (e < row.length && !/^formatives?$/i.test(at(r, e))) e++;
    const heads = []; for (let k = c; k < e; k++) heads.push([k, at(r + 1, k).toUpperCase()]);
    const pick = (re) => heads.filter(([, h]) => re.test(h)).map(([k, h]) => ({ h, c: k, max: num(r + 2, k), got: num(r + 3, k) })), w = heads.filter(([, h]) => /^(WGT|WEIGHT)$/.test(h)).map(([k]) => k), fa = pick(/^FA\s*\d/), sa = pick(/^SA\s*\d/);
    if (!fa.length || !sa.length || w.length < 2) return;
    out.push({ tab: name, title: at(r - 1, c), r: r - 1, c, fa, sa, wf: num(r + 2, w[0]), ws: num(r + 2, w[1]), cf: w[0], cs: w[1], fx: (row2, col) => f[row2]?.[col] === '1' });
  }));
  return out;
}
const letterOf = (n) => LETTERS.find((l) => n >= l[1])[0];
// Only what has a score counts, so an exam still to come isn't a zero.
function calcOf(b) {
  const part = (l) => { const d = l.filter((x) => x.got !== null && x.max > 0), top = d.reduce((n, x) => n + x.max, 0); return top ? d.reduce((n, x) => n + x.got, 0) / top * 100 : null; };
  const f = part(b.fa), s = part(b.sa), wf = b.wf || 0, ws = b.ws || 0, w = (f === null ? 0 : wf) + (s === null ? 0 : ws), left = b.sa.filter((x) => x.max > 0 && x.got === null);
  const now = w ? ((f ?? 0) * (f === null ? 0 : wf) + (s ?? 0) * (s === null ? 0 : ws)) / w : null, noExam = !b.sa.some((x) => x.max > 0), open = left.length || noExam;
  const more = b.fa.some((x) => x.max > 0 && x.got === null), out = { f, s, now, letter: now === null ? null : letterOf(now), left, done: !!w && !open && !more, need: [] };
  if (f !== null && open && ws) { // what's needed on the exams that are left, if the formatives stay where they are
    const top = noExam ? 100 : b.sa.reduce((n, x) => n + (x.max || 0), 0), had = b.sa.reduce((n, x) => n + (x.got || 0), 0), rest = noExam ? 100 : left.reduce((n, x) => n + x.max, 0);
    out.need = LETTERS.filter((l) => l[1] > 0).map(([l, min]) => { const x = (min - wf * f) / ws / 100 * top - had; return { l, x: Math.max(0, Math.ceil(x * 10 - 1e-6) / 10), of: rest, can: x <= rest + 1e-9, safe: x <= 0 }; });
  }
  return out;
}
// The cells to write for one row. Points and weight are written only where the sheet has typed numbers instead of its formula.
function rowCells(x, to) {
  const now = [x.raw[0], x.raw[1], x.raw[2], x.raw[3]], next = [to.code ?? now[0], to.n ?? now[1], to.u === undefined ? now[2] : to.u || '', to.g ?? now[3]], w = [];
  next.forEach((v, j) => { if (cellText(v) !== cellText(now[j])) w.push({ r: x.r, c: x.c + j, v, was: now[j] }); });
  const g = cellText(next[3]).toUpperCase(), p = g in POINTS ? POINTS[g] : '', u = Number(next[2]) || 0;
  if (g && p === '' && x.fx.q) return { bad: `Your sheet's formula in that row can't read ${g}, so type this one in the sheet.` };
  [['q', 4, p], ['w', 5, p === '' ? '' : p * u]].forEach(([k, j, v]) => { if (!x.fx[k] && cellText(v) !== cellText(x[k])) w.push({ r: x.r, c: x.c + j, v, was: x[k] }); });
  return { w };
}
const anchors = (x, b) => [{ r: x.r, c: x.c, v: x.raw[0] }, { r: x.r, c: x.c + 1, v: x.raw[1] }, { r: b.r, c: b.c, v: b.title }];
// One change to the sheet: a course edited, taken out, added, or moved to another semester.
function courseOp(blocks, x, to, key) {
  const home = blocks.find((b) => b.key === (x ? x.term : key)), goal = blocks.find((b) => b.key === key); if (!home || !goal) return { bad: "That semester isn't in your sheet." };
  if (x && key === x.term) { const r = rowCells(x, to); return r.bad ? r : { w: r.w, k: anchors(x, home) }; }
  const free = goal.rows.find((y) => !y.full && !y.g); if (!free) return { bad: 'That semester has no empty row left in your sheet. Add one there first.' };
  const put = rowCells(free, x ? { code: x.rawCode, n: x.n, u: x.u, g: x.g, ...to } : to); if (put.bad) return put;
  const w = [...put.w], k = anchors(free, goal);
  if (x) { w.push(...rowCells(x, { code: '', n: '', u: '', g: '' }).w); k.push(...anchors(x, home)); }
  return { w, k };
}
// Lays changes that haven't been sent yet over the last copy of the sheet.
function overlay(tabs, queue) {
  if (!queue.length) return tabs;
  return tabs.map((t) => { const mine = queue.filter((q) => q.tab === t.n); if (!mine.length) return t; const v = t.v.map((r) => [...r]); mine.forEach((q) => q.w.forEach((x) => { v[x.r][x.c] = x.v; })); return { ...t, v }; });
}
// The average you'd need in the courses left to end with a GPA. A course that already has a grade in either tab isn't left.
function neededFor(goal, final, plan) {
  const g = gpaOf(coursesIn(final)), key = (x) => x.code || x.n, done = new Set([...coursesIn(final), ...coursesIn(plan)].filter((x) => x.g).map(key)), left = new Map();
  [...coursesIn(plan), ...coursesIn(final)].forEach((x) => { if (!x.g && x.u > 0 && !done.has(key(x))) left.set(key(x), x.u); });
  const u = [...left.values()].reduce((a, b) => a + b, 0), points = (g.gpa || 0) * g.u; if (!u) return { u: 0, n: 0, gpa: g.gpa };
  return { u, n: left.size, gpa: g.gpa, need: (goal * (g.u + u) - points) / u, best: (points + 4 * u) / (g.u + u) };
}
// The lowest letter that reaches a point average.
const letterFor = (p) => LETTERS.map(([l]) => l).filter((l) => POINTS[l] >= p - 1e-9).pop();
if (typeof module !== 'undefined') module.exports = { neededFor, letterFor, readTerms, coursesIn, gpaOf, honorOf, planOrder, readCalcs, calcOf, letterOf, rowCells, courseOp, overlay, needsOf, whyNotThere, finishedTerm, undoOp };

// ---- Talking to the sheet, through the Google script
const GR = { mode: 'Final', open: null, busy: false, bad: '', note: '', url: '', at: 0, data: undefined, seen: {} };
const grSet = (p) => { Object.assign(GR, p); draw(); };
const sheetId = () => school().sheet || null, sheetKept = () => GR.data === undefined ? (GR.data = keep.get('sheet')) : GR.data;
const sheetNow = () => { const d = sheetKept(); return d && d.id === sheetId() ? d : null; };
const keepSheet = (d) => { GR.data = d; keep.set('sheet', d); };
function sheetView() {
  const d = sheetNow(), key = d && d.at + '|' + d.queue.map((q) => q.o).join(); if (!d) return null; if (GR.seen.key === key) return GR.seen.out;
  const tabs = overlay(d.tabs, d.queue), of = (re, not) => tabs.find((t) => re.test(t.n) && !(not && not.test(t.n))), out = { final: readTerms(of(/gpa/i)), plan: readTerms(of(/curriculum|plan/i)), calcs: readCalcs(of(/grade/i, /gpa/i)), tab: { plan: of(/curriculum|plan/i)?.n, final: of(/gpa/i)?.n } };
  GR.seen = { key, out }; return out;
}
const gradeTerms = () => { const v = sheetView(); return v ? [...new Set([...v.final, ...v.plan].filter((b) => b.rows.some((x) => x.full)).map((b) => b.key))] : []; };
const canSheet = () => Link.on() && Link.view().v >= 8;
async function syncSheet(force) {
  const id = sheetId(), d = sheetNow(); if (!id || !canSheet() || GR.busy) return; if (!force && d && !d.queue.length && Date.now() - d.at < 300000) return;
  if (!navigator.onLine) return grSet({ bad: "You're offline. Changes go to your sheet later." });
  Object.assign(GR, { busy: true, tried: Date.now() }); draw(); const sent = d?.queue || [];
  try {
    const out = await Link.ask({ go: 'sheet', id, ops: sent }), now = sheetNow(), lost = sent.filter((q) => out.results?.[q.o] && !out.results[q.o].ok), rest = (now?.queue || []).filter((q) => !sent.some((s) => s.o === q.o));
    if (sheetId() !== id) return;
    keepSheet({ id, at: Date.now(), name: out.name, tabs: out.tabs, queue: rest });
    GR.bad = lost.length ? `Not saved in your sheet: ${lost.map((q) => q.what).join(', ')}. ${out.results[lost[0].o].why}` : '';
  } catch (x) { GR.bad = /access the requested document/i.test(String(x)) ? "Your script's Google account can't open that sheet. Share the sheet with that account as an editor, then sync again." : /permission|authoriz|SpreadsheetApp/i.test(String(x)) ? "Google hasn't allowed your script to use Sheets yet. In the script, choose allow at the top, press Run, and tick every box Google shows. Then deploy a new version." : TROUBLE[x] || String(x); }
  finally { GR.busy = false; draw(); if (sheetNow()?.queue.length && !GR.bad) sheetSoon(); }
}
let sheetTimer; const sheetSoon = () => { clearTimeout(sheetTimer); sheetTimer = setTimeout(() => syncSheet(true), 1200); };
function writeSheet(tab, op, what) { // op from courseOp, or { w, k }
  if (op.bad) { toast(op.bad); return false; } if (!op.w.length) return true;
  const d = sheetNow(); keepSheet({ ...d, queue: [...d.queue, { o: uid(), tab, w: op.w, k: op.k, what }] }); GR.bad = ''; draw(); sheetSoon(); return true;
}
if (typeof window !== 'undefined') addEventListener('online', () => { if (Store.state === 'ready' && sheetNow()?.queue.length) syncSheet(true); });
function SheetSetting() {
  const id = sheetId(), save = (e) => { e.preventDefault(); const m = GR.url.match(/\/spreadsheets\/d\/([\w-]{20,})/); if (!m) return grSet({ note: 'Copy the whole link from the address bar of your sheet.' }); saveSchool({ sheet: m[1] }); grSet({ url: '', note: '', bad: '' }); setTimeout(() => syncSheet(true), 50); };
  return html`<div class="stack" id="sheet-set"><div><b>Grades sheet</b><small>${id ? `Connected${sheetNow() ? ' to ' + sheetNow().name : ''}. Changes go both ways.` : 'Your university planner in Google Sheets. Changes go both ways.'}</small></div>
    ${canSheet() ? html`<form class="add" onSubmit=${save}><input id="sheet-url" aria-label="Link to your grades sheet" placeholder=${id ? 'Paste another link' : 'Paste its link'} autocomplete="off" value=${GR.url} onInput=${(e) => grSet({ url: e.target.value, note: '' })}/><button class="line">Connect</button></form>${GR.note && html`<p role="alert">${GR.note}</p>`}<small>Before its first change, Orbit saves a copy of the sheet in your “Orbit backups” folder. It only fills in cells you type in, never formulas.</small>${id && html`<button class="link" onClick=${() => { saveSchool({ sheet: null }); keepSheet(null); }}>Disconnect the sheet</button>`}` : html`<small>${Link.on() ? 'Update your Google script in the Calendar tab’s settings first.' : 'Set up your Google script in the Calendar tab’s settings first.'}</small>`}</div>`;
}

// ---- The Grades view
const two2 = (n) => (Math.round(n * 100) / 100).toFixed(2), gradesOpen = (x) => grSet({ open: { tab: x.tab, r: x.r, c: x.c } });
const Ranges = ({ kind, g }) => { const h = honorOf(kind, g); return html`<div class="ranges">${HONORS[kind].map(([n, a, b]) => html`<span key=${n} class=${n === h ? 'on' : ''}>${n}<small>${two2(a)} to ${two2(b)}</small></span>`)}</div>`; };
const CourseRow = ({ x }) => html`<button class="item course" onClick=${() => gradesOpen(x)}><span>${x.n || x.code}<small>${[x.n && x.code, x.u && some(x.u, 'unit')].filter(Boolean).join(', ')}</small></span><b>${x.g || '–'}</b></button>`;
const GradeViews = () => html`<div class="gradeviews"><${Pick} icons label="Which grades" clear=${false} opts=${['Final', 'What if', 'Calculator']} value=${GR.mode} onPick=${(mode) => { grSet({ mode }); toTop(); }}/></div>`;
function GoalCard({ v }) {
  const goal = school().goal, x = L.has(goal) && neededFor(goal, v.final, v.plan), check = (t) => { if (!t.trim()) return null; const n = L.number(t); return n > 0 && n <= 4 ? n : undefined; };
  const say = !x ? 'Type the GPA you want to end with.' : !x.u ? 'No courses are left without a grade.' : x.need > 4 ? `That's out of reach with the ${x.u} units left. The highest you can end with is ${two2(x.best)}.` : x.need <= 1 ? `Passing the ${some(x.n, 'course')} left is enough.` : `You need an average of ${two2(x.need)} in the ${some(x.n, 'course')} left, ${x.u} units. That's about ${/^[AF]/.test(letterFor(x.need)) ? 'an' : 'a'} ${letterFor(x.need)} in each.`;
  return html`<div id="gpa-goal"><label class="between"><b>GPA I want</b><${Auto} id="goal-gpa" class="short" inputmode="decimal" placeholder="3.50" autocomplete="off" value=${L.has(goal) ? two2(goal) : null} check=${check} save=${(n) => saveSchool({ goal: n })}/></label><p role="status">${say}</p></div>`;
}
function Grades() {
  const id = sheetId(), v = sheetView(), what = GR.mode === 'What if', sums = GR.mode === 'Calculator', now = term(), key = now === 'All' ? null : termKey(now);
  useEffect(() => { if (Date.now() - (GR.tried || 0) > 60000) syncSheet(); }, [id, GR.mode]);
  const head = (body) => html`<header class="study"><${StudyViews} all=${what}><${Arrange} tab="study"/><//></header>${body}`;
  if (!id || !canSheet()) return head(html`<div class="cols one"><section><${SheetSetting}/></section></div>`);
  const d = sheetNow(), status = html`<div class="between"><small role="status">${GR.busy ? 'Syncing with your sheet…' : d?.queue.length ? 'Waiting to sync' : d ? `Synced ${L.clock(d.at)}` : 'Not synced yet'}</small><button class="line" disabled=${GR.busy} onClick=${() => syncSheet(true)}>Sync now</button></div>${GR.bad && html`<p role="alert">${GR.bad}</p>`}`;
  if (!v) return head(html`<div class="cols one"><section>${status}</section></div>`);
  if (sums) return head(html`<${Calculators} v=${v} status=${status}/>`);
  const blocks = what ? v.plan : v.final;
  if (!blocks.length) return head(html`<div class="cols one"><section>${status}<p role="alert">Orbit can't recognize the ${what ? 'CURRICULUM PLAN' : 'GPA Calculator'} tab, so it won't change anything there. It looks for the headings CODE, COURSE, UNITS and GRADE under each semester's name.</p></section></div>`);
  if (what) return head(html`<${WhatIf} v=${v} status=${status}/>`);
  const all = gpaOf(coursesIn(blocks)), shown = blocks.filter((b) => (!key || b.key === key) && (key || b.rows.some((x) => x.full))), one = key && shown[0] && gpaOf(coursesIn(shown));
  return head(html`<div class="cols"><section><${GradeViews}/>
      <div class="card gpa"><small>Current GPA</small><strong>${all.gpa === null ? '–' : two2(all.gpa)}</strong><small>${all.u} graded of ${all.all} units</small></div><${GoalCard} v=${v}/>
      <div><b>Latin honors</b><${Ranges} kind="all" g=${all.gpa}/></div>
      ${one && html`<div><b>Dean's list, ${now}</b><small>${one.gpa === null ? 'No grades in this semester yet.' : `GPA ${two2(one.gpa)} from ${one.u} units`}</small><${Ranges} kind="term" g=${one.gpa}/></div>`}${status}</section>
    <section>${shown.map((b) => { const g = gpaOf(coursesIn([b])); return html`<div key=${b.key} data-term=${b.key}><div class="between tight"><b>${termName(b.key)}</b><small>${g.all} units${g.gpa === null ? '' : `, GPA ${two2(g.gpa)}`}</small></div>${b.rows.filter((x) => x.full).map((x) => html`<${CourseRow} key=${x.r} x=${x}/>`)}${!g.all && html`<p>No courses here yet.</p>`}<button class="link" onClick=${() => grSet({ open: { add: true, tab: v.tab.final, r: -1, c: b.key } })}>Add a course</button></div>`; })}${!shown.length && html`<p>This semester isn't in your sheet.</p>`}</section></div>`);
}

// ---- What if, laid out like the CURRICULUM PLAN tab. Drag a row to another semester: on a touch screen, hold it first.
let planNow = [];
function moveCourse(x, key) {
  const why = whyNotThere(planNow, x, key); if (why) return toast(why);
  const op = courseOp(planNow, x, {}, key); if (op.bad) return toast(op.bad);
  if (writeSheet(x.tab, op, x.code || x.n)) toast(`${x.n || x.code} moved to ${termName(key)}`, () => { writeSheet(x.tab, undoOp(op), x.code || x.n); set({ toast: null }); });
}
const planDrag = { over: '.plan [data-term]', at: 'term', wide: '.plan', home: (x) => x.term, why: (x, to) => whyNotThere(planNow, x, to), drop: moveCourse };
// The four subjects of the board exam. Marking or unmarking one in Orbit is kept with your account.
const BOARD = ['PSY1201', 'PSY1206', 'PSY1207', 'PSY1208'], isBoard = (code) => school().board?.[code] ?? BOARD.includes(code);
const pointText = (n) => Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
function PlanRow({ x, blocks }) {
  const p = POINTS[x.g], needs = needsOf(blocks, x, x.term), open = () => { if (!justDragged()) gradesOpen(x); };
  return html`<button class=${'planrow' + (DG.x && DG.x.r === x.r && DG.x.c === x.c ? ' held' : '')} data-code=${x.code} onPointerDown=${(e) => dgDown(e, x, planDrag)} onContextMenu=${(e) => DG.from && e.preventDefault()} onDragStart=${(e) => e.preventDefault()} onClick=${open}>
    <span class="code">${x.code}</span><span class="cname">${x.n}${isBoard(x.code) && html` <em class="boardtag">Board</em>`}</span><span>${x.u || ''}</span><b>${x.g}</b><span class="wide">${p === undefined ? '' : p}</span><span class="wide">${p === undefined ? '' : pointText(p * x.u)}</span>${needs.length > 0 && html`<span class="needs2"><${Icon} n="link" s="13"/><span>${needs.map((y, i) => html`<span class=${y.ok || x.g ? '' : 'warnline'}>${i ? 'and' : 'Needs'} ${named(y)}${y.ok || x.g ? html`\u00a0<${Icon} n="check" s="12"/>` : y.term ? ' first' : ', not in your plan'}</span>`)}</span></span>`}</button>`;
}
function PlanTerm({ b, blocks, tab }) {
  const l = b.rows.filter((x) => x.full), g = gpaOf(l), why = DG.x && b.key !== DG.x.term && whyNotThere(blocks, DG.x, b.key), cls = !DG.x || b.key === DG.x.term ? '' : why ? ' no' : DG.over === b.key ? ' over' : ' yes';
  return html`<div class=${'planterm' + cls} data-term=${b.key}><h3>${cellText(b.title)}</h3><div class="planrow planhead" aria-hidden="true"><span class="code">Code</span><span class="cname">Course</span><span>Units</span><b>Grade</b><span class="wide">Quality point</span><span class="wide">Weight</span></div>
    ${l.map((x) => html`<${PlanRow} key=${x.r} x=${x} blocks=${blocks}/>`)}${!l.length && html`<p class="none">No courses yet.</p>`}
    <div class="plansum"><span>Semestral GPA<b>${g.gpa === null ? '–' : two2(g.gpa)}</b></span><span>Total units<b>${g.all}</b></span><span>Total weight<b>${pointText((g.gpa || 0) * g.u)}</b></span></div><button class="link" onClick=${() => grSet({ open: { add: true, tab, r: -1, c: b.key } })}>Add a course</button></div>`;
}
function WhatIf({ v, status }) {
  const blocks = planNow = v.plan, all = gpaOf(coursesIn(blocks)), done = blocks.filter(finishedTerm), wrong = planOrder(blocks).length, show = GR.all ? blocks : blocks.filter((b) => !finishedTerm(b)), years = [...new Set(show.map((b) => b.key[0]))].filter((y) => GR.all || blocks.some((b) => b.key[0] === y && !finishedTerm(b) && (b.rows.some((x) => x.full) || !blocks.some((z) => z.key[0] === y && finishedTerm(z)))));
  useEffect(() => dgClear, []);
  return html`<div class="boardpage whatif"><div class="whattop"><${GradeViews}/>
      <small>Your CURRICULUM PLAN tab. Your final grades don't change. ${matchMedia('(pointer: coarse)').matches ? 'Hold a course, then drag it to another semester.' : 'Drag a course to another semester.'} Tap it to change it.</small>
      <div class="plansum big"><span>Current GPA<b>${all.gpa === null ? '–' : two2(all.gpa)}</b></span><span>Overall units<b>${all.all}</b></span><span>Overall weight<b>${pointText((all.gpa || 0) * all.u)}</b></span></div>
      <div><b>Latin honors</b><${Ranges} kind="all" g=${all.gpa}/></div>${status}
      ${wrong > 0 && html`<div class="tip"><p>${some(wrong, 'course')} ${wrong === 1 ? 'sits' : 'sit'} before something ${wrong === 1 ? 'it needs' : 'they need'}, marked below.</p></div>`}
      ${done.length > 0 && html`<button class="line full" id="show-done" aria-expanded=${!!GR.all} onClick=${() => { grSet({ all: !GR.all }); requestAnimationFrame(() => document.querySelector('.plan')?.scrollTo({ left: 0, behavior: 'instant' })); }}><${Icon} n=${GR.all ? 'eyeoff' : 'eye'} s="18"/>${GR.all ? 'Hide finished semesters' : `Show finished, ${some(done.length, 'semester')}`}</button>`}</div>
    <div class=${'plan' + (DG.x ? ' moving' : '')}>${years.map((y) => html`<section key=${y} aria-label=${'Year ' + y}><h2>${blocks.find((b) => b.key[0] === y).year}</h2>${show.filter((b) => b.key[0] === y).map((b) => html`<${PlanTerm} key=${b.key} b=${b} blocks=${blocks} tab=${v.tab.plan}/>`)}</section>`)}${!years.length && html`<p>Every semester in your plan has its grades.</p>`}</div>
    ${DG.x && html`<div id="ghost" role="status"><b>${DG.x.n || DG.x.code}</b>${DG.why ? html`<small class="warnline">${DG.why}</small>` : DG.over && DG.over !== DG.x.term ? html`<small>${termName(DG.over)}</small>` : ''}</div>`}</div>`;
}
const calcTitle = (x) => (school().calc || {})[x.code + '|' + x.term];
const plain = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function calcFor(x, calcs) {
  const t = calcTitle(x), ties = school().tie || {}, mine = (b) => { const s = ties[b.title] && subOf(ties[b.title]); return s && s.code && codeOf(s.code) === x.code; };
  return (t && calcs.find((b) => b.title === t)) || calcs.find(mine) || calcs.find((b) => b.title && !ties[b.title] && (plain(b.title) === plain(x.n) || plain(b.title) === plain(x.code))) || null;
}
// The subject a calculator belongs to: the one you picked, or the one with the same name or code.
// Keeps { sub } for your subjects, or { course } when only the grades sheet knows it.
function calcOwner(b, courses) {
  const pick = (school().tie || {})[b.title], all = subjects(), near = (l) => l.find((x) => inTerm(x.term)) || l[0]; if (pick === '-') return null;
  if (pick && subOf(pick)) return { sub: subOf(pick), picked: true };
  const course = courses.find((x) => calcFor(x, [b])), same = near(all.filter((x) => plain(x.n) === plain(b.title) || (x.code && plain(x.code) === plain(b.title)))) || (course && near(all.filter((x) => x.code && codeOf(x.code) === course.code)));
  return same ? { sub: same } : course ? { course } : null;
}
const ownerTerm = (o) => o.sub ? o.sub.term : termName(o.course.term);
const tieCalc = (title, id) => saveSchool({ tie: { ...school().tie, [title]: id } });
const emptyCalc = (b) => /^(subject|course)?\s*(name)?$/i.test(b.title);
// Saves one cell of a block, as long as the block is still where it was.
const calcCell = (b) => (row, col, was, v, what) => writeSheet(b.tab, { w: [{ r: row, c: col, v: v === null ? '' : v, was: was === null ? '' : was }], k: [{ r: b.r, c: b.c, v: b.title }] }, what);
const calcNum = (max) => (t) => { if (!t.trim()) return null; const n = L.number(t); return n >= 0 && n <= max ? n : undefined; };
function Need({ r }) {
  if (!r.need.length) return null; const useful = r.need.filter((y) => y.can && !y.safe), sure = r.need.find((y) => y.safe), on = r.left.length ? listed(r.left.map((y) => y.h)) : 'the exams';
  return html`<div><b>What you need on ${on}</b><small>If the rest stays where it is.</small><div class="needs">${useful.map((y) => html`<div class="between" key=${y.l}><span>${y.l}</span><b>${y.x} of ${y.of}</b></div>`)}</div>${sure && html`<small>${sure.l} is already covered.</small>`}${!useful.length && !sure && html`<small>Fill in the scores you have to see this.</small>`}</div>`;
}
// Every subject in the Grade Calculator tab, each laid out like its block there.
// Which subject a calculator is for, and the list to pick it from.
// Emptying a block: the name and what you typed, never a formula. The weights stay, so the block is ready for another subject.
function clearCalc(b) {
  const w = [{ r: b.r, c: b.c, v: 'SUBJECT NAME', was: b.title }];
  [...b.fa, ...b.sa].forEach((y) => [[b.r + 3, y.max], [b.r + 4, y.got]].forEach(([r, was]) => { if (was !== null && !b.fx(r, y.c)) w.push({ r, c: y.c, v: '', was }); }));
  return { w, k: [{ r: b.r + 1, c: b.c, v: 'FORMATIVES' }] };
}
function dropCalc(b) {
  const op = clearCalc(b), ties = school().tie || {}, calc = school().calc || {}, mine = Object.keys(calc).filter((k) => calc[k] === b.title); if (!writeSheet(b.tab, op, 'the deleted calculator')) return;
  const link = (tie, title) => saveSchool({ ...(b.title in ties ? { tie: { ...school().tie, [b.title]: tie } } : {}), ...(mine.length ? { calc: { ...school().calc, ...Object.fromEntries(mine.map((k) => [k, title])) } } : {}) });
  link(null, null); toast('Calculator deleted', () => { writeSheet(b.tab, undoOp(op), 'the calculator'); link(ties[b.title], b.title); set({ toast: null }); });
}
function CalcOf({ b, owner }) {
  const [open, setOpen] = useState(false), list = subjects().filter((x) => !x.off || x.id === owner?.sub?.id), now = list.filter((x) => inTerm(x.term)), rest = list.filter((x) => !inTerm(x.term));
  const opt = (x) => html`<option value=${x.id}>${[x.n, x.code, x.term].filter(Boolean).join(', ')}</option>`, use = (v) => { if (v) tieCalc(b.title, v); setOpen(false); };
  const s = owner?.sub, c = owner?.course, name = s ? s.n : c?.n || c?.code, more = [s ? s.code : c?.code, owner && ownerTerm(owner)].filter(Boolean).join(', ');
  if (owner && !open) return html`<div class="calcof">${s && html`<${Tone} id=${s.id}/>`}<h3>${name} <small>${more}</small></h3>${list.length > 0 && html`<button class="help" aria-label=${`Change the subject of ${b.title}`} title="Change the subject" onClick=${() => setOpen(true)}><${Icon} n="pencil" s="14"/></button>`}</div>`;
  if (!list.length) return html`<div class="calcof"><h3>${b.title}</h3></div>`;
  return html`<div class="calcof"><h3>${owner ? name : b.title}</h3><select aria-label=${`Subject for ${b.title}`} value=${s?.id || ''} onChange=${(e) => use(e.target.value)}><option value="">Which subject is this?</option>${now.length > 0 && rest.length > 0 ? html`<optgroup label=${term()}>${now.map(opt)}</optgroup><optgroup label="Other semesters">${rest.map(opt)}</optgroup>` : list.map(opt)}${owner && html`<option value="-">None of these</option>`}</select>${owner && html`<button class="line" onClick=${() => setOpen(false)}>Cancel</button>`}</div>`;
}
function CalcBlock({ b, owner }) {
  const [sure, setSure] = useState(false), r = calcOf(b), cell = calcCell(b), pass = r.now !== null && r.now > 50, sum = (l, k) => l.reduce((n, x) => n + (x[k] || 0), 0);
  const one = (y) => html`<div class="fa" key=${y.h}><small>${y.h}</small><${Auto} aria-label=${`${b.title}, ${y.h}, highest score`} inputmode="decimal" autocomplete="off" value=${y.max} check=${calcNum(1000)} save=${(v) => cell(b.r + 3, y.c, y.max, v, y.h)}/><${Auto} aria-label=${`${b.title}, ${y.h}, your score`} inputmode="decimal" autocomplete="off" value=${y.got} check=${calcNum(1000)} save=${(v) => cell(b.r + 4, y.c, y.got, v, y.h)}/></div>`;
  const part = (name, list, w, col, avg) => { const last = list.reduce((n, y, i) => y.max !== null || y.got !== null ? i : n, -1), sets = []; for (let i = 0; i < list.length; i += 4) sets.push(list.slice(i, i + 4));
    return html`<div class="calcside"><h3>${name}</h3><div class="falist">${sets.map((l, i) => html`<div class=${'faset' + (i && last + 1 < i * 4 ? ' spare' : '')} key=${i}><div class="fa names" aria-hidden="true"><small></small><span>Out of</span><span>Score</span></div>${l.map(one)}</div>`)}</div>
      <div class="plansum"><span>Total<b>${sum(list, 'got')} of ${sum(list, 'max')}</b></span><span>Average<b>${avg === null ? '–' : avg.toFixed(2)}</b></span><span>Weight<label class="pct"><${Auto} aria-label=${`${b.title}, ${name}, percent of the grade`} inputmode="numeric" autocomplete="off" value=${w === null ? null : Math.round(w * 1000) / 10} check=${calcNum(100)} save=${(v) => cell(b.r + 3, col, w, v === null ? null : v / 100, name + ' weight')}/>%</label></span></div></div>`; };
  return html`<section class="calcblock" data-calc=${b.title}><div class="calchead"><${CalcOf} key=${b.title} b=${b} owner=${owner}/><button class="help" aria-label=${`Delete the calculator for ${b.title}`} title="Delete" aria-expanded=${sure} onClick=${() => setSure(!sure)}><${Icon} n="bin" s="18"/></button></div>
    ${sure && html`<div class="tip"><p>Delete this calculator? Its name and scores are cleared in your sheet too. Your final grades stay.</p><div class="two"><button class="line" onClick=${() => { setSure(false); dropCalc(b); }}>Delete</button><button class="line" onClick=${() => setSure(false)}>Keep it</button></div></div>`}
    <div class="calcsides">${part('Formatives', b.fa, b.wf, b.cf, r.f)}${part('Summatives', b.sa, b.ws, b.cs, r.s)}</div>
    <div class="plansum fg"><span>${r.done || r.now === null ? 'Final grade' : 'Grade so far'}<b>${r.now === null ? '–' : r.now.toFixed(2)}</b></span><span>Quality point<b>${r.now === null ? '–' : POINTS[r.letter].toFixed(2)}</b></span><span>Letter grade<b>${r.letter || '–'}</b></span><span>Remarks<b>${r.now === null ? '–' : pass ? 'Passed' : 'Failed'}</b></span></div>
    ${r.f !== null && r.need.length > 0 && html`<details><summary>What you need</summary><${Need} r=${r}/></details>`}</section>`;
}
// Red to green, the line under each grade.
const SCALE = ['#e06c6c', '#e8875f', '#efa556', '#f3c654', '#d9cc5c', '#a9c667', '#7dbb74', '#52ad7c'];
function Calculators({ v, status }) {
  const list = v.calcs.filter((b) => !emptyCalc(b)), free = v.calcs.find(emptyCalc), courses = coursesIn(v.final), now = term(), all = now === 'All';
  const owned = list.map((b) => [b, calcOwner(b, courses)]), here = owned.filter(([, o]) => o && inTerm(ownerTerm(o))), loose = owned.filter(([, o]) => !o), away = owned.length - here.length - loose.length;
  // Every subject of the semester with its button. Without subjects of your own, the courses in your sheet.
  const mine = subjects().filter((x) => !x.off && inTerm(x.term)).sort((a, b) => termSort(a.term || '', b.term || '')), subs = mine.length ? mine.map((x) => ({ id: x.id, n: x.n, code: x.code, term: x.term })) : courses.filter((x) => inTerm(termName(x.term))).map((x) => ({ n: x.n || x.code, code: x.code, term: termName(x.term) }));
  const calcOfSub = (x) => owned.find(([, o]) => o && (x.id ? o.sub?.id === x.id : o.course && o.course.code === x.code && termName(o.course.term) === x.term))?.[0];
  const show = (title) => setTimeout(() => { const el = [...document.querySelectorAll('[data-calc]')].find((y) => y.dataset.calc === title); el?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
  const create = (x) => { // two subjects with the same name get their own titles in the sheet
    const used = (n) => v.calcs.some((b) => plain(b.title) === plain(n)), title = [x.n, `${x.n} (${x.code || x.term})`, `${x.n} (${[x.code, x.term].filter(Boolean).join(', ')})`].find((n) => !used(n)); if (!title) return toast('Your sheet already has one with that name');
    if (!writeSheet(free.tab, { w: [{ r: free.r, c: free.c, v: title, was: free.title }], k: [{ r: free.r + 1, c: free.c, v: 'FORMATIVES' }] }, 'the calculator name')) return; if (x.id) tieCalc(title, x.id); show(title);
  };
  const block = ([b, o]) => html`<${CalcBlock} key=${b.r + '-' + b.c + b.title} b=${b} owner=${o}/>`;
  return html`<div class="boardpage calcpage"><div class="whattop"><${GradeViews}/>
      <small>Your Grade Calculator tab. Type your scores and Orbit works out the grade. Your final grades don't change.</small>${status}
      <div class="scale" role="table" aria-label="Lowest score for each grade">${[...LETTERS].reverse().map(([l, min], n) => html`<span role="row" key=${l} style=${`--g:${SCALE[n]}`}><b>${l}</b><small>${min} up</small><small>${POINTS[l]}</small></span>`)}</div></div>
    ${v.calcs.length ? '' : html`<p role="alert">Orbit can't recognize the Grade Calculator tab, so it won't change anything there. It looks for the headings FORMATIVES and SUMMATIVES under each subject's name.</p>`}
    ${subs.length > 0 && v.calcs.length > 0 && html`<div class="calcsubs"><b>Your subjects</b>${!free && html`<small>There's no empty block left in your sheet. Delete a calculator you don't need, or copy an empty block in your sheet and sync.</small>`}<div>${subs.map((x) => { const b = calcOfSub(x); return html`<div class="todo" key=${x.id || x.code + x.term}>${x.id && html`<${Tone} id=${x.id}/>`}<span>${x.n}<small>${[x.code, all && x.term].filter(Boolean).join(', ')}</small></span>${b ? html`<button class="line" aria-label=${`Open the calculator for ${x.n}`} onClick=${() => show(b.title)}>Open</button>` : html`<button class="line" disabled=${!free} aria-label=${`Create a calculator for ${x.n}`} onClick=${() => create(x)}>Create calculator</button>`}</div>`; })}</div></div>`}
    ${here.map(block)}${!here.length && v.calcs.length > 0 && html`<p>${all ? 'No calculators for your subjects yet.' : `No calculators for ${now} yet.`}</p>`}
    ${loose.length > 0 && html`<div><b>Not linked to a subject yet</b><small>These show in every semester until you pick one.</small></div>${loose.map(block)}`}
    ${away > 0 && html`<small>${some(away, 'calculator')} in other semesters. Choose All at the top to see ${away === 1 ? 'it' : 'them'}.</small>`}</div>`;
}
function Calculator({ x, calcs }) {
  const b = calcFor(x, calcs), use = (t) => saveSchool({ calc: { ...school().calc, [x.code + '|' + x.term]: t } });
  if (!b) {
    const free = calcs.find(emptyCalc), named = calcs.filter((y) => !emptyCalc(y));
    return html`<div class="stack"><div><b>Grade calculator</b><small>Which block in your Grade Calculator tab is this course?</small></div>${named.length > 0 && html`<select id="calc-pick" aria-label="Block in your sheet" value="" onChange=${(e) => use(e.target.value)}><option value="">Choose one</option>${named.map((y) => html`<option value=${y.title}>${y.title}</option>`)}</select>`}
      ${free ? html`<button type="button" class="line full" onClick=${() => { if (writeSheet(free.tab, { w: [{ r: free.r, c: free.c, v: x.n, was: free.title }], k: [{ r: free.r + 1, c: free.c, v: 'FORMATIVES' }] }, 'the calculator name')) use(x.n); }}>Use an empty block</button>` : html`<small>There's no empty block left. Copy one in your sheet, then sync.</small>`}</div>`;
  }
  const r = calcOf(b), cell = calcCell(b), num = calcNum;
  const score = (y) => html`<div class="score" key=${y.h}><span>${y.h}</span><${Auto} aria-label=${`${y.h}, your score`} inputmode="decimal" autocomplete="off" placeholder="–" value=${y.got} check=${num(1000)} save=${(v) => cell(b.r + 4, y.c, y.got, v, y.h)}/><small>of</small><${Auto} aria-label=${`${y.h}, highest score`} inputmode="decimal" autocomplete="off" placeholder="–" value=${y.max} check=${num(1000)} save=${(v) => cell(b.r + 3, y.c, y.max, v, y.h)}/></div>`;
  const part = (name, list, w, col, avg) => { const last = list.reduce((n, y, i) => y.max !== null || y.got !== null ? i : n, -1), show = list.slice(0, Math.max(last + 2, 1)); return html`<div class="calcpart"><div class="between"><b>${name}</b><label class="kg"><${Auto} aria-label=${`${name}, percent of the grade`} inputmode="numeric" autocomplete="off" value=${w === null ? null : Math.round(w * 1000) / 10} check=${num(100)} save=${(v) => cell(b.r + 3, col, w, v === null ? null : v / 100, name + ' weight')}/> %</label></div>${show.map(score)}${avg !== null && html`<small>Average ${avg.toFixed(1)}</small>`}</div>`; };
  return html`<div class="stack calc"><div class="between"><b>Grade calculator</b><small>${b.title}</small></div>${part('Formatives', b.fa, b.wf, b.cf, r.f)}${part('Summatives', b.sa, b.ws, b.cs, r.s)}
    ${r.now !== null && html`<div class="card"><small>${r.done ? 'Calculated' : 'So far, from what has a score'}</small><strong>${r.now.toFixed(2)}, ${r.letter}</strong>${r.letter !== x.g && r.done && html`<small>This is only calculated. The grade above is the one you set.</small>`}</div>`}
    <${Need} r=${r}/>
    ${calcTitle(x) && html`<button type="button" class="link" onClick=${() => use(null)}>Use a different block</button>`}</div>`;
}
function CourseDialog() {
  const ref = useRef(), v = sheetView(), o = GR.open, plan = v && o.tab === v.tab.plan, blocks = v ? plan ? v.plan : v.final : [], x = o.add ? null : coursesIn(blocks).find((y) => y.r === o.r && y.c === o.c), close = () => ref.current.close();
  const [f, setF] = useState(() => x ? { code: x.code, n: x.n, u: String(x.u || ''), g: x.g, t: x.term, b: isBoard(x.code) } : { code: '', n: '', u: '3', g: '', t: o.c, b: null }), [bad, setBad] = useState(''), on = (p) => { setBad(''); setF({ ...f, ...p }); };
  useEffect(() => { ref.current?.showModal(); if (!v || (!o.add && !x)) grSet({ open: null }); }, []);
  if (!v || (!o.add && !x)) return null;
  const save = (e) => { e.preventDefault(); const u = L.number(f.u); if (!f.code.trim() && !f.n.trim()) return setBad('Give it a code or a name.'); if (!(u >= 0 && u <= 12)) return setBad('Units should be a number, like 3.'); const to = { code: codeOf(f.code), n: f.n.trim(), u, g: f.g }, stop = plan && (!x || f.t !== x.term) && whyNotThere(blocks, { ...to, g: to.g }, f.t), op = stop ? { bad: stop } : courseOp(blocks, x, to, f.t); if (op.bad) return setBad(op.bad); writeSheet(o.tab, op, f.code || f.n); if (plan && to.code && f.b !== null && f.b !== isBoard(to.code)) saveSchool({ board: { ...school().board, [to.code]: f.b } }); close(); };
  const drop = () => { const b = blocks.find((y) => y.key === x.term), r = rowCells(x, { code: '', n: '', u: '', g: '' }); writeSheet(o.tab, { w: r.w, k: anchors(x, b) }, x.code); close(); };
  return html`<dialog class="roomy" ref=${ref} aria-label="Course" onClose=${() => grSet({ open: null })}><form class="stack" onSubmit=${save}><div><h2>${x ? x.n || x.code : 'Add a course'}</h2><small>${plan ? 'In your what-if plan' : 'In your final grades'}</small></div>
    <div><b>Grade</b><div style="margin-top:8px"><${Pick} label="Grade" cols="5" opts=${[...Object.keys(POINTS), 'P']} value=${f.g} onPick=${(g) => on({ g: g || '' })}/></div></div>
    ${(plan || o.add) && html`<label class="between"><span>Semester</span><select id="course-term" value=${f.t} onChange=${(e) => on({ t: e.target.value })}>${blocks.map((b) => html`<option value=${b.key} disabled=${plan && b.key !== f.t && b.key !== x?.term && !!whyNotThere(blocks, { code: codeOf(f.code), g: f.g }, b.key)}>${termName(b.key)}</option>`)}</select></label>`}
    <div class="two"><label class="stack slim"><small>Code</small><input id="course-code" autocomplete="off" value=${f.code} onInput=${(e) => on({ code: e.target.value })}/></label><label class="stack slim"><small>Units</small><input id="course-units" inputmode="numeric" autocomplete="off" value=${f.u} onInput=${(e) => on({ u: e.target.value })}/></label></div>
    <label class="stack slim"><small>Course</small><input id="course-name" autocomplete="off" value=${f.n} onInput=${(e) => on({ n: e.target.value })}/></label>${plan && codeOf(f.code) && html`<label class="check1"><input id="course-board" type="checkbox" checked=${f.b ?? isBoard(codeOf(f.code))} onChange=${(e) => on({ b: e.target.checked })}/><span>Board subject</span></label>`}${plan && needsOf(blocks, { code: codeOf(f.code) }, f.t).length > 0 && html`<small>Needs ${listed(needsOf(blocks, { code: codeOf(f.code) }, f.t).map(named))} first. Semesters that come too early can't be picked.</small>`}${bad && html`<p role="alert">${bad}</p>`}
    <button class="main">Save</button><div class=${x ? 'two' : 'stack'}>${x && html`<button type="button" class="line" onClick=${drop}>Take it out</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form>${x && !plan && html`<div class="calcbox"><${Calculator} x=${x} calcs=${v.calcs}/></div>`}</dialog>`;
}
