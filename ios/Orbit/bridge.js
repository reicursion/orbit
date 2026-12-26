// Runs inside Orbit's own page, only in the iPhone and iPad app. It hands reminders to iOS, and brings in Apple Health and Shortcuts.
// It uses the web app's own functions, so both follow the same rules. If one is missing after a web update, only that part stops.
(function () {
  const port = window.webkit?.messageHandlers?.orbit;
  if (!port || window.OrbitApp || typeof Store === 'undefined') return;
  const send = (what, more) => port.postMessage({ do: what, ...more }), device = window.orbitDevice || 'iPhone';
  const read = (k, or) => { try { return { ...or, ...JSON.parse(localStorage.getItem(k)) }; } catch { return { ...or }; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } };
  const ready = () => Store.state === 'ready';

  // ---- Reminders. Kept on this device, so an iPad doesn't repeat what the iPhone already said.
  const R = read('ios-remind', { meds: false, medsAt: '12:00', again: 60, vit: false, vitAt: '12:00', check: false, checkAt: '05:00', atome: false, due: false, billAt: '13:00', timers: true });
  let allowed = 'unknown', last = '';
  // The moment a clock shows a time on a date, in the zone Orbit's days follow.
  function moment(date, hm, z) {
    const want = Date.parse(`${date}T${hm}:00Z`), f = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const shown = (t) => { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
    let t = want; for (let n = 0; n < 3; n++) t += want - shown(t);
    return t;
  }
  // A time before the day starts over belongs to the next calendar date.
  const inDay = (d, hm) => moment(+hm.slice(0, 2) < rollover() ? L.addDays(d, 1) : d, hm, zone());
  function plan(now = Date.now()) {
    const list = [], done = [], add = (kind, id, at, body, title = 'Orbit') => { if (at > now + 2000) list.push({ kind, id, at, title, body }); };
    const t = today(), x = Store.data.days.get(t) || {}, days = [...Array(14)].map((_, n) => L.addDays(t, n)), all = allFilled();
    if (x.meds) done.push('meds'); if (x.vit) done.push('vit'); if (all) done.push('check');
    days.forEach((d) => {
      const now0 = d === t;
      if (R.meds && !(now0 && x.meds)) { const at = inDay(d, R.medsAt); add('meds', 'meds-' + d, at, 'Time for your daily meds.'); if (R.again) add('meds', 'meds2-' + d, at + R.again * 6e4, "Daily meds aren't logged yet. If you took them, tap and hold, then Taken."); }
      if (R.vit && !(now0 && x.vit)) add('vit', 'vit-' + d, inDay(d, R.vitAt), 'Time for your vitamins.');
      if (R.check && !(now0 && all)) add('check', 'check-' + d, inDay(d, R.checkAt), 'How was your day? Your check-in is ready.');
    });
    if (R.atome) [-1, 0].forEach((n) => {
      const cal = L.calDay(now), b = L.bill(cal, n); if (billPaid(b) || !rows('spends').some((s) => s.p === 'Atome' && L.inside(s.c, b))) return;
      [[-3, 'in 3 days'], [-1, 'tomorrow'], [0, 'today']].forEach(([by, say]) => add('atome', `atome-${b.to}${by}`, moment(L.addDays(b.due, by), R.billAt, zone()), `Your Atome bill is due ${say}.`));
    });
    if (R.due && Link.on()) openDue().forEach((y) => { const d = dueDay(y); if (d) add('due', 'due-' + y.id, moment(L.addDays(d, -1), R.billAt, zone()), `${y.n} is due tomorrow.`); });
    if (R.timers) {
      const r = onBreak(), ten = tenNow(), off = breakPrefs().off || [];
      if (r) BREAKS.filter((n) => !off.includes(n)).forEach((n) => add('break', 'break-' + n, r.p + n * 6e4, `${breakText(n)}.`));
      if (ten) add('ten', 'ten', ten.end, "That's 10 minutes. Nice work.", ten.text || 'Orbit');
    }
    // iPhones keep 64 at most, so the nearest ones go first. Opening Orbit adds the rest.
    return { list: list.sort((a, b) => a.at - b.at).slice(0, 60), done };
  }
  function schedule() {
    if (!ready()) return;
    const p = plan(), k = JSON.stringify(p); if (k === last) return;
    last = k; send('plan', p).catch(() => { last = ''; });
  }
  const change = (p) => { Object.assign(R, p); write('ios-remind', R); draw(); schedule(); };
  async function turn(p) { // iOS asks once, the first time something is turned on
    change(p); if (Object.values(p)[0] !== true) return;
    allowed = await send('ask').catch(() => 'unknown'); draw();
  }

  // ---- Apple Health, straight from this device
  const H = read('ios-health', { on: false, full: false, at: 0, n: 0, bad: '' });
  let busy = false;
  const saveH = (p) => { Object.assign(H, p); write('ios-health', H); draw(); };
  async function health(force) {
    if (!H.on || busy || !ready() || !navigator.onLine || (!force && Date.now() - H.at < 10 * 6e4)) return;
    busy = true; draw();
    try {
      const h = await send('health', { days: H.full ? 7 : 90, zone: zone() });
      const got = readHealth(h, L.calDay(h.at), rollover()), any = Object.keys(got);
      const todo = any.filter((d) => Object.keys(healthPatch(Store.data.days.get(d) || {}, got[d])).length); let n = 0;
      const one = async (d) => { await Store.fresh('days', d); const p = healthPatch(Store.data.days.get(d) || {}, got[d]); if (Object.keys(p).length) { putDay(d, p); n++; } };
      while (todo.length) await Promise.all(todo.splice(0, 10).map(one));
      saveH({ full: H.full || any.length > 0, at: Date.now(), n: any.length, bad: '' });
      if (force) toast(any.length ? (n ? `Updated ${n} ${n === 1 ? 'day' : 'days'}` : 'Already up to date') : 'Nothing found in Apple Health');
    } catch (e) { saveH({ bad: String(e?.message || e).slice(0, 160) }); } finally { busy = false; draw(); }
  }
  async function turnHealth(on) {
    if (!on) return saveH({ on: false, bad: '' });
    try { await send('healthAsk'); saveH({ on: true, full: false, at: 0, bad: '' }); health(true); } catch (e) { saveH({ on: false, bad: String(e?.message || e).slice(0, 160) }); }
  }

  // ---- What Shortcuts, NFC tags and the notification buttons can do
  const subjectFor = (name) => {
    const list = subjects().filter((s) => !s.off), n = String(name || '').trim().toLowerCase();
    if (n) return list.find((s) => s.n.toLowerCase() === n) || list.find((s) => s.n.toLowerCase().includes(n));
    const recent = rows('studies').sort(byTime)[0]?.sub; return list.find((s) => s.id === recent) || (list.length === 1 ? list[0] : null);
  };
  const once = (d, k, patch, name) => {
    const was = Store.data.days.get(d) || {}; if (was[k] && was[k] !== 'Skipped') return toast(`${name} already logged`);
    const old = Object.fromEntries(Object.keys(patch).map((f) => [f, was[f] ?? null]));
    putDay(d, patch); toast(`${name} logged`, () => { putDay(d, old); set({ toast: null }); });
  };
  const startStudy = (name, at) => {
    const s = subjectFor(name); if (!s) { go('study'); return toast(name ? `No subject called ${name}` : 'Pick a subject to start'); }
    go('study'); beginStudy(s.id, at); toast(`Timer started, ${subName(s.id)}`);
  };
  const DO = {
    meds: (a, at) => { go('today'); once(L.appDay(at, rollover()), 'meds', { meds: 'Taken', mt: at }, 'Daily meds'); },
    vit: (a, at) => { go('today'); once(L.appDay(at, rollover()), 'vit', { vit: 'Taken' }, 'Vitamins'); },
    adhd: (a, at) => { go('today'); const d = L.appDay(at, rollover()), was = Store.data.days.get(d)?.adhd || []; putDay(d, { adhd: [...was, at] }); toast(`ADHD meds logged, ${L.clock(at)}`, () => { putDay(d, { adhd: was }); set({ toast: null }); }); },
    study: (a, at) => startStudy(a.subject, at),
    studyToggle: (a, at) => { const r = running(); if (r?.on) { go('study'); pauseStudy(at); return toast('Timer paused'); } if (r && !a.subject) { go('study'); resume(r); return toast('Timer going again'); } startStudy(a.subject, at); },
    studyFinish: () => { go('study'); running() ? finishStudy() : toast("The timer isn't running"); },
    purchase: (a) => { go('today'); set({ edit: { col: 'spends', ...NEW(), n: a.what || '', a: a.amount || '' }, saved: null, bad: false }); },
    check: () => { set({ day: null }); go('today'); },
    catch: (a, at) => { const n = String(a.text || '').trim(); if (n) { Store.put('notes', uid(), { n, t: at }); return toast('Caught'); } setTimeout(() => document.getElementById('catch')?.focus(), 300); },
    open: (a) => { if (TABS.some((t) => t[0] === a.tab)) go(a.tab); },
  };
  let taking = false;
  async function take() { // each one is handed over once
    if (taking || !ready()) return; taking = true;
    try { for (const a of await send('take')) { try { DO[a.do]?.(a, +a.at || Date.now()); } catch { toast("That didn't work this time"); } } } catch { /* asked again soon */ } finally { taking = false; }
  }

  // ---- Settings, in the same style as the rest
  const Turn = ({ id, t, k }) => html`<label class="check1"><input id=${id} type="checkbox" checked=${R[k]} onChange=${(e) => turn({ [k]: e.target.checked })}/><span>${t}</span></label>`;
  const At = ({ t = 'At', k }) => html`<label class="between"><span>${t}</span><input class="date" type="time" value=${R[k]} onChange=${(e) => /^\d\d:\d\d/.test(e.target.value) && change({ [k]: e.target.value.slice(0, 5) })}/></label>`;
  const Reminders = () => html`${allowed === 'denied' && html`<p role="alert">Notifications are off for Orbit in your ${device}'s settings.</p><button class="line full" onClick=${() => send('settings')}>Open ${device} settings</button>`}
    <${Turn} id="rm-meds" t="Daily meds" k="meds"/>${R.meds && html`<${At} k="medsAt"/><label class="between"><span>Again if not logged</span><select value=${R.again} onChange=${(e) => change({ again: +e.target.value })}>${[[0, 'No'], [30, 'After 30 min'], [60, 'After 1 hour'], [120, 'After 2 hours']].map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select></label>`}
    <${Turn} id="rm-vit" t="Vitamins" k="vit"/>${R.vit && html`<${At} k="vitAt"/>`}
    <${Turn} id="rm-check" t="Check-in" k="check"/>${R.check && html`<${At} k="checkAt"/>`}
    <${Turn} id="rm-atome" t="Atome bill, 3 days, 1 day and the day itself" k="atome"/><${Turn} id="rm-due" t="Deadlines, the day before" k="due"/>${(R.atome || R.due) && html`<${At} t="Bills and deadlines at" k="billAt"/>`}
    <${Turn} id="rm-timers" t="Breaks and the 10-minute timer" k="timers"/>
    <small>Times follow ${zoneName(zone())}. What you already logged is skipped. If you log it on another device, open Orbit here so this ${device} knows.</small>`;
  const HealthDirect = () => html`<label class="check1"><input id="ios-health" type="checkbox" checked=${H.on} onChange=${(e) => turnHealth(e.target.checked)}/><span>Read sleep, workouts and weight</span></label>
    ${H.bad && html`<p role="alert">${H.bad}</p>`}${H.on && html`<button class="line full" disabled=${busy} onClick=${() => health(true)}>${busy ? 'Reading…' : 'Read now'}</button><small>${H.at ? `Last read ${L.short(L.calDay(H.at))}, ${L.clock(H.at)}. ${H.n ? `${H.n} ${H.n === 1 ? 'day' : 'days'} had something.` : `Nothing found. Check Health > your picture > Apps > Orbit.`}` : 'Not read yet.'}</small>`}
    <small>Reads when you open Orbit. It never writes to Apple Health, and anything you typed yourself stays. You don't need the Send to Orbit shortcut any more.</small>`;
  try {
    const tab = TABS.find((t) => t[0] === 'settings'), was = tab[3];
    tab[3] = function SettingsHere() {
      const v = was(), n = ['meds', 'vit', 'check', 'atome', 'due'].filter((k) => R[k]).length;
      const mine = html`<div class="cols one" id="ios"><section><div class="setgroup"><h2>Orbit on this ${device}</h2><${SetLine} k="ios-remind" i="bell" t="Reminders" say=${n ? `${n} on` : 'Off'}><${Reminders}/><//><${SetLine} k="ios-health" i="pulse" t="Apple Health, direct" say=${H.on ? 'On' : 'Off'}><${HealthDirect}/><//></div></section></div>`;
      return Array.isArray(v) ? [v[0], mine, ...v.slice(1)] : [mine, v];
    };
  } catch { /* Settings changed. Reminders keep the choices already made. */ }

  // ---- Keeping up
  let theme = '', hidden = 0;
  function look() { if (Look.theme !== theme) { theme = Look.theme; send('theme', { theme }).catch(() => {}); } }
  function beat() { try { look(); schedule(); } catch { /* one part missing never stops the others */ } take(); health(); }
  addEventListener('visibilitychange', () => {
    if (document.hidden) { hidden = Date.now(); try { schedule(); } catch { /* next time */ } return; }
    // After a long time away, start fresh to pick up Orbit's newest version, unless something is still open or unsent.
    if (hidden && Date.now() - hidden > 4 * 36e5 && navigator.onLine && !Store.busy() && !document.querySelector('dialog[open]') && !S.note) return location.reload();
    send('status').then((s) => { allowed = s; draw(); }).catch(() => {}); beat();
  });
  window.OrbitApp = { poke: take, plan, moment };
  send('status').then((s) => { allowed = s; }).catch(() => {});
  setInterval(beat, 2000);
})();
