// Apple Health, sent by a shortcut on the iPhone through the Google script. One line for each entry:
//   sleep:    start | end | stage        workouts: start | type | energy, if there is one
// Times are read as the iPhone showed them, so no time zone can move a night to another day.
function healthTime(text, near) {
  const s = String(text).replace(/[\u202f\u00a0]/g, ' ').trim(), t = s.match(/(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i);
  if (!t) return null;
  const words = s.slice(0, t.index).replace(/T$/, ' '), last = Date.parse(near + 'T12:00Z');
  let day = readDate(words, near);
  // 3/1/2026 can be March 1 or 3 January. Take the one closest to when it was sent.
  const n = words.match(/^\D*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/), far = (d) => Math.abs(Date.parse(d + 'T12:00Z') - last);
  if (n) { const y = n[3].length === 2 ? '20' + n[3] : n[3], p = (v) => v.padStart(2, '0'); day = [[n[1], n[2]], [n[2], n[1]]].map(([m, d]) => `${y}-${p(m)}-${p(d)}`).filter((d) => readDate(d)).sort((a, b) => far(a) - far(b))[0]; }
  let h = +t[1]; if (t[3]) h = h % 12 + (/pm/i.test(t[3]) ? 12 : 0);
  return day && h < 24 && +t[2] < 60 ? Date.parse(day + 'T00:00Z') / 6e4 + h * 60 + +t[2] : null; // minutes
}
// Minutes covered by any of these, so a watch and a phone that both logged the night count once.
function covered(list) {
  let total = 0, until = -Infinity;
  [...list].sort((a, b) => a.s - b.s).forEach((x) => { if (x.e > until) { total += x.e - Math.max(x.s, until); until = x.e; } });
  return total;
}
const WORKS = [['dance', /danc/], ['yoga', /yoga/], ['lift', /strength|core ?training|cross ?training|weight/], ['cardio', /run|walk|cycl|bik|hik|row|swim|ellip|stair|step|jump|interval|hiit|cardio|spin|box|skat/]];
const BURNS = { lift: 'kl', cardio: 'kc', dance: 'kd', yoga: 'ky' };
const HEALTH_DAYS = 90;
// near: the date it was sent. The 90 days up to it are used. mins: the time it was sent, in minutes of that day.
// Energy as an iPhone writes it: 312 kcal, 1,305.4 kJ or 312,5. Always kcal here.
function readEnergy(t) {
  const m = String(t || '').replace(/[\s\u202f\u00a0](?=\d{3}(?!\d))/g, '').match(/(\d[\d.,]*)\s*([a-z]*)/i); if (!m) return null;
  const w = m[1], both = w.includes(',') && w.includes('.'), v = parseFloat(both ? w.lastIndexOf(',') > w.lastIndexOf('.') ? w.replace(/\./g, '').replace(',', '.') : w.replace(/,/g, '') : w.replace(/,(?=\d{3}$)/, '').replace(',', '.')), u = m[2].toLowerCase(), n = Math.round(/^kj|^kilojoule/.test(u) ? v / 4.184 : /^j/.test(u) ? v / 4184 : v);
  return n > 0 && n <= 10000 ? n : null;
}
// flow: one { d, v } for each date, up to two years back. The iPhone app sends it, and takes off what is gone from Health.
function readHealth({ sleep, workouts, weight, flow }, near, rollover, mins) {
  const out = {}, days = [...Array(HEALTH_DAYS)].map((_, n) => L.addDays(near, -n)), dayOf = (m) => new Date(m * 6e4).toISOString().slice(0, 10), of = (d) => out[d] ||= {}, split = (t) => String(t || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p.length > 1);
  const night = split(sleep).map(([a, b, v = '']) => ({ s: healthTime(a, near), e: healthTime(b, near), v: v.toLowerCase() })).filter((x) => x.s !== null && x.e > x.s && x.e - x.s < 1440).sort((a, b) => a.s - b.s), groups = [];
  // A gap of more than two hours starts another sleep. Each one belongs to the date you woke up.
  let end = -Infinity;
  night.forEach((x) => { if (x.s - end > 120) groups.push([]); groups[groups.length - 1].push(x); end = Math.max(end, x.e); });
  const bed = {}, real = {}, at = {}, hmOf = (m) => new Date(m * 6e4).toISOString().slice(11, 16);
  // The shortcut asks for the last few times 24 hours, so an older night that starts right at that edge has lost its beginning.
  const edge = (g) => { const s = g[0].s - (Date.parse(near + 'T00:00Z') / 6e4 + mins); return s < -1440 && ((s % 1440) + 1440) % 1440 < 90; };
  if (L.has(mins) && groups.length && edge(groups[0])) groups.shift();
  groups.forEach((g) => { const d = dayOf(Math.max(...g.map((x) => x.e))), inBed = (x) => /bed/.test(x.v) || x.v === '0', up = (x) => /awake/.test(x.v) || x.v === '2'; (bed[d] ||= []).push(...g.filter(inBed)); (real[d] ||= []).push(...g.filter((x) => !inBed(x) && !up(x))); });
  // When you fell asleep and woke up, from the longest sleep of that day.
  groups.forEach((g) => { const d = dayOf(Math.max(...g.map((x) => x.e))), asleep = g.filter((x) => !/bed|awake/.test(x.v) && x.v !== '0' && x.v !== '2'), l = asleep.length ? asleep : g.filter((x) => /bed/.test(x.v) || x.v === '0'), len = covered(l); if (!len || !days.includes(d) || (at[d] && (at[d].real > !!asleep.length || (at[d].real === !!asleep.length && at[d].len >= len)))) return; at[d] = { len, real: !!asleep.length, bt: hmOf(Math.min(...l.map((x) => x.s))), wu: hmOf(Math.max(...l.map((x) => x.e))) }; });
  days.forEach((d) => { const m = covered(real[d] || []), b = covered(bed[d] || []); if (m || b) Object.assign(of(d), { sleep: Math.round((m || b) / 60 * 1e4) / 1e4, slk: m ? 'Recorded' : 'Estimate', ...(at[d] ? { bt: at[d].bt, wu: at[d].wu } : {}) }); });
  const burns = [];
  split(workouts).forEach(([a, type, energy]) => { const s = healthTime(a, near), k = WORKS.find((w) => w[1].test(type.toLowerCase()))?.[0]; if (s === null || !k) return; const d = dayOf(s - rollover * 60); if (!days.includes(d)) return; of(d)[k] = true; const n = readEnergy(energy); if (n) burns.push({ d, k, s, n }); });
  // Two apps can log the same workout. Starts within 10 minutes of each other count once, with the higher number.
  burns.sort((a, b) => a.s - b.s).forEach((b, i) => { const twin = burns.slice(0, i).find((c) => !c.off && c.k === b.k && b.s - c.s <= 10); if (twin) { twin.n = Math.max(twin.n, b.n); b.off = true; } });
  burns.filter((b) => !b.off).forEach((b) => { const f = BURNS[b.k]; of(b.d)[f] = (of(b.d)[f] || 0) + b.n; });
  split(weight).forEach(([a, v, unit = '']) => {
    const s = healthTime(a, near), m = v.match(/(\d+(?:[.,]\d+)?)\s*([a-z]*)/i); if (s === null || !m) return;
    const u = (unit || m[2]).toLowerCase(), n = parseFloat(m[1].replace(',', '.')) * (/^(lb|pound)/.test(u) ? 0.45359237 : /^st/.test(u) ? 6.35029318 : /^g(ram)?s?$/.test(u) ? 0.001 : 1), kg = Math.round(n * 10) / 10, d = dayOf(s - rollover * 60);
    if (kg >= 20 && kg <= 400 && days.includes(d) && !(of(d).ws > s)) Object.assign(of(d), { wt: kg, ws: s });
  });
  for (const d in out) { delete out[d].ws; if (!Object.keys(out[d]).length) delete out[d]; }
  (Array.isArray(flow) ? flow : []).forEach((x) => { if (['spot', 'some', 'light', 'medium', 'heavy'].includes(x?.v) && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.d >= L.addDays(near, -730) && x.d <= near) of(x.d).pf = x.v; });
  return out;
}
// What to change on a day. Anything typed or unticked by hand stays, and a night that was sent half-finished may still grow.
function healthPatch(x, got) {
  const p = {}, mine = x.slh != null && x.slh === x.sleep;
  if (got.sleep && ((x.sleep == null && x.slh == null) || (mine && got.sleep > x.sleep))) Object.assign(p, { sleep: got.sleep, slk: got.slk, slh: got.sleep });
  // Times fill in beside a length you typed too. sth marks the pair as sent, so your own times are never replaced.
  const pair = (y) => `${y.bt || ''} ${y.wu || ''}`;
  if (got.bt && ((x.bt == null && x.wu == null && x.sth == null) || (x.sth != null && x.sth === pair(x) && pair(got) !== pair(x) && got.sleep >= (x.slh || 0)))) Object.assign(p, { bt: got.bt, wu: got.wu, sth: pair(got) });
  if (got.wt && ((x.wt == null && x.wth == null) || (x.wth != null && x.wth === x.wt && got.wt !== x.wt))) Object.assign(p, { wt: got.wt, wth: got.wt });
  if (got.pf && got.pf !== x.pfh && (x.pf == null || x.pf === x.pfh)) Object.assign(p, { pf: got.pf, pfh: got.pf });
  // One you changed or took off here stays yours.
  Object.keys(BURNS).forEach((k) => {
    if (got[k] && !x[k + 'h']) p[k + 'h'] = true; // Health sent this one, for the Synced data list
    if (got[k] && x[k] === undefined) p[k] = true;
    const f = BURNS[k], h = f + 'h'; // calories only where the workout is ticked, and never over your own number
    if (got[f] && (x[k] || p[k]) && ((x[f] == null && x[h] == null) || (x[h] != null && x[h] === x[f] && got[f] > x[f]))) Object.assign(p, { [f]: got[f], [h]: got[f] });
  });
  return p;
}
if (typeof module !== 'undefined') module.exports = { readEnergy, healthTime, readHealth, healthPatch };

let readOnce = {};
function sentHealth(h) { // read again only when something new was sent or the day starts at another hour
  const k = [h.at, rollover(), zone()].join(); if (readOnce.k !== k) readOnce = { k, got: readHealth(h, L.calDay(h.at), rollover(), L.minutes(h.at, zone())) }; return readOnce.got;
}
let healthDone = 0, healthBusy = false;
async function fillHealth() {
  const h = Link.on() && Link.view().health;
  if (!h?.at || h.at === healthDone || healthBusy || Store.state !== 'ready' || !navigator.onLine) return;
  healthBusy = true;
  try {
    const got = sentHealth(h);
    // Checked against the newest saved copy, so it can't cover something you just typed on another device.
    // Ten days at a time, so a long send doesn't take ten times as long.
    const todo = Object.keys(got).filter((d) => !Store.data.days.has(d) || Object.keys(healthPatch(Store.data.days.get(d), got[d])).length);
    const one = async (d) => { await Store.fresh('days', d); const p = healthPatch(Store.data.days.get(d) || {}, got[d]); if (Object.keys(p).length) putDay(d, p); };
    while (todo.length) await Promise.all(todo.splice(0, 10).map(one));
    healthDone = h.at;
  } catch { /* tries again at the next sync */ } finally { healthBusy = false; }
}
const HS = { open: false, copied: false };
function HealthSetting() {
  const on = Link.on(), v = Link.view(), ready = on && v.hkey, got = v.health?.at ? sentHealth(v.health) : {}, last = Object.keys(got).sort().pop(), x = got[last];
  const copy = async () => { try { await navigator.clipboard.writeText(`${Store.data.prefs.get('link').url}?health=${v.hkey}`); HS.copied = true; } catch { HS.copied = false; toast("Couldn't copy here. Try again."); } draw(); };
  const said = x && [x.sleep && 'slept ' + L.dur(x.sleep), ...WORK.filter((w) => x[w[0]]).map((w) => w[1].toLowerCase()), x.wt && x.wt + ' kg'].filter(Boolean).join(', ');
  const when = (at) => `${L.short(L.calDay(at))}, ${L.clock(at)}`, n = Object.keys(got).length, trouble = ready && v.tried && v.tried.at > (v.health?.at || 0);
  return html`<div class="stack" id="health"><div><b>Apple Health</b><small>${v.health?.at ? `Last sent ${when(v.health.at)}${said ? `: ${said}${n > 1 ? `. ${n} days in all` : ''}` : '. Nothing in it that Orbit could use.'}` : 'Your iPhone can send your sleep, workouts and weight here.'}</small></div>
    ${trouble && html`<p role="status">Last try ${when(v.tried.at)}: ${v.tried.said}</p>`}${ready && v.v >= 7 && !v.tried && !v.health?.at && html`<small>Nothing has arrived yet. If your shortcut says it was sent, check that its address ends in ${v.hkey.slice(-4)}.</small>`}
    <button class="line full" aria-expanded=${HS.open} onClick=${() => { HS.open = !HS.open; draw(); }}><${Icon} n=${HS.open ? 'up2' : 'down2'} s="18"/>${v.health?.at ? 'Shortcut steps' : 'Set up Apple Health'}</button>${ready && html`<button class="line full" onClick=${() => Link.sync()}>${Link.busy() ? 'Syncing…' : 'Sync now'}</button>`}
    ${HS.open && (!ready || v.v < 7 ? html`<p>${on ? 'Update your Google script first: open the Calendar tab’s settings and choose Change setup, then press Sync now.' : 'Connect Google Calendar first, in the Calendar tab’s settings, because your iPhone sends through the same script.'}</p>` : html`<ol class="steps">
      <li><b>Copy your address</b><p>Do this on your iPhone. The address is private: anyone who has it can add sleep, workouts and weight to your Orbit.</p><button class="line full" onClick=${copy}><${Icon} n=${HS.copied ? 'check' : 'note'} s="18"/>${HS.copied ? 'Copied' : 'Copy the address'}</button></li>
      <li><b>Sleep: find it</b><p>In the Shortcuts app, press + and name it Send to Orbit. Add Find Health Samples. Set the type to Sleep, and add the filter Start Date, is in the last, 91 days.</p><small>That brings in your last 90 days once. The final step makes it shorter.</small></li>
      <li><b>Sleep: one line for each</b><p>Add Repeat with Each. Inside it, add a Text action with three Repeat Items and a | between them. Tap each one and choose Start Date, End Date and Value. For the two dates, pick the ISO 8601 format.</p><small>The last one may keep saying Repeat Item. That's fine if Value has a check.</small></li>
      <li><b>Sleep: join and name it</b><p>After End Repeat, add Combine Text: Repeat Results, with New Lines. Then add Set Variable, name it Sleep, and give it Combined Text.</p></li>
      <li><b>Weight, if you want it</b><p>Below that, add another Find Health Samples. Set the type to Weight, with the same 91 days. Add Repeat with Each, and a Text inside it with Start Date | Value | Unit. Then Combine Text with New Lines, and Set Variable named Weight.</p><small>Orbit uses the last weight of each day, in kg.</small></li>
      <li><b>Workouts, if you want them</b><p>Shortcuts can't read workouts by itself. Install the free app <a href="https://sindresorhus.com/actions" target="_blank" rel="noopener noreferrer">Actions</a>, which needs iOS 26. Below the rest, add its Find Workout. Set Sort by to Start Date, Latest First, then turn on Limit and set it to 200. Add Repeat with Each, and a Text inside it with Start Date | Workout Type, both picked from Repeat Item. For calories burned, add another | and the workout's energy. After End Repeat, add Combine Text with New Lines, and Set Variable named Workouts.</p><small>Strength training ticks Weights. Runs, walks and cycling tick Cardio. Dance ticks Dance, and yoga ticks Yoga.</small></li>
      <li><b>Check each repeat</b><p>Each Repeat with Each should name the Find action right above it. If one says something else, tap that word and pick the right one.</p></li>
      <li><b>Send it</b><p>At the end, add Get Contents of URL and paste the address. Press the arrow, set Method to POST and Request Body to JSON. Add a Text field for each one you made, named sleep, weight and workouts. Next to each name, tap the empty space and pick the matching variable from the row above the keyboard. Then add Show Notification with Contents of URL.</p><small>A variable shows as a blue bubble. A typed word doesn't work.</small></li>
      <li><b>Try it</b><p>Press play and allow everything it asks. It should say "Sent to Orbit" and how many of each. Then press Sync now here.</p></li>
      <li><b>Make it run by itself</b><p>In Shortcuts, open Automation, press +, choose Time of Day, and set a time when you're awake and on your phone. Choose Daily and Run Immediately, then your shortcut.</p><small>It can't run while the iPhone is locked, because Apple locks Health data too. A second time later in the day is a good backup.</small></li>
      <li><b>Make it quicker</b><p>Once Orbit shows your older days here, change sleep and weight to 4 days and the workouts limit to 10. What was already filled in stays.</p><small>If you skip it for longer, use a bigger number once to catch up.</small></li></ol>
      <small>Orbit only fills in what's empty. Anything you typed yourself stays.</small>`)}</div>`;
}
