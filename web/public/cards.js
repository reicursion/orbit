// The order of the cards on each tab. It is saved with your account, so every device shows the same order.
// split: how many cards go in the left column on a laptop.
// groups: the headings on the tab and the cards under each. Those that aren't listed stay at the top, with no heading.
// There, split counts headings.
const DAYPARTS = [['', 'At the top'], ['body', 'Body', ['sleep', 'meds', 'vit', 'adhd', 'weight', 'food', 'workout', 'smoke', 'period']], ['mind', 'Mind', ['mood', 'levels', 'spending']], ['day', 'Day', ['spent', 'habits', 'journal', 'horo', 'tarot', 'tomorrow']]];
const CARDS = {
  today: { name: 'Today', split: 1, groups: DAYPARTS, list: [['brief', 'Daily briefing'], ['leave', 'When to leave', () => !!(leaveNext() || leaveAsk())], ['count', 'Countdown', () => countdowns().length > 0], ['lists', 'Pinned checklist', () => !!pinnedList()], ['signs', 'Early signs'], ['plans', 'Plans for today'], ['sleep', 'Sleep'], ['meds', 'Daily meds'], ['vit', 'Vitamins'], ['adhd', 'ADHD meds'], ['weight', 'Weight'], ['food', 'What I ate'], ['spent', 'Spent today'], ['mood', 'Mood'], ['levels', 'Energy to anxiety'], ['spending', 'Spending level'], ['workout', 'Workout'], ['habits', 'Habits'], ['smoke', 'Cigarettes'], ['period', 'Period'], ['journal', 'Anything to remember'], ['horo', 'Horoscope', () => profile().horoToday], ['tarot', 'Tarot of the day', () => profile().tarotToday], ['tomorrow', 'Plans for tomorrow']] },
  urgent: { name: 'Urgent', one: true, list: [['due', 'Deadlines'], ['refill', 'Refills'], ['atome', 'Bills to pay'], ['next', 'Next 24 hours'], ['todo', 'To-dos for today'], ['notes', 'Bucket']] },
  calendar: { name: 'Calendar', keep: 'cal', list: [['due', 'Deadlines'], ['cal', 'Calendar']] },
  money: { name: 'Money', part: 'Day', split: 3, list: [['add', 'Add a purchase'], ['perday', 'Left for each day', () => !!perDay()], ['tosplit', 'To split'], ['owed', 'Owed to you'], ['shared', 'Shared with me', () => Pair.state === 'on'], ['log', 'Purchases by day']] },
  workouts: { name: 'Health', part: 'Workouts', split: 1, list: [['wweek', 'Your week'], ['wlog', 'Workouts by day']] },
  sleep: { name: 'Health', part: 'Sleep', split: 2, list: [['savg', 'Your averages'], ['stimes', 'Your usual times'], ['snights', 'Each night'], ['smood', 'Sleep and mood']] },
  food: { name: 'Health', part: 'Food', split: 4, list: [['fday', 'The day you picked'], ['week', 'Your week'], ['meals', 'Saved meals'], ['often', 'Most often'], ['log', 'Other days']] },
  period: { name: 'Health', part: 'Period', split: 2, list: [['pnow', 'Your cycle'], ['pday', 'The day you picked'], ['ppast', 'Past cycles'], ['psigns', 'Symptoms'], ['paround', 'Before, during and after']] },
  study: { name: 'Study', split: 4, list: [['clock', 'Timer'], ['decks', 'Comet decks'], ['plan', 'Comet study plan'], ['count', 'Countdown'], ['tasks', 'Tasks'], ['log', 'Sessions'], ['line', 'Your day'], ['share', 'Subjects']] },
  stats: { name: 'Study', part: 'Stats', split: 3, list: [['sfacts', 'What stands out'], ['sdays', 'Each day, or the timeline'], ['ssubs', 'Subjects'], ['slog', 'Sessions, on Day'], ['shours', 'When you study'], ['slong', 'Longest sittings'], ['swith', 'With how you were'], ['sdue', 'Coming up']] },
  mind: { name: 'Health', part: 'Mental health', split: 3, list: [['appoint', 'Next appointment'], ['steps', 'Next steps'], ['sessions', 'Sessions'], ['ask', 'Ask my psychiatrist'], ['ai', "Claude's analysis"], ['review', 'Between sessions']] },
  caught: { name: 'Bucket', list: [] },
  me: { name: 'Profile', split: 2, list: [['who', 'Your signs'], ['chart', 'Birth chart'], ['horo', 'Horoscope'], ['tarot', 'Tarot of the day'], ['sky', 'Moon']] },
  back: { name: 'Look back', part: 'Days', split: 7, list: [['life', 'Life events'], ['mood', 'Mood'], ['sleep', 'Sleep'], ['energy', 'Energy'], ['fatigue', 'Fatigue'], ['ir', 'Irritability'], ['anxiety', 'Anxiety'], ['meds', 'Daily meds'], ['spending', 'Spending'], ['weight', 'Weight'], ['habits', 'Habits'], ['smoke', 'Cigarettes'], ['period', 'Period'], ['tip', 'What changed']] },
};
// The cards a tab has now. A third entry is a switch elsewhere that brings the card in.
const cardList = (tab) => CARDS[tab].list.filter((c) => cardOn(tab, c[0]) && (!c[2] || c[2]()));
// Your saved order. A card that is new in an update goes after the one it normally follows.
function cardOrder(tab) {
  const all = cardList(tab).map((c) => c[0]), out = (Store.data.prefs.get('cards')?.[tab] || []).filter((k) => all.includes(k));
  all.forEach((k, n) => { if (!out.includes(k)) out.splice(n ? out.indexOf(all[n - 1]) + 1 : 0, 0, k); });
  return CARDS[tab].groups ? partOrder(tab).flatMap((g) => out.filter((k) => partOf(tab, k) === g)) : out;
}
// Where a card normally goes, and where you put it.
const usualPart = (tab, k) => CARDS[tab].groups.find((g) => g[2]?.includes(k))?.[0] || '', placedIn = (tab) => Store.data.prefs.get('cards')?.[tab + '_in'] || {};
const partOf = (tab, k) => { const g = placedIn(tab)[k]; return CARDS[tab].groups.some((x) => x[0] === g) ? g : usualPart(tab, k); };
// The headings in your order. The top part always comes first.
function partOrder(tab) { const all = CARDS[tab].groups.map((g) => g[0]).slice(1), was = (Store.data.prefs.get('cards')?.[tab + '_parts'] || []).filter((k) => all.includes(k)); return ['', ...was, ...all.filter((k) => !was.includes(k))]; }
// What you chose to hide on a tab. Nothing logged is removed.
const cardsHid = (tab) => new Set(Store.data.prefs.get('cards')?.[tab + '_off'] || []);
// The same, with the cards of the parts you turned off in Settings.
const cardsOff = (tab) => new Set([...cardsHid(tab), ...Object.keys(FEATCARD[tab] || {}).filter((k) => !cardOn(tab, k))]);
const Card = ({ children }) => children;
function Cards({ tab, cards, second }) {
  const c = CARDS[tab], order = cardOrder(tab), off = cardsOff(tab), at = c.groups ? order.filter((k) => partOrder(tab).indexOf(partOf(tab, k)) <= c.split).length : c.split, left = order.slice(0, at).filter((k) => !off.has(k)), right = c.split ? order.slice(at).filter((k) => !off.has(k)) : [];
  const heads = new Map(); if (c.groups) [...left, ...right].forEach((k) => { const g = partOf(tab, k); if (g && cards[k] && ![...heads.values()].includes(g)) heads.set(k, g); }); // over the first card that shows
  const show = (list) => list.map((k) => html`<${Card} key=${k}>${heads.has(k) && html`<h2 class="part">${c.groups.find((g) => g[0] === heads.get(k))[1]}</h2>`}${cards[k]}<//>`);
  if (!left.length && !right.length) return html`<div class="cols one"><p>Everything here is hidden. Use this tab's settings to bring something back.</p></div>`;
  return html`${!left.length || !right.length ? html`<div class="cols one"><section>${show([...left, ...right])}</section></div>` : html`<div class="cols"><section>${show(left)}</section><section class=${second || ''}>${show(right)}</section></div>`}`;
}
// The button in a tab's header, and the pop-up it opens: the settings only that tab uses, then its sections.
const Arrange = ({ tab }) => html`<button class="arr" aria-label="Tab settings" title="Tab settings" aria-haspopup="dialog" onClick=${() => set({ arrange: tab })}><${Icon} n="gear" s="20"/></button>`;
// A longer part of a tab's settings, closed until you open it.
function SetFold({ i, t, start, children }) {
  const [open, setOpen] = useState(!!start);
  return html`<div class=${'setline' + (open ? ' open' : '')}><button type="button" class="item" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Icon} n=${i} s="18"/><span>${t}</span><${Icon} n=${open ? 'up2' : 'down2'} s="16"/></button>${open && html`<div class="setin stack">${children}</div>`}</div>`;
}
const healthSettings = () => html`<${GoalSetting}/><${HealthSetting}/><${AteSetting}/><${MedsLink}/><${ColorSwitch} parts=${['work', 'meds']}/>`;
const signsFold = () => featureOn('signs') && html`<${SetFold} i="heart" t="Early signs" start=${SG.open}><${SignsSetting}/><//>`;
const TABSET = {
  today: () => html`<${DayStart}/><${BriefSetting}/><${MedsLink}/>${signsFold()}<${ColorSwitch} parts=${['meds', 'work']}/>`,
  study: () => html`<${StudySetting}/><${BreakSetting}/><${SheetSetting}/><${ColorSwitch} parts=${['board']}/>`,
  stats: () => html`<${StudySetting}/>`,
  calendar: () => html`<${LinkSetting}/><${SetFold} i="clock" t="Time zones"><${DayZone}/><${ClockSetting}/><//>`,
  money: () => html`<${MoneySetting}/><${PairSetting}/><${ColorSwitch} parts=${['cat']}/><${SetFold} i="save" t="Split purchases PDF"><${SplitExport}/><//>`,
  food: healthSettings, workouts: healthSettings, sleep: healthSettings, period: () => html`<${HealthSetting}/>`,
  mind: () => html`${featureOn('meds') && html`<${MedsLink}/>`}${signsFold()}<${SetFold} i="note" t="Page for my psychiatrist"><${ReportExport}/><//><${SetFold} i="chat" t="Copy for Claude"><${ClaudeExport}/><//>`,
  back: () => html`<${ColorSwitch} parts=${['life']}/><${SetFold} i="note" t="Page for my psychiatrist"><${ReportExport}/><//><${SetFold} i="chat" t="Copy for Claude"><${ClaudeExport}/><//>`,
  me: () => html`<${ProfileSetting}/>`,
  caught: () => html`<${ColorSwitch} parts=${['bucket']}/>`,
};
const Mover = ({ name, at, last, off, hide, move, open, pick }) => html`<div class=${'between move' + (off ? ' off' : '')}>${pick ? html`<button type="button" class="movename" aria-expanded=${open} aria-label=${`${name}, choose its heading`} title="Choose its heading" onClick=${pick}><span>${name}</span><${Icon} n=${open ? 'vup' : 'vdown'} s="14"/></button>` : html`<span>${name}</span>`}<div class="arrows">${hide && html`<button aria-label=${`${off ? 'Show' : 'Hide'} ${name}`} title=${off ? 'Show' : 'Hide'} onClick=${hide}><${Icon} n=${off ? 'eyeoff' : 'eye'} s="18"/></button>`}<button aria-label=${`Move ${name} up`} disabled=${!at} onClick=${() => move(-1)}><${Icon} n="up2" s="18"/></button><button aria-label=${`Move ${name} down`} disabled=${at === last} onClick=${() => move(1)}><${Icon} n="down2" s="18"/></button></div></div>`;
function Sections({ tab }) {
  const order = cardOrder(tab), c = CARDS[tab], name = Object.fromEntries(cardList(tab)), off = cardsHid(tab), save = (v) => Store.put('prefs', 'cards', { [tab]: v, t: Date.now() });
  const hide = (k) => { const v = cardsHid(tab); v.has(k) ? v.delete(k) : v.add(k); Store.put('prefs', 'cards', { [tab + '_off']: [...v], t: Date.now() }); };
  // Reads the order afresh, so quick taps in a row all count.
  const move = (k, by) => { const v = cardOrder(tab), n = v.indexOf(k); if (!v[n + by] || (c.groups && partOf(tab, v[n + by]) !== partOf(tab, k))) return; [v[n], v[n + by]] = [v[n + by], v[n]]; save(v); };
  const movePart = (g, by) => { const v = partOrder(tab).slice(1), n = v.indexOf(g); if (!v[n + by]) return; [v[n], v[n + by]] = [v[n + by], v[n]]; Store.put('prefs', 'cards', { [tab + '_parts']: v, t: Date.now() }); };
  const [picking, setPicking] = useState(null), partName = (g) => c.groups.find((x) => x[0] === g)[1];
  // A card you put under another heading goes last there, and the arrows take it from there.
  const place = (k, g) => {
    const was = { ...Store.data.prefs.get('cards') }, into = { ...placedIn(tab) }; setPicking(null); if (g === partOf(tab, k)) return; if (g === usualPart(tab, k)) delete into[k]; else into[k] = g;
    Store.put('prefs', 'cards', { [tab]: [...cardOrder(tab).filter((x) => x !== k), k], [tab + '_in']: null }); Store.put('prefs', 'cards', { [tab + '_in']: into, t: Date.now() });
    toast(g ? `${name[k]} is under ${partName(g)}` : `${name[k]} is at the top`, () => { Store.put('prefs', 'cards', { [tab]: null, [tab + '_in']: null }); Store.put('prefs', 'cards', { [tab]: was[tab] || [], [tab + '_in']: was[tab + '_in'] || {}, t: Date.now() }); set({ toast: null }); });
  };
  const row = (k, n, list) => html`<${Mover} key=${k} name=${name[k]} at=${n} last=${list.length - 1} off=${off.has(k)} hide=${c.keep !== k && (() => hide(k))} move=${(by) => move(k, by)} open=${picking === k} pick=${c.groups && (() => setPicking(picking === k ? null : k))}/>${picking === k && html`<div class="pick work partpick" role="group" aria-label=${`Where ${name[k]} goes`} style="--n:4">${c.groups.map(([g, t]) => html`<button type="button" key=${g} aria-pressed=${partOf(tab, k) === g} onClick=${() => place(k, g)}>${g ? t : 'Top'}</button>`)}</div>`}`;
  const usual = !off.size && !Object.keys(placedIn(tab)).length && order.join() === (c.groups ? c.groups.flatMap(([g]) => cardList(tab).map((x) => x[0]).filter((k) => partOf(tab, k) === g)) : cardList(tab).map((x) => x[0])).join();
  return html`<div class="stack" id="arrange"><div><b>${c.part ? c.part + ' sections' : 'Sections'}</b>${c.groups ? partOrder(tab).map((g, n, all) => html`<div key=${g} class="partset" role="group" aria-label=${c.groups.find((x) => x[0] === g)[1]}>${g ? html`<${Mover} name=${c.groups.find((x) => x[0] === g)[1]} at=${n - 1} last=${all.length - 2} move=${(by) => movePart(g, by)}/>` : html`<div class="between move"><span>${c.groups[0][1]}</span></div>`}${order.filter((k) => partOf(tab, k) === g).map(row)}</div>`) : order.map(row)}</div>
    ${tab === 'urgent' && ['due', 'refill', 'atome', 'todo'].some((k) => off.has(k)) && html`<small>The bell doesn't count what you hide here.</small>`}<small>${c.groups ? 'On a laptop, the top and the first heading go on the left. ' : c.split ? `On a laptop, the first ${c.split === 1 ? 'one goes' : c.split + ' go'} on the left. ` : ''}The same on every device.${c.groups ? ' Tap a name to put it under another heading.' : ''}</small><button class="line" disabled=${usual} onClick=${() => Store.put('prefs', 'cards', { [tab]: [], [tab + '_off']: [], ...(c.groups ? { [tab + '_parts']: [], [tab + '_in']: null } : {}), t: Date.now() })}>Back to normal</button></div>`;
}
function TabDialog({ tab }) {
  const ref = useRef(), own = TABSET[tab], done = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog class="roomy pop tabset" ref=${ref} aria-label=${CARDS[tab].name + ' settings'} onClose=${() => { CV.setup = false; SG.open = false; set({ arrange: null }); }} onClick=${(e) => { if (e.target === ref.current) done(); }}><header><div class="between"><h2>${CARDS[tab].name} settings</h2><div class="arrows"><button aria-label="Close settings" title="Close" onClick=${done}><${Icon} n="x"/></button></div></div></header>
    <div class="cols one"><section>${own && own()}${CARDS[tab].list.length > 0 && html`<${Sections} tab=${tab}/>`}<button class="main" onClick=${done}>Done</button></section></div><${Toast}/></dialog>`;
}

// Which tabs show, and in what order. This stays on the device it was set on.
const tabPrefs = () => { const v = keep.get('tabs') || {}; const off = new Set((v.off || []).filter((k) => k !== 'settings')), was = v.order || [];
  if (was.includes('mind') && !off.has('mind')) off.delete('health'); // Mental health had its own tab until v18
  return { order: was, off }; };
function tabOrder() {
  const all = TABS.map((t) => t[0]).filter(tabOn), out = tabPrefs().order.filter((k) => all.includes(k));
  all.forEach((k, n) => { if (!out.includes(k)) out.splice(n ? out.indexOf(all[n - 1]) + 1 : 0, 0, k); });
  return out;
}
const shownTabs = () => { const { off } = tabPrefs(); return tabOrder().filter((k) => !off.has(k)).map((k) => TABS.find((t) => t[0] === k)); };
function TabSetting() {
  const order = tabOrder(), { off } = tabPrefs(), name = Object.fromEntries(TABS.map((t) => [t[0], t[1]])), save = (o, x) => { if (!keep.set('tabs', { order: o, off: [...x] })) toast("This browser won't keep that."); draw(); };
  const hide = (k) => { const { off: x } = tabPrefs(); x.has(k) ? x.delete(k) : x.add(k); save(tabOrder(), x); };
  const move = (k, by) => { const v = tabOrder(), n = v.indexOf(k); if (!v[n + by]) return; [v[n], v[n + by]] = [v[n + by], v[n]]; save(v, tabPrefs().off); };
  return html`<div class="stack" id="tabs"><div><b>Tabs</b><small>Hiding a tab keeps everything in it.</small>${order.map((k, n) => html`<${Mover} key=${k} name=${name[k]} at=${n} last=${order.length - 1} off=${off.has(k)} hide=${k !== 'settings' && (() => hide(k))} move=${(by) => move(k, by)}/>`)}</div><label class="check1"><input id="tab-names" type="checkbox" role="switch" checked=${!!keep.get('tabnames')} onChange=${(e) => { if (!keep.set('tabnames', e.target.checked || null)) toast("This browser won't keep that."); draw(); }}/><span>Names under the icons</span></label><button class="line" disabled=${!keep.get('tabs')} onClick=${() => { keep.set('tabs', null); draw(); }}>Back to normal</button></div>`;
}
