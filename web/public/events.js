// Life events: exams, trips, medication changes and anything else you want to see beside your charts.
// d is the first day, to the last one when it's longer than a day. The medication kind is only ever what you typed.
const LIFE = { party: ['Celebration', 'cake'], people: ['Friends and family', 'people'], trip: ['Trip', 'plane'], show: ['Performance', 'music'], exam: ['Exam', 'cap'], school: ['School', 'book'], work: ['Work', 'brief'], sick: ['Sick day', 'temp'], med: ['Medication change', 'pill'], hard: ['Hard news', 'cloud'], big: ['Big change', 'box'] };
// The kinds you made yourself, in prefs/life. A removed one keeps its name on the events that have it.
const ownKinds = () => Store.data.prefs.get('life')?.own || [];
function lifeKind(k) { const own = ownKinds().find((x) => x.id === k); return own ? [own.n, own.i, own.c] : LIFE[k] ? [...LIFE[k], HUES.life.of[k]] : ['Other', 'star', 'gray']; }
const lifeHue = (k) => hueOn('life') ? ` hue h-${lifeKind(k)[2]} l-${lifeKind(k)[2]}` : '';
const OWNICONS = ['star', 'heart', 'music', 'gift', 'camera', 'paw', 'home', 'food', 'gym', 'yoga', 'bag', 'bus', 'phone', 'flag', 'leaf', 'moon', 'sun', 'flame'], OWNCOLORS = ['pink', 'orange', 'red', 'brown', 'green', 'teal', 'blue', 'purple', 'slate', 'gray'];
const FELT = [['good', 'Good', 'smile'], ['mixed', 'Mixed', 'same'], ['hard', 'Hard', 'cloud']], feltWord = (k) => FELT.find((x) => x[0] === k)?.[1];
// Look back can show one kind only.
const lifeRows = () => featureOn('life') ? rows('events') : [], lifeShown = () => lifeRows().filter((e) => !S.lifeOnly || e.k === S.lifeOnly);
const lifeEnd = (e) => e.to || e.d, lifeOn = (d) => lifeRows().filter((e) => d >= e.d && d <= lifeEnd(e)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.t - b.t);
const lifeIn = (from, to) => lifeRows().filter((e) => e.d <= to && lifeEnd(e) >= from).sort((a, b) => a.d < b.d ? -1 : 1);
const lifeDates = (e) => L.short(e.d) + (e.to ? ' to ' + L.short(e.to) : ''), lifeIcon = (e) => lifeKind(e.k)[1];
// A thin line on the day it starts, and on the last day of a longer one.
const lifeMark = (d) => { const l = lifeShown(), a = l.find((e) => e.d === d), z = l.find((e) => e.to === d), e = a || z; return (a ? ' mk' : '') + (z ? ' mkz' : '') + (e && hueOn('life') ? ' l-' + lifeKind(e.k)[2] : ''); };
const openLife = (e, d) => set({ life: e ? { id: e.id, n: e.n, k: e.k, d: e.d, to: e.to || '', long: !!e.to, f: e.f || null, nt: e.nt || '' } : { n: '', k: null, f: null, nt: '', d: d || today(), to: '', long: false } });
// Averages for the seven days before it and the seven after it ends.
function aroundLife(days, e, now) {
  const pick = (from, n) => [...Array(7)].map((_, i) => L.addDays(from, n + i)).filter((d) => d <= now && days[d]), a = pick(e.d, -7), b = pick(e.to || e.d, 1), GET = { sleep: (x) => x.sleep, mood: Insight.mood, en: (x) => x.en, fa: (x) => x.fa, ir: (x) => x.ir, ax: (x) => x.ax };
  const mean = (l, f) => { const v = l.map((d) => f(days[d])).filter(L.has); return v.length >= 2 ? v.reduce((p, q) => p + q, 0) / v.length : null; };
  return { na: a.length, nb: b.length, rows: Object.keys(GET).map((k) => ({ k, a: mean(a, GET[k]), b: mean(b, GET[k]) })).filter((r) => r.a !== null || r.b !== null) };
}
if (typeof module !== 'undefined') module.exports = { aroundLife };
const lifeName = (k) => k === 'sleep' ? 'Sleep' : GUIDE[k].t;
// The row at the top of Look back.
function LifeRow({ days }) {
  const from = days[0], to = days[days.length - 1], all = lifeIn(from, to), only = S.lifeOnly, list = all.filter((e) => !only || e.k === only), kinds = [...new Set([...all.map((e) => e.k), ...(only ? [only] : [])])];
  return html`<div id="life"><div class="between"><${Name} i="star">Life events<//><button class="line" aria-label="Add a life event" title="Add a life event" onClick=${() => openLife(null, to)}><${Icon} n="plus"/></button></div>
    ${(kinds.length > 1 || only) && html`<div class="lifekinds" role="group" aria-label="Show one kind">${kinds.map((k) => html`<button key=${k} class=${lifeHue(k).trim()} aria-pressed=${only === k} onClick=${() => set({ lifeOnly: only === k ? null : k })}><${Icon} n=${lifeKind(k)[1]} s="14"/>${lifeKind(k)[0]}</button>`)}</div>`}
    <div class="grid cells lifeg" role="group" aria-label="Life events">${days.map((d) => { const l = lifeOn(d).filter((x) => !only || x.k === only), e = l[0], first = e && (e.d === d || d === from); return html`<button key=${d} class=${'cell' + (e ? ' has' + lifeHue(e.k) : '') + lifeMark(d)} title=${`${L.short(d)}: ${l.map((x) => x.n).join(', ') || 'add a life event'}`} aria-label=${`${L.short(d)}: ${l.map((x) => x.n).join(', ') || 'add a life event'}`} onClick=${() => openLife(e, d)}>${first ? html`<${Icon} n=${lifeIcon(e)} s="15"/>` : ''}</button>`; })}</div>
    ${list.map((e) => html`<button class=${'item lifeline' + lifeHue(e.k)} key=${e.id} onClick=${() => openLife(e)}><${Icon} n=${lifeIcon(e)} s="16"/><span>${e.n}</span><small>${lifeDates(e)}</small></button>`)}${only && !list.length && html`<p>None of this kind in these days.</p>`}</div>`;
}
// On a day on Today.
const LifeDay = ({ d }) => featureOn('life') && html`<div id="life-day">${lifeOn(d).map((e) => html`<button class=${'item lifeline' + lifeHue(e.k)} key=${e.id} onClick=${() => openLife(e)}><${Icon} n=${lifeIcon(e)} s="16"/><span>${e.n}</span><small>${e.to ? lifeDates(e) : lifeKind(e.k)[0]}</small></button>`)}<button class="link quiet" onClick=${() => openLife(null, d)}>Add a life event</button></div>`;
// Making or changing a kind of your own, inside the pop-up.
function OwnKind({ x, on, done }) {
  const old = ownKinds().find((k) => k.id === x.id), keep = (own) => Store.put('prefs', 'life', { own, t: Date.now() });
  const save = () => { const n = x.n.trim(); if (!n) return on({ bad: 'Give this kind a name.' }); const kind = { id: x.id || 'o-' + uid(), n, i: x.i, c: x.c }; keep(old ? ownKinds().map((k) => k.id === x.id ? kind : k) : [...ownKinds(), kind]); done(kind.id); };
  return html`<div class="ownkind stack"><label for="own-name"><b>${old ? 'Your kind' : 'A kind of your own'}</b></label><input id="own-name" autocomplete="off" maxlength="24" placeholder="Date night" value=${x.n} onInput=${(e) => on({ n: e.target.value })} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}/>
    <div class="ownicons" role="group" aria-label="Icon">${OWNICONS.filter((i) => I[i]).map((i) => html`<button type="button" key=${i} aria-label=${i} aria-pressed=${x.i === i} onClick=${() => on({ i })}><${Icon} n=${i}/></button>`)}</div>
    <div class="swatches" role="group" aria-label="Color">${OWNCOLORS.map((k) => html`<button type="button" key=${k} class=${'sw h-' + k} aria-label=${k} title=${k} aria-pressed=${x.c === k} onClick=${() => on({ c: k })}></button>`)}</div>
    ${x.bad && html`<p role="alert">${x.bad}</p>`}<div class="two"><button type="button" class="soft" onClick=${save}>${old ? 'Save this kind' : 'Add this kind'}</button><button type="button" class="line" onClick=${() => done(null)}>Cancel</button></div>
    ${old && html`<button type="button" class="link quiet" onClick=${() => { keep(ownKinds().map((k) => k.id === x.id ? { ...k, off: true } : k)); done(null); }}>Remove this button. Events that have it keep it</button>`}</div>`;
}
function LifeDialog() {
  const ref = useRef(), e = S.life, on = (p) => set({ life: { ...S.life, bad: '', ...p } }), close = () => ref.current.close(), saved = e.id && Store.data.events.get(e.id);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault(); const n = e.n.trim(); if (!n) return on({ bad: 'Give it a name.' }); if (!e.k) return on({ bad: 'Pick what kind it is.' }); if (!e.d) return on({ bad: 'Pick the day.' }); if (e.long && (!e.to || e.to < e.d)) return on({ bad: 'The last day comes after the first.' });
    Store.put('events', e.id || uid(), { n, k: e.k, d: e.d, to: e.long && e.to !== e.d ? e.to : null, f: e.f, nt: e.nt.trim() || null, t: saved?.t || Date.now() }); close();
  };
  const drop = () => { const doc = saved; Store.remove('events', e.id); close(); toast('Deleted', () => { Store.put('events', e.id, doc); set({ toast: null }); }); };
  const own = ownKinds(), kinds = [...Object.keys(LIFE), ...own.filter((k) => !k.off || k.id === e.k).map((k) => k.id)], mine = own.find((k) => k.id === e.k);
  const r = saved && saved.d <= today() ? aroundLife(daysObj(), saved, today()) : null;
  return html`<dialog ref=${ref} aria-label="Life event" onClose=${() => set({ life: null })} onClick=${(ev) => { if (ev.target === ref.current) close(); }}><form class="stack" onSubmit=${save}><label for="life-name"><b>Life event</b></label><input id="life-name" autocomplete="off" maxlength="80" placeholder="Finals week" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <div class="pick work lifepick" role="group" aria-label="Kind">${kinds.map((k) => { const [t, i] = lifeKind(k); return html`<button type="button" key=${k} class=${lifeHue(k).trim()} aria-pressed=${e.k === k} onClick=${() => on({ k, own: null })}><${Icon} n=${i}/><span>${t}</span></button>`; })}<button type="button" id="own-kind" aria-expanded=${!!e.own} onClick=${() => on({ own: e.own ? null : { n: '', i: 'star', c: 'pink' } })}><${Icon} n="plus"/><span>Your own</span></button></div>
    ${e.own ? html`<${OwnKind} x=${e.own} on=${(p) => on({ own: { ...S.life.own, bad: '', ...p } })} done=${(k) => on({ own: null, ...(k ? { k } : {}) })}/>` : mine && html`<button type="button" class="link quiet" onClick=${() => on({ own: { ...mine } })}>Change “${mine.n}”</button>`}
    ${e.k === 'other' && html`<small>This one was saved as Other. Pick a kind if one fits.</small>`}
    <label class="between"><span>${e.long ? 'First day' : 'Day'}</span><input id="life-d" class="date" type="date" value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label>
    <label class="check1"><input id="life-long" type="checkbox" checked=${e.long} onChange=${(ev) => on({ long: ev.target.checked, to: ev.target.checked ? e.to || e.d : '' })}/><span>More than one day</span></label>
    ${e.long && html`<label class="between"><span>Last day</span><input id="life-to" class="date" type="date" min=${e.d} value=${e.to} onInput=${(ev) => on({ to: ev.target.value })}/></label>`}
    <div><b>How was it?</b><small>You can skip this and the note.</small><div class="pick work" role="group" aria-label="How was it" style="--n:3">${FELT.map(([k, t, i]) => html`<button type="button" key=${k} aria-pressed=${e.f === k} onClick=${() => on({ f: e.f === k ? null : k })}><${Icon} n=${i}/><span>${t}</span></button>`)}</div></div>
    <${MarkdownEditor} id="life-note" rows="2" aria-label="Note" placeholder="Anything to remember about it" value=${e.nt} onInput=${(ev) => on({ nt: ev.target.value })}/>
    ${r && html`<div id="around"><b>The week before and the week after</b>${r.rows.length ? html`<div class="facts"><i>Average</i><i>Before</i><i>After</i>${r.rows.map((x) => html`<span class="factname"><${Rated} k=${x.k} s="16"/>${lifeName(x.k)}</span><b>${x.a === null ? '–' : avg(x.k, x.a)}</b><b>${x.b === null ? '–' : avg(x.k, x.b)}</b>`)}</div><small class="under">${some(r.na, 'day')} logged before, ${r.nb} after. Same time, not cause.</small>` : html`<p>Nothing logged around it yet.</p>`}</div>`}
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><div class=${e.id ? 'two' : 'stack'}>${e.id && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
// For the 30-day page you print.
function lifeReport(from, to, notes) {
  const D = daysObj(), l = lifeIn(from, to); if (!l.length) return '';
  return `<h2>Life events</h2><ul>${l.map((e) => { const r = aroundLife(D, e, to), bits = r.rows.filter((x) => x.a !== null && x.b !== null).map((x) => `${lifeName(x.k).toLowerCase()} ${avg(x.k, x.a)} to ${avg(x.k, x.b)}`); return `<li>${safe(`${lifeDates(e)}: ${e.n} (${lifeKind(e.k)[0].toLowerCase()})`)}${notes && (e.f || e.nt) ? `<br>${markdownHtml([e.f && 'It was ' + feltWord(e.f).toLowerCase(), e.nt].filter(Boolean).join('. '))}` : ''}${bits.length ? `<br>Week before to week after: ${safe(bits.join(', '))}` : ''}</li>`; }).join('')}</ul><p>These happened at the same time, which doesn't mean one caused the other.</p>`;
}
