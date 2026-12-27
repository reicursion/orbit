// Two small helpers for the study timer. Park it keeps a stray thought until you're done. Where I left off is one line for the next time.
const PK = { text: '', left: '' }, pkSet = (p) => { Object.assign(PK, p); draw(); };
const parked = () => Store.data.prefs.get('park')?.list || [], savePark = (list) => Store.put('prefs', 'park', { list, t: Date.now() });
function toBucket(items) {
  const was = parked(), ids = items.map((x) => { const id = uid(); Store.put('notes', id, { n: x.n, t: Date.now() }); return id; }), gone = new Set(items.map((x) => x.i)); savePark(was.filter((x) => !gone.has(x.i)));
  toast(items.length > 1 ? `${items.length} moved to your Bucket` : 'Moved to your Bucket', () => { ids.forEach((id) => Store.remove('notes', id)); savePark(was); set({ toast: null }); });
}
const dropParked = (x) => { const was = parked(); savePark(was.filter((y) => y.i !== x.i)); toast('Deleted', () => { savePark(was); set({ toast: null }); }); };
// While the clock runs it only takes thoughts in. On a break and after Finish it shows what you parked.
function ParkIt() {
  const r = running(), list = parked(), add = (e) => { e.preventDefault(); const n = PK.text.trim(); if (!n) return; savePark([...parked(), { i: uid(), n, t: Date.now() }]); pkSet({ text: '' }); };
  if (!r && !list.length) return null;
  return html`<div id="park">${r && html`<form class="add" onSubmit=${add}><input id="park-it" aria-label="Park a thought for later" placeholder="Park it: a thought for later" autocomplete="off" value=${PK.text} onInput=${(e) => pkSet({ text: e.target.value })}/><button class="line" aria-label="Park it" title="Park it"><${Icon} n="park"/></button></form>`}
    ${r?.on ? list.length > 0 && html`<small role="status">${list.length} parked. ${list.length === 1 ? 'It waits' : 'They wait'} here until you stop.</small>` : list.length > 0 && html`<div><div class="between"><b class="name"><${Icon} n="park" s="18"/>Parked</b>${list.length > 1 && html`<button class="link" onClick=${() => toBucket(list)}>All to Bucket</button>`}</div>${list.map((x) => html`<div class="todo parked" key=${x.i}><div class="item"><span>${x.n}</span></div><button class="help" aria-label=${`Move ${x.n} to Bucket`} title="Move to Bucket" onClick=${() => toBucket([x])}><${Icon} n="bucket" s="18"/></button><button class="help" aria-label=${`Delete ${x.n}`} title="Delete" onClick=${() => dropParked(x)}><${Icon} n="x" s="16"/></button></div>`)}</div>`}</div>`;
}
// Saved under the task, or under the subject when the time wasn't for a task.
const leftKey = (x) => x.task ? 't:' + x.task : 's:' + x.sub, leftAll = () => Store.data.prefs.get('leftoff')?.by || {}, leftOff = (x) => leftAll()[leftKey(x)]?.n || null;
const saveLeft = (x, n) => Store.put('prefs', 'leftoff', { by: { ...leftAll(), [leftKey(x)]: n ? { n, t: Date.now() } : null }, t: Date.now() });
const LeftLine = ({ x }) => { const n = leftOff(x); return n && html`<small class="leftoff"><${Icon} n="flag" s="13"/> Left off: ${n}</small>`; };
// What just stopped: the break you're on, or the session you finished in the last three hours.
const stoppedNow = () => onBreak() || (!running() && ST.wrap && Date.now() - ST.wrap.at < 108e5 ? ST.wrap : null);
function LeftOffBox() {
  const x = stoppedNow(); if (!x) return null;
  const save = (n) => { saveLeft(x, n); if (n) toast('Saved for next time'); };
  return html`<label class="stack slim" id="left-off"><small>Where did you leave off${x.task && taskNamed(x.task) ? ` in ${taskNamed(x.task)}` : ''}? You can skip this.</small><${Auto} key=${leftKey(x)} id="left-off-n" autocomplete="off" maxlength="200" placeholder="Page 42, question 3 next" value=${leftOff(x)} check=${(v) => v.trim() || null} save=${save}/></label>`;
}
