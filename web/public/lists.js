// Checklists you use again and again, like a bag before school. Tick them off, then one tap makes the list fresh again.
const CL = { edit: null, open: {} }, clSet = (p) => { Object.assign(CL, p); draw(); };
const myLists = () => Store.data.prefs.get('lists')?.list || [], saveLists = (list) => Store.put('prefs', 'lists', { list, t: Date.now() }), pinnedList = () => featureOn('lists') && myLists().find((x) => x.pin);
const tickItem = (l, k) => saveLists(myLists().map((x) => x.i === l.i ? { ...x, items: x.items.map((y) => y.i === k ? { ...y, on: !y.on } : y) } : x));
const freshList = (l) => { const was = myLists(); saveLists(was.map((x) => x.i === l.i ? { ...x, items: x.items.map(({ on, ...y }) => y) } : x)); toast('Ready to use again', () => { saveLists(was); set({ toast: null }); }); };
// One list can be on Today, so pinning another moves the pin.
const pinList = (l) => saveLists(myLists().map(({ pin, ...x }) => x.i === l.i && !pin ? { ...x, pin: true } : x));
const editList = (l) => clSet({ edit: l ? { i: l.i, n: l.n, text: l.items.map((x) => x.n).join('\n') } : { n: '', text: '' } });
function CheckList({ l, on: today1 }) {
  const n = l.items.filter((x) => x.on).length, all = n === l.items.length;
  return html`<div class="checklist" data-list=${l.i}><div class="between"><b class="name"><${Icon} n="list" s="18"/>${l.n}<small>${n} of ${l.items.length}</small></b><div class="arrows">${!today1 && html`<button aria-label=${`${l.pin ? 'Take' : 'Put'} ${l.n} ${l.pin ? 'off' : 'on'} Today`} title=${l.pin ? 'On Today' : 'Put on Today'} aria-pressed=${!!l.pin} onClick=${() => pinList(l)}><${Icon} n="sun" s="18"/></button><button aria-label=${`Change ${l.n}`} title="Change" onClick=${() => editList(l)}><${Icon} n="pencil" s="18"/></button>`}</div></div>
    ${l.items.map((x) => html`<div class=${'todo' + (x.on ? ' done' : '')} key=${x.i}><button class="tick" role="checkbox" aria-checked=${!!x.on} aria-label=${x.n} onClick=${() => tickItem(l, x.i)}><i><${Icon} n="check" s="16"/></i></button><button class="item" tabindex="-1" onClick=${() => tickItem(l, x.i)}><span><${Rich} text=${x.n} inline/></span></button></div>`)}
    ${n > 0 && html`<button class=${all ? 'soft full' : 'link'} onClick=${() => freshList(l)}>${all ? 'All done. Start it fresh' : 'Start it fresh'}</button>`}</div>`;
}
const PinnedList = () => { const l = pinnedList(); return l && html`<div id="pinned-list"><${CheckList} l=${l} on/></div>`; };
const Checklists = () => html`<section id="checklists"><button class="line full" onClick=${() => editList(null)}><${Icon} n="plus" s="18"/>New checklist</button>${myLists().map((l) => html`<${CheckList} key=${l.i} l=${l}/>`)}${!myLists().length && html`<p>For things you do again and again, like packing your bag or getting ready for class. Tick them off, then start the list fresh with one tap. The sun puts one on Today.</p>`}</section>`;
function ListDialog() {
  const ref = useRef(), e = CL.edit, on = (p) => clSet({ edit: { ...CL.edit, bad: '', ...p } }), close = () => ref.current.close(), old = myLists().find((x) => x.i === e.i);
  useEffect(() => { ref.current.showModal(); }, []);
  const save = (ev) => {
    ev.preventDefault(); const n = e.n.trim(), lines = e.text.split('\n').map((x) => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean); if (!n) return on({ bad: 'Give the list a name.' }); if (!lines.length) return on({ bad: 'Add at least one thing, each on its own line.' });
    // A line you kept stays ticked.
    const left = [...(old?.items || [])], items = lines.map((t) => { const at = left.findIndex((x) => x.n === t); return at < 0 ? { i: uid(), n: t } : left.splice(at, 1)[0]; }), l = { ...old, i: e.i || uid(), n, items };
    saveLists(old ? myLists().map((x) => x.i === l.i ? l : x) : [...myLists(), l]); close();
  };
  const drop = () => { const was = myLists(); saveLists(was.filter((x) => x.i !== e.i)); close(); toast('Deleted', () => { saveLists(was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Checklist" onClose=${() => clSet({ edit: null })} onClick=${(ev) => { if (ev.target === ref.current) close(); }}><form class="stack" onSubmit=${save}><label for="list-n"><b>Checklist</b></label><input id="list-n" autocomplete="off" maxlength="60" placeholder="School bag" value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <label for="list-items"><small>One thing on each line</small></label><${MarkdownEditor} id="list-items" rows="7" data-plain placeholder=${'Laptop\nCharger\nID'} value=${e.text} onInput=${(ev) => on({ text: ev.target.value })}/>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><div class=${e.i ? 'two' : 'stack'}>${e.i && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
