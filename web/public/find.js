// One search for everything you logged. It looks only at what is on this device and in your account, and opens each thing where you change it.
function openSearch() { ['notes', 'foods', 'spends', 'days', 'studies'].forEach(Store.need); set({ search: S.search ?? '', searchAll: {}, urgent: false, arrange: null }); }
const foldWord = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");
// Each kind of thing as { id, n (the line), sub, d (its day, newest first), text (what is searched), go }.
function findIn() {
  const day = (t) => L.appDay(t, rollover()), leave = (f) => () => { set({ search: null }); f(); };
  const note = (n) => ({ id: n.id, n: n.n, d: day(n.t), sub: n.is.done ? 'Done' : dueText(n.is), text: [n.n, n.st, n.detail], go: () => set({ edit: noteEdit(n) }) }), notes = rows('notes').map(sorted);
  const D = Store.data.days;
  return [
    ...GROUPS.map(([k, t, i]) => [k, t, i, () => notes.filter((n) => n.is.kind === k).map(note)]),
    ['tasks', 'Tasks', 'board', () => cardsNow().map((c) => ({ id: c.id, n: c.n, d: c.due || '', sub: [c.name, c.done ? 'Done' : c.st].filter(Boolean).join(', '), text: [c.n, c.name, subOf(c.sub)?.n, ...c.steps.map((s) => s.n)], go: () => tkSet({ open: c.id }) }))],
    ['plans', 'Plans', 'todo', () => rows('plans').map((p) => ({ id: p.id, n: p.n, d: p.d, sub: p.done ? 'Done' : '', text: [p.n], go: leave(() => openDay(p.d > today() ? today() : p.d)) }))],
    ['spends', 'Purchases', 'wallet', () => rows('spends').map((s) => ({ id: s.id, n: s.n || s.cat, d: s.d, sub: `${L.peso(s.a)}, ${s.p}`, text: [s.n, s.cat, s.p, ...(s.split?.items || []).map((x) => x.n)], go: () => openSpend(s) }))],
    ['foods', 'Food and drinks', 'food', () => rows('foods').map((f) => ({ id: f.id, n: foodName(f), d: f.d, sub: f.parts?.length ? f.parts.map(foodName).join(', ') : '', text: [f.n, ...(f.parts || []).map((p) => p.n)], go: () => set({ edit: foodEdit(f) }) }))],
    ['lists', 'Checklists', 'list', () => myLists().map((l) => ({ id: l.i, n: l.n, d: '', sub: l.items.map((x) => x.n).join(', '), text: [l.n, ...l.items.map((x) => x.n)], go: () => editList(l) }))],
    ['dates', 'Important dates', 'cake', () => datesSoon().map((x) => ({ id: x.i, n: dateSay(x), d: x.d, sub: giftsLeft(x).map((g) => g.n).join(', '), text: [dateSay(x), ...(x.gifts || []).map((g) => g.n)], go: () => openDate(x) }))],
    ['cal', 'Calendar', 'cal', () => (Link.on() ? shownEvents() : []).map((x) => ({ id: x.cal + x.id + x.s, n: x.n, d: x.all ? x.sd : L.dayIn(x.s, zone()), sub: [span(x), x.loc].filter(Boolean).join(', '), text: [x.n, x.loc], go: () => openEvent(x) }))],
    ['life', 'Life events', 'star', () => rows('events').map((e) => ({ id: e.id, n: e.n, d: e.d, sub: lifeKind(e.k)[0], text: [e.n, e.nt, lifeKind(e.k)[0]], go: () => openLife(e) }))],
    ['journal', 'Anything to remember', 'pencil', () => [...D].filter(([, x]) => x.jr?.trim()).map(([d, x]) => ({ id: d, n: x.jr.trim(), d, sub: '', text: [x.jr], go: leave(() => openDay(d)) }))],
    ['dance', 'Dance', 'music', () => [...D].map(([d, x]) => [d, danceOf(x)]).filter(([, v]) => Object.values(v).some(Boolean)).map(([d, v]) => { const n = [v.song, v.artist].filter(Boolean).join(', ') || v.coach || v.studio || v.note; return { id: d, n, d, sub: [v.coach, v.studio, v.note].filter((y) => y && y !== n).join(', '), text: Object.values(v), go: leave(() => openDay(d)) }; })],
    ['studies', 'Study sessions', 'watch', () => studyList().map((x) => { const w = workNames(x); return { id: x.id || 'live', n: subName(x.sub), d: x.d, sub: [w.tn, w.sn, studyDur(x.e - x.s)].filter(Boolean).join(', '), text: [subName(x.sub), subOf(x.sub)?.n, w.tn, w.sn], go: x.live ? leave(() => go('study')) : () => editStudy(x) }; })],
    ['sessions', 'Mental health sessions', 'heart', () => sessions().map((x) => ({ id: x.id, n: sessionDay(x.d), d: x.d, sub: '', text: [x.sum, x.ahead, ...(x.steps || []).flatMap((y) => [y.n, y.t])], go: () => mindSet({ read: x.id }) }))],
  ];
}
const FINDFEAT = { tasks: 'study', studies: 'study', spends: 'money', dance: 'workouts', foods: 'food', lists: 'lists', dates: 'dates', cal: 'calendar', life: 'life', sessions: 'mind' };
// Every word has to be there, in any order.
const findAll = (q) => { const words = foldWord(q).split(/\s+/).filter(Boolean); return !words.length ? [] : findIn().filter(([k]) => !FINDFEAT[k] || featureOn(FINDFEAT[k])).map(([k, t, i, list]) => ({ k, t, i, hits: list().filter((x) => { const s = foldWord(x.text.filter(Boolean).join(' ')); return words.every((w) => s.includes(w)); }).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0) })).filter((g) => g.hits.length); };
// A long note shows the part around the word.
function around(text, q) { const w = foldWord(q).split(/\s+/).filter(Boolean)[0], at = foldWord(text).indexOf(w); return text.length <= 140 ? text : (at > 60 ? '…' + text.slice(at - 50) : text).slice(0, 140) + '…'; }
function SearchAll() {
  const ref = useRef(), q = S.search, groups = findAll(q), close = () => ref.current.close(), t = today();
  useEffect(() => { ref.current.showModal(); const el = document.getElementById('search-all'); el?.focus(); el?.select(); }, []);
  return html`<dialog class="roomy pop findall" ref=${ref} aria-label="Search everything" onClose=${() => set({ search: null })} onClick=${(e) => { if (e.target === ref.current) close(); }}><header><div class="between"><input id="search-all" type="search" aria-label="Search everything" placeholder="Search, passport" autocomplete="off" value=${q} onInput=${(e) => set({ search: e.target.value, searchAll: {} })}/><button class="help" aria-label="Close" title="Close" onClick=${close}><${Icon} n="x"/></button></div></header>
    <div class="cols one"><section aria-live="polite">${groups.map((g) => { const all = S.searchAll[g.k], list = all ? g.hits.slice(0, 200) : g.hits.slice(0, 5); return html`<div class="group" key=${g.k} data-found=${g.k}><h3><${Icon} n=${g.i} s="18"/>${g.t}<small>${g.hits.length}</small></h3>${list.map((x) => html`<button class="item" key=${x.id} onClick=${x.go}><span><${Rich} text=${around(x.n, q)} inline/>${x.sub && html`<small><${Rich} text=${x.sub} inline/></small>`}</span>${x.d && html`<small>${x.d === t ? 'Today' : L.short(x.d) + (x.d.slice(0, 4) !== t.slice(0, 4) ? ', ' + x.d.slice(0, 4) : '')}</small>`}</button>`)}${!all && g.hits.length > 5 && html`<button class="link" onClick=${() => set({ searchAll: { ...S.searchAll, [g.k]: true } })}>Show all ${g.hits.length}</button>`}</div>`; })}
      ${!groups.length && html`<p>${q.trim() ? 'Nothing matches that.' : 'Finds your Bucket, tasks, purchases, food, notes, sessions and events.'}</p>`}</section></div>${!S.arrange && html`<${Toast}/>`}</dialog>`;
}
addEventListener('keydown', (e) => { if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || Store.state !== 'ready' || S.locked || (document.querySelector('dialog[open]') && S.search === null)) return; e.preventDefault(); if (S.search === null) openSearch(); else document.getElementById('search-all')?.focus(); });
addEventListener('keydown', (e) => {
  if (Store.state !== 'ready' || S.locked || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]')) return;
  const el = document.activeElement, tag = el?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
  if (e.key === '/') { e.preventDefault(); document.getElementById('catch')?.focus(); }
  else if (e.key >= '1' && e.key <= '9') { const tab = shownTabs()[+e.key - 1]; if (tab) { e.preventDefault(); go(tab[0]); } }
});
