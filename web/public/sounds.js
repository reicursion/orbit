// Short soft sounds, made on the device. They follow what you do: a sound plays only right after a tap or Enter, never while syncing or typing.
// Each note is [pitch, when it starts, how long]. loud is for the ones that mark a moment.
const SOUNDS = {
  tick: { t: 'Tick', notes: [[520, 0, 0.05]] },
  save: { t: 'Save', notes: [[587, 0, 0.12], [880, 0.09, 0.25]] },
  done: { t: 'All done', loud: 1, notes: [[523, 0, 0.28], [659, 0.11, 0.28], [784, 0.22, 0.28], [1047, 0.33, 0.45]] },
  start: { t: 'Start timer', loud: 1, notes: [[392, 0, 0.12], [523, 0.08, 0.12], [784, 0.16, 0.25]] },
  pause: { t: 'Pause timer', loud: 1, notes: [[587, 0, 0.12], [440, 0.09, 0.22]] },
  drop: { t: 'Undo or delete', notes: [[350, 0, 0.07], [233, 0.05, 0.12]] },
};
const SOUNDRANK = ['tick', 'save', 'drop', 'pause', 'start', 'done'];
const soundPrefs = () => ({ on: true, vol: 40, ...keep.get('sounds') }), SN = { tap: 0, undo: 0, next: null };
function playNow(k) {
  const { vol } = soundPrefs(), s = SOUNDS[k]; wakeSound();
  try { s.notes.forEach(([note, at, long]) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + 0.01 + at, top = Math.max(0.0002, (s.loud ? 0.3 : 0.15) * vol / 100); o.type = 'triangle'; o.frequency.value = note; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(top, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + long + 0.02); }); } catch { /* works without sound */ }
}
// One tap can do several things at once. Only the one that matters most is heard.
function play(k) {
  if (!soundPrefs().on || !soundPrefs().vol || Date.now() - SN.tap > 1500) return;
  if (SN.next) { if (SOUNDRANK.indexOf(k) > SOUNDRANK.indexOf(SN.next)) SN.next = k; return; }
  SN.next = k; setTimeout(() => { const n = SN.next; SN.next = null; playNow(n); }, 0);
}
const toastSound = (text) => { if (text === 'All done for today') play('done'); else if (/^(Deleted|Removed|Hidden)/.test(text)) play('drop'); };
// What was just saved decides the sound. Settings stay silent.
const SOUNDNEW = ['spends', 'foods', 'notes', 'plans', 'tasks', 'events', 'sessions', 'flows', 'meals', 'meds'], SOUNDPREFS = ['lists', 'signs', 'dates', 'countdown'];
{
  const put = Store.put, remove = Store.remove;
  Store.put = (col, id, patch) => {
    const now = Date.now(), fresh = SOUNDNEW.includes(col) && !Store.data[col]?.has(id);
    if (now - SN.tap < 400 && (col !== 'prefs' || SOUNDPREFS.includes(id))) play(now - SN.undo < 400 ? 'drop' : fresh ? 'save' : 'tick');
    return put(col, id, patch);
  };
  Store.remove = (col, id) => { play('drop'); return remove(col, id); };
}
for (const kind of ['click', 'submit']) addEventListener(kind, (e) => { if (kind === 'click' && !e.target.closest?.('button, input, label, a, [role=button]')) return; SN.tap = Date.now(); if (e.target.closest?.('.toast button')) SN.undo = SN.tap; }, true);
function SoundSetting() {
  const p = soundPrefs(), save = (x) => { if (!keep.set('sounds', { ...soundPrefs(), ...x })) toast("This browser won't keep that."); draw(); };
  return html`<div class="stack" id="sounds"><label class="check1"><input id="sound-on" type="checkbox" role="switch" checked=${p.on} onChange=${(e) => { save({ on: e.target.checked }); if (e.target.checked) playNow('save'); }}/><span><b>Sounds</b><small>Short and soft, when you log or finish something</small></span></label>
    ${p.on && html`<label class="between"><span>Volume</span><input id="sound-vol" type="range" min="5" max="100" step="5" value=${p.vol} onInput=${(e) => save({ vol: +e.target.value })} onChange=${() => playNow('save')}/></label><div class="pick" role="group" aria-label="Hear each sound" style="--n:2">${Object.entries(SOUNDS).map(([k, s]) => html`<button type="button" key=${k} onClick=${() => playNow(k)}><${Icon} n="music" s="16"/>${s.t}</button>`)}</div><small>Timer and break alerts keep their own sound.</small>`}</div>`;
}
