// Early signs: a calm card on Today when the last three days look different, with the steps you wrote for yourself.
// It follows the same rules as the note in Look back. Never a diagnosis, and never advice about medication.
const SIGNS = { sleep: ['Sleep', 'moon'], irritability: ['Irritability', 'flame'], spending: ['Spending', 'wallet'], meds: ['Skipped daily meds', 'pill'] };
const signPrefs = () => Store.data.prefs.get('signs') || {}, signSave = (p) => Store.put('prefs', 'signs', { ...p, t: Date.now() });
const signOn = (k) => signPrefs().on?.[k] ?? k !== 'meds';
function skippedThree(days, t) { // the latest three days in a row, today or yesterday being the last
  const last = [t, L.addDays(t, -1)].find((d) => days[d]?.meds); return !!last && [0, 1, 2].every((n) => days[L.addDays(last, -n)]?.meds === 'Skipped');
}
if (typeof module !== 'undefined') module.exports = { skippedThree };
function signsNow() { const D = daysObj(), t = today(), p = L.patterns(D, t, spendSign()); return { usual: p.usual, list: [...p.found, ...(skippedThree(D, t) ? ['meds'] : [])].filter(signOn) }; }
const signText = (k, usual) => ({ sleep: `Three nights in a row were at least an hour under your usual ${usual === null ? 'sleep' : L.dur(usual)}.`, irritability: 'Irritability has been higher than your usual for three days.', spending: 'The last three days cost at least twice your usual three days.', meds: 'Daily meds were marked skipped three days in a row.' })[k];
const telOf = (s) => { const n = String(s || '').replace(/[^\d+]/g, ''); return n.length >= 3 ? 'tel:' + n : null; };
function SignsCard() {
  const p = signPrefs(), t = today(), s = signsNow(), steps = p.steps || [], did = p.did?.d === t ? p.did.ids : []; if (!s.list.length || p.hid === t) return null;
  const tick = (i) => signSave({ did: { d: t, ids: did.includes(i) ? did.filter((x) => x !== i) : [...did, i] } }), write = () => { SG.open = true; set({ arrange: 'today' }); setTimeout(() => document.getElementById('signs-set')?.scrollIntoView({ block: 'center' }), 60); };
  return html`<div class="signs" id="signs"><${Name} i="heart">The last few days look different<//>${s.list.map((k) => html`<p key=${k}>${signText(k, s.usual)}</p>`)}
    ${steps.length > 0 ? html`<div><b>What you wrote for days like this</b>${steps.map((x) => html`<div class=${'todo' + (did.includes(x.i) ? ' done' : '')} key=${x.i}><button class="tick" role="checkbox" aria-checked=${did.includes(x.i)} aria-label=${x.n} onClick=${() => tick(x.i)}><i><${Icon} n="check" s="16"/></i></button><div class="item"><span>${x.n}</span></div></div>`)}</div>` : html`<button class="link" onClick=${write}>Write your own steps for days like this</button>`}
    ${p.who && html`<div class="between"><span>${p.who}</span>${telOf(p.tel) && html`<a class="line" href=${telOf(p.tel)}><${Icon} n="phone" s="18"/>Call</a>`}</div>`}
    <div class="between"><button class="link quiet" onClick=${() => { signSave({ hid: t }); toast('Hidden for today', () => { signSave({ hid: null }); set({ toast: null }); }); }}>Hide for today</button>${steps.length > 0 && html`<button class="link quiet" onClick=${write}>Change my steps</button>`}</div></div>`;
}
const SG = { text: '', open: false };
function SignsSetting() {
  const p = signPrefs(), steps = p.steps || [], add = (e) => { e.preventDefault(); const n = SG.text.trim(); if (!n) return; SG.text = ''; signSave({ steps: [...(signPrefs().steps || []), { i: uid(), n }] }); };
  const drop = (x) => { signSave({ steps: steps.filter((y) => y.i !== x.i) }); toast('Removed', () => { signSave({ steps }); set({ toast: null }); }); };
  return html`<div class="stack" id="signs-set"><div><${Name} i="heart">Early signs<//><small>A card on Today, only when three days in a row look different from your usual. Good to write with your psychiatrist, on a steady day.</small></div>
    <div><b>What helps me on days like that</b>${steps.map((x) => html`<div class="todo" key=${x.i}><div class="item"><span>${x.n}</span></div><button class="help" aria-label=${'Remove ' + x.n} title="Remove" onClick=${() => drop(x)}><${Icon} n="x" s="16"/></button></div>`)}<form class="add" onSubmit=${add}><input id="sign-step" aria-label="A step that helps" placeholder="Lights and phone off by 5" autocomplete="off" value=${SG.text} onInput=${(e) => { SG.text = e.target.value; draw(); }}/><button class="line" aria-label="Add this step"><${Icon} n="plus"/></button></form></div>
    <div><b>Someone to contact, if you want</b><div class="two" style="margin-top:8px"><${Auto} id="sign-who" aria-label="Their name" placeholder="Name" autocomplete="off" value=${p.who} check=${(v) => v.trim() || null} save=${(who) => signSave({ who })}/><${Auto} id="sign-tel" aria-label="Their number" inputmode="tel" placeholder="Number" autocomplete="off" value=${p.tel} check=${(v) => v.trim() || null} save=${(tel) => signSave({ tel })}/></div></div>
    <div><b>Signs to watch</b>${Object.entries(SIGNS).map(([k, [t]]) => html`<label class="check1" key=${k}><input type="checkbox" id=${'sign-' + k} checked=${signOn(k)} onChange=${(e) => signSave({ on: { ...signPrefs().on, [k]: e.target.checked } })}/><span>${t}</span></label>`)}</div></div>`;
}
