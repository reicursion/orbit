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
  const R = read('ios-remind', { meds: false, medsAt: '12:00', every: 15, vit: false, vitAt: '12:00', check: false, checkAt: '05:00', atome: false, due: false, place: device !== 'iPad', placeMin: 15, billAt: '13:00', timers: true, sleepAt: '06:00', windMin: 60 });
  // These two came later. They start on for someone who already uses reminders here, and off for anyone new.
  ['wind', 'leave'].forEach((k) => { if (R[k] === undefined) { R[k] = ['meds', 'vit', 'check', 'atome', 'due'].some((n) => R[n]); write('ios-remind', R); } });
  let taking = false, allowed = 'unknown', last = '', set1 = null, tested = '';
  // Someone can turn off whole features in Orbit. What belongs to one that is off doesn't ring, and isn't shown here or on the widgets.
  const has = (k) => typeof featureOn !== 'function' || featureOn(k), leaves = () => typeof leaveTimes === 'function' && has('leave');
  const NEEDS = { meds: () => has('meds'), vit: () => has('vit'), atome: () => has('money'), due: () => has('calendar') || has('study'), place: () => has('calendar'), leave: leaves };
  const may = (k) => !NEEDS[k] || NEEDS[k](), rings = (k) => !!R[k] && may(k);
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
    const list = [], more = [], done = [], add = (kind, id, at, body, title = 'Orbit', more) => { if (at > now - 6e4) list.push({ kind, id, at, title, body, ...more }); }; // kept until just after its time, so nothing is taken back while it is about to show
    const t = today(), x = Store.data.days.get(t) || {}, days = [...Array(8)].map((_, n) => L.addDays(t, n)), all = allFilled();
    if (x.meds) done.push('meds'); if (x.vit) done.push('vit'); if (all) done.push('check');
    // Until it's logged, for 8 hours at most and never past the next 05:00, so nobody is woken up.
    // A dose reminder knows its day, so Taken on yesterday's never counts for today.
    const dayOf = (d) => ({ day: d, end: L.stamp(L.addDays(d, 1), rollover() * 60, zone()) });
    const again = (kind, name, d, hm, at) => {
      const from = +hm.slice(0, 2) < rollover() ? L.addDays(d, 1) : d, end = Math.min(at + 288e5, moment(hm < '05:00' ? from : L.addDays(from, 1), '05:00', zone()));
      if (R.every) for (let n = at + R.every * 6e4; n <= end; n += R.every * 6e4) {
        const same = more.find((m) => m.at === n); // both at once is one reminder, not two
        if (same) { same.also = [kind]; same.body = "Daily meds and vitamins aren't logged yet. If you took them, tap and hold."; }
        else if (n > now - 6e4) more.push({ kind, id: `again-${kind}-${n}`, at: n, title: 'Orbit', ...dayOf(d), body: `${name} aren't logged yet. If you took them, tap and hold, then Taken.` });
      }
    };
    days.forEach((d) => {
      const now0 = d === t;
      if (rings('meds') && !(now0 && x.meds)) { const at = inDay(d, R.medsAt); add('meds', 'meds-' + d, at, 'Time for your daily meds.', 'Orbit', dayOf(d)); again('meds', 'Daily meds', d, R.medsAt, at); }
      if (rings('vit') && !(now0 && x.vit)) { const at = inDay(d, R.vitAt); add('vit', 'vit-' + d, at, 'Time for your vitamins.', 'Orbit', dayOf(d)); again('vit', 'Vitamins', d, R.vitAt, at); }
      if (R.check && !(now0 && all)) add('check', 'check-' + d, inDay(d, R.checkAt), 'How was your day? Your check-in is ready.');
      if (R.wind) add('wind', 'wind-' + d, inDay(d, R.sleepAt) - R.windMin * 6e4, `Time to wind down. You usually sleep around ${L.tm(R.sleepAt)}.`);
    });
    if (rings('atome')) [-1, 0].forEach((n) => {
      const cal = L.calDay(now), b = L.bill(cal, n); if (billPaid(b) || !rows('spends').some((s) => s.p === 'Atome' && L.inside(s.c, b))) return;
      [[-3, 'in 3 days'], [-1, 'tomorrow'], [0, 'today']].forEach(([by, say]) => add('atome', `atome-${b.to}${by}`, moment(L.addDays(b.due, by), R.billAt, zone()), `Your Atome bill is due ${say}.`));
    });
    if (rings('due') && Link.on()) openDue().forEach((y) => { const d = dueDay(y); if (d) add('due', 'due-' + y.id, moment(L.addDays(d, -1), R.billAt, zone()), `${y.n} is due tomorrow.`); });
    // The next 8, so the repeats for meds still fit.
    if (rings('place') && Link.on()) shownEvents().map((e) => ({ e, where: placeOf(e), at: e.s - R.placeMin * 6e4 })).filter((x) => !x.e.all && x.where && x.at > now - 6e4 && x.at < now + 8 * 864e5).sort((a, b) => a.at - b.at).slice(0, 8).forEach(({ e, where, at }) => {
      add('place', `place-${e.cal}-${e.id}-${e.s}`, at, `${where}. Starts at ${L.tell(e.s, clockZone())}, in ${R.placeMin === 60 ? '1 hour' : R.placeMin + ' min'}.`, e.n || 'Orbit');
    });
    // When to leave comes worked out from the web app: at is the moment to go, ready the moment to start getting ready.
    if (rings('leave')) leaveTimes().slice(0, 8).forEach((y) => {
      const where = placeOf({ loc: y.where }), starts = `Starts at ${L.tell(y.s, clockZone())}.`;
      if (y.ready && y.ready < y.at) add('leave', 'ready-' + y.id, y.ready, `Start getting ready. Leave at ${L.tell(y.at, clockZone())}. ${starts}`, y.n);
      add('leave', 'leave-' + y.id, y.at, `Time to leave${where ? ` for ${where}` : ''}. ${starts}`, y.n);
    });
    if (rings('timers')) {
      const r = onBreak(), ten = tenNow(), off = breakPrefs().off || [];
      if (r && has('study')) BREAKS.filter((n) => !off.includes(n)).forEach((n) => add('break', 'break-' + n, r.p + n * 6e4, `${breakText(n)}.`));
      if (ten) add('ten', 'ten', ten.end, `That's ${ten.min || 10} minutes. Nice work.`, ten.text || 'Orbit');
    }
    // iPhones keep 64 at most. Doses, bills, deadlines and timers come first, then the nearest others, with room kept for the next repeats. Opening Orbit adds the rest.
    const near = (a, b) => a.at - b.at, firm = (y) => ['meds', 'vit', 'atome', 'due', 'break', 'ten'].includes(y.kind), sure = list.filter(firm).sort(near).slice(0, 60);
    const first = [...sure, ...list.filter((y) => !firm(y)).sort(near).slice(0, Math.max(0, 60 - sure.length - Math.min(more.length, 24)))];
    return { list: [...first, ...more.sort(near).slice(0, 60 - first.length)].sort(near), done };
  }
  function schedule() {
    if (!ready() || taking) return; // what was tapped outside comes first
    const p = plan(), k = JSON.stringify(p); if (k === last) return;
    last = k; send('plan', p).then((s) => { set1 = s; draw(); }).catch((e) => { last = ''; set1 = { bad: String(e?.message || e).slice(0, 160) }; });
  }
  // ---- What the widgets and the Dynamic Island show. Only what they need, and only on this device.
  const placeOf = (e) => { const loc = String(e.loc || '').trim(); return !loc ? null : /^https?:/i.test(loc) ? 'Online' : /^\d+$/.test(loc) ? 'Room ' + loc : loc.length > 80 ? loc.slice(0, 79) + '…' : loc; };
  const hex = (id) => SUBJECT[subOf(id)?.c] || '#e6b3c0';
  // A class wears its subject's color when its name or code is in the event's name, and its calendar's color otherwise.
  const eventHex = (e) => { const n = String(e.n || '').toLowerCase(), s = subjects().find((y) => SUBJECT[y.c] && [y.n, y.code].some((k) => k && k.length > 2 && n.includes(k.toLowerCase()))); return blockColor(e) || (s ? SUBJECT[s.c] : paintOf(e)); };
  const dueHex = (y) => { try { return SUBJECT[deadlineSub(y)?.c] || colorOf(y) || null; } catch { return null; } }; // the same color as in Orbit's lists
  function state(now = Date.now()) {
    const t = today(), x = Store.data.days.get(t) || {}, on = Link.on(), r = running(), saved = studyList().filter((y) => !y.live);
    const ten = tenNow();
    const mine = r && saved.filter((y) => r.task ? y.task === r.task && (!r.step || y.step === r.step) : y.g === r.g);
    return {
      until: L.stamp(L.addDays(t, 1), rollover() * 60, zone()), h24: Look.clock !== '12',
      meds: { how: x.meds || null, at: x.meds && x.mt || null, due: rings('meds') ? R.medsAt : null }, vit: { how: x.vit || null, at: null, due: rings('vit') ? R.vitAt : null }, adhd: x.adhd?.at(-1) || null,
      off: ['meds', 'vit', 'adhd', 'food', 'study', 'calendar', 'money'].filter((k) => !has(k)),
      events: !on || !has('calendar') ? [] : shownEvents().filter((e) => !e.all && e.e > now && e.s < now + 8 * 864e5 && !briefSkips(e.cal)).sort((a, b) => a.s - b.s).slice(0, 12).map((e) => ({ n: e.n || 'Busy', s: e.s, e: e.e, loc: placeOf(e), c: eventHex(e) })),
      due: !on || !may('due') ? [] : openDue().map((y) => ({ n: y.n, d: dueDay(y), c: dueHex(y) })).filter((y) => y.d).sort((a, b) => a.d < b.d ? -1 : 1).slice(0, 3),
      counts: typeof countdowns === 'function' ? countdowns().slice(0, 4).map((y) => ({ n: y.n, d: y.d, tm: y.tm || null, c: SUBJECT[subOf(y.sub)?.c] || null })) : [],
      studied: studied(saved.filter((y) => y.d === t)), ten: ten && ten.end > now ? { text: ten.text || 'One small step', end: ten.end, min: ten.min || 10 } : null, breaks: rings('timers') ? BREAKS.filter((n) => !(breakPrefs().off || []).includes(n)) : [],
      study: r ? { id: r.sub, task: r.task || null, step: r.step || null, n: subName(r.sub), what: (r.step && stepNamed(r.task, r.step)) || (r.task && taskNamed(r.task)) || null, c: hex(r.sub), on: !!r.on, base: studied(mine), today: studied(saved.filter((y) => y.d === t)), since: r.on ? r.s : r.p } : null,
    };
  }
  let shown = '';
  function show() {
    if (taking || !ready() && Store.state !== 'signedout') return;
    const s = ready() ? state() : null, k = JSON.stringify(s); if (k === shown) return;
    shown = k; send('show', { state: s }).catch(() => { shown = ''; });
  }
  const change = (p) => { Object.assign(R, p); write('ios-remind', R); draw(); schedule(); try { show(); } catch { /* the widgets keep what they had */ } };
  // Set again once iOS says yes: what was set before that may not have been kept.
  const know = (s) => { const now = s === 'granted' && allowed !== 'granted'; allowed = s; if (now) { last = ''; schedule(); } draw(); };
  async function turn(p) { // iOS asks once, the first time something is turned on
    change(p); if (Object.values(p)[0] !== true) return;
    know(await send('ask').catch(() => 'unknown'));
  }

  async function test() {
    know(await send('ask').catch(() => 'unknown'));
    const ok = allowed === 'granted' && await send('test').catch(() => false);
    tested = ok ? 'It comes in 5 seconds. Lock your phone or stay here.' : allowed === 'denied' ? '' : "That didn't work. Send Claude a screenshot of this."; draw();
  }
  // What iOS really has waiting, so it can be checked.
  const nextText = () => !set1 ? '' : set1.bad ? `Reminders aren't set: ${set1.bad}` : set1.n ? `Next: ${L.short(L.calDay(set1.at))}, ${L.clock(set1.at)}. ${set1.n} waiting in iOS.` : 'Nothing is waiting in iOS.';

  // ---- Apple Health, straight from this device
  const H = read('ios-health', { on: false, full: false, at: 0, n: 0, bad: '', period: false, sent: '', pbad: '' });
  let busy = false;
  const saveH = (p) => { Object.assign(H, p); write('ios-health', H); draw(); };
  // Older days load only when asked for. The period needs all of them, or missing days would look like empty ones.
  async function wholeDays() {
    for (let n = 0; n < 50 && !Store.whole('days'); n++) { Store.need('days'); await new Promise((r) => setTimeout(r, 200)); }
    return Store.whole('days');
  }
  async function health(force) {
    if (!H.on || busy || !ready() || !navigator.onLine || (!force && Date.now() - H.at < 10 * 6e4)) return;
    busy = true; draw();
    try {
      const h = await send('health', { days: H.full ? 7 : 90, zone: zone(), period: H.period && tracks() });
      if (H.period && tracks()) await wholeDays();
      const got = readHealth(h, L.calDay(h.at), rollover()), any = Object.keys(got);
      const todo = any.filter((d) => Object.keys(healthPatch(Store.data.days.get(d) || {}, got[d])).length); let n = 0;
      const one = async (d) => { await Store.fresh('days', d); const p = healthPatch(Store.data.days.get(d) || {}, got[d]); if (Object.keys(p).length) { putDay(d, p); n++; } };
      while (todo.length) await Promise.all(todo.splice(0, 10).map(one));
      // Removed in Health since: what came from there goes here too. An empty list can also mean not allowed, so it changes nothing.
      if (h.flow?.length) { const has = new Set(h.flow.map((f) => f.d)), from = L.addDays(L.calDay(h.at), -728); Store.data.days.forEach((x, d) => { if (x.pfh && (x.pf === x.pfh || x.pf === 'none') && d >= from && !has.has(d)) putDay(d, { pf: null, pfh: null }); }); }
      saveH({ full: H.full || any.length > 0, at: Date.now(), n: any.length, bad: '' });
      if (force) toast(any.length ? (n ? `Updated ${n} ${n === 1 ? 'day' : 'days'}` : 'Already up to date') : 'Nothing found in Apple Health');
    } catch (e) { saveH({ bad: String(e?.message || e).slice(0, 160) }); } finally { busy = false; draw(); }
  }
  async function turnHealth(on) {
    if (!on) return saveH({ on: false, bad: '', period: false });
    try { await send('healthAsk'); saveH({ on: true, full: false, at: 0, bad: '' }); health(true); } catch (e) { saveH({ on: false, bad: String(e?.message || e).slice(0, 160) }); }
  }

  // ---- The period, both ways. Reading comes with the rest above. This sends what was logged in Orbit.
  const PERIOD = ['spot', 'some', 'light', 'medium', 'heavy'], tracks = () => typeof periodStart === 'function' && has('period');
  let sending = false;
  async function turnPeriod(on) {
    if (!on) return saveH({ period: false, pbad: '' });
    try { await send('healthAsk', { period: true }); saveH({ period: true, sent: '', pbad: '' }); await health(true); sendPeriod(); } catch (e) { saveH({ period: false, pbad: String(e?.message || e).slice(0, 160) }); }
  }
  async function sendPeriod() {
    if (!H.on || !H.period || !tracks() || sending || busy || !ready()) return;
    sending = true;
    try { if (!await wholeDays()) return; } finally { sending = false; } // tried again within a minute
    const days = Store.data.days, to = today(), from = L.addDays(to, -729);
    const list = [...days].filter(([d, x]) => d >= from && d <= to && PERIOD.includes(x.pf) && x.pf !== x.pfh).map(([d, x]) => ({ d, v: x.pf, first: !!periodStart(d) })).sort((a, b) => a.d < b.d ? -1 : 1), k = JSON.stringify(list);
    if (k === H.sent) return;
    sending = true;
    try { await send('period', { list, from, to }); saveH({ sent: k, pbad: '' }); } catch (e) { saveH({ sent: '', pbad: String(e?.message || e).slice(0, 160) }); } finally { sending = false; } // tried again within a minute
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
  // Catch and Food from a widget: a pop-up at the top, where the keyboard never covers it. Both use the web app's own parts and text,
  // so what isn't saved is still in its usual place after closing.
  let sheet = null;
  function popUp(id, label, View, input, closed) {
    if (sheet?.id === id) return document.getElementById(input)?.focus();
    sheet?.close();
    const box = sheet = document.createElement('dialog'), was = window.draw, paintIt = () => { if (sheet === box) htmPreact.render(html`<${View} close=${() => box.close()}/>`, box); };
    box.id = id; box.setAttribute('aria-label', label);
    box.style.cssText = 'margin:calc(env(safe-area-inset-top) + 12px) auto auto;overflow:auto;max-height:calc(100% - env(safe-area-inset-top) - 24px)';
    const both = window.draw = () => { was(); queueMicrotask(paintIt); }; // whatever redraws the page redraws this too
    const end = () => { if (window.draw === both) window.draw = was; if (sheet === box) sheet = null; htmPreact.render(null, box); box.remove(); closed(); };
    box.addEventListener('close', end, { once: true });
    document.body.append(box); paintIt(); box.showModal(); document.getElementById(input)?.focus();
  }
  function CatchHere({ close }) {
    const has = S.note.trim(), to = has && caughtAs(S.note), type = () => document.getElementById('ios-catch-text')?.focus(), save = (e) => { e.preventDefault(); if (!S.note.trim()) return type(); close(); catchIt(e); };
    return html`<form class="stack" onSubmit=${save}><label for="ios-catch-text"><b>Catch it</b></label>
      <textarea id="ios-catch-text" data-plain rows="4" enterkeyhint="done" autocomplete="off" placeholder="Keys, ideas, to-dos" value=${S.note} onInput=${(e) => typeNote(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) save(e); }}></textarea>
      ${has && html`<button type="button" class="line full catchsay" aria-expanded=${S.notePick} onClick=${() => set({ notePick: !S.notePick })}><${Icon} n=${to.icon} s="17"/><span role="status">${to.say}</span><${Icon} n=${S.notePick ? 'vup' : 'vdown'} s="16"/></button>
        ${S.notePick && html`<div class="catchpick" role="group" aria-label="Where it goes" style="padding:0;border:0">${places().map(([k, t, i]) => html`<button type="button" key=${k} aria-pressed=${to.k === k} onClick=${() => { set({ noteTo: k, notePick: false }); type(); }}><${Icon} n=${i} s="17"/><span>${t}</span></button>`)}</div>`}`}
      <div class="two"><button type="button" class="line" onClick=${close}>Close</button><button class="main">Catch it</button></div></form>`;
  }
  function catchHere() {
    if (![typeof catchIt, typeof caughtAs, typeof typeNote, typeof places].every((x) => x === 'function')) return document.getElementById('catch')?.focus(); // changed on the web: the bar itself
    popUp('ios-catch', 'Catch it', CatchHere, 'ios-catch-text', () => { if (S.notePick) set({ notePick: false }); });
  }
  function FoodHere({ close }) {
    const d = today(), k = S.eatAt?.d === d ? S.eatAt.k : eatMeal(d), had = onDayFoods(d).filter((f) => mealOf(f) === k).sort((a, b) => a.t - b.t);
    return html`<div class="stack"><b>Add food</b><${MealPick} d=${d} value=${k} on=${(m) => { set({ eatAt: { d, k: m }, eatM: { k: m, d, t: Date.now() } }); document.getElementById('ios-eat')?.focus(); }}/>
      <${FoodForm} id="ios-eat" d=${d} m=${k} meal=${mealWord(d, k)}/>${had.length > 0 && html`<small role="status" id="ios-had">Logged: ${had.map(foodName).join(', ')}</small>`}
      <button type="button" class="line full" onClick=${close}>Close</button></div>`;
  }
  function foodHere() {
    const d = today(), k = eatingAt(d) || eatMeal(d);
    if (![typeof FoodForm, typeof MealPick, typeof mealWord, typeof onDayFoods, typeof mealOf, typeof foodName].every((x) => x === 'function')) return openEat('eat', d, k);
    set({ eatAt: { d, k }, eatM: { k, d, t: Date.now() }, ...(S.fe.n ? {} : { fe: FE() }) });
    popUp('ios-food', 'Add food', FoodHere, 'ios-eat', () => { if (!S.fe.n.trim() && !S.fe.parts.length) set({ eatAt: null }); });
  }
  const DO = {
    meds: (a, at) => { go('today'); if (a.d && a.d !== L.appDay(at, rollover())) return once(a.d, 'meds', { meds: 'Taken' }, `Daily meds for ${L.short(a.d)}`); once(L.appDay(at, rollover()), 'meds', { meds: 'Taken', mt: at }, 'Daily meds'); },
    vit: (a, at) => { go('today'); if (a.d && a.d !== L.appDay(at, rollover())) return once(a.d, 'vit', { vit: 'Taken' }, `Vitamins for ${L.short(a.d)}`); once(L.appDay(at, rollover()), 'vit', { vit: 'Taken' }, 'Vitamins'); },
    adhd: (a, at) => { go('today'); const d = L.appDay(at, rollover()), was = Store.data.days.get(d)?.adhd || []; putDay(d, { adhd: [...was, at] }); toast(`ADHD meds logged, ${L.clock(at)}`, () => { putDay(d, { adhd: was }); set({ toast: null }); }); },
    study: (a, at) => startStudy(a.subject, at),
    studyToggle: (a, at) => { const r = running(); if (r?.on) { go('study'); pauseStudy(at); return toast('Timer paused'); } if (r && !a.subject) { go('study'); resume(r); return toast('Timer going again'); } startStudy(a.subject, at); },
    // From the Dynamic Island and the widgets, with the time of the tap. A timer that started later isn't the one they meant.
    studyPause: (a, at) => { const r = running(); if (r?.on && r.s <= at) pauseStudy(at); },
    studyResume: (a, at) => { if (!running()?.on && subOf(a.sub)) beginStudy(a.sub, at, a.task || null, a.step || null); },
    studyEnd: (a, at) => { const r = running(); if (!r || (r.on && r.s > at)) return; pauseStudy(at); finishStudy(); },
    // The check mark is Task done, as in the timer bar, and only for the timer it was tapped on.
    tenDone: (a, at) => { const t = tenNow(); if (!t || t.end !== +a.end) return; setTimer(null); if (Store.data.notes.get(t.id)) { Store.put('notes', t.id, { done: at }); toast('Done', () => { Store.put('notes', t.id, { done: null }); set({ toast: null }); }); } },
    studyOpen: () => { go('study'); if (!running()) startStudy(''); },
    food: () => { set({ day: null }); go('today'); setTimeout(foodHere, 300); },
    studyFinish: () => { go('study'); running() ? finishStudy() : toast("The timer isn't running"); },
    purchase: (a) => { go('today'); set({ edit: { col: 'spends', ...NEW(), n: a.what || '', a: a.amount || '' }, saved: null, bad: false }); },
    check: () => { set({ day: null }); go('today'); },
    catch: (a, at) => { const n = String(a.text || '').trim(); if (n) { Store.put('notes', uid(), { n, t: at }); return toast('Caught'); } setTimeout(catchHere, 300); },
    open: (a) => { if (TABS.some((t) => t[0] === a.tab)) go(a.tab); },
  };
  async function take() { // each one is handed over once
    if (taking || !ready()) return; taking = true;
    let any = false;
    try { for (const a of await send('take')) { any = true; try { DO[a.do]?.(a, +a.at || Date.now()); } catch { toast("That didn't work this time"); } } } catch { /* asked again soon */ } finally { taking = false; if (any) last = shown = ''; [schedule, show].forEach((f) => { try { f(); } catch { /* next time */ } }); }
  }

  // ---- The lock, and until when this app opens
  const K = { on: false, kind: 'Face ID', until: 0, bad: '' };
  const about = (what, more) => send(what, more).then((x) => { Object.assign(K, x, { bad: '' }); draw(); }).catch((e) => { K.bad = String(e?.message || e).slice(0, 160); draw(); });

  // ---- Settings, in the same style as the rest
  const Turn = ({ id, t, k }) => html`<label class="check1"><input id=${id} type="checkbox" checked=${R[k]} onChange=${(e) => turn({ [k]: e.target.checked })}/><span>${t}</span></label>`;
  const At = ({ t = 'At', k }) => html`<label class="between"><span>${t}</span><input class="date" type="time" value=${R[k]} onChange=${(e) => /^\d\d:\d\d/.test(e.target.value) && change({ [k]: e.target.value.slice(0, 5) })}/></label>`;
  const Reminders = () => html`${allowed === 'denied' && html`<p role="alert">Notifications are off for Orbit in your ${device}'s settings.</p><button class="line full" onClick=${() => send('settings')}>Open ${device} settings</button>`}
    ${may('meds') && html`<${Turn} id="rm-meds" t="Daily meds" k="meds"/>`}${rings('meds') && html`<${At} k="medsAt"/>`}
    ${may('vit') && html`<${Turn} id="rm-vit" t="Vitamins" k="vit"/>`}${rings('vit') && html`<${At} k="vitAt"/>`}
    ${(rings('meds') || rings('vit')) && html`<label class="between"><span>Remind again until logged</span><select id="rm-every" value=${R.every} onChange=${(e) => change({ every: +e.target.value })}>${[[0, 'No'], [15, 'Every 15 min'], [30, 'Every 30 min'], [60, 'Every hour']].map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select></label>${!!R.every && html`<small>Stops when you log it, after 8 hours, or at 05:00.</small>`}`}
    <${Turn} id="rm-check" t="Check-in" k="check"/>${R.check && html`<${At} k="checkAt"/>`}
    <${Turn} id="rm-wind" t="Wind down before sleep" k="wind"/>${R.wind && html`<${At} t="You sleep around" k="sleepAt"/><label class="between"><span>How long before</span><select id="rm-wind-min" value=${R.windMin} onChange=${(e) => change({ windMin: +e.target.value })}>${[[30, '30 min'], [60, '1 hour'], [90, '1 hour 30 min'], [120, '2 hours']].map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select></label>`}
    ${may('atome') && html`<${Turn} id="rm-atome" t="Atome bill, 3 days, 1 day and the day itself" k="atome"/>`}${may('due') && html`<${Turn} id="rm-due" t="Deadlines, the day before" k="due"/>`}${(rings('atome') || rings('due')) && html`<${At} t="Bills and deadlines at" k="billAt"/>`}
    ${may('place') && html`<${Turn} id="rm-place" t="Classes and events with a place" k="place"/>`}${rings('place') && html`<label class="between"><span>How long before</span><select id="rm-place-min" value=${R.placeMin} onChange=${(e) => change({ placeMin: +e.target.value })}>${[5, 10, 15, 30, 60].map((n) => html`<option value=${n}>${n === 60 ? '1 hour' : n + ' min'}</option>`)}</select></label><small>${Link.on() ? "Shows the room or place from your calendar. Events without one don't get a reminder." : 'Connect Google Calendar in Settings first.'}</small>`}
    ${may('leave') && html`<${Turn} id="rm-leave" t="When to leave" k="leave"/>`}
    <${Turn} id="rm-timers" t=${has('study') ? 'Breaks and the short timer' : 'The short timer'} k="timers"/>
    <button class="line full" id="rm-test" onClick=${test}>Send a test</button>${tested && html`<small role="status">${tested}</small>`}${nextText() && html`<p id="rm-next">${nextText()}</p>`}
    <small>If the test doesn't show, check that no Focus is on, like Sleep or Do Not Disturb. Times follow ${zoneName(zone())}. What you already logged is skipped. If you log it on another device, open Orbit here so this ${device} knows.</small>`;
  const HealthDirect = () => html`<label class="check1"><input id="ios-health" type="checkbox" checked=${H.on} onChange=${(e) => turnHealth(e.target.checked)}/><span>Read sleep, workouts and weight</span></label>
    ${H.bad && html`<p role="alert">${H.bad}</p>`}${H.on && html`<button class="line full" disabled=${busy} onClick=${() => health(true)}>${busy ? 'Reading…' : 'Read now'}</button><small>${H.at ? `Last read ${L.short(L.calDay(H.at))}, ${L.clock(H.at)}. ${H.n ? `${H.n} ${H.n === 1 ? 'day' : 'days'} had something.` : `Nothing found. Check Health > your picture > Apps > Orbit.`}` : 'Not read yet.'}</small>`}
    ${H.on && tracks() && html`<label class="check1"><input id="ios-period" type="checkbox" checked=${H.period} onChange=${(e) => turnPeriod(e.target.checked)}/><span>Sync your period, both ways</span></label>${H.pbad && html`<p role="alert">${H.pbad}</p>`}`}
    <small>Reads when you open Orbit. ${H.period ? 'Orbit only adds the period days you logged here, and never changes what other apps saved.' : 'It never writes to Apple Health.'} Turning this off keeps what is already there, and anything you typed yourself stays. You don't need the Send to Orbit shortcut any more.</small>`;
  const LockHere = () => html`<label class="check1"><input id="ios-lock" type="checkbox" checked=${K.on} onChange=${(e) => about('lock', { on: e.target.checked })}/><span>Ask for ${K.kind} to open Orbit</span></label>
    ${K.bad && html`<p role="alert">${K.bad}</p>`}<small>Asks when Orbit opens and after a minute away.${K.kind === 'Passcode' ? '' : ' Your passcode works too.'} Reminders still show on your Lock Screen, and Taken and the widgets work without unlocking.</small>`;
  try {
    const tab = TABS.find((t) => t[0] === 'settings'), was = tab[3];
    tab[3] = function SettingsHere() {
      const v = was(), n = ['meds', 'vit', 'check', 'wind', 'atome', 'due', 'place', 'leave'].filter(rings).length;
      const mine = html`<div class="cols one" id="ios"><section><div class="setgroup"><h2>Orbit on this ${device}</h2><${SetLine} k="ios-remind" i="bell" t="Reminders" say=${n ? `${n} on` : 'Off'}><${Reminders}/><//><${SetLine} k="ios-health" i="pulse" t="Apple Health, direct" say=${H.on ? 'On' : 'Off'}><${HealthDirect}/><//><${SetLine} k="ios-lock" i="eye" t="Lock" say=${K.on ? K.kind : 'Off'}><${LockHere}/><//></div>${K.until > 0 && html`<small id="ios-until">This app opens until ${L.short(L.calDay(K.until))}, ${L.clock(K.until)}. You get a reminder the day before to install it again.</small>`}</section></div>`;
      return Array.isArray(v) ? [v[0], mine, ...v.slice(1)] : [mine, v];
    };
  } catch { /* Settings changed. Reminders keep the choices already made. */ }

  // ---- Keeping up
  let theme = '', hidden = 0;
  function look() { if (Look.theme !== theme) { theme = Look.theme; send('theme', { theme }).catch(() => {}); } }
  // Looks every 2 seconds whether anything changed, which costs next to nothing, and works things out again only then or once a minute.
  let before = [];
  function beat() {
    if (document.hidden) return;
    const now = [Store.state, Math.floor(Date.now() / 6e4), Link.view(), ...Object.values(Store.data)];
    if (now.length === before.length && now.every((x, n) => x === before[n])) return;
    const minute = now[1] !== before[1] || now[0] !== before[0]; before = now;
    if (minute) take();
    [look, schedule, show].forEach((f) => { try { f(); } catch { /* one part missing never stops the others */ } });
    if (minute) health();
    sendPeriod().catch(() => {});
  }
  addEventListener('visibilitychange', () => {
    if (document.hidden) { hidden = Date.now(); [schedule, show].forEach((f) => { try { f(); } catch { /* next time */ } }); return; }
    // After a long time away, start fresh to pick up Orbit's newest version, unless something is still open or unsent.
    if (hidden && Date.now() - hidden > 4 * 36e5 && navigator.onLine && !Store.busy() && !document.querySelector('dialog[open]') && !S.note) return location.reload();
    send('status').then(know).catch(() => {}); take(); beat();
  });
  window.OrbitApp = { poke: take, plan, moment, state };
  send('status').then(know).catch(() => {}); about('about');
  setInterval(beat, 2000);
})();
