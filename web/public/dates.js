// Birthdays, anniversaries and other days that come back every year, with gift ideas you can add any time.
// md is the month and day, y the year it started, when you know it.
const DATEKINDS = [['bday', 'Birthday', 'cake'], ['anniv', 'Anniversary', 'heart'], ['other', 'Other', 'star']], dateIcon = (x) => DATEKINDS.find((k) => k[0] === x.k)?.[2] || 'star';
// February 29 is kept on February 28 in the years without one.
const dateIn = (x, year) => { const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0; return `${year}-${x.md === '02-29' && !leap ? '02-28' : x.md}`; };
function nextDate(x, now) { const y = +now.slice(0, 4), d = dateIn(x, y); return d >= now ? d : dateIn(x, y + 1); }
const dateYears = (x, d) => x.y && +d.slice(0, 4) > x.y ? +d.slice(0, 4) - x.y : null;
const comingDates = (list, now) => list.map((x) => { const d = nextDate(x, now); return { ...x, d, left: Math.round((Date.parse(d + 'T12:00Z') - Date.parse(now + 'T12:00Z')) / 864e5), years: dateYears(x, d) }; }).sort((a, b) => a.left - b.left || a.n.localeCompare(b.n));
if (typeof module !== 'undefined') module.exports = { nextDate, comingDates, dateIn };

const DT = { edit: null, gift: '' }, dtSet = (p) => { Object.assign(DT, p); draw(); };
const myDates = () => Store.data.prefs.get('dates')?.list || [], saveDates = (list) => Store.put('prefs', 'dates', { list, t: Date.now() }), datesSoon = () => comingDates(myDates(), L.calDay(Date.now()));
const datesOn = (d) => !featureOn('dates') ? [] : myDates().filter((x) => dateIn(x, +d.slice(0, 4)) === d);
const dateSay = (x) => x.k === 'bday' ? `${x.n}’s birthday` : x.n, giftsLeft = (x) => (x.gifts || []).filter((g) => !g.on), dateMore = (x) => x.years ? x.k === 'bday' ? `turns ${x.years}` : some(x.years, 'year') : '';
const leftFor = (n) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
const openDate = (x) => dtSet({ gift: '', edit: x ? { i: x.i, n: x.n, k: x.k, d: `${x.y || L.calDay(Date.now()).slice(0, 4)}-${x.md}`, yr: !!x.y, gifts: x.gifts || [] } : { n: '', k: 'bday', d: '', yr: false, gifts: [] } });
// The briefing speaks up a week before.
const dateLines = () => !featureOn('dates') ? [] : datesSoon().filter((x) => x.left <= 7).map((x) => { const g = giftsLeft(x).length; return [dateIcon(x), `${dateSay(x)} is ${x.left > 1 ? `on ${L.say(x.d, { weekday: 'long' })}, ${leftFor(x.left)}` : leftFor(x.left)}.${g ? ` You have ${some(g, 'gift idea')}.` : ''}`, () => openDate(x)]; });
const DateChips = ({ d }) => datesOn(d).map((x) => html`<button class="yearly" key=${'y' + x.i} onClick=${() => openDate(x)}><${Icon} n=${dateIcon(x)} s="12"/> ${dateSay(x)}</button>`);
function DatesPage() {
  const list = datesSoon();
  return html`<section id="dates"><button class="line full" onClick=${() => openDate(null)}><${Icon} n="plus" s="18"/>New date</button>${list.map((x) => html`<button class="item" key=${x.i} onClick=${() => openDate(x)}><${Icon} n=${dateIcon(x)} s="18"/><span>${dateSay(x)}<small>${[L.say(x.d, { weekday: 'short', month: 'short', day: 'numeric' }), dateMore(x), giftsLeft(x).length && some(giftsLeft(x).length, 'gift idea')].filter(Boolean).join(', ')}</small></span><small>${x.left > 1 ? some(x.left, 'day') : x.left ? 'Tomorrow' : 'Today'}</small></button>`)}
    ${!list.length && html`<p>Birthdays, anniversaries and other days that come back every year. They show in your Calendar, and Your day tells you a week before.</p>`}</section>`;
}
function DateDialog() {
  const ref = useRef(), e = DT.edit, on = (p) => dtSet({ edit: { ...DT.edit, bad: '', ...p } }), close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  const addGift = () => { const n = DT.gift.trim(); if (!n) return e.gifts; const gifts = [...DT.edit.gifts, { i: uid(), n }]; DT.gift = ''; on({ gifts }); return gifts; };
  const save = (ev) => { ev.preventDefault(); const n = e.n.trim(); if (!n) return on({ bad: 'Give it a name.' }); if (!e.d) return on({ bad: 'Pick the day.' }); const gifts = addGift(), x = { i: e.i || uid(), n, k: e.k, md: e.d.slice(5), y: e.yr ? +e.d.slice(0, 4) : null, gifts }, list = myDates(); saveDates(e.i ? list.map((y) => y.i === x.i ? x : y) : [...list, x]); close(); };
  const drop = () => { const was = myDates(); saveDates(was.filter((x) => x.i !== e.i)); close(); toast('Deleted', () => { saveDates(was); set({ toast: null }); }); };
  return html`<dialog ref=${ref} aria-label="Important date" onClose=${() => dtSet({ edit: null, gift: '' })} onClick=${(ev) => { if (ev.target === ref.current) close(); }}><form class="stack" onSubmit=${save}><label for="date-n"><b>${e.k === 'bday' ? 'Whose birthday' : 'What day is it'}</b></label><input id="date-n" autocomplete="off" maxlength="60" placeholder=${e.k === 'bday' ? 'Ana' : 'Our anniversary'} value=${e.n} onInput=${(ev) => on({ n: ev.target.value })}/>
    <div class="pick work" role="group" aria-label="Kind" style="--n:3">${DATEKINDS.map(([k, t, i]) => html`<button type="button" key=${k} aria-pressed=${e.k === k} onClick=${() => on({ k })}><${Icon} n=${i}/><span>${t}</span></button>`)}</div>
    <label class="between"><span>Day<small>Comes back every year</small></span><input id="date-d" class="date" type="date" value=${e.d} onInput=${(ev) => on({ d: ev.target.value })}/></label>
    <label class="check1"><input id="date-yr" type="checkbox" checked=${e.yr} onChange=${(ev) => on({ yr: ev.target.checked })}/><span>Count the years from the year above</span></label>
    <div><b>Gift ideas</b>${e.gifts.map((g) => html`<div class=${'todo' + (g.on ? ' done' : '')} key=${g.i}><button type="button" class="tick" role="checkbox" aria-checked=${!!g.on} aria-label=${g.n} title="Got it" onClick=${() => on({ gifts: e.gifts.map((y) => y.i === g.i ? { ...y, on: !y.on } : y) })}><i><${Icon} n="check" s="16"/></i></button><div class="item"><span>${g.n}</span></div><button type="button" class="help" aria-label=${'Remove ' + g.n} title="Remove" onClick=${() => on({ gifts: e.gifts.filter((y) => y.i !== g.i) })}><${Icon} n="x" s="16"/></button></div>`)}
      <div class="add"><input id="date-gift" aria-label="Gift idea" placeholder="The book they mentioned" autocomplete="off" value=${DT.gift} onInput=${(ev) => dtSet({ gift: ev.target.value })} onKeyDown=${(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addGift(); } }}/><button type="button" class="line" aria-label="Add gift idea" onClick=${addGift}><${Icon} n="plus"/></button></div></div>
    ${e.bad && html`<p role="alert">${e.bad}</p>`}<button class="main">Save</button><div class=${e.i ? 'two' : 'stack'}>${e.i && html`<button type="button" class="line" onClick=${drop}>Delete</button>`}<button type="button" class="line" onClick=${close}>Cancel</button></div></form></dialog>`;
}
