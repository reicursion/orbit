const { html, render, useState, useEffect, useRef } = htmPreact;
const ICON = { Taken: 'check', Late: 'clock', Skipped: 'x', Yes: 'check', 'Not today': 'x', Less: 'down', Usual: 'same', More: 'up', Food: 'food', Transport: 'bus', School: 'book', Health: 'heart', Fun: 'music', Bills: 'bill', Shopping: 'bag', Gifts: 'gift', Other: 'dots', Planned: 'cal', Impulse: 'bolt', Recorded: 'watch', Estimate: 'pencil', Timer: 'watch', Stats: 'chart', Analysis: 'idea' };
const CATS = ['Food', 'Transport', 'School', 'Health', 'Fun', 'Bills', 'Shopping', 'Gifts', 'Other'], PAYS = ['Atome', 'SPayLater', 'MariBank', 'GCash', 'Cash'], KINDS = ['Planned', 'Impulse'];
const LEVELS = [0, 1, 2, 3, 4, 5], MOODS = [-4, -3, -2, -1, 0, 1, 2, 3, 4], signed = (n) => (n > 0 ? '+' : '') + n;
const NEW = () => ({ n: '', a: '', c: 'Food', p: 'Atome', k: 'Planned', date: '', split: null, items: [], disc: '', fee: '', back: null, ln: 1, lf: '' });
const S = { tab: 'today', urgent: false, arrange: null, mv: 'Day', off: 0, back: 0, day: null, more: 10, buy: '', fe: FE(), eatAt: null, noteTo: null, notePick: false, search: null, searchAll: {}, eatD: '', hv: 'Food', wk: '', wc: '', ws: '', wmore: 20, so: 0, wr: 0, at: '', cspan: 30, askQ: '', asked: '', aiJr: false, aiAll: false, aiOld: false, aiText: '', fw: 0, fs: 0, eatM: null, fq: '', fmore: 10, jump: null, note: '', q: '', edit: null, view: 'Days', span: 30, withJr: false, withAsk: false, withMeds: false, withSes: false, copySes: false, cal: 0, locked: false, pin: '', moreDone: false, guide: null, synced: null, work: null, life: null, lifeOnly: null, setOpen: [], from: null, full: null, withSmoke: false, withFlow: false, cv: 'Bucket', withLife: true, withLifeNotes: false, smore: 14, splitof: 'Not paid back', toast: null, done: null, bad: false, msg: '', login: { email: '', pass: '', make: false, msg: '', wait: false } };
const set = (p) => { Object.assign(S, p); if (Store.state === 'ready') reach(); draw(); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const rollover = () => Store.data.prefs.get('main')?.rollover ?? 9;
const ZONES = { 'Asia/Manila': 'Philippine time', 'America/New_York': 'US Eastern time' };
// Days follow one shared time zone. The clock and logged times follow each device's own setting.
const zone = () => Store.data.prefs.get('main')?.home || 'Asia/Manila';
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila';
const clockZone = () => Look.zone === 'auto' ? deviceZone() : Look.zone;
const zoneName = (z) => ZONES[z] || z.replace(/_/g, ' ');
const otherZones = (Intl.supportedValuesOf?.('timeZone') || []).filter((z) => !ZONES[z]);
// True when this device shows a different time from the one your days follow.
const awayClock = () => { const o = { hour: 'numeric', minute: '2-digit', day: 'numeric' }, n = Date.now(), read = (z) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: z }).format(n); return read(clockZone()) !== read(zone()); };
const today = () => L.appDay(Date.now(), rollover());
const viewDay = () => S.day && S.day < today() ? S.day : today();
const reach = () => { if (S.day) { Store.need('days'); Store.need('foods'); } if (S.back) Store.need('days'); if (S.tab === 'health' && (S.hv !== 'Food' || S.fw || S.fs || S.eatD || S.fq || S.fmore > 10)) { Store.need('foods'); Store.need('days'); } if (S.tab === 'settings' || ['money', 'back', 'mind'].includes(S.arrange)) ['days', 'foods', 'spends', 'studies'].forEach(Store.need); if (S.tab === 'health' && S.hv === 'Mental' && Store.data.sessions.size) Store.need('spends'); if (S.off || S.more > 10 || S.mv === 'Plan' || S.mv === 'Bills') ['spends', 'bills', 'later'].forEach(Store.need); if (S.q || S.urgent || S.tab === 'caught') Store.need('notes'); if (S.tab === 'study' && ST.view !== 'Timer') { Store.need('studies'); Store.need('days'); } if (S.tab === 'back') Store.need('spends'); if (S.tab === 'back' && S.view !== 'Days') ['days', 'foods', 'studies'].forEach(Store.need); };
const daysObj = () => Object.fromEntries([...Store.data.days].map(([d, x]) => [d, L.today5(x)]));
// SeaBank is MariBank now. What was saved under the old name shows under the new one.
// Buys that were waiting a day, before that feature was removed, are things to buy in the Bucket.
const once = (x) => x.g !== 'wait' ? {} : { g: 'buy', n: x.a && !x.n.includes('₱') ? `${x.n}, ${L.peso(x.a)}` : x.n };
const rows = (col) => [...Store.data[col]].map(([id, x]) => ({ id, ...x, ...(x.p === 'SeaBank' ? { p: 'MariBank' } : {}), ...(col === 'notes' ? once(x) : {}) })).filter((x) => !x.no);
const byTime = (a, b) => b.t - a.t;
const putDay = (d, patch) => Store.put('days', d, { d, ...L.keep5(patch) });
const go = (tab) => { if (tab === 'money' && moneyOff().includes(S.mv)) S.mv = moneyShown()[0]; BL.page = ''; set({ tab, from: null, full: null, urgent: false, off: 0, back: 0, fw: 0, so: 0, wr: 0, at: '', eatD: '', fs: 0, eatM: null, eatAt: S.fe.n ? S.eatAt : null, lifeOnly: null, msg: '', arrange: null }); document.getElementById('main').scrollTop = 0; };

let toastTimer;
function toast(text, undo) { clearTimeout(toastTimer); set({ toast: { text, undo } }); toastSound(text); toastTimer = setTimeout(() => set({ toast: null }), 7000); }
function removeItem(col, item) {
  const { id, ...doc } = item;
  Store.remove(col, id); S.edit = null;
  toast('Deleted', () => { Store.put(col, id, doc); set({ toast: null }); });
}

const Icon = ({ n, s = 20 }) => html`<svg aria-hidden="true" width=${s} height=${s} viewBox="0 0 24 24"><path class=${iconHue(n)} d=${I[n]}/></svg>`;
// Atome's own mark, on a softer version of its green.
const Atome = ({ s = 18 }) => html`<svg class="atome" aria-hidden="true" width=${s} height=${s} viewBox="0 0 297 297"><rect width="297" height="297" rx="62"/><path d="M152 47L195 120C181 133 167 138 160 128L152 115L121 167C151 186 178 181 208 142H250L227 173L264 238H224L203 198C176 221 134 221 103 198L80 238H38Z"/></svg>`;
// MariBank's own mark, in softer versions of its orange and blue.
// Its waves are cut out of the coin, so each one needs a mask of its own.
let masks = 0;
const MariBank = ({ s = 18 }) => { const ref = useRef(); ref.current ||= 'mari' + ++masks; const id = ref.current; return html`<svg class="atome sea" aria-hidden="true" width=${s} height=${s} viewBox="37 37 440 440"><mask id=${id}><rect x="37" y="37" width="440" height="440" fill="#fff" stroke="none"/><path class="gap" d="M83 396C145 342 200 354 262 377C322 399 372 408 431 369L405 440H110Z"/></mask><g mask=${`url(#${id})`}><circle class="coin" cx="258" cy="242" r="182"/><circle class="line" cx="258" cy="242" r="149"/><path class="ess" d="M189 299V166H221L257 244L298 166H324V299H296V218L268 274H245L215 218V299Z"/></g><path class="sea1" d="M83 396C145 342 200 354 262 377C322 399 372 408 431 369M125 416C162 386 213 399 262 417C310 435 352 445 395 430"/></svg>`; };
// GCash's own mark, in softer versions of its blues.
const GCash = ({ s = 18 }) => html`<svg class="atome gcash" aria-hidden="true" width=${s} height=${s} viewBox="0 0 600 600"><path class="g1" d="M381 140A202 202 0 1 0 381 459"/><path class="g2" d="M322 197A121 121 0 1 0 379 299H253"/><path class="g3" d="M441 215A210 210 0 0 1 441 384M513 170A286 286 0 0 1 513 429"/></svg>`;
const Cash = ({ s = 18 }) => html`<svg class="atome cash" aria-hidden="true" width=${s} height=${s} viewBox="0 0 24 24"><rect x="1" y="5" width="22" height="14" rx="2.5"/><path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 12v.1M19 12v.1"/></svg>`;
// SPayLater's own mark, in a softer version of its orange.
const SPayLater = ({ s = 18 }) => html`<svg class="atome spay" aria-hidden="true" width=${s} height=${s} viewBox="0 0 264 264"><rect width="264" height="264" rx="58"/><g transform="translate(32 46)"><path fill-rule="evenodd" d="M106 47H185A15 15 0 0 1 200 62V153A15 15 0 0 1 185 168H58A15 15 0 0 1 43 153V104A58.500 58.500 0 0 0 106 47ZM163 108A13 13 0 1 0 189 108A13 13 0 1 0 163 108Z"/><path d="M101 22L168 13Q180 13 182 35L106 39Z"/><circle cx="46" cy="46" r="46"/><path class="hand" d="M47 16V50H71"/></g></svg>`;
const PAY = { Atome, SPayLater, MariBank, GCash, Cash };
const Name = ({ i, h = '', children }) => html`<span class=${'name' + (i === 'moon' ? ' night' : '') + h}><${Icon} n=${i} s="18"/>${children}</span>`;
// The icon beside each name on the switches at the top of a tab.
const VIEW = { Day: 'sun', Month: 'month', '3 months': 'chart', Bills: 'bill', Plan: 'flag', Food: 'food', Workouts: 'gym', Sleep: 'moon', Days: 'cal', Week: 'week', Analysis: 'idea', Ask: 'chat', Timer: 'watch', Tasks: 'board', Grades: 'cap', Stats: 'chart', Mental: 'heart', Period: 'drop', Bucket: 'bucket', Checklists: 'list', Dates: 'gift', Final: 'final', 'What if': 'idea', Calculator: 'calc' };
// Energy to anxiety each have a color, from palest at 0 to strongest at 5. The stylesheet holds the colors.
const RATED = { mood: 'smile', sleep: 'moon', en: 'bolt', fa: 'battery', ir: 'flame', ax: 'wave', active: 'gym', spent: 'wallet' }, level = (k, v) => ({ class: `lv k-${k}`, style: `--v:${Math.round(v * 13)}%` });
const Rated = ({ k, s = 18 }) => html`<span class=${`lvi k-${k}`}><${Icon} n=${RATED[k]} s=${s}/></span>`;
// A number in a comparison table: green when it went up from before, red when it went down.
const CLOSE = { sleep: 0.25, active: 0.05 };
const Trend = ({ k, a, b, children }) => { const by = L.has(b) ? a - b : 0, way = Math.abs(by) + 1e-9 < (CLOSE[k] || 0.2) ? '' : by > 0 ? 'up' : 'down'; return html`<b class=${way} title=${way ? `${way === 'up' ? 'Higher' : 'Lower'} than before` : null}>${way && html`<${Icon} n=${way} s="13"/>`}${children}</b>`; };
// top: the switches at the top of a tab. icons: with an icon beside each name.
const toTop = () => { const m = document.getElementById('main'); if (m) m.scrollTop = 0; };
const Pick = ({ opts, value, onPick: picked, cols, label, words, top, icons, over, tight, part, cls, clear = true }) => { const onPick = top ? (v) => { picked(v); toTop(); } : picked; return html`<div class=${`pick${top ? ' top' : ''}${icons || over ? ' named' : ''}${over ? ' over' : ''}${tight ? ' tight5' : ''}${cls ? ' ' + cls : ''}`} role="group" aria-label=${label} style=${`--n:${cols || opts.length}`}>
  ${opts.map((o) => icons || over ? html`<button type="button" key=${o} data-pay=${PAY[o] && !top ? o : null} aria-pressed=${value === o} onClick=${() => onPick(o)}>${PAY[o] ? html`<${PAY[o]} s=${top ? 18 : 24}/>` : html`<${Icon} n=${VIEW[o]} s="18"/>`}<span>${o}</span></button>` : html`<button type="button" key=${o} class=${hue(part, o).trim() || null} data-pay=${PAY[o] && !top ? o : null} aria-label=${ICON[o] && !words ? o : null} title=${ICON[o] && !words ? o : null} aria-pressed=${value === o} onClick=${() => onPick(clear && value === o ? null : o)}>${ICON[o] && !words ? html`<${Icon} n=${ICON[o]}/>` : PAY[o] ? html`<span class="paid"><${PAY[o]} s="20"/>${o}</span>` : o}</button>`)}</div>`; };

// A text box that saves shortly after you stop typing, and never loses focus when another device syncs.
// onEnter: where Enter goes instead of only leaving the box.
function Auto({ value, save, check, area, onEnter, ...rest }) {
  const [draft, setDraft] = useState(null), latest = useRef({}), timer = useRef();
  latest.current = { draft, save, check, value };
  const commit = (last) => {
    clearTimeout(timer.current);
    const { draft: t, save: go, check: ok, value: v } = latest.current;
    if (t === null) return;
    const out = ok ? ok(t) : t;
    if (out !== undefined && out !== v) go(out);
    if (last) { latest.current.draft = null; setDraft(null); }
  };
  useEffect(() => () => commit(false), []);
  const props = { ...rest, value: draft ?? (value ?? ''), onBlur: () => commit(true), onInput: (e) => { latest.current.draft = e.target.value; setDraft(e.target.value); clearTimeout(timer.current); if (area) timer.current = setTimeout(() => commit(false), 900); } };
  return area ? html`<${MarkdownEditor} ...${props}/>` : html`<input ...${props} onKeyDown=${(e) => { if (e.key === 'Enter') onEnter ? onEnter(e.target) : e.target.blur(); }}/>`;
}
// What you type is in an ordinary text box with see-through letters. The same text lies under it with its formatting, line by line.
// bar: the formatting buttons. They show once you're in the box, or from the start when bar is "on".
function MarkdownEditor({ value, onInput, onBlur, onFocus, bar, ...props }) {
  const [active, setActive] = useState(null), [used, setUsed] = useState(false), box = useRef(), text = String(value ?? '').replace(/\r/g, ''), sourceLines = text.split('\n'), lines = MarkdownCore.previewLines(text);
  useEffect(() => alignMarkdown(box.current), []);
  const updateLines = (e) => {
    const el = e.currentTarget, a = el.value.slice(0, el.selectionStart).split('\n').length - 1, b = el.value.slice(0, el.selectionEnd).split('\n').length - 1;
    if (active?.start !== a || active?.end !== b) setActive({ start: a, end: b });
  };
  const buttons = bar !== 'off' && !('data-plain' in props) && (used || bar === 'on');
  return html`<div class="markdown-editor"><div class="markdown-under"><div class="markdown-render" aria-hidden="true">${lines.map((line, i) => { const raw = sourceLines[i] || '\u00a0', editing = active && i >= active.start && i <= active.end; return html`<span key=${i} class=${'md-line' + (editing ? ' active' : '')}><span class="md-measure">${raw}</span><span class="md-content">${editing ? sourceLine(sourceLines[i], line) : previewLine(line)}</span></span>`; })}</div>
    <textarea ...${props} ref=${box} value=${value ?? ''} onInput=${(e) => { updateLines(e); onInput?.(e); }} onSelect=${updateLines} onKeyUp=${updateLines} onMouseUp=${updateLines} onFocus=${(e) => { setUsed(true); updateLines(e); onFocus?.(e); }} onBlur=${(e) => { setActive(null); onBlur?.(e); }}/></div>
    ${buttons && html`<div class="md-bar" role="toolbar" aria-label="Formatting">${MDBAR.map(([k, t, face]) => html`<button type="button" key=${k} aria-label=${t} title=${t} onPointerDown=${(e) => e.preventDefault()} onMouseDown=${(e) => e.preventDefault()} onClick=${() => formatText(box.current, k)}>${face()}</button>`)}</div>`}</div>`;
}
const MDBAR = [['**', 'Bold', () => html`<b>B</b>`], ['*', 'Italic', () => html`<i>I</i>`], ['~~', 'Crossed out', () => html`<s>S</s>`], ['==', 'Highlight', () => html`<mark>A</mark>`], ['#', 'Heading', () => html`<b>H</b>`], ['•', 'Bullet list', () => html`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 6h10M10 12h10M10 18h10M5 6h.01M5 12h.01M5 18h.01"/></svg>`], ['[]', 'Checkbox', () => html`<${TaskBox}/>`]];
// Typed in the way the keyboard does, so undo still works.
function typeInto(el, from, to, words) {
  el.focus({ preventScroll: true }); el.setSelectionRange(from, to);
  let ok = false; try { ok = words ? document.execCommand('insertText', false, words) : from === to || document.execCommand('delete'); } catch { }
  if (!ok || el.value.slice(from, from + words.length) !== words) { el.setRangeText(words, from, to, 'end'); el.dispatchEvent(new Event('input', { bubbles: true })); }
}
function formatText(el, k) {
  const v = el.value; let a = el.selectionStart, b = el.selectionEnd;
  if (['**', '*', '~~', '=='].includes(k)) {
    while (b > a && /\s/.test(v[b - 1])) b--; while (a < b && /\s/.test(v[a])) a++;
    const n = k.length, stars = (s, at, step) => { let c = 0; while (s[at + c * step] === '*') c++; return c; };
    // "**" isn't italic, and "***" is both, so stars are counted.
    const on = k[0] === '*' ? [stars(v, a - 1, -1), stars(v, b, 1)].every((c) => n === 2 ? c >= 2 : c % 2 === 1) : v.slice(a - n, a) === k && v.slice(b, b + n) === k;
    const pick = v.slice(a, b);
    if (on && a >= n) { typeInto(el, a - n, b + n, pick); el.setSelectionRange(a - n, b - n); }
    else if (pick.length > n * 2 && pick.startsWith(k) && pick.endsWith(k) && !(k === '*' && pick[1] === '*' && pick[2] !== '*')) { typeInto(el, a, b, pick.slice(n, -n)); el.setSelectionRange(a, b - n * 2); }
    else { const out = pick.split('\n').map((l) => l.trim() || !pick ? l.replace(/^(\s*(?:[-*•]\s+(?:\[[ xX]?\]\s+)?)?)(.*)$/, `$1${k}$2${k}`) : l).join('\n'); typeInto(el, a, b, out); pick.includes('\n') ? el.setSelectionRange(a, a + out.length) : el.setSelectionRange(a + n, a + out.length - n); }
  } else {
    // A heading, a bullet or a checkbox goes at the start of every line you picked. The same button takes it off.
    const from = v.lastIndexOf('\n', a - 1) + 1, next = v.indexOf('\n', b), to = next < 0 ? v.length : next, rows = v.slice(from, to).split('\n');
    const is = { '#': /^#{1,6}\s/, '•': /^\s*[-*•]\s+(?!\[[ xX]?\])/, '[]': /^\s*[-*•]\s+\[[ xX]?\]/ }[k], put = { '#': '## ', '•': '• ', '[]': '• [ ] ' }[k];
    const all = rows.every((l) => is.test(l)), out = rows.map((l) => { const [, gap, rest] = l.match(/^(\s*)(?:#{1,6}\s+|[-*•]\s+(?:\[[ xX]?\]\s*)?|\d+[.)]\s+)?(.*)$/); return gap + (all ? '' : put) + rest; }).join('\n');
    typeInto(el, from, to, out); const end = from + out.length - (v.length && to > b ? to - b : 0); a === b ? el.setSelectionRange(Math.max(from, end), Math.max(from, end)) : el.setSelectionRange(from, from + out.length);
  }
  const held = [el.value, el.selectionStart, el.selectionEnd], again = () => { if (el.value === held[0] && el.selectionStart === el.value.length) el.setSelectionRange(held[1], held[2]); el.dispatchEvent(new Event('select', { bubbles: true })); };
  again(); queueMicrotask(again); // the redraw after several lines changed at once can lose what was picked
}
// Some browsers (iPhone and iPad) keep a little extra room inside a text box. Measured once, so the formatting lines up with what you type.
let mdPad = null;
function alignMarkdown(el) {
  if (mdPad !== null || !el) return;
  document.fonts.ready.then(() => {
    if (mdPad !== null || !el.isConnected) return;
    const t = document.createElement('textarea'), s = document.createElement('span'), look = 'position:absolute;visibility:hidden;left:0;top:0;border:0;padding:0;min-height:0;height:0;font-size:16px;letter-spacing:0;line-height:20px;white-space:pre-wrap;overflow:hidden;overflow-wrap:anywhere;';
    s.textContent = t.value = 'mmmmmmmmmm'; s.style.cssText = look + 'height:auto;white-space:pre'; t.style.cssText = look; el.parentNode.append(s, t);
    const wide = s.getBoundingClientRect().width; let extra = 0; for (; extra < 12; extra++) { t.style.width = Math.ceil(wide) + extra + 'px'; if (t.scrollHeight < 36) break; }
    s.remove(); t.remove(); mdPad = extra >= 4 && extra < 12 ? extra / 2 : 0; if (mdPad) document.documentElement.style.setProperty('--mdpad', mdPad + 'px');
  });
}

function DayBar({ title, note, low, more, left }) {
  const d = viewDay(), t = today(), late = L.calDay(Date.now()) !== t;
  return html`<header><div class="between"><h1>${title}${title === 'Today' && allFilled() && html`<span class="alldone" role="img" aria-label="All done for today" title="All done for today"><${Icon} n="check" s="22"/></span>`}</h1><div class="arrows">${d !== t && html`<button class="back" onClick=${() => goDay(t)}>Back to today</button>`}${left}${more}</div></div>
    <div class="between"><${DayPick} d=${d}/><span class="clockrow">${low}<span class="now" role="timer" aria-label="Time now">${L.clock(Date.now())}</span></span></div>
    ${d === t && (late || awayClock()) && html`<small>${[late && `This day runs until ${hourName(rollover())}`, awayClock() && `${late ? 'in ' : 'Days follow '}${zoneName(zone())}, the clock shows ${zoneName(clockZone())}`].filter(Boolean).join(', ')}</small>`}
    ${note && html`<p>${note}</p>`}${S.from && html`<button class="backto" onClick=${goBack}><${Icon} n="left" s="18"/>Back to ${S.from.name}</button>`}</header>`;
}
const hourName = (h) => L.tm(String(h).padStart(2, '0') + ':00', true);

// Sleep to the minute, and whether a watch recorded it or it is a guess.
function Sleep({ d, x, brief }) {
  const total = L.has(x.sleep) ? Math.round(x.sleep * 60) : null, h = total === null ? null : Math.floor(total / 60), m = total === null ? null : total % 60;
  const save = (hours, mins) => putDay(d, { sleep: Math.round((hours + mins / 60) * 1e4) / 1e4 });
  const latest = () => { const v = Store.data.days.get(d)?.sleep; return L.has(v) ? Math.round(v * 60) : 0; };
  const whole = (max) => (t) => { const n = t.trim(); return n === '' ? null : /^\d{1,2}$/.test(n) && +n <= max ? +n : undefined; };
  const setHours = (v) => v === null ? putDay(d, { sleep: null, slk: null }) : save(v, latest() % 60);
  const setMins = (v) => { if (v === null && !latest()) return; save(Math.floor(latest() / 60), v || 0); };
  return html`<div><div class="between"><div><${Name} i="moon">Sleep<//><small>${L.has(x.slh) && x.slh === x.sleep ? 'From Apple Health' : x.slk === 'Recorded' ? 'Recorded by watch' : x.slk === 'Estimate' ? 'An estimate' : 'Hours and minutes'}</small></div>
    <div class="hm"><${Auto} id="sleep-h" aria-label="Hours slept" inputmode="numeric" placeholder="0" autocomplete="off" value=${h} check=${whole(23)} save=${setHours}/><small>h</small><${Auto} id="sleep-m" aria-label="Minutes slept" inputmode="numeric" placeholder="00" autocomplete="off" value=${m === null ? null : String(m).padStart(2, '0')} check=${whole(59)} save=${setMins}/><small>min</small></div></div>
    <div class="pick slk" role="group" aria-label="How you know" style="--n:2">${[['Recorded', 'Recorded'], ['Estimate', 'Estimate']].map(([k, t]) => html`<button key=${k} aria-pressed=${x.slk === k} onClick=${() => putDay(d, { slk: x.slk === k ? null : k })}><${Icon} n=${ICON[k]} s="18"/>${t}</button>`)}</div>${!brief && html`<${SleepTimes} d=${d} x=${x}/>`}</div>`;
}

const Dose = ({ k, t, i, d, x }) => html`<div><div class="between tight"><${Name} i=${i} h=${hue('meds', k)}>${t}<//><button class="link quiet" aria-label=${`${t}, ${x[k] || 'not logged yet'}. Open my meds`} onClick=${() => go('meds')}>${x[k] || 'Not logged yet'}</button></div>
  <${Pick} label=${t} opts=${['Taken', 'Late', 'Skipped']} value=${x[k]} onPick=${(v) => putDay(d, { [k]: v, ...(k === 'meds' ? { mt: v && v !== 'Skipped' && d === today() ? Date.now() : null } : {}) })}/><${Which} k=${k} d=${d} x=${x}/></div>`;
function Adhd({ d, x, now }) {
  const adhd = x.adhd || [];
  return html`<div><div class="between"><div><${Name} i="bolt" h=${hue('meds', 'adhd')}>ADHD meds<//><small>${adhd.length ? 'Tap a time to remove it' : 'Never counts as missed'}</small></div>
    <button class="line" aria-label="Took ADHD meds" title="Took it" onClick=${() => putDay(d, { adhd: [...adhd, now ? Date.now() : 0] })}><${Icon} n="plus"/></button></div>
    ${adhd.length > 0 && html`<div class="chips">${adhd.map((t, n) => html`<button key=${n} aria-label=${'Remove ' + (t ? L.clock(t) : 'logged dose')} onClick=${() => { putDay(d, { adhd: adhd.filter((_, m) => m !== n) }); toast('Removed', () => { putDay(d, { adhd }); set({ toast: null }); }); }}>${t ? L.clock(t) : 'Logged'}</button>`)}</div>`}</div>`;
}
// Things logged at least twice in the last 60 days, most often first, with the newest details.
// A text box that offers your past entries as you type.
function past(col, typed) {
  const q = typed.trim().toLowerCase(), m = new Map();
  if (!q) return [];
  (col === 'foods' ? rows(col).flatMap((f) => [f, ...(f.parts || []).map((p) => ({ ...p, t: f.t }))]) : rows(col)).sort((a, b) => a.t - b.t).forEach((x) => { const n = x.n?.trim(), k = n?.toLowerCase(); if (k?.includes(q)) m.set(k, { x: { ...x, n }, n: (m.get(k)?.n || 0) + 1, first: k.startsWith(q) ? 0 : k.includes(' ' + q) ? 1 : 2 }); });
  return [...m.values()].sort((a, b) => a.first - b.first || b.n - a.n || b.x.t - a.x.t).slice(0, 6).map((u) => u.x);
}
function Suggest({ id, col, value, onText, onPick, note, ...rest }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState(-1), list = open ? past(col, value) : [], show = list.length > 0 && !(list.length === 1 && !note && list[0].n === value.trim());
  useEffect(() => { if (show) document.getElementById(id + '-list')?.scrollIntoView({ block: 'nearest' }); }, [show, list.length]);
  const pick = (x) => { onPick(x); setOpen(false); setAt(-1); };
  const keys = (e) => {
    if (!show) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + list.length) % list.length); }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pick(list[at]); } else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
  };
  return html`<div class="suggest"><input id=${id} role="combobox" aria-expanded=${show} aria-controls=${id + '-list'} aria-autocomplete="list" aria-activedescendant=${show && at >= 0 ? `${id}-${at}` : null} autocomplete="off" value=${value} onInput=${(e) => { Store.need(col); setOpen(true); setAt(-1); onText(e.target.value); }} onKeyDown=${keys} onBlur=${() => setOpen(false)} ...${rest}/>
    ${show && html`<div class="options" id=${id + '-list'} role="listbox" aria-label="From your history" onPointerDown=${(e) => e.preventDefault()} onMouseDown=${(e) => e.preventDefault()}>${list.map((x, n) => html`<button type="button" tabindex="-1" role="option" id=${`${id}-${n}`} aria-selected=${n === at} key=${x.id} onClick=${() => pick(x)}><span>${x.n}</span>${note && html`<small>${note(x)}</small>`}</button>`)}</div>`}</div>`;
}
// The closed Atome bill, from five days before it is due until it is marked paid.
// Bills used to be saved under the 19th.
const billPaid = (b) => (Store.data.bills.get(b.to) || Store.data.bills.get(L.addDays(b.to, 1)))?.paid;
function atomeDue() {
  if (!featureOn('money')) return null;
  const cal = L.calDay(Date.now()), b = L.bill(cal, -1), a = L.sum(rows('spends').filter((s) => s.p === 'Atome' && L.inside(s.c, b)));
  return a > 0 && cal >= L.addDays(b.due, -5) && !billPaid(b) ? { ...b, a, cal } : null;
}

// Whether everything on Today is filled in. Only what you'd log every day counts, and nothing you hid.
function allFilled() {
  const d = today(), x = L.today5(Store.data.days.get(d)) || {}, off = cardsOff('today'), has = (...k) => k.every((n) => L.has(x[n]));
  const daily = { sleep: () => has('sleep'), meds: () => has('meds'), mood: () => has('hi', 'lo'), ...(x.low ? {} : { vit: () => has('vit'), food: () => rows('foods').some((f) => f.d === d && !f.dk), levels: () => has('en', 'fa', 'ir', 'ax') }) };
  const shown = Object.keys(daily).filter((k) => !off.has(k));
  return shown.length > 0 && shown.every((k) => daily[k]());
}
// Says so once a day, only at the moment the last one is filled in.
let filled = {};
function sayDone() {
  if (Store.state !== 'ready') return;
  const d = today(), now = allFilled(), was = filled; filled = { d, now };
  if (now && was.d === d && !was.now && keep.get('alldone') !== d) { keep.set('alldone', d); toast('All done for today'); }
}
function Today() {
  const d = viewDay(), x = L.today5(Store.data.days.get(d)) || {}, now = d === today();
  const foods = rows('foods').filter((f) => f.d === d).sort((a, b) => a.t - b.t);
  const purchases = spent(), w = L.week(today(), 0), wk = purchases.filter((s) => L.inside(s.d, w)), b = L.bill(L.calDay(Date.now()), 0);
  const bought = purchases.filter((s) => s.d === d).sort(byTime), spending = L.spendingComparison(d, purchases);
  const lowButton = html`<button class="lowkey" aria-pressed=${!!x.low} aria-label="Low-energy day" title=${x.low ? 'Show everything' : 'Low-energy day'} onClick=${() => putDay(d, { low: x.low ? null : true })}><${Icon} n="battery" s="20"/></button>`;
  const left = onlyLeft();
  const only = html`<label class="check1 leftbar" title="Only what's left"><input id="only-left" type="checkbox" role="switch" aria-label="Only what's left" checked=${left} onChange=${(e) => { LEFT.hold = null; Store.put('prefs', 'main', { left: e.target.checked || null, t: Date.now() }); }}/><${Icon} n="filter"/><span>Only what's left</span></label>`;
  const bar = html`<${DayBar} title=${now ? 'Today' : 'Past day'} left=${only} low=${html`${now && html`<${CalmButton}/>`}${lowButton}`} more=${html`<${Arrange} tab="today"/>`}/><${TodayDays} d=${d}/>`;
  if (LEFT.d !== d) Object.assign(LEFT, { d, hold: null });
  const folded = foldText(d, x, foods, bought, spending.level), fold = (k, card) => !left || !(k in FOLDS) || !card ? card : html`<${Fold} key=${k + d} k=${k} say=${folded[k]} d=${d} x=${x} now=${now}>${card}<//>`;
  if (x.low && S.full !== d) {
    const off = cardsOff('today');
    const due = now ? dueList(d).length + billsDue().length + lowMeds().length + openDue().filter((y) => dueDay(y) && daysLeft(dueDay(y)) <= 0).length : 0;
    return html`${bar}<div class="cols one"><section><p>Just the basics. The rest can wait.</p>${now && !off.has('signs') && html`<${SignsCard}/>`}${!off.has('sleep') && fold('sleep', html`<${Sleep} key=${d} d=${d} x=${x} brief/>`)}${!off.has('meds') && fold('meds', html`<${Dose} k="meds" t="Daily meds" i="pill" d=${d} x=${x}/>`)}${!off.has('adhd') && fold('adhd', html`<${Adhd} d=${d} x=${x} now=${now}/>`)}${!off.has('mood') && fold('mood', html`<${Moods} d=${d} x=${x}/>`)}
      ${due > 0 && html`<small>${due} ${due === 1 ? 'thing is' : 'things are'} due, for when you're ready.</small>`}<button class="line full" onClick=${() => putDay(d, { low: null })}>Show everything</button></section></div>`;
  }
  const cards = {
    brief: now && html`<${ResetCard}/><${Brief} x=${x}/>`, leave: now && html`<${LeaveCard}/>`, count: now && html`<${Countdown}/>`, lists: now && html`<${PinnedList}/>`, signs: now && html`<${SignsCard}/>`,
    plans: html`<${Plans} d=${d} now=${now}/>`, tomorrow: html`<${Tomorrow} now=${now}/>`,
    sleep: html`<${Sleep} key=${d} d=${d} x=${x}/>`, meds: html`<${Dose} k="meds" t="Daily meds" i="pill" d=${d} x=${x}/>`, vit: html`<${Dose} k="vit" t="Vitamins" i="leaf" d=${d} x=${x}/>`, adhd: html`<${Adhd} d=${d} x=${x} now=${now}/>`,
    weight: html`<div class="between"><div><${Name} i="scale">Weight<//><small>${L.has(x.wth) && x.wth === x.wt ? 'From Apple Health' : 'Only when you want to'}</small></div>
      <label class="kg"><${Auto} key=${d} id="weight" aria-label="Weight in kilograms" inputmode="decimal" placeholder="0.0" autocomplete="off" value=${x.wt} check=${(t) => { if (!t.trim()) return null; const n = L.number(t.replace(/^(\d+),(\d{1,2})$/, '$1.$2')); return n >= 20 && n <= 400 ? n : undefined; }} save=${(wt) => putDay(d, { wt })}/> kg</label></div>`,
    food: html`<div><${Name} i="food">What I ate<//>${now && lastAte() && html`<small id="last-ate">${lastAte()}</small>`}
      <${ByMeal} foods=${foods} d=${d} add="eat"/><${QuickFoods} d=${d} foods=${foods}/><${MealLink} foods=${foods}/></div>`,
    spent: html`<div><div class="between"><div><${Name} i="wallet">${now ? 'Spent today' : 'Spent this day'}<//><small>${L.peso(L.sum(bought))}</small></div>
      <button class="line" aria-label="Add purchase" title="Add purchase" onClick=${() => set({ edit: { col: 'spends', ...NEW(), date: now ? '' : d, from: now ? '' : d }, saved: null })}><${Icon} n="plus"/></button></div>
      ${bought.map((s) => html`<${Spend} key=${s.id} x=${{ ...s, c: s.cat, cal: s.c }}/>`)}</div>
    <button class="card wide greencard h-green" onClick=${() => { go('money'); set({ mv: 'Week' }); }}><small>Spent this week</small><strong>${L.peso(L.sum(wk))}</strong><small>${L.peso(L.sum(rows('spends').filter((s) => s.p === 'Atome' && L.inside(s.c, b))))} on this Atome bill</small>${laterOne(book().open).a > 0 && html`<small>${L.peso(laterOne(book().open).a)} on this SPayLater bill</small>`}</button>`,
    ...checkCards(d, x, now, spending), horo: now && html`<${Horoscope} short/>`, tarot: now && html`<${Tarot}/>` ,
  };
  for (const k in cards) cards[k] = fold(k, cards[k]);
  return html`${bar}${now && cardsOff('today').has('brief') && resetDue() && html`<div class="cols one"><section><${ResetCard}/></section></div>`}<${Cards} tab="today" cards=${cards} second="check"/><${Saved} d=${d}/>`;
}
// "Only what's left": a card with its answer folds to one line, once you've moved on to another one.
const LEFT = { d: null, hold: null }, onlyLeft = () => !!Store.data.prefs.get('main')?.left;
const FOLDS = { plans: 'todo', sleep: 'moon', meds: 'pill', vit: 'leaf', adhd: 'bolt', weight: 'scale', food: 'food', spent: 'wallet', mood: 'smile', levels: 'pulse', spending: 'wallet', workout: 'gym', habits: 'habit', smoke: 'cig', period: 'drop', journal: 'pencil' };
const spendingWords = { Less: 'Lower than usual', Usual: 'About usual', More: 'Higher than usual' };
const spendLevel = (d) => L.spendingComparison(d, spent()).level, spendSign = () => L.spendingUp(today(), spent());
const moodText = (x) => { const a = x.lo ?? x.hi, b = x.hi ?? x.lo; return a === b ? signed(a) : `${signed(Math.min(a, b))} to ${signed(Math.max(a, b))}`; };
function foldText(d, x, foods, bought, spending) { // what each filled card says, and nothing for one that still needs you
  const plans = plansOn(d), kc = eaten(foods), adhd = x.adhd || [], jr = x.jr?.trim();
  return {
    plans: plans.length && plans.every((p) => p.done) ? `${some(plans.length, 'plan')} done` : null, sleep: L.has(x.sleep) ? L.dur(x.sleep) : null, meds: x.meds, vit: x.vit,
    adhd: adhd.length ? `${some(adhd.length, 'dose')}${adhd.some(Boolean) ? ', ' + adhd.filter(Boolean).map(L.clock).join(', ') : ''}` : null, weight: L.has(x.wt) ? x.wt + ' kg' : null,
    food: foods.some((f) => !f.dk) ? [some(foods.filter((f) => !f.dk).length, 'food'), foods.some((f) => f.dk) && some(foods.filter((f) => f.dk).length, 'drink')].filter(Boolean).join(', ') + (kc ? `, ${kcal(kc)} kcal` : '') : null, spent: bought.length ? L.peso(L.sum(bought)) : null, mood: L.has(x.hi) || L.has(x.lo) ? moodText(x) : null,
    levels: ['en', 'fa', 'ir', 'ax'].every((k) => L.has(x[k])) ? ['en', 'fa', 'ir', 'ax'].map((k) => `${GUIDE[k].t.toLowerCase()} ${x[k]}`).join(', ') : null, spending: spendingWords[spending], workout: workText(x, true) || null, habits: habits().length && !HB.edit && habits().every((h) => habitsOf(x).includes(h.i)) ? `${some(habits().length, 'habit')} done` : null, smoke: smokes(x) === null ? null : String(smokes(x)), period: [flowText(x), symptomText(x)].filter(Boolean).join(', ') || null, journal: jr ? (jr.length > 60 ? jr.slice(0, 60) + '…' : jr) : null,
  };
}
const FOLDNAME = { levels: 'Levels', spending: 'Spending level', spent: 'Spent', food: 'Food', plans: 'Plans', journal: 'Note' };
function holdCard(k, el) { // keeps what you tapped in place while the card above it folds
  if (LEFT.hold === k) return; const y = el.getBoundingClientRect().top; LEFT.hold = k; draw();
  setTimeout(() => { if (!el.isConnected) return; const by = el.getBoundingClientRect().top - y; if (Math.abs(by) > 1) document.getElementById('main').scrollTop += by; });
}
function Fold({ k, say, d, x, now, children }) {
  const shut = !!say && LEFT.hold !== k, name = FOLDNAME[k] || CARDS.today.list.find((c) => c[0] === k)[1], open = (e) => { const box = e.currentTarget.closest('.foldin'); e.stopPropagation(); holdCard(k, box); };
  const more = { adhd: ['Took ADHD meds', () => putDay(d, { adhd: [...(x.adhd || []), now ? Date.now() : 0] })], food: ['Add food', (e) => { open(e); setTimeout(() => document.getElementById('eat')?.focus({ preventScroll: true }), 30); }], spent: ['Add purchase', () => set({ edit: { col: 'spends', ...NEW(), date: now ? '' : d, from: now ? '' : d }, saved: null })] }[k];
  return html`<div class="foldin" data-card=${k} onClickCapture=${shut ? null : (e) => holdCard(k, e.currentTarget)} onKeyUp=${shut ? null : (e) => { if (e.key === 'Tab') holdCard(k, e.currentTarget); }}>${shut ? html`<div class="todo foldline"><button class="item" aria-expanded="false" onClick=${open}><${Name} i=${FOLDS[k]} h=${hue('meds', k)}>${name}<//><small>${k === 'levels' ? html`<span class="hush">${say}</span><span class="foldlevels" aria-hidden="true">${['en', 'fa', 'ir', 'ax'].map((l) => html`<span key=${l}><${Icon} n=${RATED[l]} s="16"/>${x[l]}</span>`)}</span>` : k === 'journal' ? html`<${Rich} text=${say} inline/>` : say}</small></button>${more && html`<button class="line" aria-label=${more[0]} title=${more[0]} onClick=${more[1]}><${Icon} n="plus"/></button>`}</div>` : children}</div>`;
}
// Opening a past day from a chart, scrolled to what you tapped, and the way back to where you were.
const SPOT = { sleep: '#sleep-h', mood: '[aria-label="Mood"]', en: '[aria-label="Energy"]', fa: '[aria-label="Fatigue"]', ir: '[aria-label="Irritability"]', ax: '[aria-label="Anxiety"]', meds: '[aria-label="Daily meds"]', spending: '#spending-comparison', weight: '#weight', smoke: '#smoke', period: '#period', habits: '#habits', life: '#life-day' };
const CARDOF = { en: 'levels', fa: 'levels', ir: 'levels', ax: 'levels', life: 'journal' };
const openDay = (d, spot) => {
  const main = document.getElementById('main'), from = S.tab === 'today' ? S.from : { tab: S.tab, name: { back: 'Look back', health: { Sleep: 'Sleep', Workouts: 'Workouts', Food: 'Food', Mental: 'Mental health' }[S.hv] }[S.tab] || TABS.find((t) => t[0] === S.tab)?.[1] || 'where you were', y: main.scrollTop, keep: { view: S.view, back: S.back, wr: S.wr, hv: S.hv, so: S.so, fw: S.fw } };
  S.day = d === today() ? null : d; S.done = null; go('today'); Object.assign(LEFT, { d: viewDay(), hold: CARDOF[spot] || spot || null }); set({ from, full: spot && !['sleep', 'meds', 'mood'].includes(spot) ? d : null });
  if (spot) setTimeout(() => { const el = document.querySelector('#main ' + SPOT[spot]), box = el?.closest('.line6, .foldin') || el?.closest('section > *') || el; if (!box) return; box.scrollIntoView({ block: 'center' }); box.classList.add('lit'); setTimeout(() => box.classList.remove('lit'), 1800); }, 60);
};
function goBack() { const f = S.from; if (!f) return; S.day = null; go(f.tab); set(f.keep); setTimeout(() => { document.getElementById('main').scrollTop = f.y; }, 30); }
const HELP = 'Please reach out to your care team or someone you trust today. In the Philippines, the NCMH crisis line is 1553, day or night.';
const GUIDE = {
  mood: { t: 'Mood', ask: 'How much did it change what I could do today?', of: {
    4: "Extremely high. I couldn't manage my usual day, or people said I needed help.",
    3: 'High. Racing or restless enough that I was less focused, or other people noticed.',
    2: 'Clearly up. Chattier, more active or full of ideas, but my day still went fine.',
    1: "Slightly up. A little more cheerful or energetic than usual. Probably only I'd notice.",
    0: 'Steady. Ordinary ups and downs.',
    '-1': "Slightly down. A bit flat or tired of things. Probably only I'd notice.",
    '-2': 'Clearly down. Sad, heavy or unmotivated, but I still got through my day.',
    '-3': 'Low. Things took much more effort, I skipped some, or other people noticed.',
    '-4': "Extremely low. I couldn't manage my usual day, or I needed help." } },
  en: { t: 'Energy', ask: 'How much drive did I have to do things?', of: ["None. I couldn't get myself going.", 'Very low. I only managed the basics.', 'Low. Slow to start, but I got some things done.', 'My usual. Enough for a normal day.', 'More than usual. Easy to start things, and to keep going.', 'Far more than usual. Restless, or going on little sleep without feeling tired.'] },
  fa: { t: 'Fatigue', ask: 'How worn out was my body or mind?', of: ['Rested.', 'Barely tired.', 'A bit tired. It went away with a break.', 'Tired. I had to push through some of the day.', 'Worn out. I had to rest much more than usual.', "Exhausted. I couldn't do my usual things, even after resting."] },
  ir: { t: 'Irritability', ask: 'Did it come out at people?', of: ['None. Things rolled off me.', 'Barely there.', 'A bit snappy, or annoyed but quiet about it.', 'Noticeable, but I could manage it.', 'Hard to hold back.', 'Snapping at people or things, or it led to a fight.'] },
  ax: { t: 'Anxiety', ask: 'Could I set the worry aside?', of: ['Calm.', 'A flicker of worry that passed.', 'Some worry, and I could set it aside.', 'It kept coming back, but I got on with my day.', 'Hard to set aside. It got in the way of focus, rest or plans.', "Overwhelming. Panic, or I couldn't do what I needed to."] },
};
const Help = ({ k }) => html`<button class="help" aria-label=${'What the ' + GUIDE[k].t.toLowerCase() + ' numbers mean'} title="What the numbers mean" onClick=${() => set({ guide: k })}><${Icon} n="help" s="18"/></button>`;
const Means = ({ k, v }) => L.has(v) && html`<small role="status">${GUIDE[k].of[v]}</small>`;
const WORK = [['lift', 'Weights', 'gym'], ['cardio', 'Cardio', 'run'], ['dance', 'Dance', 'music'], ['yoga', 'Yoga', 'yoga']], noKind = (x) => !WORK.some(([k]) => x[k]);
// brief: without the song, coach and studio, for the page you print.
const workText = (x, brief) => [x.lift && 'Weights', x.cardio && 'Cardio', x.dance && 'Dance' + (((d) => d && ' (' + d + ')')((brief ? [] : Object.values(danceOf(x))).filter(Boolean).join(', '))), x.yoga && 'Yoga', x.wo === 'Yes' && noKind(x) && 'Yes'].filter(Boolean).join(', ');

function Guide() {
  const ref = useRef(), k = S.guide, g = GUIDE[k], mood = k === 'mood';
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} aria-label=${g.t + ', what the numbers mean'} onClose=${() => set({ guide: null })}><div class="stack guide"><h2>${g.t}</h2>
    <p>${g.ask} Go by what happened, not by how strong it felt. If you're between two numbers, your first guess is fine.</p>
    <div>${(mood ? [...MOODS].reverse() : LEVELS).map((n) => html`<div class="mean" key=${n}><span ...${mood ? { style: `background:var(--m${n + 4});color:var(--mi)` } : level(k, n)}>${mood ? signed(n) : n}</span><small>${g.of[n]}</small></div>`)}</div>
    ${mood && html`<p>If a day reaches +4 or -4: ${HELP}</p>`}
    <button class="main" onClick=${() => ref.current.close()}>Close</button></div></dialog>`;
}

// One row for the day's mood. One tap is the same all day, a second one makes it a range. Saved as the highest and the lowest.
function pickMood(x, n) {
  const a = x.lo ?? x.hi, b = x.hi ?? x.lo; if (!L.has(a)) return { hi: n, lo: n };
  const lo = Math.min(a, b), hi = Math.max(a, b);
  if (lo === hi) return n === lo ? { hi: null, lo: null } : { hi: Math.max(n, lo), lo: Math.min(n, lo) };
  if (n === hi) return { hi: lo, lo }; if (n === lo) return { hi, lo: hi };
  return Math.abs(n - hi) <= Math.abs(n - lo) ? { hi: n, lo } : { hi, lo: n };
}
function Moods({ d, x }) {
  const a = x.lo ?? x.hi, b = x.hi ?? x.lo, any = L.has(a), lo = any ? Math.min(a, b) : null, hi = any ? Math.max(a, b) : null, range = any && lo !== hi;
  const fresh = () => L.today5(Store.data.days.get(d)) || {};
  return html`<div><div class="between"><span class="name"><${Rated} k="mood"/>Mood</span><${Help} k="mood"/></div><div class="pick mood" role="group" aria-label="Mood" style="--n:9">${MOODS.map((n) => { const end = n === lo || n === hi, inside = range && n >= lo && n <= hi; return html`<button key=${n} class=${(inside ? 'in' : '') + (inside && n === lo ? ' lowend' : '') + (inside && n === hi ? ' highend' : '')} style=${`background:var(--m${n + 4})`} aria-pressed=${end} onClick=${() => putDay(d, pickMood(fresh(), n))}>${signed(n)}</button>`; })}</div>
    ${!any ? html`<div class="between"><small>Very low</small><small>Steady</small><small>Very high</small></div><small>Tap one. If it changed during the day, tap a second one.</small>` : range ? html`<small role="status" class="moodsay"><b>Highest, ${signed(hi)}</b> ${GUIDE.mood.of[hi]}</small><small class="moodsay"><b>Lowest, ${signed(lo)}</b> ${GUIDE.mood.of[lo]}</small>` : html`<${Means} k="mood" v=${hi}/><small class="quiet">Tap another one if it changed during the day.</small>`}</div>${any && (Math.abs(hi) === 4 || Math.abs(lo) === 4) && html`<div class="tip"><p>${HELP}</p></div>`}`;
}
// Cigarettes in a day. smk holds a time for each, 0 when it isn't known. [] is none, and nothing saved is not logged.
const smokes = (x) => Array.isArray(x.smk) ? x.smk.length : null;
function Smoke({ d, x, now }) {
  const n = smokes(x), last = n && x.smk[n - 1], put = (l) => putDay(d, { smk: l });
  return html`<div id="smoke"><div class="between"><div><${Name} i="cig">Cigarettes<//><small>${n === null ? 'Not logged' : n === 0 ? 'None' : last ? `Last at ${L.clock(last)}` : now ? 'Today' : 'That day'}</small></div>
    <div class="step"><button aria-label="Take one off" title="Take one off" disabled=${n === null} onClick=${() => put(n ? x.smk.slice(0, -1) : null)}><${Icon} n="minus"/></button><output aria-label="Cigarettes" role="status">${n ?? '–'}</output><button aria-label="Add a cigarette" title="Add one" onClick=${() => put([...(x.smk || []), now ? Date.now() : 0])}><${Icon} n="plus"/></button></div></div>${n === null && html`<button class="link quiet" onClick=${() => put([])}>None ${now ? 'today' : 'that day'}</button>`}</div>`;
}
// Where the day is next to your usual: the soft band is your usual range, the line is this day.
function SpendingCard({ c, now }) {
  const top = Math.max(c.high * 1.6, c.current * 1.08, 1), at = (v) => Math.min(100, v / top * 100).toFixed(1) + '%', word = c.level ? spendingWords[c.level] + (now && c.level === 'Less' ? ' so far' : '') : 'Learning your usual';
  return html`<div id="spending-comparison" role="group" aria-label=${`Spending comparison: ${word}`}><div class="between"><${Name} i="wallet">Spending<//><b>${word}</b></div>
    ${c.level && html`<div class="spendbar" aria-hidden="true"><i style=${`left:${at(c.low)};width:calc(${at(c.high)} - ${at(c.low)})`}></i><u style=${`left:${at(c.current)}`}></u></div>`}
    <small>${L.peso(c.current)} ${now ? 'so far today' : 'that day'}. ${!c.level ? `This compares with your last 30 days once there is a week of purchases to go by.` : c.buys ? `You don't buy something most days. When you do, it's usually about ${L.peso(c.typical)}.` : `Your usual day is ${L.peso(Math.round(c.low))} to ${L.peso(Math.round(c.high))}.`}</small></div>`;
}
function checkCards(d, x, now, spending) {
  const scale = (k) => html`<div key=${k}><div class="line6"><span class="between"><span class="name"><${Rated} k=${k}/>${GUIDE[k].t}</span><${Help} k=${k}/></span><div class="pick levels" role="group" aria-label=${GUIDE[k].t} style="--n:6">${LEVELS.map((n) => html`<button type="button" key=${n} ...${level(k, n)} aria-pressed=${x[k] === n} onClick=${() => putDay(d, { [k]: x[k] === n ? null : n })}>${n}</button>`)}</div></div><${Means} k=${k} v=${x[k]}/></div>`;
  return {
    mood: html`<div><h2>${now ? 'How was your day?' : 'How was that day?'}</h2><p>Tap what fits. Skip anything you like.</p></div><${Moods} d=${d} x=${x}/>`,
    levels: html`${['en', 'fa', 'ir', 'ax'].map(scale)}`,
    spending: html`<${SpendingCard} c=${spending} now=${now}/>`,
    workout: html`<div><${Name} i="gym">Workout<//><div class="pick work" role="group" aria-label="Workout" style="--n:4">${WORK.map(([k, t, i]) => html`<button key=${k} class=${hue('work', k).trim() || null} aria-pressed=${!!x[k]} onClick=${() => putDay(d, { [k]: x[k] ? null : true })}><${Icon} n=${i}/><span>${t}</span></button>`)}</div>
      <${Burned} d=${d} x=${x}/>${x.dance && html`<${DanceDetails} d=${d} x=${x}/>`}</div>`,
    habits: html`<${Habits} key=${d} d=${d} x=${x} now=${now}/>`, smoke: html`<${Smoke} d=${d} x=${x} now=${now}/>`, period: html`<${PeriodCard} d=${d} x=${x}/>`,
    journal: html`<div><label for="journal"><b>Anything to remember?</b></label><${Auto} area key=${d} id="journal" rows="4" placeholder="One line is plenty" value=${x.jr} save=${(jr) => putDay(d, { jr })}/><${LifeDay} d=${d}/></div>`,
  };
}
function Saved({ d }) {
  const ok = S.done === d && (!Store.busy() || (Store.kept() && !navigator.onLine));
  return html`<div class="cols one saved"><button class="main" onClick=${() => set({ done: d })}>${ok ? html`<${Icon} n="check"/>${Store.busy() ? 'Saved on this device' : 'Saved. Sleep well.'}` : S.done === d && !Store.error ? 'Saving…' : html`<${Icon} n="check"/>Save`}</button></div>`;
}

const openSpend = (x) => set({ edit: { col: 'spends', ...x, c: ICON[x.cat] ? x.cat : x.c, a: String(L.cents((x.full ?? x.a) - (x.sp?.fee || 0))), ln: x.sp?.n || 1, lf: x.sp?.fee ? String(x.sp.fee) : '', date: x.d, was: x.d, ...openSplit(x.split), back: x.back || null }, saved: null });
const Spend = ({ x, sub }) => html`<button class="item" onClick=${() => openSpend(x)}><i class=${'lead' + hue('cat', x.c)}><${Icon} n=${ICON[x.c]} s="18"/></i><span>${x.n || x.c}${x.split && html` <${Love} later=${x.split.how === 'later'}/>`}<small class="paid">${sub || html`${x.c}, ${PAY[x.p] && html`<${PAY[x.p]} s="14"/>`}${x.p === 'SPayLater' ? laterSays({ ...x, a: x.full ?? x.a, c: x.cal || x.d }) : x.p}${x.sp?.gone ? '' : x.full ? `, your part of ${L.peso(x.full)}` : x.split?.how === 'later' ? ', to split' : ''}`}</small></span><i title=${x.k}><${Icon} n=${ICON[x.k]} s="15"/></i><b>${L.peso(x.a)}</b></button>`;
function SpendFields({ f, on, pre }) {
  const put = (k) => (v) => on({ ...f, [k]: v });
  const total = f.split === 'items' ? totalOf(f) : null, noItem = f.split === 'items' && usedItems(f).some((i) => !(L.number(i.a) >= 0));
  return html`${S.saved && html`<p class="savedline" role="status"><${Icon} n="check" s="18"/><span>${S.saved}</span></p>`}<label for=${pre + 'item'}><b>What did you buy?</b></label>
    <${Suggest} id=${pre + 'item'} col="spends" placeholder="Iced coffee" value=${f.n} onText=${(v) => { S.bad = false; S.saved = null; put('n')(v); }} note=${(x) => `${L.peso(x.a)}, ${x.p}`}
      onPick=${(x) => { S.bad = false; on(f.id ? { ...f, n: x.n } : { ...f, n: x.n, a: String(x.a), c: x.cat, p: x.p }); }}/>
    <input id=${pre + 'amount'} class="big" aria-label="Amount in pesos" inputmode="decimal" placeholder="₱ Amount" autocomplete="off" readonly=${total !== null} aria-invalid=${S.bad && !(totalOf(f) > 0)} value=${total === null ? f.a : total > 0 ? String(total) : ''} onInput=${(e) => { S.bad = false; put('a')(e.target.value); }}/>
    ${S.bad && html`<p role="alert">${f.p === 'SPayLater' && !(laterFee(f) >= 0) ? 'Check the fee, like 12 or 12.50.' : noItem ? 'Add a price for each item, like 180.' : f.split === 'items' && !(totalOf(f) > 0) ? 'Add the prices of what you ordered, and check the discount.' : L.number(f.a) > 0 ? 'Add what it is, so you remember it tomorrow.' : 'Add an amount, like 180 or 59.50.'}</p>`}
    <${Pick} cls="catrow" label="Category" part="cat" clear=${false} opts=${CATS} value=${f.c} onPick=${put('c')}/><${Pick} over cls="payrow" label="Paid with" clear=${false} opts=${PAYS} value=${f.p} onPick=${put('p')}/>${f.p === 'SPayLater' && html`<${LaterFields} f=${f} on=${on} pre=${pre}/>`}
    <div class="kindrow"><div class="pick" role="group" aria-label="Planned or impulse" style="--n:2">${KINDS.map((k) => html`<button type="button" key=${k} aria-label=${k} aria-pressed=${f.k === k} onClick=${() => put('k')(k)}><${Icon} n=${ICON[k]} s="17"/>${k}</button>`)}</div><${SplitHeart} f=${f} on=${on}/></div><${SplitFields} pre=${pre} f=${f} on=${on}/>
    <label class="between"><span>Date</span><input id=${pre + 'date'} class="date" type="date" max=${L.calDay(Date.now())} value=${f.date || today()} onInput=${(e) => put('date')(e.target.value)}/></label>`;
}
// Clears the form for the next purchase, and says what was saved.
function another(f, saved) {
  set({ edit: { col: 'spends', ...NEW(), date: f.from || '', from: f.from, many: true }, saved, bad: false });
  setTimeout(() => { const el = document.getElementById('edit-item'); el?.focus({ preventScroll: true }); el?.closest('dialog')?.scrollTo({ top: 0 }); }, 30);
}
function saveSpend(e, f, id) {
  e.preventDefault();
  const a = totalOf(f), t = today(), part = f.split && splitOf(f);
  if (!(a > 0) || (part && !(part.their >= 0))) return set({ bad: true });
  const doc = { n: f.n.trim(), a, c: f.c, p: f.p, k: f.k };
  // d: the day it is grouped under. c: the calendar date, which decides the Atome bill.
  if (!id) { const now = Date.now(), own = f.date && f.date !== t; Store.put('spends', uid(), { n: doc.n, a, cat: f.c, p: f.p, k: f.k, d: own ? f.date : t, c: own ? f.date : L.calDay(now), t: now, ...saveSplit(f), ...saveLater(f) }); const said = `Saved: ${doc.n || f.c}, ${L.peso(a)}${f.split === 'later' ? '. It\'s on your To split list' : part ? `. Your part is ${L.peso(part.mine)}` : ''}`; if (f.tryId || f.quick) { if (f.tryId) Store.remove('tries', f.tryId); else S.buy = ''; set({ edit: null, bad: false }); return toast(said); } another(f, said); }
  else { const moved = f.date && f.date !== f.was; Store.put('spends', id, { n: doc.n, a, cat: f.c, p: f.p, k: f.k, ...(moved ? { d: f.date, c: f.date } : {}), ...saveSplit(f), ...saveLater(f) }); set({ edit: null }); }
}
const Bars = ({ list, part, pay, say = L.peso }) => { const max = Math.max(1, ...list.map((b) => b[1])); return html`<div class="bars">${list.map(([l, a]) => html`<div key=${l}><span>${pay && PAY[l] ? html`<span class="paid"><${PAY[l]} s="18"/>${l}</span>` : l}</span><i data-pay=${pay ? l : null} class=${hue(part, l).trim() || null}><u style=${`width:${a / max * 100}%`}></u></i><b>${say(a)}</b></div>`)}</div>`; };
const group = (list, key, keys) => keys.map((k) => [k, L.sum(list.filter((x) => x[key] === k))]).filter((g) => g[1]).sort((a, b) => b[1] - a[1]);

// The views on Money's top row. Hiding one is for this device only, and a link can still open it.
const MONEYVIEWS = ['Day', 'Week', 'Month', 'Bills', 'Plan'], moneyOff = () => { const off = (keep.get('moneyoff') || []).map((v) => v === 'Atome' ? 'Bills' : v); // Bills was the Atome view before
  return MONEYVIEWS.every((v) => off.includes(v)) ? [] : off; }, moneyShown = () => MONEYVIEWS.filter((v) => !moneyOff().includes(v));
function MoneySetting() {
  const off = moneyOff(), flip = (v) => { const next = off.includes(v) ? off.filter((x) => x !== v) : [...off, v]; if (!keep.set('moneyoff', next)) toast("This browser won't keep that."); if (next.includes(S.mv)) Object.assign(S, { mv: moneyShown()[0], off: 0 }); draw(); };
  return html`<div id="money-views"><b>On the top row</b><small>For this device only. Hiding one keeps everything in it.</small>${MONEYVIEWS.map((v) => html`<label class="check1" key=${v}><input type="checkbox" role="switch" checked=${!off.includes(v)} disabled=${moneyShown().length === 1 && !off.includes(v)} onChange=${() => flip(v)}/><span>${v}</span></label>`)}</div>`;
}
const MoneyViews = () => html`<${Pick} top over tight label="View" clear=${false} opts=${MONEYVIEWS.filter((v) => v === S.mv || moneyShown().includes(v))} value=${S.mv} onPick=${(v) => { BL.page = ''; set({ mv: v, off: 0 }); }}/>`;
function Money() {
  if (S.mv === 'Plan') return html`<${PlanView}/>`; if (S.mv === 'Bills') return html`<${BillsView}/>`;
  const all = spent().sort((a, b) => a.d === b.d ? b.t - a.t : a.d < b.d ? 1 : -1), t = today(), { mv, off } = S;
  const range = mv === 'Week' ? L.week(t, off) : mv === 'Month' ? L.month(t, off) : { from: t, to: t }, list = all.filter((x) => L.inside(x.d, range));
  const span = L.short(range.from) + ' to ' + L.short(range.to), impulse = L.sum(list.filter((x) => x.k === 'Impulse'));
  const title = { Day: 'Spent today', Week: off ? span : 'This week, ' + span, Month: off ? L.say(range.from, { month: 'long', year: 'numeric' }) : L.say(t, { month: 'long' }) + ' so far' }[mv];
  const dates = [...new Set(all.map((x) => x.d))], show = (x) => ({ ...x, c: x.cat, cal: x.c }), was = mv === 'Month' && monthBefore(all, t, off), owing = L.sum(list.filter((x) => x.p === 'SPayLater' || x.p === 'Atome').map((x) => ({ a: x.full ?? x.a })));
  const beside = was && was.list.length > 0 && L.cents(L.sum(list) - L.sum(was.list)), than = beside === false || beside === null ? '' : beside === 0 ? `The same as ${was.name}, ` : `${L.peso(Math.abs(beside))} ${beside > 0 ? 'more' : 'less'} than ${was.name}, `;
  return html`<header class="money"><${MoneyViews}/>
    <div class="between"><p>${title}</p><div class="arrows">${mv !== 'Day' && html`<button aria-label="Earlier" title="Earlier" onClick=${() => set({ off: off - 1 })}><${Icon} n="left"/></button><button aria-label="Later" title="Later" disabled=${!off} onClick=${() => set({ off: off + 1 })}><${Icon} n="right"/></button>`}<${Arrange} tab="money"/></div></div>
    <h1 class="sum">${L.peso(L.sum(list))}</h1><p>${than ? than + (impulse > 0 ? `${L.peso(impulse)} was impulse` : 'none of it impulse') : `${L.peso(impulse)} of it was impulse`}</p></header>
  ${mv === 'Day' ? html`<${Cards} tab="money" cards=${{ perday: html`<${PerDay}/>`, add: html`<${QuickBuy}/>`, tosplit: html`<${ToSplit}/>`, owed: html`<${Owed}/>`, shared: html`<${SharedWithMe}/>`, log: html`<div class="log">${!all.length && html`<p>Your purchases will show here, grouped by day.</p>`}${dates.slice(0, S.more).map((d) => { const l = all.filter((x) => x.d === d); return html`<div key=${d}><div class="between tight"><b>${L.dayName(d, t)}</b><b>${L.peso(L.sum(l))}</b></div>${l.map((x) => html`<${Spend} key=${x.id} x=${show(x)}/>`)}</div>`; })}
    ${dates.length > S.more && html`<button class="line full" onClick=${() => set({ more: S.more + 20 })}>Show earlier days</button>`}</div>` }}/>` : html`<div class="cols">
  ${mv === 'Week' && html`<section><b>Each day</b><${Bars} list=${[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = L.addDays(range.from, n); return [L.say(d, { weekday: 'short' }) + ' ' + L.parse(d).getDate(), L.sum(list.filter((x) => x.d === d))]; })}/></section><section><b>What it went to</b>${list.length ? html`<${Bars} part="cat" list=${group(list, 'cat', CATS)}/>` : html`<p>Nothing logged for this week.</p>`}</section>`}
  ${mv === 'Month' && html`<section><b>What it went to</b>${list.length || was.list.length ? html`<${BesideBars} now=${list} was=${was}/>` : html`<p>Nothing logged for this month.</p>`}</section>`}
  ${mv === 'Month' && list.length > 0 && html`<section><b>How you paid</b><${Bars} pay list=${group(list, 'p', PAYS)}/>${owing > 0 && html`<small id="month-owing">${L.peso(owing)} went on ${['SPayLater', 'Atome'].filter((p) => list.some((x) => x.p === p)).join(' and ')}, to pay in later months.</small>`}</section>`}</div>`}`;
}
// The month before. While a month is still running, only the same days of the one before count.
function monthBefore(all, t, off) {
  const r = L.month(t, off - 1), last = L.addDays(r.from, L.parse(t).getDate() - 1), to = off || last > r.to ? r.to : last, name = L.say(r.from, { month: 'long' });
  return { list: all.filter((x) => L.inside(x.d, { from: r.from, to })), name: to === r.to ? name : `${name} 1${to > r.from ? ' to ' + L.parse(to).getDate() : ''}` };
}
function BesideBars({ now, was }) {
  const of = (l, c) => L.sum(l.filter((x) => x.cat === c)), all = CATS.map((c) => [c, of(now, c), of(was.list, c)]).filter((x) => x[1] || x[2]).sort((a, b) => b[1] - a[1] || b[2] - a[2]), max = Math.max(1, ...all.flatMap((x) => [x[1], x[2]]));
  return html`<div class="bars beside">${all.map(([c, a, b]) => html`<div key=${c}><span>${c}</span><i class=${hue('cat', c).trim() || null}><u style=${`width:${a / max * 100}%`}></u>${was.list.length > 0 && html`<u class="was" title=${`${was.name}: ${L.peso(b)}`} style=${`width:${b / max * 100}%`}></u>`}</i><b>${L.peso(a)}</b></div>`)}</div>${was.list.length > 0 && html`<div class="keys"><small><u class="was"></u>${was.name}</small></div>`}`;
}
// One line on Day, like "desk fan 750 spay". It fills in the form, and you check it there before it saves.
function QuickBuy() {
  const open = (x) => set({ edit: { col: 'spends', ...NEW(), ...x, quick: true }, saved: null, bad: false });
  const add = (e) => { e.preventDefault(); const text = S.buy.trim(), months = /\s*\b(?:(?:in|over|for)\s+)?([13])\s*(?:x|×|mos?|months?)(?=\s|$)/i, m = text.match(months), x = text ? spendFrom(m ? text.replace(months, '') : text) : null, later = m && +m[1] === 3; open(x ? { n: x.n, a: x.a > 0 ? String(x.a) : '', c: x.cat, p: later ? 'SPayLater' : x.p, k: x.k, ln: later ? 3 : 1 } : {}); };
  return html`<form class="quickbuy" onSubmit=${add}><label for="item"><b>What did you buy?</b></label><div class="add"><${Suggest} id="item" col="spends" placeholder="Desk fan 750 spay" value=${S.buy} onText=${(buy) => set({ buy })} note=${(x) => `${L.peso(x.a)}, ${x.p}`} onPick=${(x) => open({ n: x.n, a: String(x.a), c: x.cat, p: x.p })}/><button class="main" aria-label="Add purchase" title="Add"><${Icon} n="plus"/></button></div><small>It fills in the rest, and you check it before it saves.</small></form>`;
}

// i: the icon beside the title, which also colors what is in the boxes. part and pk: the color switch it follows, if not the one for icons.
const Grid = ({ title, days, cls, k, i, part = 'icons', pk = i, children }) => html`<div>${k ? html`<span class="name"><${Rated} k=${k}/>${title}</span>` : html`<${Name} i=${i} h=${part === 'icons' ? '' : hue(part, pk)}>${title}<//>`}<div class=${'grid ' + cls + (i && hueOn(part) ? ' dyed h-' + HUES[part].of[pk] : '')} role="group" aria-label=${title}>${days.map(children)}</div></div>`;
// Every box opens its day, empty ones too, at the card it belongs to.
const Cell = ({ d, spot, say, cls = '', style, children }) => { const text = `${L.short(d)}: ${say || 'nothing logged'}`; return html`<button type="button" class=${`cell ${cls}${lifeMark(d)}${periodMark(d)}`} style=${style} title=${text} aria-label=${text + '. Open this day'} onClick=${() => openDay(d, spot)}>${children}</button>`; };
// The longer you slept, the stronger the lavender.
const sleepShade = (h) => `--v:${Math.round(Math.min(1, Math.max(0.12, (h - 2.5) / 6.5)) * 100)}%`;
const Views = () => html`<div class="views5"><${Pick} top icons label="View" clear=${false} opts=${['Days', 'Week', 'Analysis']} value=${S.view === 'Recap' ? 'Week' : S.view === 'Ask' ? 'Days' : S.view} onPick=${(view) => set({ view, back: 0, wr: 0, msg: '' })}/></div>`;
function Back() {
  if (S.view === 'Analysis') return html`<${Analysis}/>`;
  if (S.view === 'Week') return html`<${WeekReport}/>`;
  if (S.view === 'Recap') return html`<${Recap}/>`;
  const t = today(), end = L.addDays(t, S.back * 14), list = [...Array(14)].map((_, n) => L.addDays(end, n - 13)), D = daysObj(), get = (d) => D[d] || {}, purchases = spent();
  const spendingLevels = Object.fromEntries(list.map((d) => [d, d > t ? null : L.spendingComparison(d, purchases).level]));
  const purchaseDays = new Set(purchases.map((p) => p.d)), p = L.patterns(D, t, L.spendingUp(t, purchases)), usual = p.usual, wts = list.map((d) => get(d).wt).filter(L.has), lo = Math.min(...wts), hi = Math.max(...wts);
  const any = list.some((d) => D[d] || purchaseDays.has(d)), w = p.found, join = { sleep: `Sleep was at least an hour under your usual ${L.dur(usual)}`, irritability: 'Irritability was higher than your usual', spending: 'The last three days cost at least twice your usual three days' };
  const head = w[0] === 'sleep' ? 'Three shorter nights in a row' : w[0] === 'irritability' ? 'Irritability has been up' : 'Spending has been up';
  return html`<header><${Views}/><div class="between"><h1>${S.back ? 'Earlier days' : 'Your last 14 days'}</h1><div class="arrows"><button id="pick-month" aria-label="Open a day on the month" title="Open a day on the month" aria-haspopup="dialog" onClick=${() => { Store.need('days'); set({ jump: Math.min(0, monthsTo(end)) }); }}><${Icon} n="cal"/></button><button aria-label="Earlier" title="Earlier" onClick=${() => set({ back: S.back - 1 })}><${Icon} n="left"/></button><button aria-label="Later" title="Later" disabled=${!S.back} onClick=${() => set({ back: S.back + 1 })}><${Icon} n="right"/></button><${Arrange} tab="back"/></div></div><p>${L.short(list[0])} to ${L.short(end)}</p><div class="todaydays"><${DayRow} at=${S.back ? null : t} end=${end} has=${new Set(list.filter((d) => D[d] || purchaseDays.has(d)))} what="has something logged" on=${openDay} label="Choose a day to open"/></div></header>
  ${!any ? html`<div class="cols one"><section><p>Nothing logged in these days yet. Your check-ins will fill this in.</p></section></div>` : html`<${Cards} tab="back" cards=${{
    life: html`<${LifeRow} days=${list}/>`,
    mood: html`<${Grid} k="mood" title="Mood, lowest to highest each day" days=${list} cls="moodg">${(d) => { const x = get(d), a = x.lo ?? x.hi, b = x.hi ?? x.lo; if (!L.has(a)) return html`<${Cell} key=${d} d=${d} spot="mood"/>`; const l = Math.min(a, b), h = Math.max(a, b); return html`<${Cell} key=${d} d=${d} spot="mood" say=${'mood ' + (l === h ? signed(l) : `${signed(l)} to ${signed(h)}`)}><u style=${`top:${50 - h * 10 - 6}px;height:${12 + (h - l) * 10}px;background:linear-gradient(to top,var(--m${l + 4}),var(--m${h + 4}))`}></u><//>`; }}<//>`,
    sleep: html`<${Grid} k="sleep" title="Sleep, hours and minutes" days=${list} cls="sleepg">${(d) => { const { sleep: v, slk } = get(d), est = slk === 'Estimate', m = Math.round(v * 60); return html`<${Cell} key=${d} d=${d} spot="sleep" say=${L.has(v) && `slept ${L.dur(v)}${est ? ', estimate' : slk ? ', recorded' : ''}`}>${L.has(v) && html`<u class=${'sl' + (est ? ' est' : '')} style=${`${sleepShade(v)};height:${Math.max(34, Math.min(v, 12) * 8)}px`}>${Math.floor(m / 60)}<small>${String(m % 60).padStart(2, '0')}</small></u>`}<//>`; }}<//>
    ${list.some((d) => get(d).slk === 'Estimate' && L.has(get(d).sleep)) && html`<small>A dashed outline means the sleep was an estimate.</small>`}`,
    ...Object.fromEntries([['energy', 'en'], ['fatigue', 'fa'], ['ir', 'ir'], ['anxiety', 'ax']].map(([card, k]) => [card, html`<${Grid} k=${k} title=${GUIDE[k].t + ', 0 to 5'} days=${list} cls="cells">${(d) => { const v = get(d)[k]; return html`<${Cell} key=${d} d=${d} spot=${k} say=${L.has(v) && `${GUIDE[k].t.toLowerCase()} ${v}`} ...${L.has(v) ? { cls: level(k, v).class, style: level(k, v).style } : {}}>${v ?? ''}<//>`; }}<//>`])),
    meds: html`<${Grid} i="pill" part="meds" pk="meds" title="Daily meds" days=${list} cls="cells">${(d) => { const v = get(d).meds; return html`<${Cell} key=${d} d=${d} spot="meds" say=${v && 'daily meds ' + v.toLowerCase()} cls=${v ? 'on' + (v === 'Skipped' ? ' off' : '') : ''}>${v && html`<${Icon} n=${ICON[v]} s="14"/>`}<//>`; }}<//>`,
    spending: html`<${Grid} i="wallet" title="Spending, next to your usual" days=${list} cls="cells">${(d) => { const v = spendingLevels[d]; return html`<${Cell} key=${d} d=${d} spot="spending" say=${v && 'spending ' + spendingWords[v].toLowerCase()} cls=${v === 'More' ? 'hot' : v === 'Less' ? 'off' : v ? 'on' : ''}>${v && html`<${Icon} n=${ICON[v]} s="14"/>`}<//>`; }}<//>`,
    weight: wts.length > 0 && html`<${Grid} i="scale" title=${`Weight, ${lo === hi ? lo : lo + ' to ' + hi} kg`} days=${list} cls="weightg">${(d) => { const v = get(d).wt; return html`<${Cell} key=${d} d=${d} spot="weight" say=${L.has(v) && v + ' kg'}>${L.has(v) && html`<u style=${`top:${hi === lo ? 24 : 8 + (hi - v) / (hi - lo) * 34}px`}></u>`}<//>`; }}<//>`,
    habits: html`<${HabitGrids} days=${list} get=${get}/>`,
    smoke: list.some((d) => smokes(get(d)) !== null) && (() => { const most = Math.max(1, ...list.map((d) => smokes(get(d)) || 0)); return html`<${Grid} i="cig" title="Cigarettes each day" days=${list} cls="sleepg smokeg">${(d) => { const v = smokes(get(d)); return html`<${Cell} key=${d} d=${d} spot="smoke" say=${v !== null && some(v, 'cigarette')}>${v !== null && html`<u style=${`height:${20 + v / most * 72}px`}>${v}</u>`}<//>`; }}<//>`; })(),
    period: html`<${PeriodGrid} days=${list} get=${get}/>`,
    tip: html`${!S.back && html`<div class="tip">${w.length ? html`<b>${head}</b><p>${w.map((k) => join[k] + '. ').join('')}It may be worth a look with your care team.</p>` : p.ready ? html`<b>Close to your usual</b><p>No three-day change in sleep, irritability or spending. Your usual sleep is about ${L.dur(usual)}. How you feel matters more than this chart.</p>` : html`<b>Learning your usual</b><p>After about eight days of logging, this will point out when sleep, irritability or spending shifts for a few days.</p>`}</div>`}`,
  }}/>`}`;
}
const AVG = { sleep: L.dur, nextSleep: L.dur, spent: (v) => L.peso(Math.round(v)), mood: (v) => signed(Math.round(v * 10) / 10 || 0) }, avg = (k, v) => k === 'active' ? String(v) : (AVG[k] || ((n) => n.toFixed(1)))(v);
function sumUp(facts, span) {
  const out = [], of = Object.fromEntries(facts.filter((f) => f.before !== null).map((f) => [f.key, f])), gap = (k) => of[k] ? of[k].now - of[k].before : 0;
  if (!Object.keys(of).length) return `Once there are entries from the ${span} days before too, this compares the two.`;
  if (Math.abs(gap('sleep')) >= 0.5) out.push(`slept about ${L.dur(Math.abs(gap('sleep')))} ${gap('sleep') < 0 ? 'less' : 'more'} a night`);
  if (Math.abs(gap('mood')) >= 0.5) out.push(`had ${gap('mood') < 0 ? 'lower' : 'higher'} moods`);
  [['en', 'energy'], ['fa', 'fatigue'], ['ir', 'irritability'], ['ax', 'anxiety']].forEach(([k, t]) => { if (Math.abs(gap(k)) >= 0.65) out.push(`had ${gap(k) < 0 ? 'less' : 'more'} ${t}`); });
  if (Math.abs(gap('active')) >= 2) out.push(`worked out on ${Math.abs(gap('active'))} ${gap('active') < 0 ? 'fewer' : 'more'} days`);
  if (of.spent && Math.abs(gap('spent')) >= Math.max(200, 0.25 * of.spent.before)) out.push(`spent ${L.peso(Math.round(Math.abs(gap('spent'))))} ${gap('spent') < 0 ? 'less' : 'more'}`);
  return out.length ? `Compared with the ${span} days before, you ${out.length > 1 ? out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1] : out[0]}.` : `Much like the ${span} days before.`;
}
const Tags = ({ list }) => html`<div class="tags">${list.map(([w, n]) => html`<span key=${w}>${w}<small>${n}</small></span>`)}</div>`;
const analyze = (span = S.span) => Insight.look({ days: daysObj(), foods: foodItems(rows('foods'), true), spends: spent(), today: today(), span });
function Analysis() {
  const { span } = S, a = analyze(), few = a.logged < 14, { spend, food, work, journal } = a, SPANS = { Week: 7, Month: 30, '3 months': 90 };
  return html`<header><${Views}/><div class="between"><h1>How you're doing</h1><${Arrange} tab="back"/></div><p>${L.short(a.from)} to ${L.short(a.to)}, ${a.logged} ${a.logged === 1 ? 'day' : 'days'} logged</p><${Pick} over label="Period" clear=${false} opts=${Object.keys(SPANS)} value=${Object.keys(SPANS).find((k) => SPANS[k] === span)} onPick=${(k) => set({ span: SPANS[k], msg: '' })}/></header>
  <div class="cols"><section>
    <div class="tip"><p>${a.facts.length ? sumUp(a.facts, span) : 'Nothing logged in this time yet. Your entries will fill this in.'}</p></div>
    ${a.facts.length > 0 && html`<div><b>Now and before</b><div class="facts"><i>${''}</i><i>Now</i><i>Before</i>${a.facts.map((f) => html`<span class="factname"><${Rated} k=${f.key} s="16"/>${f.key === 'spent' ? 'Spent in all' : f.name}</span><b>${avg(f.key, f.now)}</b><i>${f.before === null ? '–' : avg(f.key, f.before)}</i>`)}</div></div>`}
    <div><b>What shows up together</b><${Pairs} a=${a} few=${few}/>
      <small style="margin-top:10px">These happened together. That doesn't mean one caused the other, and some will be chance.</small></div>
    ${cycles().length > 0 && html`<${AroundPeriod}/>`}<${Deeper}/><${EatingRegularly}/>
  </section><section>
    <div><${Name} i="food">Food<//>${food.top.length ? html`<p>You ate these most often.</p><${Tags} list=${food.top}/>` : html`<p>${food.n ? 'No repeats yet.' : 'No food logged in this period.'}</p>`}</div>
    <div><${Name} i="wallet">Spending<//>${spend.n ? html`<p>${L.peso(spend.total)} on ${spend.n} ${spend.n === 1 ? 'purchase' : 'purchases'}, ${Math.round(100 * spend.impulse / spend.total)}% of it impulse. Most went to ${spend.cats[0].name.toLowerCase()}.${spend.heavy ? ` ${spend.heavy.day}s cost the most, about ${L.peso(spend.heavy.a)} each.` : ''}${spend.hours ? ` ${spend.hours.n} of ${spend.hours.of} impulse buys were logged between ${hourName(spend.hours.from)} and ${hourName(spend.hours.to)}${awayClock() ? ', ' + zoneName(zone()) : ''}.` : ''}</p>${spend.bought.length > 0 && html`<${Tags} list=${spend.bought.map((x) => [x.name, `${x.n} times, ${L.peso(x.a)}`])}/>`}` : html`<p>No purchases in this period.</p>`}</div>
    <div><${Name} i="gym">Workouts<//>${work.days ? html`<p>${work.days} ${work.days === 1 ? 'day' : 'days'}${span > 7 ? `, about ${(work.days / work.week).toFixed(1)} a week` : ''}.</p>${work.kinds.length > 0 && html`<${Tags} list=${work.kinds.map((k) => [k.name, k.n])}/>`}` : html`<p>None logged in this period.</p>`}</div>
    <div><${Name} i="note">What you wrote about<//>${journal.top.length ? html`<p>Words that came up on more than one day.</p><${Tags} list=${journal.top}/>` : html`<p>${journal.n ? 'No repeated words yet.' : 'Nothing written in this period.'}</p>`}</div>
    <${GeminiLookBack} span=${span}/>
  </section></div><${AskWidget}/>`;
}
function AskWidget() {
  const [open, setOpen] = useState(false), input = useRef(null), box = useRef(null), launch = useRef(null), shut = () => { setOpen(false); setTimeout(() => launch.current?.focus(), 0); };
  // It stays above the bar at the bottom of a phone, however tall that is.
  const place = () => { const f = document.querySelector('footer')?.getBoundingClientRect(); if (box.current) box.current.style.bottom = (f && f.top > innerHeight / 2 ? innerHeight - f.top + 12 : 24) + 'px'; };
  useEffect(place); useEffect(() => { addEventListener('resize', place); return () => removeEventListener('resize', place); }, []);
  useEffect(() => { if (open && matchMedia('(hover:hover)').matches) input.current?.focus(); }, [open]);
  return html`<div class="ask-widget" ref=${box} onKeyDown=${(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); shut(); } }}>${open ? html`<section class="ask-panel" role="dialog" aria-labelledby="ask-panel-title"><div class="ask-panel-head"><b id="ask-panel-title">Ask Orbit</b><button type="button" class="help" aria-label="Close Ask Orbit" title="Close" onClick=${shut}><${Icon} n="x"/></button></div><div class="ask-panel-body"><${AskOrbit} inputRef=${input}/></div></section>` : html`<button type="button" ref=${launch} class="ask-launch" aria-label="Ask Orbit" aria-expanded="false" onClick=${() => setOpen(true)}><${Icon} n="chat"/>Ask Orbit</button>`}</div>`;
}
// A passcode for this device. It hides the app from people nearby; it does not encrypt what is stored.
const keep = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
async function scramble(pin, salt) {
  const text = new TextEncoder(), key = await crypto.subtle.importKey('raw', text.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: 200000 }, key, 256));
}
S.locked = !!keep.get('pin');
let hiddenAt = 0;
addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 60000 && keep.get('pin')) { S.locked = true; S.pin = ''; draw(); } });
const PinBox = ({ id, label }) => html`<input id=${id} type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label=${label} placeholder="4 to 8 numbers" value=${S.pin} onInput=${(e) => set({ pin: e.target.value.replace(/\D/g, '') })}/>`;
function LockSetting() {
  const on = !!keep.get('pin');
  const save = async (e) => {
    e.preventDefault(); const pin = S.pin;
    if (!/^\d{4,8}$/.test(pin)) return set({ msg: 'Use 4 to 8 numbers.' });
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    set({ pin: '', msg: keep.set('pin', { salt, hash: await scramble(pin, salt), tries: 0 }) ? 'Passcode is on for this device.' : "This browser won't keep a passcode." });
  };
  return html`<div class="stack"><div><b>Passcode</b><small>${on ? 'On. Orbit asks when it opens, or after a minute away.' : 'Asks for numbers when Orbit opens on this device.'}</small></div>
    ${on ? html`<button class="line full" onClick=${() => { keep.set('pin', null); set({ msg: 'Passcode is off for this device.' }); }}>Turn off passcode</button>` : html`<form class="add" onSubmit=${save}><${PinBox} id="new-pin" label="New passcode"/><button class="line">Turn on</button></form>`}
    <small>It keeps people nearby from looking. Your phone's own lock is still what protects the device.</small></div>`;
}
function Lock() {
  const [say, setSay] = useState(''), busy = useRef(false);
  const go = async (e) => {
    e.preventDefault(); if (busy.current) return;
    const p = keep.get('pin'); if (!p) return set({ locked: false });
    if (p.until > Date.now()) return setSay(`Too many tries. Wait ${Math.ceil((p.until - Date.now()) / 1000)} seconds.`);
    busy.current = true;
    const ok = await scramble(S.pin, p.salt) === p.hash, tries = ok ? 0 : (p.tries || 0) + 1;
    busy.current = false;
    keep.set('pin', { salt: p.salt, hash: p.hash, tries, until: tries >= 5 ? Date.now() + 30000 : 0 });
    S.pin = ''; if (ok) S.locked = false; else setSay("That isn't it. Try again."); draw();
  };
  const forgot = async () => { if (Store.state === 'signedout') { keep.set('pin', null); return set({ locked: false }); } if (Store.state !== 'ready') return setSay('Still opening. Try again in a moment.'); if (await Store.signOut(() => { Link.clear(); keep.set('pin', null); keep.set('sheet', null); }) === false) setSay('Some entries are still waiting to sync. Go online first, then try again.'); };
  return html`<main id="main"><form class="login stack" onSubmit=${go}><h1>Orbit is locked</h1><label for="pin"><b>Passcode</b></label><${PinBox} id="pin" label="Passcode"/>${say && html`<p role="alert">${say}</p>`}<button class="main">Unlock</button>
    <button type="button" class="link" onClick=${forgot}>Forgot it? Sign out and use your password</button></form></main>`;
}

// Ten minutes on one small step. It keeps counting if the app is reopened.
let sound = null;
// It lives with your account, so every device shows it. A device rings only if Orbit is open there when it ends.
const tenNow = () => { const t = Store.data.prefs.get('timer'); return t?.end && Date.now() - t.end < 6 * 36e5 ? t : null; };
const setTimer = (t) => Store.put('prefs', 'timer', { id: null, text: null, end: null, min: null, ...t, t: Date.now() });
const wakeSound = () => { try { sound = sound || new (window.AudioContext || window.webkitAudioContext)(); if (navigator.audioSession) navigator.audioSession.type = 'ambient'; sound.resume(); } catch { /* works without sound */ } };
// Browsers only allow sound after a tap, so any tap while it runs gets this device ready.
addEventListener('pointerdown', () => { if (Store.state === 'ready' && (tenNow() || running())) wakeSound(); });
// min: how long, ten minutes unless it says otherwise.
function startTimer(id, text, min = 10) {
  wakeSound(); setTimer({ id, text, end: Date.now() + min * 6e4, min: min === 10 ? null : min });
}
function ring(note = 660, loud = 0.15) {
  try { [0, 0.35].forEach((at) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + at; o.frequency.value = note; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 0.3); }); } catch { /* works without sound */ }
}
// Ends it, and ticks off the to-do or plan it was for.
function endTimer(t) {
  const col = Store.data.notes.has(t.id) ? 'notes' : Store.data.plans.has(t.id) ? 'plans' : null; setTimer(null); if (!col) return;
  Store.put(col, t.id, { done: Date.now() }); toast('Done', () => { Store.put(col, t.id, { done: null }); set({ toast: null }); });
}
const clockLeft = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
function Timer({ t }) {
  const [, tick] = useState(0), left = Math.max(0, Math.ceil((t.end - Date.now()) / 1000));
  useEffect(() => { const every = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(every); }, []);
  useEffect(() => { if (!left && Date.now() - t.end < 60000 && keep.get('rang') !== t.end) { keep.set('rang', t.end); ring(); } }, [left]);
  return html`<div class="timer" role="timer"><div class="between"><span>${left ? t.text : `That's ${t.min || 10} minutes. Nice work.`}</span><b>${clockLeft(left)}</b></div>
    <div class="row">${!left && html`<button onClick=${() => startTimer(t.id, t.text, t.min || 10)}>${t.min || 10} more</button>`}<button onClick=${() => endTimer(t)}>Task done</button><button onClick=${() => setTimer(null)}>${left ? 'Stop' : 'Enough for now'}</button></div></div>`;
}
async function leave() {
  const ok = await Store.signOut(() => { Link.clear(); keep.set('pin', null); keep.set('face', null); keep.set('sheet', null); });
  if (!ok) set({ msg: 'Some entries are still waiting to sync. Go online first, then sign out.' });
}

const WHY = { 'auth/invalid-email': "That email doesn't look right.", 'auth/email-already-in-use': 'You already have an account. Use “Sign in” instead.', 'auth/weak-password': 'Use at least 6 characters for the password.', 'auth/network-request-failed': "Can't reach the internet. Check your connection.", 'auth/too-many-requests': 'Too many tries. Wait a few minutes.', 'auth/invalid-credential': "That email and password don't match.", 'auth/wrong-password': "That email and password don't match.", 'auth/user-not-found': "That email and password don't match." };
function Login() {
  const f = S.login, on = (p) => set({ login: { ...S.login, ...p } });
  const go = async (e) => {
    e.preventDefault(); on({ wait: true, msg: '' });
    try { await (f.make ? Store.signUp : Store.signIn)(f.email.trim(), f.pass); on({ pass: '', wait: false }); }
    catch (x) { on({ wait: false, msg: WHY[x.code] || "That didn't work. Please try again." }); }
  };
  const forgot = async () => {
    if (!f.email.trim()) return on({ msg: 'Type your email first.' });
    try { await Store.forgot(f.email.trim()); on({ msg: 'If that email has an account, a reset link is on its way.' }); } catch (x) { on({ msg: WHY[x.code] || "That didn't work. Please try again." }); }
  };
  return html`<form class="login stack" onSubmit=${go}><b>Orbit</b><h1>${f.make ? 'Create your account' : 'Sign in'}</h1><p>${f.make ? 'Do this once, then sign in with it on your other devices.' : 'Use the same account on every device.'}</p>
    <label for="email"><b>Email</b></label><input id="email" type="email" required autocomplete="username" value=${f.email} onInput=${(e) => on({ email: e.target.value })}/>
    <label for="password"><b>Password</b></label><input id="password" type="password" required minlength="6" autocomplete=${f.make ? 'new-password' : 'current-password'} value=${f.pass} onInput=${(e) => on({ pass: e.target.value })}/>
    ${f.msg && html`<p role="alert">${f.msg}</p>`}
    <button class="main" disabled=${f.wait}>${f.wait ? 'One moment…' : f.make ? 'Create account' : 'Sign in'}</button>
    <button type="button" class="line" onClick=${() => on({ make: !f.make, msg: '' })}>${f.make ? 'I have an account' : 'Create an account'}</button>
    ${!f.make && html`<button type="button" class="link" onClick=${forgot}>I forgot my password</button>`}</form>`;
}

async function saveFile(filename, data) {
  const file = new File([data], filename, { type: filename.endsWith('.json') ? 'application/json' : filename.endsWith('.pdf') ? 'application/pdf' : 'text/html' });
  // On iPhone and iPad the share sheet is the reliable way to keep a file.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return set({ msg: '' }); }
    catch (e) { if (e.name === 'AbortError') return set({ msg: '' }); }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: filename });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  set({ msg: 'Saved to your downloads: ' + filename });
}
async function backup() {
  set({ msg: 'Collecting everything…' });
  try { const data = await Store.all(); data.prefs = data.prefs.filter((p) => p.id !== 'link'); await saveFile('orbit-copy-' + today() + '.json', JSON.stringify({ saved: new Date().toISOString(), ...data }, null, 1)); }
  catch { set({ msg: "Couldn't reach everything just now. Check your internet and try again." }); }
}
const asks = () => rows('notes').map(sorted).filter((n) => n.is.kind === 'ask' && !n.is.done).sort((a, b) => a.t - b.t);
const safe = (v) => String(v).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function report() {
  const t = today(), D = daysObj(), purchases = spent(), cell = (v) => L.has(v) ? String(v) : '', list = [...Array(30)].map((_, n) => L.addDays(t, -n)).filter((d) => D[d]).reverse();
  if (!list.length) return set({ msg: 'There is nothing logged in the last 30 days yet.' });
  const cols = ['Date', 'Sleep', 'Lowest mood', 'Highest mood', 'Energy', 'Fatigue', 'Irritability', 'Anxiety', 'Daily meds', 'ADHD meds', 'Spending', 'Workout', 'Weight, kg', ...(S.withSmoke ? ['Cigarettes'] : []), ...(S.withFlow ? ['Period'] : [])];
  const life = S.withLife, line = (d) => { const x = D[d], on = life ? lifeOn(d).map((e) => e.n) : []; return [L.say(d, { weekday: 'short', month: 'short', day: 'numeric' }) + (on.length ? ` (${on.join(', ')})` : ''), L.has(x.sleep) ? L.dur(x.sleep) + (x.slk ? ' (' + x.slk.toLowerCase() + ')' : '') : '', L.has(x.lo) ? signed(x.lo) : '', L.has(x.hi) ? signed(x.hi) : '', x.en, x.fa, x.ir, x.ax, x.meds, x.adhd?.length ? x.adhd.length + (x.adhd.length > 1 ? ' doses' : ' dose') : '', spendingWords[L.spendingComparison(d, purchases).level], workText(x, true), x.wt, ...(S.withSmoke ? [smokes(x)] : []), ...(S.withFlow ? [[flowText(x), symptomText(x)].filter(Boolean).join(', ')] : [])]; };
  const sl = list.map((d) => D[d].sleep).filter(L.has);
  const page = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>30-day check-in summary</title><style>body{font:13px/1.45 system-ui,sans-serif;margin:24px;color:#222}h1{font-size:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:5px 6px;text-align:left;vertical-align:top}@page{size:landscape;margin:12mm}</style><h1>Check-in summary, ${L.short(list[0])} to ${L.short(list[list.length - 1])}</h1><p>${list.length} days logged by me. Mood runs from -4 (extremely low) to +4 (extremely high). Energy, fatigue, irritability and anxiety run from 0 to 5; for energy, 3 is usual.${list.some((d) => { const y = Store.data.days.get(d); return ['hi', 'lo', 'en', 'fa', 'ir', 'ax'].some((k) => L.has(y[k]) && !(k + '2' in y)); }) ? ' Some days were first logged on a shorter scale and converted.' : ''} Blank means not logged.${sl.length ? ` Middle value for sleep: ${L.dur(L.middle(sl))} over ${sl.length} nights.` : ''} My day runs past midnight, until ${hourName(rollover())}, ${zoneName(zone())}.</p><table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${list.map((d) => `<tr>${line(d).map((v) => `<td>${safe(cell(v))}</td>`).join('')}</tr>`).join('')}</table>${life ? lifeReport(L.addDays(t, -29), t, S.withLifeNotes) : ''}${S.withMeds && medList().length ? `<h2>What I take</h2><ul>${medList().map((m) => `<li>${safe(`${m.n}${m.dose ? ' ' + m.dose : ''}, ${m.per} each time, ${m.kind === 'adhd' ? 'as needed' : 'daily'}`)}</li>`).join('')}</ul>` : ''}${S.withAsk && asks().length ? `<h2>What I want to ask or mention</h2><ul>${asks().map((n) => `<li>${safe(n.n)}</li>`).join('')}</ul>` : ''}${S.withSes ? sessions().filter((x) => x.d > L.addDays(t, -30)).map((x) => `<h2>Session, ${L.short(x.d)}</h2>${[['Session summary', x.sum], ['Looking ahead', x.ahead]].filter((y) => y[1]).map(([h, v]) => `<h3>${h}</h3><p style="white-space:pre-line">${safe(v)}</p>`).join('')}${x.steps?.length ? `<h3>Next steps</h3><ul>${stepsOf(x).map((y) => `<li>${safe(stepText(y))}${y.done ? ' (done)' : ''}</li>`).join('')}</ul>` : ''}`).join('') : ''}</html>`;
  saveFile('check-in-summary-' + t + '.html', page);
}

const GROUPS = [['todo', 'To do', 'todo'], ['buy', 'To buy', 'buy'], ['where', 'Where things are', 'pin'], ['idea', 'Ideas', 'idea'], ['ask', 'Ask my psychiatrist', 'ask'], ['note', 'Notes', 'note']];
const groupOf = (k) => GROUPS.find((g) => g[0] === k);
const showBucketNotes = () => Store.data.prefs.get('main')?.showBucketNotes !== false;
// "Tomorrow" counts from the day it was written, or last reworded.
const sortNote = (n) => Sorter.note(n, L.appDay(n.b || n.t, rollover()));
const sorted = (n) => ({ ...n, is: sortNote(n) });
const dueText = (is) => { const t = today(); return !is.due ? '' : (is.due === t ? 'Today' : is.due === L.addDays(t, 1) ? 'Tomorrow' : (is.due < t ? 'From ' : '') + L.say(is.due, { weekday: 'short', month: 'short', day: 'numeric' })) + (is.time ? ', ' + is.time : ''); };
const tickNote = (n) => { const done = n.is.done ? null : Date.now(); Store.put('notes', n.id, { done }); if (done) toast('Done', () => { Store.put('notes', n.id, { done: null }); set({ toast: null }); }); };
const noteEdit = ({ is, ...doc }) => ({ col: 'notes', ...doc, g: is.kind, was: is.kind, due: is.due || '', wasDue: is.due || '', old: doc.n, st: doc.st || '', wasSt: doc.st || '', detail: doc.detail || '', wasDetail: doc.detail || '' });
function Note(n) {
  const { is } = n, act = ['todo', 'buy', 'ask'].includes(is.kind), open = () => set({ edit: noteEdit(n) });
  const row = html`<button class="item" onClick=${open}><span><${Rich} text=${n.n} inline/>${act && (is.due || is.urgent) ? html`<small class=${is.done ? '' : 'due'}>${[is.urgent && 'Urgent', dueText(is)].filter(Boolean).join(', ')}</small>` : html`<small>${L.when(n.t, today(), rollover())}</small>`}${n.st && !is.done && html`<small>First step: ${n.st}</small>`}</span></button>`, detail = showBucketNotes() && n.detail && html`<div class="bucket-detail" onClick=${(ev) => { if (!ev.target.closest('a, button')) open(); }}><${Rich} text=${n.detail} onTick=${(at) => Store.put('notes', n.id, { detail: MarkdownCore.tick(Store.data.notes.get(n.id).detail, at) })}/></div>`;
  return act ? html`<div class=${'todo' + (is.done ? ' done' : '')} key=${n.id}><button class="tick" role="checkbox" aria-checked=${is.done} aria-label=${n.n} onClick=${() => tickNote(n)}><i><${Icon} n="check" s="16"/></i></button>${row}${detail}</div>` : html`<div class="noterow" key=${n.id}>${row}${detail}</div>`;
}
// What is due by today, in Urgent.
const dueList = (t) => rows('notes').map(sorted).filter((n) => n.is.due && n.is.due <= t && !n.is.done).sort((a, b) => Sorter.order({ ...a.is, t: a.t }, { ...b.is, t: b.t }));
function Due({ t }) {
  const list = dueList(t);
  return list.length > 0 && html`<div><${Name} i="todo">For today<//>${list.map(Note)}</div>`;
}
const BUCKETVIEWS = ['Bucket', 'Checklists', 'Dates'];
function CaughtTab() { return html`<header><div class="between"><h1>Bucket</h1><div class="between bucket-actions">${S.cv === 'Bucket' && html`<label class="check1" title="Show note contents"><input id="bucket-note-contents" type="checkbox" role="switch" aria-label="Show note contents" checked=${showBucketNotes()} onChange=${(e) => Store.put('prefs', 'main', { showBucketNotes: e.target.checked, t: Date.now() })}/><span>Notes</span></label>`}<${Arrange} tab="caught"/></div></div>${viewsOn(BUCKETVIEWS).length > 1 && html`<div class="views5"><${Pick} top icons label="Bucket view" clear=${false} opts=${viewsOn(BUCKETVIEWS)} value=${S.cv} onPick=${(cv) => set({ cv })}/></div>`}${S.cv === 'Bucket' && html`<p>Sorted for you. Tap anything to move it or change it.</p>`}</header><div class="cols one">${S.cv === 'Checklists' ? html`<${Checklists}/>` : S.cv === 'Dates' ? html`<${DatesPage}/>` : html`<${Caught} all/>`}</div>`; }
function Caught({ all: every }) {
  const q = S.q.trim().toLowerCase(), now = today(), all = rows('notes').sort(byTime).map(sorted), hit = all.filter((n) => n.n.toLowerCase().includes(q) || n.detail?.toLowerCase().includes(q));
  const done = hit.filter((n) => n.is.done).sort((a, b) => b.done - a.done), shown = GROUPS.filter((g) => q || every || g[0] !== 'ask').map(([k, t, i]) => ({ k, t, i, list: hit.filter((n) => n.is.kind === k && !n.is.done && (q || every || !(n.is.due && n.is.due <= now))) })).filter((g) => g.list.length);
  shown.forEach((g) => { if (g.k === 'todo' || g.k === 'buy') g.list.sort((a, b) => Sorter.order({ ...a.is, t: a.t }, { ...b.is, t: b.t })); });
  return html`<section id="notes">${!every && html`<div><h2>Bucket</h2><p>Sorted for you. Tap anything to move it or change it.</p></div>`}
    ${shown.map((g) => html`<div class="group" key=${g.k} data-group=${g.k}><h3 class=${hue('bucket', g.k).trim() || null}><${Icon} n=${g.i} s="18"/>${g.t}<small>${g.list.length}</small></h3>${g.k === 'todo' && !q && html`<${PickOne}/>`}${g.list.slice(0, 200).map(Note)}</div>`)}
    ${done.length > 0 && html`<div class="group" data-group="done"><button class="line full" aria-expanded=${S.moreDone} onClick=${() => set({ moreDone: !S.moreDone })}><${Icon} n="check" s="18"/>${S.moreDone ? 'Hide done' : 'Show done, ' + done.length}</button>${S.moreDone && done.slice(0, 100).map(Note)}</div>`}
    ${!hit.length && html`<p>${all.length ? 'Nothing matches that.' : 'Type a thought in the “Catch it” box and it lands here, already sorted. Try “call mom tomorrow” or “buy shampoo”.'}</p>`}</section>`;
}
// What needs you soon. The bell beside Catch it opens it over any page. Your Bucket sits below it.
const urgentCount = () => { const off = cardsOff('urgent'), n = { refill: () => lowMeds().length, atome: () => billsDue().length, due: () => dueSoon().length, todo: () => dueList(today()).length }; return Object.keys(n).reduce((a, k) => a + (off.has(k) ? 0 : n[k]()), 0); };
function Urgent() {
  const n = urgentCount(), ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog class="roomy pop" ref=${ref} aria-label="Urgent" onClose=${() => set({ urgent: false, arrange: null })} onClick=${(e) => { if (e.target === ref.current) ref.current.close(); }}><header><div class="between"><h1>Urgent</h1><div class="arrows"><${Arrange} tab="urgent"/><button aria-label="Close" title="Close" onClick=${() => ref.current.close()}><${Icon} n="x"/></button></div></div><p>${n ? `${n} ${n === 1 ? 'thing needs' : 'things need'} you.` : 'Nothing urgent right now.'}</p></header>
    <${Cards} tab="urgent" cards=${{ due: html`<${DueSoon}/>`, refill: html`<${Refills}/>`, atome: html`<${BillsDue}/>`, next: html`<${NextUp}/>`, todo: html`<${Due} t=${today()}/>`, notes: html`<${Caught}/>` }}/>${!S.arrange && html`<${Toast}/>`}</dialog>`;
}
function Editor() {
  const ref = useRef(), e = S.edit, bucketNote = e.col === 'notes';
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { if (e.col === 'spends') return saveSpend(ev, e, e.id); ev.preventDefault(); if (e.n.trim()) keep(e); };
  // A group or date you pick stays. Otherwise new wording is sorted again.
  const keep = (x) => {
    const n = x.n.trim() || x.old, patch = { n };
    if (e.col === 'notes') {
      if (n !== x.old) patch.b = Date.now();
      if (x.g !== x.was) patch.g = x.g;
      if (x.due !== x.wasDue) patch.du = x.due;
      if (x.st.trim() !== x.wasSt) patch.st = x.st.trim() || null;
      if (x.detail.trim() !== x.wasDetail) patch.detail = x.detail.trim() || null;
    }
    Store.put(e.col, e.id, patch); set({ edit: null });
    return n;
  };
  const original = () => { const x = Store.data[e.col].get(e.id); return x ? { id: e.id, ...x } : null; };
  return html`<dialog class=${bucketNote ? 'bucket-editor' : null} ref=${ref} aria-label=${e.id ? 'Edit' : 'Add purchase'} onClose=${() => set({ edit: null, bad: false, saved: null })}><form class=${bucketNote ? 'stack bucket-edit-form' : 'stack'} onSubmit=${save}>
    ${e.col === 'spends' ? html`<${SpendFields} pre="edit-" f=${e} on=${(edit) => set({ edit })}/>` : bucketNote ? html`
      <div class="bucket-edit-title"><label for="edit-text"><b>In your Bucket</b></label><${MarkdownEditor} bar="off" id="edit-text" rows="2" value=${e.n} onInput=${(ev) => set({ edit: { ...e, n: ev.target.value } })}/></div>
      <div class="bucket-edit-notes"><label for="edit-notes"><b>Notes</b></label><${MarkdownEditor} bar="on" id="edit-notes" rows="8" value=${e.detail} onInput=${(ev) => set({ edit: { ...e, detail: ev.target.value } })}/></div>
      <div class="bucket-edit-left">
        <div><b>Move to</b><div class="pick work" role="group" aria-label="Move to" style="--n:2">${GROUPS.map(([k, t, i]) => html`<button type="button" key=${k} class=${hue('bucket', k).trim() || null} aria-pressed=${e.g === k} onClick=${() => { if (k !== e.g) keep({ ...e, g: k }); }}><${Icon} n=${i}/><span>${t}</span></button>`)}</div></div>
        ${(e.g === 'todo' || e.g === 'buy') && html`<label class="between"><span>Due</span><input id="edit-due" class="date" type="date" value=${e.due} onInput=${(ev) => set({ edit: { ...e, due: ev.target.value } })}/></label>`}
        ${e.g === 'todo' && html`<div class="stack"><label for="edit-step"><b>First tiny step</b></label><input id="edit-step" autocomplete="off" placeholder="Open the document" value=${e.st} onInput=${(ev) => set({ edit: { ...e, st: ev.target.value } })}/><button type="button" class="line full" onClick=${() => { const n = keep(e); startTimer(e.id, e.st.trim() || n); }}><${Icon} n="clock" s="18"/>Start 10 minutes</button></div>`}
      </div>
      ` : html`<label for="edit-text"><b>In your Bucket</b></label><${MarkdownEditor} bar="off" id="edit-text" rows="2" value=${e.n} onInput=${(ev) => set({ edit: { ...e, n: ev.target.value } })}/>`}
    <button class="main">${e.id ? 'Save' : 'Add'}</button><div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${() => { const o = original(); o ? removeItem(e.col, o) : set({ edit: null }); }}>Delete</button>`}<button type="button" class="line" onClick=${() => ref.current.close()}>${e.many ? 'Done' : 'Cancel'}</button></div></form></dialog>`;
}

const TABS = [['today', 'Today', 'sun', Today], ['study', 'Study', 'book', Study], ['calendar', 'Calendar', 'cal', Calendar], ['money', 'Money', 'wallet', Money], ['health', 'Health', 'pulse', Health], ['back', 'Look back', 'chart', Back], ['caught', 'Bucket', 'bucket', CaughtTab], ['me', 'Profile', 'me', Profile], ['settings', 'Settings', 'sliders', Settings]], PAGES = [...TABS, ['meds', 'My meds', 'pill', Meds]];
const Toast = () => S.toast && html`<div class="toast" role="status"><span>${S.toast.text}</span>${S.toast.undo && html`<button onClick=${S.toast.undo}>Undo</button>`}</div>`;
function App() {
  settleViews(); L.setWeek(Store.data.prefs.get('main')?.week ?? 1); L.setZone(zone()); L.setClock(clockZone()); L.setTwelve(Look.clock === '12');
  if (Store.state === 'ready') Link.use(Store.data.prefs.get('link'));
  const due = Store.state === 'ready' ? urgentCount() : 0;
  const View = PAGES.find((t) => t[0] === S.tab)[3], st = Store.state;
  const wait = { opening: Store.slow ? "Your data is taking a while to load. Still trying." : 'Opening your data…', offline: "Can't reach the app's setup. Check your internet, then open it again.", lost: `The connection to your data ended. Close the app and open it again.${Store.lostReason ? ` (${Store.lostReason})` : ''}` }[st];
  if (S.locked && st !== 'signedout') return html`<${Lock}/>`;
  if (st === 'signedout') return html`<main id="main"><${Login}/></main>`;
  return html`<${Newer}/><main id="main" data-tab=${S.tab}>${wait ? html`<div class="wait" role="status">${wait}</div>` : html`<${View}/>`}</main>
  ${!wait && html`<footer>${!Store.error && !navigator.onLine && html`<div class="warn"><span>${Store.kept() ? 'Offline. New entries stay on this device and sync later.' : 'Offline. Keep this page open until you are back online.'}</span></div>`}${Store.error && html`<div class="warn" role="alert"><span>${Store.error === 'full' ? "Today's free limit is used up, so this isn't synced yet. Try again tomorrow." : 'Not saved yet. Keep this page open.'}</span><button onClick=${Store.retry}>Try again</button></div>`}
    ${(tenNow() || running()?.on || (onBreak() && BR.say)) && html`<div class="timers"><${StudyBar}/><${BreakBar}/>${tenNow() && html`<${Timer} key=${tenNow().end} t=${tenNow()}/>`}</div>`}
    <${CatchBar} due=${due}/>
    <nav class=${keep.get('tabnames') ? 'names' : null}>${shownTabs().map(([k, t, i]) => html`<button key=${k} class=${hue('tabs', k).trim() || null} aria-label=${t} title=${t} aria-current=${S.tab === k ? 'page' : null} onClick=${() => go(k)}><${Icon} n=${i} s="22"/>${keep.get('tabnames') && html`<span>${t}</span>`}</button>`)}</nav></footer>`}
  ${S.urgent && !wait ? html`<${Urgent}/>` : S.search !== null && !wait ? html`<${SearchAll}/>` : !S.arrange && html`<${Toast}/>`}
  ${CV.edit && html`<${EventDialog}/>`}${LV.edit && html`<${LeaveDialog}/>`}${AP.edit && html`<${ApptDialog}/>`}${PO.on && html`<${PickDialog}/>`}${CM.on && !wait && html`<${CalmScreen}/>`}${CV.quick && html`<${QuickEvent}/>`}${CV.due && html`<${DueDialog} key=${CV.due}/>`}${MH.read && html`<${SessionDialog} key=${MH.read}/>`}${MH.edit && html`<${SessionForm} key=${MH.edit.id || 'new'}/>`}${MS.edit && html`<${MedDialog}/>`}${MS.refill && html`<${RefillDialog}/>`}
  ${S.jump !== null && html`<${Jump}/>`}${S.guide && html`<${Guide}/>`}${S.synced && html`<${Synced}/>`}${S.life && html`<${LifeDialog} key=${S.life.id || 'new'}/>`}${MEAL.edit && html`<${MealDialog}/>`}${S.work && html`<${WorkDialog} key=${S.work.d + S.work.k}/>`}${ST.subj && html`<${SubjectDialog}/>`}${ST.edit && html`<${StudyDialog}/>`}${TK.open && html`<${TaskDialog} key=${TK.open}/>`}${TK.edit && html`<${BoardDialog}/>`}${GR.open && html`<${CourseDialog} key=${GR.open.tab + GR.open.r + GR.open.c}/>`}${WR.open && html`<${ResetDialog}/>`}${CD.edit && html`<${CountDialog}/>`}${CL.edit && html`<${ListDialog}/>`}${DT.edit && html`<${DateDialog}/>`}${PM.edit && html`<${FlowDialog} key=${PM.edit.id || 'new'}/>`}${PM.tr && html`<${TryDialog}/>`}${FACE.on && !wait && html`<${FaceScreen}/>`}
  ${S.edit && html`<${S.edit.col === 'foods' ? FoodDialog : Editor} key=${S.edit.id || 'new'}/>`}${S.arrange && !wait && html`<${TabDialog} key=${S.arrange} tab=${S.arrange}/>`}`;
}
let queued = false;
function fitTextarea(el) {
  const at = el.clientWidth + '|' + el.value; if (!el.clientWidth || el.fitted === at) return;
  const held = []; for (let n = el.parentElement; n; n = n.parentElement) if (n.scrollTop) held.push([n, n.scrollTop]);
  el.style.height = 'auto'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; el.fitted = at; held.forEach(([n, y]) => { n.scrollTop = y; });
}
function fitTextareas() { document.querySelectorAll('textarea').forEach(fitTextarea); }
addEventListener('input', (e) => { if (e.target instanceof HTMLTextAreaElement) fitTextarea(e.target); });
function markdownShortcut(e) {
  const el = e.target, mark = { b: '**', i: '*' }[e.key.toLowerCase()];
  if (!mark || !(el instanceof HTMLTextAreaElement) || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.isComposing) return;
  e.preventDefault(); formatText(el, mark);
}
addEventListener('keydown', markdownShortcut); addEventListener('resize', () => fitTextareas());
function draw() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(html`<${App}/>`, document.getElementById('app')); fitTextareas(); fillHealth(); keepLoad(); checkFace(); sayDone(); autoBackup(); tieSubs(); studyTick(); pushSplits(); }); }

document.getElementById('app').textContent = ''; // the plain "Opening…" that shows until this file runs
Link.start(draw); Store.start(draw); draw();
// Redraws as each minute starts, so the clock and the day change on time.
(function tick() { setTimeout(() => { draw(); tick(); }, 60050 - Date.now() % 60000); })();
addEventListener('beforeunload', (e) => { if (Store.busy() && !Store.kept()) e.preventDefault(); });
addEventListener('online', draw); addEventListener('offline', draw); addEventListener('visibilitychange', draw);
// Saving the app's files for offline use waits until the app is open, so it can't slow down the first launch.
const settle = setInterval(() => { if (Store.state === 'opening') return; clearInterval(settle); hideTrouble(); setTimeout(() => navigator.serviceWorker?.register('/sw.js').then(newer).catch(() => {}), 2000); }, 300);
// Orbit opens from the copy on this device. When a newer one has been saved, it is shown at a quiet moment: before you touch anything, or once you look away. Never while something is open, typed, unsent or being timed.
const NEWER = { reg: null, used: false, typed: false, asked: false, late: false, had: !!navigator.serviceWorker?.controller };
const quiet = () => !NEWER.typed && !Store.busy() && !S.note && !running() && !tenNow() && !document.querySelector('dialog[open]');
// A bar on top says so when it can't switch by itself. It waits while a reload would lose something: an open window, a form or a note you haven't saved, or an answer on its way.
const TYPED = new Set(), isText = (el) => !!el?.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=color])');
const midway = () => !!(S.note.trim() || S.buy.trim() || BL.n.trim() || S.fe.n || AI.busy || AI.mindBusy || (Store.busy() && !Store.kept()) || document.querySelector('dialog[open]')) || [...TYPED].some((el) => el.isConnected && el.value && (el.form || el === document.activeElement));
const ready = () => NEWER.late || (NEWER.had && !!NEWER.reg?.waiting);
function updateNow() { if (NEWER.late || !NEWER.reg?.waiting) return location.reload(); NEWER.asked = NEWER.now = true; NEWER.reg.waiting.postMessage('go'); }
const Newer = () => ready() && !midway() && html`<div class="newbar" role="status"><span>A newer Orbit is ready.</span><button class="line" onClick=${updateNow}>Update</button></div>`;
// The number of the copy this page opened from. Without a saved copy the page came straight from the website, so its number is the one there.
const netVersion = () => fetch('/sw.js', { cache: 'no-store' }).then((r) => r.text()).then((t) => t.match(/app-(\d+)/)?.[1] || '');
(async () => {
  const sw = navigator.serviceWorker?.controller;
  NEWER.v = await (sw ? new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(String(e.data).replace('app-', '')); sw.postMessage('version', [c.port2]); }) : netVersion()).catch(() => ''); draw();
})();
async function checkNewer() {
  NEWER.say = 'Checking…'; draw();
  try {
    if (NEWER.reg) { await NEWER.reg.update(); NEWER.say = NEWER.reg.installing ? 'Getting the newer version…' : 'This is the newest version.'; }
    else { const v = await netVersion(); if (v && NEWER.v && v !== NEWER.v) NEWER.late = true; NEWER.say = 'This is the newest version.'; }
  } catch { NEWER.say = "Couldn't check. Try again when you're online."; }
  draw();
}
const VersionLine = () => html`<div class="between" id="version"><span>${NEWER.v ? `Version ${NEWER.v}` : 'Version'}<small class="under" role="status">${ready() ? (midway() ? 'A newer one is ready. Save or clear what you started typing first.' : 'A newer one is ready.') : NEWER.say || ''}</small></span>${ready() ? html`<button class="line" disabled=${midway()} onClick=${updateNow}>Update</button>` : html`<button class="line" onClick=${checkNewer}>Check for updates</button>`}</div>`;
function showNewer() {
  draw();
  if ((NEWER.used && !document.hidden) || !quiet()) return;
  if (NEWER.late) return location.reload();
  if (NEWER.reg?.waiting) { NEWER.asked = true; NEWER.reg.waiting.postMessage('go'); }
}
function newer(reg) {
  NEWER.reg = reg; showNewer();
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') showNewer(); else if (w.state === 'redundant' && !ready()) { NEWER.say = ''; draw(); } }); });
}
['pointerdown', 'keydown'].forEach((k) => addEventListener(k, () => { NEWER.used = true; }, true));
addEventListener('input', (e) => { NEWER.typed = true; if (isText(e.target)) { TYPED.forEach((el) => { if (!el.isConnected) TYPED.delete(el); }); TYPED.add(e.target); if (ready()) setTimeout(draw); } }, true);
addEventListener('submit', (e) => { TYPED.forEach((el) => { if (el.form === e.target) TYPED.delete(el); }); }, true);
// The bar comes a moment after you leave a box, so a button you are about to tap doesn't move.
['focusout', 'close'].forEach((k) => addEventListener(k, () => { if (ready()) setTimeout(draw, 400); }, true));
const lookNewer = () => NEWER.reg?.update().catch(() => {});
addEventListener('visibilitychange', () => { if (document.hidden) showNewer(); else lookNewer(); }); setInterval(lookNewer, 36e5);
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (!NEWER.had) { NEWER.had = true; return; } NEWER.late = true; if (NEWER.now || (NEWER.asked && quiet())) location.reload(); else showNewer(); });
