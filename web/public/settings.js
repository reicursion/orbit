// The Settings tab: a short list of lines that open in place, each showing what it's set to now.
// What only one tab uses is behind that tab's gear (TABSET in cards.js). The lines at the end go there.
const SETGROUPS = ['look', 'tabs', 'clock', 'pin', 'day', 'colors', 'backup', 'exports'];
function SetLine({ k, i, t, say, children }) {
  const open = S.setOpen.includes(k), flip = () => set({ setOpen: open ? S.setOpen.filter((x) => x !== k) : [...S.setOpen, k], msg: '' });
  return html`<div class=${'setline' + (open ? ' open' : '')} data-set=${k}><button class="item" aria-expanded=${open} onClick=${flip}><${Icon} n=${i} s="18"/><span>${t}</span><small>${say}</small><${Icon} n=${open ? 'up2' : 'down2'} s="16"/></button>${open && html`<div class="setin stack">${children}</div>`}</div>`;
}
const SetGo = ({ i, t, say, on }) => html`<div class="setline"><button class="item" aria-haspopup="dialog" onClick=${on}><${Icon} n=${i} s="18"/><span>${t}</span><small>${say}</small><${Icon} n="right" s="16"/></button></div>`;
const zoneOptions = (list) => html`<optgroup label="Other places">${list.map((z) => html`<option value=${z}>${zoneName(z)}</option>`)}</optgroup>`;
const THEMES = [['auto', 'Match device', 'auto'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']];
function LookSetting() {
  const size = (n) => { Look.set({ size: Math.min(130, Math.max(70, Look.size + n)) }); draw(); };
  return html`<div class="pick work" role="group" aria-label="Appearance" style="--n:3">${THEMES.map(([k, t, i]) => html`<button key=${k} aria-pressed=${Look.theme === k} onClick=${() => { Look.set({ theme: k }); draw(); }}><${Icon} n=${i}/><span>${t}</span></button>`)}</div>
    <div class="between"><b>Size</b><div class="step size"><button aria-label="Smaller" disabled=${Look.size <= 70} onClick=${() => size(-5)}><${Icon} n="minus"/></button><output aria-label="Size">${Look.size}%</output><button aria-label="Bigger" disabled=${Look.size >= 130} onClick=${() => size(5)}><${Icon} n="plus"/></button></div></div>`;
}
// The clock on this device only.
const ClockSetting = () => html`<div class="stack"><label class="between"><span>Clock on this device</span><select id="clock-zone" value=${Look.zone} onChange=${(e) => { Look.set({ zone: e.target.value }); draw(); }}><option value="auto">Match device</option>${Object.keys(ZONES).map((z) => html`<option value=${z}>${ZONES[z]}</option>`)}${zoneOptions(otherZones)}</select></label><small>The clock and logged times on this device use this. It's ${L.clock(Date.now())} now.</small></div>`;
const DayStart = () => html`<label class="between"><span>A new day starts at</span><select id="rollover" value=${rollover()} onChange=${(e) => Store.put('prefs', 'main', { rollover: +e.target.value, t: Date.now() })}>${[...Array(15)].map((_, h) => html`<option value=${h}>${hourName(h)}</option>`)}</select></label>`;
const DayZone = () => html`<div class="stack"><label class="between"><span>Days follow</span><select id="zone" value=${zone()} onChange=${(e) => Store.put('prefs', 'main', { home: e.target.value, t: Date.now() })}>${Object.keys(ZONES).map((z) => html`<option value=${z}>${ZONES[z]}</option>`)}${!ZONES[zone()] && !otherZones.includes(zone()) && html`<option value=${zone()}>${zoneName(zone())}</option>`}${zoneOptions(otherZones)}</select></label><small>Which date an entry lands on, the same on every device. Changing it doesn't move days you already logged.</small></div>`;
const MedsLink = () => html`<button class="line full" onClick=${() => go('meds')}><${Icon} n="pill" s="18"/>My meds and refills</button>`;
const setTab = (tab) => () => set({ arrange: tab, msg: '' });
function Settings() {
  const last = Store.data.prefs.get('backup'), off = colorsOff().length, on = Link.on(), sent = Link.view().health?.at;
  return html`<header><h1>Settings</h1><p>What only one tab uses is behind the gear on that tab.</p></header><div class="cols"><section>
    <div class="setgroup"><h2>This device only</h2>
      <${SetLine} k="look" i="sun" t="Appearance and size" say=${`${THEMES.find((x) => x[0] === Look.theme)?.[1] || ''}, ${Look.size}%`}><${LookSetting}/><//>
      <${SetLine} k="tabs" i="order" t="Tabs" say=${`${shownTabs().length} showing`}><${TabSetting}/><//>
      <${SetLine} k="clock" i="clock" t="Clock" say=${Look.zone === 'auto' ? 'Match device' : zoneName(Look.zone)}><${ClockSetting}/><//>
      <${SetLine} k="pin" i="eyeoff" t="Passcode" say=${keep.get('pin') ? 'On' : 'Off'}><${LockSetting}/>${!S.at && S.msg && html`<p role="status">${S.msg}</p>`}<//></div>
    <div class="setgroup"><h2>All your devices</h2>
      <${SetLine} k="day" i="moon" t="Your day" say=${`From ${hourName(rollover())}, ${zoneName(zone())}`}><${DayStart}/><${DayZone}/><//>
      <${SetLine} k="colors" i="star" t="Colors" say=${off ? `${off} off` : 'All on'}><${ColorSetting}/><//></div>
    <div class="setgroup"><h2>Connections</h2>
      <${SetGo} i="cal" t="Google and Notion" say=${on ? 'Connected' : 'Not set up'} on=${setTab('calendar')}/>
      <${SetGo} i="pulse" t="Apple Health" say=${sent ? `Last sent ${L.short(L.calDay(sent))}` : 'Nothing sent yet'} on=${setTab('food')}/>
      <${SetGo} i="cap" t="Grades sheet" say=${sheetId() ? 'Connected' : 'Not set up'} on=${setTab('study')}/>
      <${SetGo} i="sync" t="Synced data" say="What came in" on=${() => set({ synced: 'Apple Health', smore: 14 })}/></div></section>
  <section><div class="setgroup"><h2>One tab's settings</h2>
      ${[['today', 'today', 'Your day, early signs'], ['study', 'study', 'Subjects, breaks, grades sheet'], ['calendar', 'calendar', 'Google, Notion, time zones'], ['money', 'money', 'Category colors, split PDF'], ['health', 'food', 'Calorie goal, Apple Health'], ['back', 'back', 'Life events, summaries'], ['caught', 'caught', 'Group colors']].map(([k, tab, say]) => { const t = TABS.find((x) => x[0] === k); return html`<${SetGo} key=${k} i=${t[2]} t=${t[1]} say=${say} on=${setTab(tab)}/>`; })}
      <${SetGo} i="pill" t="My meds and refills" say=${`${medList().length || 'None'} saved`} on=${() => go('meds')}/></div>
    <div class="setgroup"><h2>Your data</h2>
      <${SetLine} k="backup" i="save" t="Backup" say=${last?.at ? L.when(last.at, today(), rollover()) : 'Not yet'}><${BackupSetting}/><${SaveCopy}/><//>
      <${SetLine} k="exports" i="note" t="Exports" say="PDF, printed page, copy"><${Exports}/><//></div>
    <div class="between"><small>Signed in as ${Store.email}</small><button class="line" onClick=${leave}>Sign out</button></div></section></div>`;
}
