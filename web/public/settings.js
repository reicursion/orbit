// The Settings tab: everything open on one page. What only one tab uses is behind that tab's gear (TABSET in cards.js).
// A line that opens in place. The iPhone app adds its own settings with it.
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
const HOURS = [['24', '24-hour, 20:00'], ['12', '12-hour, 8:00 PM']];
const ClockSetting = () => html`<div class="stack"><b>Clock</b><div class="pick" id="clock-hours" role="group" aria-label="How times show" style="--n:2">${HOURS.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${Look.clock === k} onClick=${() => { Look.set({ clock: k }); L.setTwelve(k === '12'); draw(); }}>${t}</button>`)}</div><label class="between"><span>Clock on this device</span><select id="clock-zone" value=${Look.zone} onChange=${(e) => { Look.set({ zone: e.target.value }); draw(); }}><option value="auto">Match device</option>${Object.keys(ZONES).map((z) => html`<option value=${z}>${ZONES[z]}</option>`)}${zoneOptions(otherZones)}</select></label><small>The clock and logged times on this device use this. It's ${L.clock(Date.now())} now.</small></div>`;
const DayStart = () => html`<label class="between"><span>A new day starts at</span><select id="rollover" value=${rollover()} onChange=${(e) => Store.put('prefs', 'main', { rollover: +e.target.value, t: Date.now() })}>${[...Array(15)].map((_, h) => html`<option value=${h}>${hourName(h)}</option>`)}</select></label>`;
const WeekStart = () => { const at = Store.data.prefs.get('main')?.week ?? 1; return html`<div class="between"><span>Weeks start on</span><div class="pick" id="week-start" role="group" aria-label="Weeks start on" style="--n:2">${[[1, 'Monday'], [0, 'Sunday']].map(([n, t]) => html`<button type="button" key=${n} aria-pressed=${at === n} onClick=${() => Store.put('prefs', 'main', { week: n, t: Date.now() })}>${t}</button>`)}</div></div>`; };
const DayZone = () => html`<div class="stack"><label class="between"><span>Days follow</span><select id="zone" value=${zone()} onChange=${(e) => Store.put('prefs', 'main', { home: e.target.value, t: Date.now() })}>${Object.keys(ZONES).map((z) => html`<option value=${z}>${ZONES[z]}</option>`)}${!ZONES[zone()] && !otherZones.includes(zone()) && html`<option value=${zone()}>${zoneName(zone())}</option>`}${zoneOptions(otherZones)}</select></label><small>Which date an entry lands on, the same on every device. Changing it doesn't move days you already logged.</small></div>`;
const MedsLink = () => html`<button class="line full" onClick=${() => go('meds')}><${Icon} n="pill" s="18"/>My meds and refills</button>`;
const setTab = (tab) => () => set({ arrange: tab, msg: '' });
// The row at the top, to get to a part without scrolling. Inside the iPhone app it has that app's own part too.
const JUMPS = [['ios', 'phone', () => window.orbitDevice], ['set-look', 'auto', () => 'Look'], ['set-day', 'clock', () => 'Day'], ['features', 'filter', () => 'Features'], ['set-links', 'link', () => 'Links'], ['set-save', 'save', () => 'Backup']];
const jumpTo = (id) => { const el = document.getElementById(id); if (!el) return; el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
const SetJump = () => html`<div class="views5" id="set-jump"><div class="pick top named" role="group" aria-label="Go to a part of Settings" style="--n:5">${JUMPS.filter(([, , t]) => t()).map(([id, i, t]) => html`<button type="button" key=${id} onClick=${() => jumpTo(id)}><${Icon} n=${i} s="18"/><span>${t()}</span></button>`)}</div></div>`;
function Settings() {
  const on = Link.on(), sent = Link.view().health?.at;
  return html`<header><div class="between"><h1>Settings</h1></div><p>What only one tab uses is behind the gear on that tab.</p><${SetJump}/></header><div class="cols setall"><section>
    <div><h2>This device only</h2><p>Your other devices keep their own look.</p></div>
    <div class="stack" id="set-look"><b>Appearance</b><${LookSetting}/></div>
    <${TabSetting}/>
    <${ClockSetting}/>
    <${SoundSetting}/>
    <${LockSetting}/>${!S.at && S.msg && html`<p role="status">${S.msg}</p>`}</section>
  <section><h2>All your devices</h2>
    <div class="stack" id="set-day"><b>Your day and week</b><${DayStart}/><${WeekStart}/><${DayZone}/></div>
    <${FeatureSetting}/>
    <${ColorSetting}/>
    ${featureOn('meds') && html`<${MedsLink}/>`}${featureOn('profile') && html`<${BirthLink}/>`}
    <div class="setgroup" id="set-links"><b>Connections</b>
      <${SetGo} i="cal" t="Google and Notion" say=${on ? 'Connected' : 'Not set up'} on=${setTab('calendar')}/>
      <${SetGo} i="pulse" t="Apple Health" say=${sent ? `Last sent ${L.short(L.calDay(sent))}` : 'Nothing sent yet'} on=${setTab('food')}/>
      <${SetGo} i="cap" t="Grades sheet" say=${sheetId() ? 'Connected' : 'Not set up'} on=${setTab('study')}/>
      <${SetGo} i="heart" t="Shared splits" say=${Pair.state === 'on' ? 'Linked' : 'Not linked'} on=${setTab('money')}/>
      <${SetGo} i="sync" t="Synced data" say="What came in" on=${() => set({ synced: 'Apple Health', smore: 14 })}/></div>
    <div class="stack" id="set-save"><b>Backup</b><${BackupSetting}/><${SaveCopy}/></div>
    <div class="stack"><b>Exports</b><${Exports}/></div>
    <div class="between"><small>Signed in as ${Store.email}</small><button class="line" onClick=${leave}>Sign out</button></div>
    <${VersionLine}/></section></div>`;
}
