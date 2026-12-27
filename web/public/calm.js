// "I'm overwhelmed" hides everything but one tiny step and a short timer. "Pick one for me" chooses when you can't.
// Things that take almost nothing, for when a real task is too much.
const TINY = ['Drink some water', 'Put both feet on the floor and take three slow breaths', 'Put one thing back where it belongs', 'Wash your face', 'Open a window or step outside for a minute', 'Stretch your arms and shoulders'];
// What is due comes first. Within that it is chance, and nothing comes twice until all of them had a turn.
function pickFrom(pool, seen, chance = Math.random) {
  const fresh = pool.filter((x) => !seen.includes(x.id)), from = fresh.length ? fresh : pool, soon = from.filter((x) => x.soon), l = soon.length ? soon : from;
  return l.length ? l[Math.floor(chance() * l.length)] : null;
}
if (typeof module !== 'undefined') module.exports = { pickFrom };

function pickPool() {
  const t = today(), out = [];
  rows('notes').map(sorted).filter((n) => n.is.kind === 'todo' && !n.is.done && !(n.is.due > t)).forEach((n) => out.push({ k: 'note', id: n.id, n: n.n, st: n.st, soon: !!n.is.due || !!n.is.urgent, why: [n.is.urgent && 'Urgent', n.is.due && (n.is.due < t ? `Was due ${L.short(n.is.due)}` : 'Due today')].filter(Boolean).join(', ') || 'From your Bucket' }));
  plansOn(t).filter((p) => !p.done).forEach((p) => out.push({ k: 'plan', id: p.id, n: p.n, soon: true, why: 'In your plans for today' }));
  if (featureOn('study')) openCards().filter((c) => c.due && daysLeft(c.due) <= 7).forEach((c) => out.push({ k: 'task', id: c.id, n: c.n, st: c.steps?.find((s) => !s.done)?.n, soon: daysLeft(c.due) <= 1, why: dueWords(c.due) }));
  return out;
}
const PO = { on: false, x: null, seen: [] }, poSet = (p) => { Object.assign(PO, p); draw(); };
const pickOne = () => { const x = pickFrom(pickPool(), PO.x ? [...PO.seen, PO.x.id] : PO.seen), all = pickPool().every((y) => [...PO.seen, PO.x?.id].includes(y.id)); poSet({ on: true, seen: all || !PO.x ? [] : [...PO.seen, PO.x.id], x }); };
const PickOne = ({ least = 2 }) => featureOn('pickone') && pickPool().length >= least && html`<button type="button" class="line full" onClick=${() => { PO.x = null; PO.seen = []; pickOne(); }}><${Icon} n="dice" s="18"/>Pick one for me</button>`;
function PickDialog() {
  const ref = useRef(), x = PO.x, close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  const start = () => { close(); if (S.urgent) set({ urgent: false }); if (x.k === 'task') { const c = cardOf(x.id); if (c) startCard(c); } else startTimer(x.id, x.st || x.n); };
  return html`<dialog ref=${ref} aria-label="Pick one for me" onClose=${() => poSet({ on: false })}><div class="stack pickone">${x ? html`<small>${x.why}</small><h2 role="status">${x.n}</h2>${x.st && html`<p>First step: ${x.st}</p>`}
    <button class="main" onClick=${start}><${Icon} n="play" s="18"/>${x.k === 'task' ? 'Start the study timer' : 'Start 10 minutes'}</button><div class="two"><button class="line" onClick=${pickOne} disabled=${pickPool().length < 2}>Another one</button><button class="line" onClick=${close}>Not now</button></div>` : html`<h2>Nothing is waiting</h2><button class="main" onClick=${close}>Close</button>`}</div></dialog>`;
}

const CM = { on: false, n: '', id: null, seen: [], more: false }, cmSet = (p) => { Object.assign(CM, p); draw(); };
// To-dos you gave a first tiny step come before the general ones.
const tinyPool = () => [...rows('notes').map(sorted).filter((n) => n.is.kind === 'todo' && !n.is.done && n.st).map((n) => ({ id: n.id, n: n.st, soon: true })), ...TINY.map((n) => ({ id: n, n }))];
function nextTiny() { const all = tinyPool(), done = all.every((x) => CM.seen.includes(x.id)), seen = done ? [] : CM.seen, x = pickFrom(all, seen); cmSet({ n: x.n, id: Store.data.notes.has(x.id) ? x.id : null, seen: [...seen, x.id] }); }
const openCalm = () => { Object.assign(CM, { on: true, seen: [], more: false }); S.urgent = false; tenNow() ? draw() : nextTiny(); };
const CalmButton = () => featureOn('calm') && html`<button class="lowkey" aria-label="I'm overwhelmed" title="I'm overwhelmed" aria-haspopup="dialog" onClick=${openCalm}><${Icon} n="buoy" s="20"/></button>`;
function CalmScreen() {
  const ref = useRef(), [, tick] = useState(0), t = tenNow(), left = t ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : 0, who = signPrefs(), tel = telOf(who.tel), close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); const every = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(every); }, []);
  const another = () => { setTimer(null); nextTiny(); }, done = () => { endTimer(t); nextTiny(); };
  return html`<dialog class="face calm" ref=${ref} aria-label="One small thing" onClose=${() => cmSet({ on: false })}><div class="stack">
    ${t ? html`<h2>${left ? t.text : 'That was enough.'}</h2><b class="clockface" role="timer">${clockLeft(left)}</b>${left ? html`<p>Only this. Everything else is saved and can wait.</p><button class="main" onClick=${done}>Done</button><button class="line" onClick=${another}>Something else</button>` : html`<p>You can stop here.</p><button class="main" onClick=${() => { endTimer(t); close(); }}>Stop here</button><button class="line" onClick=${() => startTimer(t.id, t.text, 5)}>5 more minutes</button><button class="line" onClick=${done}>Another small step</button>`}`
    : html`<p>Everything else is saved and can wait. Just this:</p><h2 role="status">${CM.n}</h2><button class="main" onClick=${() => startTimer(CM.id, CM.n, 5)}><${Icon} n="play" s="18"/>Start 5 minutes</button><button class="line" onClick=${nextTiny}>Something else</button><label class="stack slim"><small>Or write your own</small><input id="calm-own" autocomplete="off" maxlength="120" placeholder="Open the document" onKeyDown=${(e) => { const n = e.target.value.trim(); if (e.key === 'Enter' && n) { e.target.value = ''; startTimer(null, n, 5); } }}/></label>`}
    ${who.who && tel && html`<a class="line" href=${tel}><${Icon} n="phone" s="18"/>Call ${who.who}</a>`}
    ${CM.more ? html`<div class="tip"><p>${HELP}</p></div>` : html`<button class="link quiet" onClick=${() => cmSet({ more: true })}>I need more help than this</button>`}<button class="link quiet" onClick=${close}>Back to Orbit</button></div></dialog>`;
}
