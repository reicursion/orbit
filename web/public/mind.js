// Mental health: session summaries typed or pasted by hand, next steps, and what to bring to a consultation.
// Splits a pasted session at its own headings: Date, Session summary, Looking ahead, Next steps.
function splitSession(text, today) {
  const HEAD = [['d', /^(?:session\s+)?date\b/i], ['sum', /^(?:session\s+)?summary\b/i], ['ahead', /^looking\s+ahead\b/i], ['steps', /^next\s+steps?(?:\s+for\s+you)?\b/i]], got = { d: [], sum: [], ahead: [], steps: [] }, seen = new Set(), top = [];
  let at = null;
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    const line = raw.trim(), bare = line.replace(/^[#>*_\s]+/, '');
    // A heading stands alone, or is followed by a colon or a dash. "Looking ahead, I think…" is a sentence.
    const hit = HEAD.map(([k, re]) => { const m = bare.match(re); if (!m) return null; const rest = bare.slice(m[0].length).replace(/^[*_]+/, ''); return /^\s*(?:\([^)]*\)\s*)?(?:$|[:–—-])/.test(rest) || (k === 'd' && !seen.has('d') && readDate(rest, today)) ? [k, rest.replace(/^\s*(?:\(.*\)\s*)?[:–—-]?[*_]*\s*/, '')] : null; }).find(Boolean);
    if (hit && !seen.has(hit[0])) { at = hit[0]; seen.add(at); if (hit[1].trim()) got[at].push(hit[1].trim()); } else if (at) got[at].push(line); else if (line) top.push(line);
  }
  const block = (l) => l.join('\n').replace(/\n{3,}/g, '\n\n').trim(), after = [];
  let d = readDate(got.d.join(' '), today);
  // Anything under the date that isn't the date belongs to the summary when that has no heading of its own.
  if (d && !seen.has('sum')) after.push(...got.d.filter((l) => l && !readDate(l, today)));
  if (!d) d = top.map((l) => readDate(l, today)).find(Boolean) || '';
  return { found: seen.size, d, sum: block(got.sum) || block(after), ahead: block(got.ahead), steps: readSteps(got.steps.join('\n')) };
}
function splitSteps(text) {
  const mark = /^(?:[-*•‣▪◦–]|\d{1,2}[.)]|\[[ xX]?\]|☐|☑)\s*/, lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const one = lines.length === 1 && lines[0].match(/(?:^|\s)\d[.)]\s+/g)?.length > 1 ? lines[0].split(/(?:^|\s)\d[.)]\s+/).filter((s) => s.trim()) : lines;
  if (one !== lines) return one.map((s) => s.trim());
  // With bullets, a line without one carries on from the line above.
  const marked = lines.some((l) => mark.test(l)), out = [];
  lines.forEach((l) => { const t = l.replace(mark, '').trim(); if (!t) return; if (marked && !mark.test(l) && out.length) out[out.length - 1] += ' ' + t; else out.push(t); });
  return out;
}
// Steps as { n: title, t: details }. The consultation app gives each one a short title and a sentence or two under it.
const STEP_NOISE = /^(?:small,? gentle actions\b.*|\d+ of \d+ (?:completed|done))$/i;
function pairSteps(list) {
  const out = [], ends = (s) => /[.!?]["”)]*$/.test(s);
  list.filter((x) => !STEP_NOISE.test(x.n)).forEach((x) => {
    const last = out[out.length - 1];
    if (last && !x.t && ends(x.n) && !ends(last.n) && x.n.length > last.n.length) last.t = (last.t ? last.t + ' ' : '') + x.n; else out.push({ ...x });
  });
  return out;
}
function readSteps(text) {
  const mark = /^(?:[-*•‣▪◦–]|\d{1,2}[.)]|\[[ xX]?\]|☐|☑)\s*/, bare = (l) => l.replace(mark, '').replace(/^\*\*(.+?)\*\*/, '$1').trim(), lines = String(text).split('\n').map((l) => l.trim()).filter((l) => !l || (bare(l) && !STEP_NOISE.test(bare(l)))), blocks = lines.join('\n').split(/\n{2,}/).map((b) => b.split('\n').filter(Boolean)).filter((b) => b.length);
  // An empty line between steps: the first line of each is its title.
  if (blocks.length > 1 && blocks.some((b) => b.length > 1) && !blocks.some((b) => b.slice(1).some((l) => mark.test(l)))) return blocks.map(([n, ...t]) => t.length ? { n: bare(n), t: t.join(' ') } : { n: bare(n) });
  // A bullet followed by its sentence, when each has its own line.
  const out = []; let marked = lines.some((l) => mark.test(l));
  if (marked && lines.filter(Boolean).length > 1) { lines.filter(Boolean).forEach((l) => { const last = out[out.length - 1]; if (mark.test(l) || !last) out.push({ n: bare(l) }); else if (last.t || (/[.!?]$/.test(l) && l.length > last.n.length)) last.t = (last.t ? last.t + ' ' : '') + l; else last.n += ' ' + l; }); return pairSteps(out); }
  return pairSteps(splitSteps(lines.join('\n')).map((n) => ({ n: bare(n) || n })));
}
const stepText = (x) => x.n + (x.t ? ': ' + x.t : '');
const stepsBox = (list) => list.some((x) => x.t) ? list.map((x) => x.n + (x.t ? '\n' + x.t : '')).join('\n\n') : list.map((x) => x.n).join('\n');
function readDate(text, today) {
  const s = String(text).toLowerCase(), M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], pad = (n) => String(n).padStart(2, '0'), now = today || '9999-12-31';
  const real = (y, m, d) => { const t = new Date(y, m - 1, d, 12); return t.getMonth() === m - 1 && t.getDate() === +d ? `${y}-${pad(m)}-${pad(d)}` : ''; }, name = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  let m = s.match(/\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/); if (m) return real(m[1], m[2], m[3]);
  m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d|\d\d)\b/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return +m[1] > 12 ? real(y, m[2], m[1]) : real(y, m[1], m[2]); }
  const a = s.match(new RegExp('\\b' + name + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d\\d))?')), b = s.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + name + '(?:,?\\s+(20\\d\\d))?'));
  const h = b ? [M.indexOf(b[2]) + 1, b[1], b[3]] : a ? [M.indexOf(a[1]) + 1, a[2], a[3]] : null;
  if (!h) return '';
  if (h[2]) return real(h[2], h[0], h[1]);
  const y = +now.slice(0, 4), d = real(y, h[0], h[1]); return d && d > now ? real(y - 1, h[0], h[1]) : d; // no year: the latest one that has already happened
}
if (typeof module !== 'undefined') module.exports = { splitSession, splitSteps, readSteps, pairSteps, stepsBox, readDate };

const MH = { read: null, edit: null, q: '', ask: '' };
const mindSet = (p) => { Object.assign(MH, p); draw(); };
const sessions = () => rows('sessions').sort((a, b) => a.d === b.d ? b.t - a.t : a.d < b.d ? 1 : -1);
const sessionDay = (d) => L.say(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
// Sessions saved before steps had details hold them as separate lines, so they are paired here.
const stepsOf = (s) => s.steps?.some((x) => x.t) ? s.steps : pairSteps(s.steps || []);
const tickStep = (s, n) => Store.put('sessions', s.id, { steps: stepsOf(Store.data.sessions.get(s.id)).map((x, i) => i === n ? { ...x, done: !x.done } : x) });
const Step = ({ s, n }) => { const x = stepsOf(s)[n]; return html`<div class=${'todo step1' + (x.done ? ' done' : '')}><button class="tick" role="checkbox" aria-checked=${!!x.done} aria-label=${x.n} onClick=${() => tickStep(s, n)}><i><${Icon} n="check" s="16"/></i></button><div class="item"><div><span><${Rich} text=${x.n} inline/></span>${x.t && html`<p><${Rich} text=${x.t} inline/></p>`}</div></div></div>`; };
const newSession = () => mindSet({ edit: { paste: '', d: L.calDay(Date.now()), sum: '', ahead: '', steps: '' } });
function NextSteps() {
  const s = sessions().find((x) => x.steps?.length);
  if (!s) return html`<div><${Name} i="todo">Next steps<//><p>The next steps from your latest session show here, so you don't have to dig for them.</p></div>`;
  const list = stepsOf(s), did = list.filter((x) => x.done).length;
  return html`<div id="steps"><h2>Next steps for you</h2><p>Small, gentle actions to carry into your week</p><b class="did" role="status">${did} of ${list.length} completed</b>${list.map((x, n) => html`<${Step} key=${n} s=${s} n=${n}/>`)}<small class="from">From ${sessionDay(s.d)}</small></div>`;
}
function AskList() {
  const list = asks(), add = (e) => { e.preventDefault(); const n = MH.ask.trim(); if (!n) return; MH.ask = ''; Store.put('notes', uid(), { n, g: 'ask', t: Date.now() }); };
  return html`<div class="group" data-group="ask"><${Name} i="ask">Ask my psychiatrist<//><form class="add" onSubmit=${add}><input id="ask" aria-label="Question or side effect" placeholder="A question or side effect" autocomplete="off" value=${MH.ask} onInput=${(e) => mindSet({ ask: e.target.value })}/><button class="line" aria-label="Add question"><${Icon} n="plus"/></button></form>${list.map(Note)}</div>`;
}
function SessionList() {
  const all = sessions(), q = MH.q.trim().toLowerCase(), body = (s) => [s.sum, s.ahead, ...stepsOf(s).map(stepText)].filter(Boolean), hit = all.filter((s) => !q || body(s).some((t) => t.toLowerCase().includes(q)) || sessionDay(s.d).toLowerCase().includes(q));
  const peek = (s) => { const t = (q && body(s).find((x) => x.toLowerCase().includes(q))) || body(s)[0] || '', at = q ? Math.max(0, t.toLowerCase().indexOf(q) - 40) : 0; return (at ? '…' : '') + t.slice(at, at + 110).replace(/\s+/g, ' ') + (t.length > at + 110 ? '…' : ''); };
  return html`<div class="stack"><div class="between"><${Name} i="note">Sessions<//><button class="line" onClick=${newSession}><${Icon} n="plus" s="18"/>Session</button></div>
    ${all.length > 2 && html`<input id="find-session" type="search" aria-label="Search your sessions" placeholder="Search, sleep" value=${MH.q} onInput=${(e) => mindSet({ q: e.target.value })}/>`}
    <div>${hit.map((s) => html`<button class="item" key=${s.id} onClick=${() => mindSet({ read: s.id })}><span>${sessionDay(s.d)}<small><${Rich} text=${peek(s)} inline/></small></span></button>`)}${!all.length ? html`<p>Paste a session summary from your consultation app and it stays here to look back on.</p>` : !hit.length && html`<p>Nothing matches that.</p>`}</div></div>`;
}
// Plain on purpose: how long it has been, with no word on whether that is long.
function SinceSession() {
  const t = L.calDay(Date.now()), s = sessions().find((x) => x.d <= t); if (!s) return null;
  const n = Math.round((L.parse(t) - L.parse(s.d)) / 864e5);
  return html`<div id="since"><b>${n ? `${some(n, 'day')} since your last session` : 'Your last session was today'}</b><small>${sessionDay(s.d)}</small></div>`;
}
function Mind() {
  return html`<header><${HealthViews}/><div class="between"><h1>Mental health</h1><${Arrange} tab="mind"/></div><${SinceSession}/></header><${Cards} tab="mind" cards=${{ appoint: html`<${ApptCard}/>`, steps: html`<${NextSteps}/>`, sessions: html`<${SessionList}/>`, ai: html`<${FromClaude}/>`, review: html`<${Review}/>`, ask: (!appoint() || cardsOff('mind').has('appoint')) && html`<${AskList}/>` }}/>`;
}
function SessionDialog() {
  const ref = useRef(), s = sessions().find((x) => x.id === MH.read);
  useEffect(() => { ref.current?.showModal(); }, []);
  if (!s) return null;
  const drop = () => { const { id, ...doc } = s; Store.remove('sessions', id); mindSet({ read: null }); toast('Deleted', () => { Store.put('sessions', id, doc); set({ toast: null }); }); };
  return html`<dialog class="roomy" ref=${ref} aria-label="Session" onClose=${() => mindSet({ read: null })}><div class="stack session"><h2>${sessionDay(s.d)}</h2>
    ${s.sum && html`<div><b>Session summary</b><${Rich} text=${s.sum}/></div>`}${s.ahead && html`<div><b>Looking ahead</b><${Rich} text=${s.ahead}/></div>`}${s.steps?.length > 0 && html`<div><b>Next steps</b>${stepsOf(s).map((x, n) => html`<${Step} key=${n} s=${s} n=${n}/>` )}</div>`}
    <button class="main" onClick=${() => ref.current.close()}>Close</button><div class="two"><button class="line" onClick=${() => mindSet({ read: null, edit: { id: s.id, d: s.d, sum: s.sum || '', ahead: s.ahead || '', steps: stepsBox(stepsOf(s)) } })}>Edit</button><button class="line" onClick=${drop}>Delete</button></div></div></dialog>`;
}
function SessionForm() {
  const ref = useRef(), e = MH.edit, on = (p) => mindSet({ edit: { ...e, bad: '', ...p } });
  useEffect(() => { ref.current.showModal(); }, []);
  const paste = (text) => { const x = splitSession(text, L.calDay(Date.now())); on(x.found > 1 ? { paste: text, split: true, noDate: !x.d, d: x.d || e.d, sum: x.sum, ahead: x.ahead, steps: stepsBox(x.steps) } : { paste: text, split: false }); };
  const save = (ev) => {
    ev.preventDefault();
    const old = e.id ? Store.data.sessions.get(e.id) : null, had = old ? stepsOf(old) : [], steps = readSteps(e.steps).map((x) => ({ ...x, done: !!had.find((y) => y.n === x.n)?.done }));
    if (!e.d) return on({ bad: 'Pick the date.' });
    if (!e.sum.trim() && !e.ahead.trim() && !steps.length) return on({ bad: 'Paste the session, or fill in at least one box.' });
    Store.put('sessions', e.id || uid(), { d: e.d, sum: e.sum.trim(), ahead: e.ahead.trim(), steps, ...(old ? {} : { t: Date.now() }) }); mindSet({ edit: null });
  };
  const area = (k, t, r) => html`<div><label for=${'ses-' + k}><b>${t}</b></label><${MarkdownEditor} id=${'ses-' + k} rows=${r} value=${e[k]} onInput=${(v) => on({ [k]: v.target.value })}/></div>`;
  return html`<dialog class="roomy" ref=${ref} aria-label=${e.id ? 'Edit session' : 'New session'} onClose=${() => mindSet({ edit: null })}><form class="stack" onSubmit=${save}>
    ${!e.id && html`<div><label for="ses-paste"><b>Paste the whole session</b></label><${MarkdownEditor} id="ses-paste" data-plain rows="3" placeholder="Date, Session summary, Looking ahead, Next steps" value=${e.paste} onInput=${(v) => paste(v.target.value)}/><small role="status">${e.split ? `Sorted into the boxes below. Check them${e.noDate ? ', and pick the date, because I couldn\'t find it' : ''}.` : e.paste.trim() ? "I couldn't find the headings, so fill in the boxes yourself." : 'Orbit sorts it into the boxes below.'}</small></div>`}
    <label class="between"><b>Date</b><input id="ses-d" class="date" type="date" value=${e.d} onInput=${(v) => on({ d: v.target.value, noDate: false })}/></label>
    ${area('sum', 'Session summary', 5)}${area('ahead', 'Looking ahead', 3)}${area('steps', 'Next steps', 5)}<small>One per line. To add details, write them under the step and leave an empty line before the next one.</small>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><button type="button" class="line" onClick=${() => ref.current.close()}>Cancel</button></form></dialog>`;
}
