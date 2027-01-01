// The Study tab: subjects, a timer that can start when the phone is face down, statistics and analysis.
const HR = 36e5, REST = 3 * HR; // after three hours of rest, the next start is a new sitting
// ---- Sums. No screen code here, so they can be tested alone.
const studied = (list) => list.reduce((n, x) => n + x.e - x.s, 0);
const bySubject = (list) => { const m = new Map(); list.forEach((x) => m.set(x.sub, (m.get(x.sub) || 0) + x.e - x.s)); return [...m].map(([sub, ms]) => ({ sub, ms })).sort((a, b) => b.ms - a.ms); };
// Stretches between pauses belong to one sitting.
const sittings = (list) => { const m = new Map(); [...list].sort((a, b) => a.s - b.s).forEach((x) => { const k = x.g || x.id, o = m.get(k); if (o) { o.ms += x.e - x.s; o.e = x.e; } else m.set(k, { s: x.s, e: x.e, ms: x.e - x.s, sub: x.sub, d: x.d }); }); return [...m.values()]; };
// Cuts each stretch at every full hour, for the timeline and the time-of-day counts.
function byHour(list) {
  const m = new Map();
  list.forEach((x) => { for (let s = x.s; s < x.e;) { const h = Math.floor(s / HR) * HR, e = Math.min(x.e, h + HR); if (!m.has(h)) m.set(h, []); m.get(h).push({ sub: x.sub, from: (s - h) / HR, to: (e - h) / HR, ms: e - s }); s = e; } });
  return [...m].sort((a, b) => a[0] - b[0]);
}
// from and to: the days to look at, up to today at most. was: the days to compare them with. Without them, the last days and the same number before.
function studyLook({ list, days, today, span, from, to = today, was: then }) {
  if (from) span = Math.round((L.parse(to) - L.parse(from)) / 864e5) + 1;
  const now = [...Array(span)].map((_, n) => L.addDays(to, n - span + 1)), then0 = then ? then.from : L.addDays(now[0], -span), then1 = then ? then.to : L.addDays(now[0], -1), first = list.reduce((a, x) => x.d < a ? x.d : a, '9999');
  const mine = list.filter((x) => x.d >= now[0] && x.d <= to), old = list.filter((x) => x.d >= then0 && x.d <= then1), sum = new Map(), full = first <= then0;
  mine.forEach((x) => sum.set(x.d, (sum.get(x.d) || 0) + x.e - x.s));
  const total = studied(mine), n = sum.size, sits = sittings(mine), was = new Map(bySubject(old).map((x) => [x.sub, x.ms]));
  const out = { from: now[0], to, total, n, each: n ? total / n : 0, before: full ? studied(old) : null, subs: bySubject(mine).map((x) => ({ ...x, before: full ? was.get(x.sub) || 0 : null })), quiet: full ? [...was.keys()].filter((k) => !mine.some((x) => x.sub === k)) : [], sits: sits.length, usual: sits.length ? L.middle(sits.map((x) => x.ms)) : 0, longest: [...sits].sort((a, b) => b.ms - a.ms)[0] || null, hours: null, long: null, heavy: null, pairs: [] };
  const three = (at) => { let top = 0, best = -1; at.forEach((_, h) => { const v = at[h] + at[(h + 1) % 24] + at[(h + 2) % 24]; if (v > best) { best = v; top = h; } }); return { from: top, to: (top + 3) % 24, ms: best }; };
  if (n >= 5) {
    const at = Array(24).fill(0); byHour(mine).forEach(([h, l]) => { at[L.hourOf(h)] += studied(l.map((x) => ({ s: 0, e: x.ms }))); });
    const t = three(at); out.at = at; if (t.ms / total >= 0.3) out.hours = { ...t, share: t.ms / total };
    const big = sits.filter((x) => x.ms >= 25 * 6e4);
    if (big.length >= 8) { // where long sittings start, against the rest
      const part = [0, 1, 2, 3].map((p) => big.filter((x) => Math.floor(L.hourOf(x.s) / 6) === p)).map((l, p) => ({ p, n: l.length, ms: l.length ? L.middle(l.map((x) => x.ms)) : 0 })).filter((x) => x.n >= 3).sort((a, b) => b.ms - a.ms);
      if (part.length > 1 && part[0].ms >= 1.25 * part[part.length - 1].ms) out.long = { from: part[0].p * 6, to: (part[0].p * 6 + 6) % 24, ms: part[0].ms };
    }
  }
  if (span >= 28 && n >= 10) {
    const by = [0, 1, 2, 3, 4, 5, 6].map((w) => { const l = now.filter((d) => d >= first && L.parse(d).getDay() === w); return { d: l[0], ms: l.length ? l.reduce((a, d) => a + (sum.get(d) || 0), 0) / l.length : 0 }; }).sort((a, b) => b.ms - a.ms);
    if (by[0].ms >= 1.3 * by.reduce((a, x) => a + x.ms, 0) / 7) out.heavy = { day: L.say(by[0].d, { weekday: 'long' }), ms: by[0].ms };
  }
  // Beside the check-ins. Today is left out because it isn't over yet.
  const past = now.filter((d) => d >= first && d < today && days[d]), sl = past.map((d) => days[d].sleep).filter(L.has), usual = sl.length >= 7 ? L.middle(sl) : null, mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const mood = (x) => { const v = [x.hi, x.lo].filter(L.has); return v.length ? mean(v) : null; }, is = (v, f) => L.has(v) ? f(v) : null;
  [['after a short night', (x) => usual === null ? null : is(x.sleep, (v) => v <= usual - 1)], ['on days with more energy', (x) => is(x.en, (v) => v >= 3)], ['on tired days', (x) => is(x.fa, (v) => v >= 3)], ['on days with lower moods', (x) => is(mood(x), (v) => v <= -1)], ['on days with higher moods', (x) => is(mood(x), (v) => v >= 1)], ['on anxious days', (x) => is(x.ax, (v) => v >= 3)]].forEach(([on, f]) => {
    const yes = [], no = []; past.forEach((d) => { const v = f(days[d]); if (v !== null) (v ? yes : no).push((sum.get(d) || 0) / HR); });
    const r = Insight.differ(yes, no, 0.4, 4); if (r) out.pairs.push({ on, ...r });
  });
  out.pairs.sort((a, b) => b.strength - a.strength).splice(3);
  return out;
}
// How far the screen points up: 1 is flat on its back, -1 is face down.
const facing = (beta, gamma) => Math.cos(beta * Math.PI / 180) * Math.cos(gamma * Math.PI / 180);
if (typeof module !== 'undefined') module.exports = { studied, bySubject, sittings, byHour, studyLook, facing };

// ---- What is saved
const ST = { view: 'Timer', mode: 'Day', off: 0, sub: null, subAt: 0, open: null, days: {}, more: 0, task: '', edit: null, wrap: null, subj: null, name: '', all: false, bad: '' };
const studySet = (p) => { Object.assign(ST, p); reach(); draw(); };
const subjects = () => allSubs().list; // yours and the ones from Notion, see tasks.js
const toneOf = (id) => `--c:${SUBJECT[subOf(id)?.c] || '#e6b3c0'}`;
const subName = (id) => subOf(id)?.sn || subOf(id)?.n || 'Removed subject';
const Tone = ({ id }) => html`<u class="dot round vivid" style=${toneOf(id)}></u>`;
// The timer lives with your account, so it can be started on one device and stopped on another.
const running = () => { const r = Store.data.prefs.get('study'); return r?.sub && (r.on || Date.now() - r.p < REST) ? r : null; };
const saveRun = (p) => Store.put('prefs', 'study', { ...p, t: Date.now() });
function studyList() { // everything saved, with the stretch that is running now
  const r = running(), list = rows('studies'), now = Date.now();
  return r?.on && now > r.s ? [...list.filter((x) => x.id !== 'r' + r.s), { id: 'live', sub: r.sub, s: r.s, e: now, g: r.g, task: r.task, step: r.step, d: L.appDay(r.s, rollover()), live: true }] : list;
}
// task and step: the card on the Tasks board this time belongs to, if any.
function beginStudy(sub, at = Date.now(), task = null, step = null) {
  play('start');
  ST.wrap = null; let r = running(); const same = (x) => x.sub === sub && (x.task || null) === task && (x.step || null) === step;
  if (r?.on) { if (same(r)) return; pauseStudy(at); r = running(); }
  saveRun({ sub: keepSub(sub), s: at, on: true, p: null, task, step, g: r && r.sub === sub && (r.task || null) === task ? r.g : uid() });
}
function pauseStudy(at = Date.now()) {
  play('pause');
  const r = running(); if (!r?.on) return;
  const e = Math.min(Math.max(at, r.s), Date.now());
  // Named after its start, so two devices that both press Pause save it once. A few seconds are a slip, not a session.
  if (e - r.s >= 5000) Store.put('studies', 'r' + r.s, { sub: r.sub, s: r.s, e, g: r.g, d: L.appDay(r.s, rollover()), t: r.s, ...(r.task ? { task: r.task, step: r.step || null, ...workNames(r) } : {}) });
  saveRun({ on: false, s: null, p: e });
}
// Names are saved beside the time, so it still says what it was for after a task is gone from the board.
const taskNamed = (id) => cardOf(id)?.n || Store.data.tasks.get(id)?.n || null, stepNamed = (id, step) => freshStep(id, step)?.n || null, freshStep = (id, step) => (Store.data.tasks.get(id)?.steps || []).find((y) => y.i === step);
const workNames = (x) => ({ tn: taskNamed(x.task) || x.tn || (x.from === 'comet' ? deckNamed(x.mod) : null), sn: x.step ? stepNamed(x.task, x.step) || x.sn || null : null });
// What the clock counts: everything spent on this subtask or task so far, or this sitting when it's only a subject.
const clockMs = (r) => r.task ? spentOn(r.task, r.step) : sitting(r.g);
const NORUN = { sub: null, on: false, s: null, p: null, task: null, step: null };
function finishStudy() {
  const r = running(); if (!r) return;
  pauseStudy(); const ms = sitting(r.g); saveRun(NORUN); ST.wrap = { sub: r.sub, task: r.task || null, step: r.step || null, at: Date.now() };
  toast(ms ? `Saved, ${studyDur(ms)} of ${subName(r.sub)}` : 'Stopped');
}
const sitting = (g) => studied(studyList().filter((x) => x.g === g));
const studyDur = (ms) => ms > 0 && ms < 3e4 ? 'under 1 min' : L.dur(ms / 36e5);
const watch = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), p = (n) => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
function Ticking({ f }) { // redraws only itself, once a second
  const [, tick] = useState(0);
  useEffect(() => { const every = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(every); }, []);
  return f();
}

// ---- Breaks. One starts when you pause, and ends when you go on or finish. The browser tab shows the time too.
const BREAKS = [3, 5, 10, 15, 30], BR = { say: null, worker: null, title: '' };
const breakPrefs = () => Store.data.prefs.get('breaks') || {}, onBreak = () => { const r = running(); return r && !r.on ? r : null; };
const breakText = (n) => `${n} minutes into your break`;
const breakClock = (r) => { const t = watch(Date.now() - r.p); return t.startsWith('00:') ? t.slice(3) : t; };
const resume = (r) => { BR.say = null; wakeSound(); beginStudy(r.sub, Date.now(), r.task || null, r.step || null); };
function pauseForBreak() { // the tap lets this device make a sound later, and lets a laptop's browser ask about notifications
  wakeSound(); pauseStudy(); if (canNotify() && Notification.permission === 'default') Notification.requestPermission().then(draw).catch(() => {});
}
const canNotify = () => typeof Notification !== 'undefined' && !matchMedia('(pointer: coarse)').matches;
function studyTick() {
  const r = Store.state === 'ready' && !S.locked ? running() : null, min = (ms) => studyDur(Math.floor(ms / 6e4) * 6e4);
  const name = r && ((r.step && stepNamed(r.task, r.step)) || (r.task && taskNamed(r.task)) || subName(r.sub)), title = !r ? 'Orbit' : r.on ? `${min(clockMs(r))}, ${name}` : `Break ${min(Date.now() - r.p)}`;
  if (title !== BR.title) document.title = BR.title = title;
  if (!!r !== !!BR.worker) { // browsers slow down a page's own timers in the background, but not a worker's
    if (r) { try { BR.worker = new Worker('/tick.js'); BR.worker.onmessage = studyTick; } catch { BR.worker = null; } } else { BR.worker.terminate(); BR.worker = null; }
  }
  if (!r || r.on) { if (BR.say) { BR.say = null; draw(); } return; }
  const off = breakPrefs().off || [], n = BREAKS.filter((x) => !off.includes(x) && Date.now() - r.p >= x * 6e4).pop(), was = keep.get('break');
  if (!n || (was?.p === r.p && was.n >= n)) return;
  keep.set('break', { p: r.p, n }); if (Date.now() - r.p - n * 6e4 > 9e4) return; // Orbit was closed when it came, so there's nothing to ring for
  BR.say = n; if (!breakPrefs().mute) { wakeSound(); ring(520, 0.08); }
  if (document.hidden && canNotify() && Notification.permission === 'granted') { try { const x = new Notification(breakText(n), { body: name, icon: '/icon-192.png', tag: 'break' }); x.onclick = () => { focus(); x.close(); }; } catch { /* the banner still shows */ } }
  draw();
}
function BreakBar() {
  const r = onBreak(); if (!r || !BR.say) return null;
  return html`<div class="timer" id="break" role="status"><div class="between"><span>${breakText(BR.say)}</span></div><div class="row"><button onClick=${() => resume(r)}>Resume</button><button onClick=${() => { BR.say = null; finishStudy(); }}>Finish</button><button onClick=${() => { BR.say = null; draw(); }}>Not yet</button></div></div>`;
}
function BreakSetting() {
  const p = breakPrefs(), off = p.off || [], save = (x) => Store.put('prefs', 'breaks', { ...x, t: Date.now() }), flip = (n) => { const l = breakPrefs().off || []; save({ off: l.includes(n) ? l.filter((x) => x !== n) : [...l, n] }); };
  return html`<div class="stack" id="breaks"><div><b>Break alerts</b><small>Counted from when you press Pause, in minutes.</small></div><div class="pick" role="group" aria-label="Break alerts" style="--n:5">${BREAKS.map((n) => html`<button type="button" key=${n} aria-pressed=${!off.includes(n)} aria-label=${n + ' minutes'} onClick=${() => flip(n)}>${n}</button>`)}</div>
    <label class="check1"><input id="break-sound" type="checkbox" checked=${!p.mute} onChange=${(e) => save({ mute: e.target.checked ? null : true })}/><span>Sound</span></label>
    ${canNotify() ? Notification.permission === 'default' ? html`<button class="line" onClick=${() => Notification.requestPermission().then(draw).catch(() => {})}>Also show them outside Orbit</button>` : html`<small>${Notification.permission === 'granted' ? 'They also show outside Orbit while it’s open in a tab.' : 'Your browser is blocking notifications from Orbit, so they only show here. You can allow them beside the address.'}</small>` : html`<small>On this device they work while Orbit is open on your screen.</small>`}</div>`;
}

// ---- Face down. The phone's tilt tells which way the screen points.
const FACE = { on: false, state: 'wait', why: '', pos: null, next: null, seen: 0, kept: 0, ear: false, lock: null, late: null, other: '' };
const canFlip = () => typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const faceSet = (p) => {
  Object.assign(FACE, p);
  const black = FACE.on && FACE.state === 'down', root = document.documentElement;
  if (black !== 'black' in root.dataset) { if (black) { root.dataset.black = ''; document.querySelector('meta[name=theme-color]').content = '#000000'; } else { delete root.dataset.black; Look.set({}); } }
  draw();
};
const keepFace = (n) => { FACE.kept = n; keep.set('face', { s: running()?.s, seen: n }); };
async function stayAwake() { // without this the phone locks itself, and a locked phone stops the app
  try { FACE.lock = await navigator.wakeLock.request('screen'); if (!FACE.on) dropLock(); return true; } catch { return false; }
}
const dropLock = () => { FACE.lock?.release().catch(() => {}); FACE.lock = null; };
async function armFace(sub) {
  ST.sub = sub; ST.subAt = Date.now(); Object.assign(FACE, { pos: null, next: null, seen: 0, other: '' }); faceSet({ on: true, state: running() && !running().on ? 'up' : 'wait', why: '' });
  const awake = stayAwake(); let ok = 'granted';
  // iPhones only allow this straight after a tap.
  try { if (DeviceOrientationEvent.requestPermission) ok = await DeviceOrientationEvent.requestPermission(); } catch { ok = 'denied'; }
  if (!FACE.on) return;
  if (ok !== 'granted') return faceSet({ why: 'denied' });
  if (!FACE.ear) { addEventListener('deviceorientation', tilt); FACE.ear = true; }
  clearTimeout(FACE.late); FACE.late = setTimeout(() => { if (FACE.on && !FACE.seen) faceSet({ why: 'none' }); }, 2500);
  if (!await awake && FACE.on && !FACE.why) faceSet({ why: 'sleep' });
}
function leaveFace() {
  removeEventListener('deviceorientation', tilt); clearTimeout(FACE.late); FACE.ear = false; dropLock(); keep.set('face', null); faceSet({ on: false, state: 'wait', why: '' });
}
const lostTrack = () => { if (FACE.on && FACE.state === 'down') { FACE.pos = FACE.next = null; faceSet({ state: 'ask' }); } };
function tilt(e) {
  if (e.beta === null || e.gamma === null || !FACE.on || FACE.state === 'ask') return;
  const n = Date.now(), up = facing(e.beta, e.gamma), pos = up < -0.85 ? 'down' : up > -0.6 ? 'up' : null;
  if (FACE.state === 'down') { if (n - FACE.seen > 5000) return lostTrack(); if (n - FACE.kept > 15000) keepFace(n); } // the phone was locked, or another app was open
  if (!FACE.seen && FACE.why === 'none') faceSet({ why: '' });
  FACE.seen = n;
  if (!pos || pos === FACE.pos) { FACE.next = null; return; }
  if (FACE.next?.pos !== pos) { FACE.next = { pos, at: n }; return; }
  if (n - FACE.next.at < 500) return; // held for half a second, so a bump doesn't count
  const at = FACE.next.at; FACE.pos = pos; FACE.next = null;
  if (pos === 'down') { beginStudy(ST.sub, at); keepFace(n); faceSet({ state: 'down' }); }
  else if (FACE.state === 'down') { pauseStudy(at); keep.set('face', null); faceSet({ state: 'up' }); }
}
globalThis.addEventListener?.('visibilitychange', () => {
  if (!FACE.on) return;
  if (document.hidden) { if (FACE.state === 'down') keepFace(FACE.seen); return; }
  if (FACE.state === 'down' && Date.now() - FACE.seen > 5000) lostTrack();
  stayAwake();
});
// If the phone closed Orbit while it was face down, ask what happened the next time it opens.
let faceChecked = false;
function checkFace() {
  if (faceChecked || Store.state !== 'ready') return; faceChecked = true;
  const f = keep.get('face'), r = running();
  if (f && r?.on && r.s === f.s) { ST.sub = r.sub; FACE.seen = f.seen; setTimeout(() => faceSet({ on: true, state: 'ask' }), 0); } else if (f) keep.set('face', null);
}
function FaceScreen() {
  const ref = useRef(), r = running(), { state, why } = FACE;
  useEffect(() => { ref.current.showModal(); }, []);
  if (state === 'down' && !r?.on) setTimeout(() => FACE.state === 'down' && faceSet({ state: 'up' }), 0); // paused on another device
  const stopped = (at) => { pauseStudy(at); keep.set('face', null); faceSet({ state: 'up' }); };
  const typed = () => { const m = cleanTime(FACE.other); if (m === null) return null; let at = L.stamp(L.dayIn(FACE.seen, clockZone()), m, clockZone()); if (at < r.s) at += 864e5; return at <= Date.now() && at >= r.s ? at : null; };
  const total = studied(studyList().filter((x) => x.d === today()));
  return html`<dialog class=${'face' + (state === 'down' ? ' black' : '')} ref=${ref} aria-label="Face-down timer" onCancel=${(e) => e.preventDefault()} onClick=${() => { if (state === 'down' && Date.now() - FACE.seen > 5000) lostTrack(); }}>${state === 'down' ? html`<span class="hush">Studying. Pick up the phone to pause.</span>` : html`<div class="stack">
    ${state === 'ask' ? html`<h2>When did you stop?</h2><p>Your phone was locked or Orbit was closed, so it couldn't notice you picking it up. It last checked at ${L.clock(FACE.seen)}.</p>
      <button class="main" onClick=${() => stopped(Date.now())}>Just now</button><button class="line full" onClick=${() => stopped(FACE.seen)}>At ${L.clock(FACE.seen)}</button>
      <div class="stack"><label class="between" for="stopped-at"><span>Another time</span><${TimeBox} id="stopped-at" value=${FACE.other} on=${(v) => { FACE.other = v; draw(); }}/></label>${FACE.other.length > 2 && r?.on && (typed() ? html`<button class="line full" onClick=${() => stopped(typed())}>Use ${FACE.other}</button>` : html`<p role="alert">Pick a time between ${L.clock(r.s)} and now.</p>`)}</div>`
    : html`<b class="name"><${Tone} id=${ST.sub}/>${subName(ST.sub)}</b>
      ${r ? html`<div class="clockface">${r.on ? html`<${Ticking} f=${() => watch(clockMs(r))}/>` : watch(clockMs(r))}</div><p>${r.on ? 'Running.' : html`Break, <${Ticking} f=${() => breakClock(r)}/>.`} ${studyDur(total)} studied today.</p>` : html`<h2>Put your phone face down</h2>`}
      <p>${why === 'denied' ? 'Your phone didn\'t allow motion. Close Orbit completely, open it again, then tap Flip to start and choose Allow.' : why === 'none' ? "This device can't tell when it's turned over. Use the Start button instead." : !FACE.ear ? 'Tap below, then turn it face down to keep going.' : r ? 'Turn it face down again to keep going.' : 'The screen turns black and the timer starts. Pick it up to pause.'}</p>
      ${why === 'sleep' && html`<small>Your phone may lock by itself. To stop that, set Auto-Lock to Never while you study, in Settings, Display & Brightness.</small>`}
      ${why !== 'denied' && why !== 'none' && html`<small>Don't press the side button. A locked phone can't notice when you pick it up.</small>`}
      ${!FACE.ear && !why && html`<button class="main" onClick=${() => armFace(ST.sub)}>Flip to start</button>`}
      ${r && html`<button class=${FACE.ear ? 'main' : 'line full'} onClick=${() => { leaveFace(); finishStudy(); }}>Finish</button>`}<button class="line full" onClick=${leaveFace}>${r ? 'Back to Orbit' : 'Cancel'}</button>`}</div>`}</dialog>`;
}

// ---- The tab
const studyMine = () => studyList().filter((x) => x.live || subIn(x.sub)); // only the semester picked at the top
const studyDay = () => studyMine().filter((x) => x.d === today());
const subsNow = () => subjects().filter((x) => !x.off && inTerm(x.term));
const pickedSub = () => { const r = running(), list = subsNow(); return (r?.on && r.sub) || ((!r || ST.subAt > r.p) && list.some((x) => x.id === ST.sub) ? ST.sub : null) || r?.sub || [...studyList()].sort((a, b) => b.s - a.s).find((x) => list.some((y) => y.id === x.sub))?.sub || list[0]?.id || null; };
function StudyClock() {
  const r = running(), sub = pickedSub(), byHand = !notionSubs().length, rest = onBreak(), same = r && r.sub === sub, list = subjects().filter((x) => (!x.off && inTerm(x.term)) || x.id === r?.sub), task = same && r.task, step = task && r.step && (stepNamed(task, r.step) || r.sn), day = studied(studyDay().filter((x) => x.sub === sub));
  if (!list.length) return html`<div><${Name} i="watch">Timer<//><p>${subjects().length ? 'No subjects show in this semester. Pick another at the top.' : 'Add your first subject to start.'}</p>${byHand && html`<${AddSubject}/>`}</div>`;
  const choose = (id) => { if (r?.on && r.sub !== id) { beginStudy(id); toast('Switched to ' + subName(id)); } studySet({ sub: id, subAt: Date.now(), all: false }); };
  const time = () => rest ? breakClock(rest) : watch(r ? clockMs(r) : 0);
  return html`<div class="stack" id="clock"><div class="clockbox" style=${toneOf(sub)}><b class="name"><${Tone} id=${sub}/>${subName(sub)}</b>${task && html`<button class="clocktask" onClick=${() => tkSet({ open: task })}><b>${taskNamed(task) || 'Task'}</b>${step && html`<span>${step}</span>`}</button><${Usual} c=${cardOf(task)} s=${r.step ? cardOf(task)?.steps.find((y) => y.i === r.step) : null}/>`}${rest && html`<span class="resting">Break</span>`}<div class="clockface" role="timer">${r ? html`<${Ticking} f=${time}/>` : time()}</div><small>${r?.on ? 'Since ' + L.clock(r.s) : r ? `Paused at ${L.clock(r.p)}${same ? `, ${studyDur(clockMs(r))} so far` : ''}` : day ? studyDur(day) + ' today' : 'Nothing yet today'}</small></div>
    ${r?.on && Date.now() - r.s > REST && html`<div class="tip"><p>This has been running for over 3 hours. If you forgot it, press Pause, then tap the session below to fix when it ended.</p></div>`}
    <div class=${r ? 'two' : 'stack'}>${r?.on ? html`<button class="main" onClick=${pauseForBreak}>Pause</button>` : html`<button class="main" onClick=${() => same ? resume(r) : beginStudy(sub)}>${same ? 'Resume' : 'Start'}</button>`}${r && html`<button class="line" onClick=${finishStudy}>Finish</button>`}</div>${!stoppedNow() && html`<${LeftLine} x=${{ sub, task }}/>`}<${LeftOffBox}/><${ParkIt}/>
    ${canFlip() && html`<button class="line full" onClick=${() => armFace(sub)}><${Icon} n="flip" s="18"/>Flip to start</button>`}
    <div role="group" aria-label="Subjects">${list.map((x) => { const ms = () => studyDur(studied(studyDay().filter((y) => y.sub === x.id))); return html`<div class=${'todo subject' + (x.id === sub ? ' on' : '')} key=${x.id}><button class="item" aria-pressed=${x.id === sub} onClick=${() => choose(x.id)}><${Tone} id=${x.id}/><span>${subName(x.id)}${x.code && html`<small>${x.code}</small>`}</span><small>${r?.on && r.sub === x.id ? html`<${Ticking} f=${ms}/>` : ms()}</small></button><button class="help" aria-label=${'Change ' + x.n} title="Name and color" onClick=${() => studySet({ subj: { id: x.id, n: x.n, sn: x.sn || '', c: x.c, term: x.term || '', from: !!x.from } })}><${Icon} n="pencil" s="16"/></button></div>`; })}</div>${byHand && html`<${AddSubject}/>`}</div>`;
}
// The tasks of the subject you picked, with their subtasks, each with its own time.
const FINISHED = /^(completed?|done|submitted|closed)$/i;
const tickSub = (c, s) => { if (!s.done && onCard(c, s.i)?.on) finishStudy(); keepCard(c, { steps: freshSteps(c).map((y) => y.i === s.i ? { ...y, done: !s.done } : y) }); tickPlansOf(c, s.i, !s.done); };
function StudyTasks() {
  const sub = pickedSub(); if (!sub) return null;
  const list = cardsNow().filter((c) => c.sub === sub && ((!c.done && !FINISHED.test(c.st)) || onCard(c))), show = ST.all ? list : list.slice(0, 6), time = (c, i) => spentOn(c.id, i) > 0 || onCard(c, i)?.on ? html`<small class="spent"><${Spent} id=${c.id} step=${i}/></small>` : '';
  const add = (e) => { e.preventDefault(); const n = ST.task.trim(); if (!n) return; Store.put('tasks', uid(), { n, ...firstCol(), sub: keepSub(sub), pr: 0, steps: [], t: Date.now() }); studySet({ task: '' }); };
  return html`<div id="study-tasks"><${Name} i="board">Tasks<//><small class="under">${subName(sub)}</small>
    ${show.map((c) => html`<div class="tasktime" key=${c.id}><div class="todo"><button class="item" onClick=${() => tkSet({ open: c.id, step: '' })}><span><b>${c.n}</b>${c.due && html`<small>${L.short(c.due)}, ${leftText(c.due)}</small>`}<${Usual} c=${c}/><${LeftLine} x=${{ task: c.id }}/></span></button>${time(c)}<${StartCard} c=${c}/></div>
      ${c.steps.map((s) => html`<div class=${'todo sub' + (s.done ? ' done' : '')} key=${s.i}><button class="tick" role="checkbox" aria-checked=${!!s.done} aria-label=${s.n} onClick=${() => tickSub(c, s)}><i><${Icon} n="check" s="16"/></i></button><div class="item"><span>${s.n}${!s.done && html`<${Usual} c=${c} s=${s}/>`}</span></div>${time(c, s.i)}${s.done ? html`<span class="help"></span>` : html`<${StartCard} c=${c} step=${s.i} name=${s.n}/>`}</div>`)}</div>`)}
    ${!list.length && html`<p>No open tasks for this subject.</p>`}${list.length > 6 && html`<button class="link" onClick=${() => studySet({ all: !ST.all })}>${ST.all ? 'Show fewer' : `Show all ${list.length}`}</button>`}
    <form class="add" onSubmit=${add}><input id="study-task" aria-label=${'New task for ' + subName(sub)} placeholder="Read chapter 4" autocomplete="off" value=${ST.task} onInput=${(e) => studySet({ task: e.target.value })}/><button class="line" aria-label="Add this task"><${Icon} n="plus"/></button></form></div>`;
}
const COLORS = ['pink', 'blue', 'green', 'orange', 'purple', 'red', 'yellow', 'brown', 'gray', 'lightgray'];
function AddSubject() {
  const have = subjects(), used = new Set(have.map((x) => x.c)), has = (n) => have.find((x) => x.n.toLowerCase() === n.toLowerCase());
  const add = (n, c) => { n = n.trim(); if (!n) return; const old = has(n), id = old?.id || uid(); if (old) keepSub(id, { off: null }); else Store.put('subjects', id, { n, c: SUBJECT[c] ? c : COLORS.find((k) => !used.has(k)) || COLORS[have.length % COLORS.length], t: Date.now() }); studySet({ name: '', sub: id, subAt: Date.now() }); };
  const v = Link.view(), seen = new Map(); (notionSubs().length ? [] : [...v.deadlines, ...v.done]).forEach((x) => { if (x.sub && !has(x.sub) && !seen.has(x.sub)) seen.set(x.sub, Store.data.prefs.get('link')?.sub?.[x.sub] || x.col); });
  return html`<div id="add-subject"><${Name} i="book">Add a subject<//><form class="add" onSubmit=${(e) => { e.preventDefault(); add(ST.name); }}><input id="subject" aria-label="Subject name" placeholder="Statistics" autocomplete="off" value=${ST.name} onInput=${(e) => studySet({ name: e.target.value })}/><button class="line" aria-label="Add subject"><${Icon} n="plus"/></button></form>
    ${seen.size > 0 && html`<small style="margin-top:10px">From your Notion deadlines</small><div class="again">${[...seen].map(([n, c]) => html`<button key=${n} onClick=${() => add(n, c)}><${Icon} n="plus" s="16"/>${n}</button>`)}</div>`}</div>`;
}
// One row for each hour, with a line every ten minutes.
function Timeline({ list }) {
  const got = new Map(byHour(list)), hours = [...got.keys()]; if (!hours.length) return null;
  const all = []; for (let h = hours[0]; h <= hours[hours.length - 1]; h += HR) all.push(h);
  return html`<div class="planner">${all.map((h) => html`<div key=${h}><small>${L.clock(h)}</small><i>${(got.get(h) || []).map((x, n) => html`<u key=${n} class="tone" title=${subName(x.sub)} style=${`${toneOf(x.sub)};left:${x.from * 100}%;width:${(x.to - x.from) * 100}%`}></u>`)}</i></div>`)}</div>`;
}
// The time by subject, then task, then subtask, whatever you studied last on top. Tapping a line shows when, and lets you fix it.
const editStudy = (x, day) => studySet({ bad: '', edit: x ? { id: x.id, sub: x.sub, task: x.task || '', step: x.step || '', d: L.dayIn(x.s, clockZone()), from: L.hm(x.s, clockZone()), to: L.hm(x.e, clockZone()), was: x } : { sub: pickedSub(), task: '', step: '', d: day, from: '', to: '' } });
const studySum = (l) => { const live = l.find((x) => x.live), f = () => studyDur(studied(l) + (live ? Date.now() - live.e : 0)); return html`<b>${live ? html`<${Ticking} f=${f}/>` : f()}</b>`; };
function StudyRows({ list, day }) {
  const last = (l) => Math.max(...l.map((x) => x.e)), group = (l, f) => { const m = new Map(); l.forEach((x) => { const k = f(x) || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m].sort((a, b) => last(b[1]) - last(a[1])); };
  const line = (id, cls, name, l, leaf, sub) => { const key = day + id, open = ST.open === key, on = l.some((x) => x.live), body = html`${sub && html`<${Tone} id=${sub}/>`}<span>${name}${on && leaf && html`<small>running</small>`}</span>${studySum(l)}`;
    return html`<div key=${key}>${leaf ? html`<button class=${'item logline ' + cls} aria-expanded=${open} onClick=${() => studySet({ open: open ? null : key })}>${body}</button>` : html`<div class=${'item logline ' + cls}>${body}</div>`}${open && leaf && [...l].sort((a, b) => b.s - a.s).map((x) => x.live ? html`<div class="item when" key="live"><span>${L.clock(x.s)}, running</span></div>` : html`<button class="item when" key=${x.id} aria-label=${`Change ${L.clock(x.s)} to ${L.clock(x.e)}`} onClick=${() => editStudy(x)}><span>${L.clock(x.s)} to ${L.clock(x.e)}</span><small>${studyDur(x.e - x.s)}</small><${Icon} n="pencil" s="14"/></button>`)}</div>`; };
  const name = (l, k) => workNames(l.find((x) => x[k]) || l[0])[k] || (k === 'tn' ? 'Earlier task' : 'Earlier subtask');
  return group(list, (x) => x.sub).map(([sub, l]) => { const tasks = group(l, (x) => x.task || (x.from === 'comet' ? 'comet' + (x.mod || '') : '')), plain = tasks.length === 1 && !tasks[0][0]; return html`<div class="loggroup" key=${sub}>${line(sub, 'top', subName(sub), l, plain, sub)}${!plain && tasks.map(([t, m]) => { if (!t) return line(sub + '|', 'in1', 'No task', m, true); const steps = group(m, (x) => x.step), flat = steps.length === 1 && !steps[0][0]; return html`${line(t, 'in1', name(m, 'tn'), m, flat)}${!flat && steps.map(([i, n]) => line(t + '|' + i, 'in2', i ? name(n, 'sn') : 'No subtask', n, true))}`; })}</div>`; });
}
const LogHead = ({ day }) => html`<div class="between"><${Name} i="clock">Sessions<//><button class="line" aria-label="Add a session you didn't time" title="Add a session" onClick=${() => editStudy(null, day)}><${Icon} n="plus"/></button></div>`;
const StudyLog = ({ list, day }) => html`<div id="study-log"><${LogHead} day=${day}/><${StudyRows} list=${list} day=${day}/>${!list.length && html`<p>None yet. Add one with + if you studied without the timer.</p>`}</div>`;
// On the Timer: one heading for each day you studied, newest first. Today is open, the others are one line until you tap them.
function StudyDays() {
  const t = today(), all = studyMine(), from = L.addDays(t, -6 - ST.more * 14), by = new Map(), older = all.some((x) => x.d < from) || !Store.whole('studies'); all.forEach((x) => { if (x.d < from) return; if (!by.has(x.d)) by.set(x.d, []); by.get(x.d).push(x); });
  const days = [...by.keys()].sort().reverse();
  return html`<div id="study-log"><${LogHead} day=${L.calDay(Date.now())}/>${!by.has(t) && html`<p>None yet today. Add one with + if you studied without the timer.</p>`}
    ${days.map((d) => { const open = ST.days[d] ?? d === t; return html`<div class="logday" key=${d} data-day=${d}><button class="item dayhead" aria-expanded=${open} onClick=${() => studySet({ days: { ...ST.days, [d]: !open } })}><${Icon} n=${open ? 'up2' : 'down2'} s="16"/><span>${L.dayName(d, t)}</span>${studySum(by.get(d))}</button>${open && html`<${StudyRows} list=${by.get(d)} day=${d}/>`}</div>`; })}
    ${older && html`<button class="line full" onClick=${() => { Store.need('studies'); studySet({ more: ST.more + 1 }); }}>Show earlier days</button>`}</div>`;
}
const Shares = ({ list }) => { const max = Math.max(1, ...list.map((x) => x[1])); return html`<div class="bars study">${list.map(([l, ms, id, on]) => html`<div key=${id || l}><span>${on ? html`<button class="link" onClick=${on}>${l}</button>` : l}</span><i><u class=${id ? 'tone' : ''} style=${`${id ? toneOf(id) + ';' : ''}width:${ms / max * 100}%`}></u></i><b>${studyDur(ms)}</b></div>`)}</div>`; };
const SubjectBars = ({ list }) => html`<div><${Name} i="book">Subjects<//>${list.length ? html`<${Shares} list=${bySubject(list).map((x) => [subName(x.sub), x.ms, x.sub])}/>` : html`<p>Nothing studied in this time.</p>`}</div>`;
const STUDYVIEWS = ['Timer', 'Tasks', 'Grades', 'Stats'];
const StudyViews = ({ children, all }) => html`<div class="between"><h1>Study</h1>${children}</div><div class="views5"><${Pick} top icons label="Study view" clear=${false} opts=${viewsOn(STUDYVIEWS)} value=${ST.view} onPick=${(view) => { ST.all = false; S.arrange = null; studySet({ view, off: 0 }); }}/></div>${!all && html`<${TermPick}/>`}`;
function Study() {
  if (ST.view === 'Tasks') return html`<${Tasks}/>`;
  if (ST.view === 'Grades') return html`<${Grades}/>`;
  if (ST.view === 'Stats') return html`<${StudyStats}/>`;
  const list = studyDay(), r = running(), total = () => studyDur(studied(studyDay()));
  return html`<header class="study"><${StudyViews}><${Arrange} tab="study"/><//><p>${r?.on ? html`<${Ticking} f=${total}/>` : total()} studied today</p></header>
    <${Cards} tab="study" cards=${{ clock: html`<${StudyClock}/>`, decks: html`<${Decks}/>`, plan: html`<${StudyPlan}/>`, count: html`<${Countdown} add/>`, tasks: html`<${StudyTasks}/>`, line: list.length > 0 && html`<div><${Name} i="cal">Your day<//><${Timeline} list=${list}/></div>`, log: html`<${StudyDays}/>`, share: list.length > 0 && html`<${SubjectBars} list=${list}/>` }}/>`;
}
// Each period, the one before it, and how to say it.
const SPANS = ['Day', 'Week', 'Month', '3 months'];
const spanAt = (mode, off, t) => mode === 'Week' ? L.week(t, off) : mode === 'Month' ? L.month(t, off) : mode === '3 months' ? { from: L.month(t, off * 3 - 2).from, to: L.month(t, off * 3).to } : { from: L.addDays(t, off), to: L.addDays(t, off) };
// While a period is still going, it is compared with the one before up to the same day.
function spanBefore(mode, off, t) {
  const now = spanAt(mode, off, t), was = spanAt(mode, off - 1, t); if (now.to <= t) return was;
  const to = L.addDays(was.from, Math.round((L.parse(t) - L.parse(now.from)) / 864e5)); return { from: was.from, to: to < was.to ? to : was.to };
}
const openStudyDay = (d) => { studySet({ mode: 'Day', all: false, off: Math.round((L.parse(d) - L.parse(today())) / 864e5) }); toTop(); };
function EachDay({ mode, range, list }) {
  const t = today(), sum = (a, b = a) => studied(list.filter((x) => x.d >= a && x.d <= b));
  if (mode === 'Day') return html`<div><${Name} i="cal">Timeline<//>${list.length ? html`<${Timeline} list=${list}/>` : html`<p>Your sessions will show here, hour by hour.</p>`}</div>`;
  if (mode === 'Week') return html`<div><${Name} i="chart">Each day<//><${Shares} list=${[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = L.addDays(range.from, n); return [L.say(d, { weekday: 'short' }) + ' ' + L.parse(d).getDate(), sum(d), null, d <= t && (() => openStudyDay(d))]; })}/></div>`;
  if (mode === '3 months') {
    const weeks = []; for (let d = L.week(range.from, 0).from; d <= range.to && d <= t; d = L.addDays(d, 7)) weeks.push(d);
    const go = (d) => { studySet({ mode: 'Week', all: false, off: Math.round((L.parse(d) - L.parse(L.week(t, 0).from)) / 6048e5) }); toTop(); };
    return html`<div><${Name} i="chart">Each week<//><${Shares} list=${weeks.map((d) => [L.short(d), sum(d, L.addDays(d, 6)), null, () => go(d)])}/><small style="margin-top:10px">Each line starts on that ${L.weekNames(['Monday', '', '', '', '', '', 'Sunday'])[0]}. Tap one to open the week.</small></div>`;
  }
  const blanks = L.wday(range.from), count = L.parse(range.to).getDate();
  return html`<div><${Name} i="cal">Each day<//><div class="month heat">${L.weekNames(['M', 'T', 'W', 'T', 'F', 'S', 'S']).map((w, n) => html`<small key=${'w' + n}>${w}</small>`)}${[...Array(blanks)].map((_, n) => html`<i key=${'b' + n}></i>`)}${[...Array(count)].map((_, n) => { const d = L.addDays(range.from, n), ms = sum(d); return html`<button key=${d} disabled=${d > t} class=${d === t ? 't' : ''} aria-label=${`${L.short(d)}, ${studyDur(ms)}`} title=${`${L.short(d)}, ${studyDur(ms)}`} style=${ms ? `background:color-mix(in srgb,var(--hot) ${[22, 42, 66, 90][ms < HR ? 0 : ms < 2 * HR ? 1 : ms < 4 * HR ? 2 : 3]}%,var(--bg))` : ''} onClick=${() => openStudyDay(d)}>${n + 1}</button>`; })}</div><small style="margin-top:10px">Darker means more: under 1 h, 1 to 2 h, 2 to 4 h, over 4 h. Tap a day to open it.</small></div>`;
}
// Each subject's time, with a bar, and its time in the period before.
function SubjectsNow({ a, before }) {
  const max = Math.max(1, ...a.subs.map((x) => x.ms));
  return html`<div><${Name} i="book">Subjects<//>${a.subs.length ? html`<div class="subnow">${a.subs.map((x) => html`<div key=${x.sub}><span>${subName(x.sub)}</span><b>${studyDur(x.ms)}</b><i><u class="tone" style=${`${toneOf(x.sub)};width:${x.ms / max * 100}%`}></u></i><small>${x.before === null ? '' : x.before ? studyDur(x.before) + ' before' : 'none before'}</small></div>`)}</div>` : html`<p>Nothing studied in this time.</p>`}
    ${a.subs.length > 0 && a.before !== null && html`<small style="margin-top:10px">Before is ${before}.</small>`}${a.quiet.length > 0 && html`<small style="margin-top:6px">Not studied in this time: ${a.quiet.map(subName).join(', ')}.</small>`}</div>`;
}
function StudyStats() {
  const { mode, off } = ST, t = today(), all = studyMine(), range = spanAt(mode, off, t), was = spanBefore(mode, off, t), end = range.to < t ? range.to : t, live = range.to > t, day = mode === 'Day';
  const list = all.filter((x) => L.inside(x.d, range)), a = studyLook({ list: all, days: daysObj(), today: t, from: range.from, to: end, was }), sits = sittings(list).sort((x, y) => y.ms - x.ms), word = mode.toLowerCase(), away = awayClock() ? ', ' + zoneName(zone()) : '';
  const title = day ? L.dayName(range.from, t) : mode === 'Month' ? L.say(range.from, { month: 'long', year: 'numeric' }) : mode === '3 months' ? `${L.say(range.from, { month: 'short' })} to ${L.say(range.to, { month: 'short', year: 'numeric' })}` : (off ? '' : 'This week, ') + L.short(range.from) + ' to ' + L.short(range.to);
  const gap = a.before === null ? null : a.total - a.before, point = live ? ` before, up to the same day` : ' before';
  const against = gap === null ? '' : Math.abs(gap) < Math.max(HR / 2, a.before * 0.1) ? ` Much like the ${word}${point}.` : ` That's ${studyDur(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than the ${word}${point}.`;
  const bySub = (n) => { const l = subjects().filter((x) => x.n.toLowerCase() === n.toLowerCase()); return l.find((x) => inTerm(x.term)) || l[0]; }, week = L.addDays(t, -6);
  const due = !day && !off && Link.on() ? openDue().filter((x) => { const d = dueDay(x); return d && x.sub && bySub(x.sub) && inTerm(bySub(x.sub).term) && daysLeft(d) >= 0 && daysLeft(d) <= 14; }).sort((x, y) => dueDay(x) < dueDay(y) ? -1 : 1).slice(0, 5) : [];
  const facts = day ? [] : [a.hours && `You study most between ${hourName(a.hours.from)} and ${hourName(a.hours.to)}${away}, ${Math.round(a.hours.share * 100)}% of your time.`, a.long && `Your longest sittings start between ${hourName(a.long.from)} and ${hourName(a.long.to)}${away}, about ${studyDur(a.long.ms)} each.`, a.heavy && `${a.heavy.day}s are your biggest study days, about ${studyDur(a.heavy.ms)}.`, a.sits > 2 && `A usual sitting is about ${studyDur(a.usual)}. Your longest was ${studyDur(a.longest.ms)}, on ${L.short(a.longest.d)}.`].filter(Boolean), top = a.at && Math.max(...a.at);
  const cards = {
    sfacts: facts.length > 0 && html`<div><${Name} i="idea">What stands out<//><ul class="found">${facts.map((f) => html`<li key=${f}>${f}</li>`)}</ul></div>`,
    sdays: html`<${EachDay} mode=${mode} range=${range} list=${list}/>`,
    ssubs: day ? html`<${SubjectBars} list=${list}/>` : html`<${SubjectsNow} a=${a} before=${`the ${word}${point}`}/>`,
    slog: day && html`<${StudyLog} list=${list} day=${range.from}/>`,
    shours: !day && a.n > 0 && html`<div><${Name} i="clock">When you study<//>${a.at ? html`<div class="hoursg" role="img" aria-label="Study time by hour of the day">${a.at.map((v, h) => html`<i key=${h} title=${`${hourName(h)}, ${studyDur(v)}`}><u style=${`height:${v ? Math.max(4, v / top * 100) : 0}%`}></u></i>`)}</div><div class="between">${['00:00', '06:00', '12:00', '18:00', '24:00'].map((h) => html`<small key=${h}>${L.tm(h, true)}</small>`)}</div>` : html`<p>Your best hours show up after five days of studying.</p>`}</div>`,
    slong: !day && sits.length > 0 && html`<div><${Name} i="watch">Longest sittings<//>${sits.slice(0, 5).map((x) => html`<button class="item" key=${x.s} onClick=${() => openStudyDay(x.d)}><${Tone} id=${x.sub}/><span>${subName(x.sub)}<small>${L.when(x.s, t, rollover())}</small></span><b>${studyDur(x.ms)}</b></button>`)}</div>`,
    swith: !day && html`<div><${Name} i="heart">With how you were<//>${a.pairs.length ? html`<ul class="found">${a.pairs.map((p) => html`<li key=${p.on}>${p.on[0].toUpperCase() + p.on.slice(1)}, you studied about ${L.dur(p.a)}, against ${L.dur(p.b)} on other days.<small>${p.na} days against ${p.nb}</small></li>`)}</ul><small style="margin-top:10px">These happened together. That doesn't mean one caused the other.</small>` : html`<p>${mode === 'Week' ? 'Choose a month or more to compare studying with your sleep, mood and energy.' : 'Nothing stands out yet. This needs a couple of weeks of studying and check-ins.'}</p>`}</div>`,
    sdue: due.length > 0 && html`<div><${Name} i="flag">Coming up<//>${due.map((x) => { const s = bySub(x.sub); return html`<button class="item" key=${x.id} onClick=${() => paint({ due: x.id })}><${Tone} id=${s.id}/><span>${x.n}<small>${subName(s.id)}, due ${L.short(dueDay(x))}, ${leftText(dueDay(x))}</small><small>${studyDur(studied(all.filter((y) => y.sub === s.id && y.d >= week)))} studied in the last 7 days</small></span></button>`; })}</div>`,
  };
  return html`<header class="study"><${StudyViews}><${Arrange} tab="stats"/><//><${Pick} over label="Period" clear=${false} opts=${SPANS} value=${mode} onPick=${(m) => studySet({ mode: m, off: 0, all: false })}/>
    <div class="between"><p>${title}</p><div class="arrows"><button aria-label="Earlier" title="Earlier" onClick=${() => studySet({ off: off - 1, all: false })}><${Icon} n="left"/></button><button aria-label="Later" title="Later" disabled=${!off} onClick=${() => studySet({ off: off + 1, all: false })}><${Icon} n="right"/></button></div></div>
    <h1 class="sum">${studyDur(a.total)}</h1><p>${day ? sits.length ? `${sits.length} ${sits.length === 1 ? 'sitting' : 'sittings'}, longest ${studyDur(sits[0].ms)}` : 'Nothing studied this day.' : a.n ? `${a.n} ${a.n === 1 ? 'day' : 'days'}, about ${studyDur(a.each)} each.${against}` : mode === '3 months' ? 'Nothing studied in these 3 months.' : `Nothing studied this ${word}.`}</p></header>
  <${Cards} tab="stats" cards=${cards}/>`;
}
// ---- Pop-ups
function SubjectDialog() {
  const ref = useRef(), e = ST.subj, on = (p) => studySet({ subj: { ...ST.subj, ...p } }), close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => { ev.preventDefault(); const n = e.n.trim(), sn = e.sn?.trim() || null; if (e.from) keepSub(e.id, { c: e.c, sn }); else if (n) keepSub(e.id, { n, sn, c: e.c, term: e.term || null }); close(); };
  const hide = () => { if (running()?.sub === e.id) finishStudy(); keepSub(e.id, { off: true }); close(); toast('Hidden. Its time stays in your statistics.', () => { Store.put('subjects', e.id, { off: null }); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Subject" onClose=${() => studySet({ subj: null })}><form class="stack" onSubmit=${save}>${e.from ? html`<div><h2>${e.n}</h2><small>${[subOf(e.id)?.code, e.term, 'from Notion'].filter(Boolean).join(', ')}</small></div>` : html`<label for="subject-name"><b>Subject</b></label><input id="subject-name" autocomplete="off" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>${terms().length > 0 && html`<label class="between"><span>Semester</span><select id="subject-term" value=${e.term} onChange=${(ev) => on({ term: ev.target.value })}><option value="">Every semester</option>${terms().map((t) => html`<option value=${t}>${t}</option>`)}</select></label>`}`}
    <label class="stack slim"><span>Short name</span><input id="subject-short" autocomplete="off" maxlength="24" placeholder="Psych 101" value=${e.sn || ''} onInput=${(ev) => on({ sn: ev.target.value })}/><small>Shows instead of the full name around Orbit. Leave it empty for the full one.${e.from ? ' Notion keeps its own.' : ''}</small></label>
    <div><b>Color</b><div class="swatches" role="group" aria-label="Subject color">${COLORS.map((k) => html`<button type="button" key=${k} aria-label=${k} title=${k} aria-pressed=${e.c === k} class="vivid" style=${`--c:${SUBJECT[k]}`} onClick=${() => on({ c: k })}></button>`)}</div></div>
    <button class="main">Save</button><div class="two"><button type="button" class="line" onClick=${hide}>Hide</button><button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
function StudyDialog() {
  const ref = useRef(), e = ST.edit, on = (p) => studySet({ bad: '', edit: { ...ST.edit, ...p } }), close = () => ref.current.close(), list = subjects().filter((x) => (!x.off && inTerm(x.term)) || x.id === e.sub), jobs = cardsNow().filter((c) => c.sub === e.sub || c.id === e.task), job = jobs.find((c) => c.id === e.task), gone = e.task && !job;
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault(); const z = clockZone(), from = cleanTime(e.from), to = cleanTime(e.to);
    if (!e.sub) return studySet({ bad: 'Add a subject first.' });
    if (!e.d || from === null || to === null) return studySet({ bad: `Add the date and both times, like ${L.tm('21:30')}.` });
    // Seconds are kept for a time you didn't change.
    let s = e.id && e.d === L.dayIn(e.was.s, z) && e.from === L.hm(e.was.s, z) ? e.was.s : L.stamp(e.d, from, z), end = L.stamp(to > from ? e.d : L.addDays(e.d, 1), to, z);
    if (e.id && L.dayIn(end, z) === L.dayIn(e.was.e, z) && e.to === L.hm(e.was.e, z)) end = e.was.e; else if (e.id && from === to && s === e.was.s) end = e.was.e;
    if (end > Date.now() + 6e4) return studySet({ bad: "That ends in the future. Check the date and times." });
    if (end - s > 16 * HR) return studySet({ bad: "That's over 16 hours. Check the times." });
    const hit = studyList().find((x) => x.id !== e.id && x.s < end - 6e4 && x.e > s + 6e4);
    if (hit) return studySet({ bad: `That overlaps ${subName(hit.sub)}, ${L.clock(hit.s)} to ${hit.live ? 'now' : L.clock(hit.e)}.` });
    Store.put('studies', e.id || uid(), { sub: keepSub(e.sub), s, e: end, d: L.appDay(s, rollover()), t: s, ...(e.id ? {} : { g: uid() }), ...(e.task ? { task: e.task, step: e.step || null, ...(e.was?.task === e.task && (e.was.step || '') === e.step ? workNames(e.was) : workNames({ task: e.task, step: e.step })) } : { task: null, step: null, tn: null, sn: null }) }); close();
  };
  const drop = () => { const { id, ...doc } = e.was; close(); Store.remove('studies', id); toast('Deleted', () => { Store.put('studies', id, doc); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Study session" onClose=${() => studySet({ edit: null })}><form class="stack" onSubmit=${save}><label class="between"><b>Subject</b><select id="study-sub" value=${e.sub} onChange=${(ev) => on({ sub: ev.target.value, task: '', step: '' })}>${list.map((x) => html`<option value=${x.id}>${subName(x.id)}</option>`)}</select></label>
    ${(jobs.length > 0 || gone) && html`<label class="between"><span>Task</span><select id="study-job" value=${e.task} onChange=${(ev) => on({ task: ev.target.value, step: '' })}><option value="">None</option>${gone && html`<option value=${e.task}>${e.was?.tn || 'Earlier task'}</option>`}${jobs.map((c) => html`<option value=${c.id}>${c.n}</option>`)}</select></label>`}${job?.steps.length > 0 && html`<label class="between"><span>Subtask</span><select id="study-step" value=${e.step} onChange=${(ev) => on({ step: ev.target.value })}><option value="">None</option>${job.steps.map((y) => html`<option value=${y.i}>${y.n}</option>`)}</select></label>`}
    <label class="between"><span>Date</span><input id="study-date" class="date" type="date" max=${L.dayIn(Date.now(), clockZone())} value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label>
    <label class="between"><span>From</span><${TimeBox} id="study-from" value=${e.from} on=${(v) => on({ from: v })}/></label><label class="between"><span>To</span><${TimeBox} id="study-to" value=${e.to} on=${(v) => on({ to: v })}/></label>
    ${ST.bad && html`<p role="alert">${ST.bad}</p>`}<button class="main">Save</button><div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
// A small bar on the other tabs while the timer runs.
function StudyBar() {
  const r = running(); if (!r?.on || S.tab === 'study') return null;
  return html`<div class="timer studying"><div class="between"><span class="name"><${Tone} id=${r.sub}/>${(r.step && stepNamed(r.task, r.step)) || (r.task && taskNamed(r.task)) || subName(r.sub)}</span><b><${Ticking} f=${() => watch(clockMs(r))}/></b></div><div class="row"><button onClick=${() => { pauseForBreak(); toast('Paused, your break started'); }}>Pause</button><button onClick=${finishStudy}>Finish</button><button onClick=${() => { ST.view = 'Timer'; go('study'); }}>Open</button></div></div>`;
}
