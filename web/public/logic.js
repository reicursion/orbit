// Dates, bills and patterns. No screen code here, so it can be tested alone.
(function (root) {
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  // Days are read in one shared time zone, so all devices agree on the date. Clock times use each device's own choice.
  let zone = 'Asia/Manila', parts, times, shown;
  function setZone(z) {
    if (z === zone && parts) return;
    try { new Intl.DateTimeFormat('en-US', { timeZone: z }); zone = z; } catch { /* keep the last good one */ }
    parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' });
  }
  function setClock(z) {
    if (z === shown) return;
    times = new Intl.DateTimeFormat('en-GB', { timeZone: z, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }); shown = z;
  }
  // Times are kept as 24-hour text, like 21:30. Each device shows them its own way. brief leaves out :00.
  let twelve = false;
  const setTwelve = (on) => { twelve = !!on; };
  const tm = (t, brief) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!twelve || !m) return t;
    const h = +m[1] % 24; return `${h % 12 || 12}${brief && m[2] === '00' ? '' : ':' + m[2]} ${h < 12 ? 'AM' : 'PM'}`;
  };
  setZone(zone); setClock(zone);
  const at = (ts) => { const p = Object.fromEntries(parts.formatToParts(ts).map((x) => [x.type, x.value])); return { day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour }; };
  // The day you are in: before the rollover hour it is still yesterday.
  const appDay = (ts, hour) => { const d = at(ts); return d.hour < hour ? addDays(d.day, -1) : d.day; };
  const calDay = (ts) => at(ts).day, hourOf = (ts) => at(ts).hour;
  // Sleep is kept in hours. This writes it out to the minute.
  const dur = (h) => { const m = Math.round(h * 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
  const say = (s, o) => parse(s).toLocaleDateString('en-US', o);
  const short = (s) => say(s, { month: 'short', day: 'numeric' });
  const dayName = (s, today) => s === today ? 'Today' : s === addDays(today, -1) ? 'Yesterday' : say(s, { weekday: 'short', month: 'short', day: 'numeric' });
  const clock = (ts) => tm(times.format(ts));
  const when = (ts, today, hour) => dayName(appDay(ts, hour), today) + ', ' + clock(ts);
  // Weeks start on Monday, or on Sunday if you choose that. wday is a day's place in its week, from 0.
  let first = 1; const setWeek = (n) => { first = n === 0 ? 0 : 1; }, wday = (s) => (parse(s).getDay() - first + 7) % 7, weekNames = (list) => first ? list : [list[6], ...list.slice(0, 6)];
  const week = (s, off) => { const a = addDays(s, off * 7 - wday(s)); return { from: a, to: addDays(a, 6) }; };
  const month = (s, off) => { const d = parse(s); return { from: ymd(new Date(d.getFullYear(), d.getMonth() + off, 1, 12)), to: ymd(new Date(d.getFullYear(), d.getMonth() + off + 1, 0, 12)) }; };
  // Atome: the 19th to the 18th, due on the 1st after that. s is a calendar date.
  const bill = (s, off) => {
    const d = parse(s), y = d.getFullYear(), m = d.getMonth() + (d.getDate() > 18 ? 1 : 0) + off;
    return { from: ymd(new Date(y, m - 1, 19, 12)), to: ymd(new Date(y, m, 18, 12)), due: ymd(new Date(y, m + 1, 1, 12)) };
  };
  const inside = (s, r) => s >= r.from && s <= r.to;
  const sum = (list) => Math.round(list.reduce((n, x) => n + x.a * 100, 0)) / 100;
  const cents = (n) => Math.round(n * 100 + 1e-7) / 100;
  const half = (a) => { const their = cents(a / 2); return { total: a, their, mine: cents(a - their) }; };
  // Items are mine, theirs or shared. Half the discount comes off each part, and half the fees go on.
  const split = (items, disc, fee) => {
    const add = (w) => items.reduce((n, i) => n + (i.w === w ? i.a : 0), 0), total = cents(add('me') + add('them') + add('both') + fee - disc);
    const their = Math.min(Math.max(cents(add('them') + (add('both') + fee - disc) / 2), 0), Math.max(total, 0));
    return { total, their, mine: cents(total - their) };
  };
  const peso = (n) => '₱' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const number = (s) => { const t = String(s).replace(/[₱,\s]/g, ''); return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Math.round(parseFloat(t) * 100) / 100 : NaN; };
  const middle = (v) => { const a = [...v].sort((x, y) => x - y), n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
  const has = (v) => v !== null && v !== undefined;
  function spendingComparison(today, purchases) {
    const byDay = new Map();
    for (const p of purchases) if (p.d && Number.isFinite(p.a)) byDay.set(p.d, (byDay.get(p.d) || 0) + p.a);
    return compareDay(today, byDay);
  }
  // Only days since your first purchase count, and there have to be seven. Days without one count as zero.
  // When most days are zero, a day with a purchase is compared with the other days you bought something.
  function compareDay(day, byDay) {
    const first = [...byDay.keys()].sort()[0], before = [...Array(30)].map((_, n) => addDays(day, -n - 1)).filter((d) => first && d >= first).map((d) => byDay.get(d) || 0), current = byDay.get(day) || 0;
    if (before.length < 7) return { current, typical: 0, low: 0, high: 0, buys: false, level: null };
    const mid = middle(before), paid = before.filter(Boolean), buys = !mid, typical = mid || (paid.length ? middle(paid) : 0), low = buys ? 0 : mid * 0.8, high = typical * 1.2;
    return { current, typical, low, high, buys, level: current < low ? 'Less' : current > high ? 'More' : 'Usual' };
  }
  // For the early signs: the last three days together cost at least twice what three days usually do, and more than one of them was high.
  // One big purchase, or an ordinary busy week, isn't a sign.
  function spendingUp(today, purchases) {
    const byDay = new Map();
    for (const p of purchases) if (p.d && Number.isFinite(p.a)) byDay.set(p.d, (byDay.get(p.d) || 0) + p.a);
    const first = [...byDay.keys()].sort()[0], three = (d) => [0, 1, 2].reduce((a, n) => a + (byDay.get(addDays(d, -n)) || 0), 0), ends = [...Array(26)].map((_, n) => addDays(today, -n - 3)).filter((d) => first && addDays(d, -2) >= first);
    if (ends.length < 8) return false;
    const usual = middle(ends.map(three));
    return usual > 0 && three(today) >= usual * 2 && [0, 1, 2].filter((n) => compareDay(addDays(today, -n), byDay).level === 'More').length >= 2;
  }

  // Compares the latest three days in a row with the four weeks before them.
  function patterns(days, today, spendUp) {
    const three = (key) => {
      const value = (d) => days[d]?.[key];
      const last = [today, addDays(today, -1)].find((d) => has(value(d)));
      if (!last) return null;
      const got = [0, 1, 2].map((n) => value(addDays(last, -n)));
      if (!got.every(has)) return null;
      const before = [];
      for (let n = 3; n < 31; n++) { const v = value(addDays(last, -n)); if (has(v)) before.push(v); }
      return { got, before, last };
    };
    const found = [], sl = three('sleep'), ir = three('ir');
    let usual = null;
    if (sl && sl.before.length >= 5) {
      usual = middle(sl.before);
      // An estimated night has to be further off before it counts.
      if (sl.got.every((v, n) => v <= usual - (days[addDays(sl.last, -n)].slk === 'Estimate' ? 1.5 : 1) + 1e-6)) found.push('sleep');
    }
    if (ir && ir.before.length >= 5 && ir.got.reduce((a, b) => a + b) / 3 >= ir.before.reduce((a, b) => a + b) / ir.before.length + 1.5) found.push('irritability');
    if (spendUp) found.push('spending');
    return { found, usual, ready: usual !== null };
  }
  // Real moments and wall-clock times in any zone, for the calendar.
  const formats = {};
  const wall = (ts, z) => {
    const f = formats[z] ||= new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    return Object.fromEntries(f.formatToParts(ts).map((x) => [x.type, x.value]));
  };
  const dayIn = (ts, z) => { const p = wall(ts, z); return p.year + '-' + p.month + '-' + p.day; };
  const hm = (ts, z) => { const p = wall(ts, z); return p.hour + ':' + p.minute; };
  const minutes = (ts, z) => { const p = wall(ts, z); return +p.hour * 60 + +p.minute; };
  function stamp(s, mins, z) {
    const [y, m, d] = s.split('-').map(Number), want = Date.UTC(y, m - 1, d, 0, mins), off = (ts) => { const p = wall(ts, z); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ts / 60000) * 60000; };
    const first = want - off(want);
    return want - off(first);
  }
  // Until v10 the levels ran 0 to 3 and mood -3 to 3. Now they are 0 to 5 and -4 to 4, kept under new names.
  // Older entries are converted as they are read, and what was first typed stays untouched.
  const SCALES = { hi: 'hi2', lo: 'lo2', en: 'en2', fa: 'fa2', ir: 'ir2', ax: 'ax2' };
  const moodUp = (v) => has(v) ? Math.sign(v) * [0, 1, 3, 4][Math.abs(v)] || 0 : v, levelUp = (v) => has(v) ? [0, 2, 3, 5][v] : v;
  const today5 = (x) => { if (!x) return x; const out = { ...x }; for (const k in SCALES) if (SCALES[k] in x) out[k] = x[SCALES[k]]; else if (k in x) out[k] = (k === 'hi' || k === 'lo' ? moodUp : levelUp)(x[k]); return out; };
  const keep5 = (patch) => Object.fromEntries(Object.entries(patch).map(([k, v]) => [SCALES[k] || k, v]));
  const api = { setWeek, wday, weekNames, today5, keep5, dayIn, tm, setTwelve, twelve: () => twelve, tell: (ts, z, brief) => tm(hm(ts, z), brief), hm, minutes, stamp, setZone, setClock, hourOf, dur, ymd, parse, addDays, appDay, calDay, say, short, dayName, clock, when, week, month, bill, inside, sum, cents, half, split, peso, number, middle, has, spendingComparison, spendingUp, patterns };
  if (typeof module !== 'undefined') module.exports = api; else root.L = api;
})(typeof window !== 'undefined' ? window : globalThis);
