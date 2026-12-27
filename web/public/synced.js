// Everything that came in from Apple Health, Google Calendar and Notion, to look through. Nothing here can be changed.
const SOURCES = ['Apple Health', 'Google Calendar', 'Notion'];
// What Health sent for each day: the last send, plus what earlier sends filled in and marked.
function healthDays() {
  const v = Link.view(), got = Link.on() && v.health?.at ? sentHealth(v.health) : {}, days = new Set([...Object.keys(got), ...[...Store.data.days].filter(([, x]) => L.has(x.slh) || x.sth || L.has(x.wth) || x.pfh || WORK.some(([k]) => x[k + 'h'] || L.has(x[BURN[k] + 'h']))).map(([d]) => d)]);
  return [...days].sort().reverse().map((d) => {
    const g = got[d] || {}, x = Store.data.days.get(d) || {}, [bt, wu] = g.bt ? [g.bt, g.wu] : String(x.sth || '').split(' '), sleep = g.sleep ?? x.slh, wt = g.wt ?? x.wth;
    const work = WORK.filter(([k]) => g[k] || x[k + 'h'] || L.has(x[BURN[k] + 'h'])).map(([k, t, i]) => { const kc = g[BURN[k]] ?? x[BURN[k] + 'h']; return [i, t + (L.has(kc) ? `, ${kcal(kc)} kcal burned` : '')]; });
    return { d, lines: [L.has(sleep) && ['moon', `Slept ${L.dur(sleep)}${bt && wu ? `, ${bt} to ${wu}` : ''}`], ...work, L.has(wt) && ['scale', `${wt} kg`], (g.pf || x.pfh) && ['drop', `Period: ${FLOWNAME[g.pf || x.pfh].toLowerCase()}`]].filter(Boolean) };
  }).filter((x) => x.lines.length);
}
function Synced() {
  const ref = useRef(), v = Link.view(), on = Link.on(), t = today(), of = S.synced, body = () => ref.current.close();
  useEffect(() => { Store.need('days'); ref.current.showModal(); }, []);
  const day = (d, t) => `${L.dayName(d, t)}${d.slice(0, 4) !== t.slice(0, 4) ? ', ' + d.slice(0, 4) : ''}`, line = ([i, text], n) => html`<div class="syncline" key=${n}><${Icon} n=${i} s="16"/><span>${text}</span></div>`, block = (d, lines, t) => html`<div class="syncday" key=${d}><b>${day(d, t)}</b>${lines}</div>`;
  const last = (at) => at ? html`<small role="status">Last synced ${L.when(at, t, rollover())}</small>` : html`<small>Nothing has synced yet.</small>`, more = (n) => n > S.smore && html`<button class="line full" onClick=${() => set({ smore: S.smore + 30 })}>Show more</button>`;
  const health = () => { const l = healthDays(); return html`${last(v.health?.at)}${l.slice(0, S.smore).map((x) => block(x.d, x.lines.map(line), t))}${more(l.length)}${l.length > 0 && html`<small>Workouts without calories that arrived before this list existed may be missing here. They're still in the Health tab.</small>`}`; };
  const google = () => {
    // Coming up first, then what has passed, newest first.
    const by = new Map(), at = (x) => x.all ? x.sd : L.dayIn(x.s, zone()), now = L.calDay(Date.now()); v.events.forEach((x) => { const d = at(x); if (!by.has(d)) by.set(d, []); by.get(d).push(x); });
    const days = [...by.keys()].sort(), order = [...days.filter((d) => d >= now), ...days.filter((d) => d < now).reverse()], show = order.slice(0, S.smore), past = show.find((d) => d < now);
    return html`${last(v.at)}<small>${v.events.length} events from ${v.cals.length} calendars. Coming up first, then the last days.</small>${show.map((d) => html`${d === past && html`<b class="syncpast">Earlier</b>`}${block(d, by.get(d).sort((a, b) => a.all === b.all ? a.s - b.s : a.all ? -1 : 1).map((x, n) => html`<div class="syncline" key=${n}><u class="dot tint" style=${eventStyle(x) + 'margin-top:4px'}></u><span>${x.n || 'Busy'}<small>${[span(x), calOf(x.cal)?.n, x.loc].filter(Boolean).join(' · ')}</small></span></div>`), now)}`)}${more(order.length)}`;
  };
  const notion = () => {
    if (v.notion === 'off') return html`<p>Notion isn't connected. You can add it in the Calendar tab’s settings.</p>`;
    const l = [...v.deadlines, ...v.done].sort((a, b) => (dueDay(a) || '') < (dueDay(b) || '') ? 1 : -1);
    return html`${last(v.at)}${v.notion && html`<p role="alert">${v.notion}</p>`}<small>${v.deadlines.length} open, and the last ${v.done.length} submitted. Latest due date first.</small>${l.slice(0, S.smore).map((x) => html`<div class="syncday" key=${x.id}><span><${Dot} x=${x}/>${x.n}</span><small>${[x.st, x.sub, dueDay(x) ? 'due ' + L.say(dueDay(x), { weekday: 'short', month: 'short', day: 'numeric' }) : 'no due date'].filter(Boolean).join(' · ')}</small></div>`)}${more(l.length)}`;
  };
  return html`<dialog class="roomy pop" ref=${ref} aria-label="Synced data" onClose=${() => set({ synced: null })} onClick=${(e) => { if (e.target === ref.current) body(); }}><header><div class="between"><h1>Synced data</h1><div class="arrows"><button aria-label="Close" title="Close" onClick=${body}><${Icon} n="x"/></button></div></div>
      <${Pick} top words label="Synced from" clear=${false} opts=${SOURCES} value=${of} onPick=${(synced) => { set({ synced, smore: 14 }); ref.current.scrollTop = 0; }}/></header>
    <div class="cols one"><section class="synced">${on ? of === 'Notion' ? notion() : of === 'Google Calendar' ? google() : health() : html`<p>Nothing is connected yet. Open the Calendar tab’s settings to start.</p>`}</section></div></dialog>`;
}
