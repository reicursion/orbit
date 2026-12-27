// Counts, comparisons and "what shows up together". Plain arithmetic on this device, and never a diagnosis.
(function (root) {
  const L = typeof module !== 'undefined' ? require('./logic.js') : root.L, has = L.has;
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const mood = (x) => { const v = [x?.hi, x?.lo].filter(has); return v.length ? mean(v) : null; };
  const moved = (x) => !!(x && (x.lift || x.cardio || x.dance || x.yoga || x.wo === 'Yes'));
  const STOP = new Set(("a about after again all also am an and any are around as at back be because been before being better but by came can cant come could couldnt day days did didnt do does doesnt doing done dont down even every feel feeling feels felt few first for from get gets getting go goes going gone gonna good got had has have havent having he her here him his how i id if ill im in into is isnt it its ive just kind know last less like little lot made make many maybe me more morning most much my myself need never new next night no not nothing now of off ok okay on one only or other our out over own pretty quite really same say she should so some something still such take than that thats the their them then there they thing things think this time to today together tomorrow tonight too two until up us very want wanted was wasnt we well went were what when where which while who why will with woke wont would yesterday yet you your " +
    "ako ang ano at ay ba dahil din hindi ito ka kami kasi kay ko kung lang mga mo na naman nang ng ni nung pa para po rin sa sana si siya tapos talaga yung yun wala may ngayon kahit pero").split(' '));
  const words = (s) => [...new Set((String(s || '').toLowerCase().replace(/[’']/g, '').match(/\p{L}{3,}/gu) || []).filter((w) => !STOP.has(w)))];
  const foods = (s) => [...new Set(String(s || '').toLowerCase().split(/[,;+&\n/]|\band\b|\bwith\b/).map((t) => t.replace(/^[\s\d.x½]+(?:(?:cups?|pcs?|pieces?|slices?|bowls?|glass(?:es)?|servings?)\b)?(?:\s*of\b)?/, '').replace(/^\s*(?:a|an|some|the|my)\s+/, '').replace(/[.!()]/g, '').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 1))];
  const count = (lists) => { const m = new Map(); lists.forEach((l) => l.forEach((w) => m.set(w, (m.get(w) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };

  // Is the difference between two groups of days big and steady enough to mention?
  function differ(a, b, least, small) {
    if (a.length < small || b.length < small) return null;
    const ma = mean(a), mb = mean(b), gap = ma - mb, spread = (v, m) => v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1);
    const err = Math.sqrt(Math.max(spread(a, ma), 0.05) / a.length + Math.max(spread(b, mb), 0.05) / b.length);
    return Math.abs(gap) >= least && Math.abs(gap) / err >= 2.5 ? { a: ma, b: mb, na: a.length, nb: b.length, strength: Math.abs(gap) / err } : null;
  }

  function look({ days, foods: ate, spends, today, span }) {
    const list = (from) => [...Array(span)].map((_, n) => L.addDays(today, n - span + 1 - from)), now = list(0), then = list(span);
    const inNow = (d) => d >= now[0] && d <= today, inThen = (d) => d >= then[0] && d < now[0];
    const buys = spends.filter((s) => inNow(s.d)), buysThen = spends.filter((s) => inThen(s.d)), meals = ate.filter((f) => inNow(f.d));
    const firstBuy = spends.reduce((a, s) => s.d < a ? s.d : a, '9999');

    // How you're doing, beside the same number of days before.
    const FACTS = [['sleep', 'Sleep', (x) => x?.sleep], ['mood', 'Mood', mood], ['en', 'Energy', (x) => x?.en], ['fa', 'Fatigue', (x) => x?.fa], ['ir', 'Irritability', (x) => x?.ir], ['ax', 'Anxiety', (x) => x?.ax]];
    const need = span > 7 ? 5 : 3, row = (key, name, f) => { const v = now.map((d) => f(days[d])).filter(has), w = then.map((d) => f(days[d])).filter(has); return { key, name, n: v.length, now: v.length ? mean(v) : null, before: w.length >= need && v.length >= need ? mean(w) : null }; };
    const facts = FACTS.map((f) => row(...f)).filter((r) => r.n);
    const logged = now.filter((d) => days[d]).length, loggedThen = then.filter((d) => days[d]).length;
    const active = now.filter((d) => moved(days[d])).length, activeThen = then.filter((d) => moved(days[d])).length;
    if (logged) facts.push({ key: 'active', name: 'Workout days', n: logged, now: active, before: loggedThen >= need && logged >= need ? activeThen : null });
    if (buys.length) facts.push({ key: 'spent', name: 'Spent', n: buys.length, now: L.sum(buys), before: firstBuy <= then[0] ? L.sum(buysThen) : null });

    const items = (arr, f) => { const m = new Map(); arr.forEach((s) => { const k = f(s); if (!k) return; const o = m.get(k) || { name: k, n: 0, a: 0 }; o.n++; o.a = L.sum([o, s]); m.set(k, o); }); return [...m.values()]; };
    const bought = items(buys, (s) => (s.n || '').toLowerCase().replace(/\s+/g, ' ').trim()).filter((x) => x.n > 1).sort((a, b) => b.n - a.n || b.a - a.a).slice(0, 5);
    const cats = items(buys, (s) => s.cat).sort((a, b) => b.a - a.a), impulse = buys.filter((s) => s.k === 'Impulse');
    let heavy = null;
    if (span >= 28 && buys.length >= 10) {
      const by = [0, 1, 2, 3, 4, 5, 6].map((w) => ({ w, a: L.sum(buys.filter((s) => L.parse(s.d).getDay() === w)) / now.filter((d) => d >= firstBuy && L.parse(d).getDay() === w).length || 0 })).sort((a, b) => b.a - a.a);
      if (by[0].a >= 1.3 * mean(by.map((x) => x.a))) heavy = { day: L.say(now.find((d) => L.parse(d).getDay() === by[0].w), { weekday: 'long' }), a: Math.round(by[0].a) };
    }
    // The six hours that hold most impulse buys. Purchases added later for another day don't count, because their time is unknown.
    let hours = null;
    const timed = impulse.filter((s) => L.calDay(s.t) === s.c);
    if (timed.length >= 5) { const by = [0, 0, 0, 0]; timed.forEach((s) => by[Math.floor(L.hourOf(s.t) / 6)]++); const top = by.indexOf(Math.max(...by)); if (by[top] / timed.length >= 0.5) hours = { from: top * 6, to: (top * 6 + 6) % 24, n: by[top], of: timed.length }; }
    const eaten = count(meals.map((f) => foods(f.n))), foodDays = new Map(), often = new Map(eaten.filter((x) => x[1] > 1).map(([k]) => [k, 0]));
    meals.forEach((f) => foods(f.n).forEach((k) => { if (often.has(k)) often.set(k, Math.round((often.get(k) + (f.q || 1)) * 100) / 100); }));
    meals.forEach((f) => foods(f.n).forEach((k) => { if (!foodDays.has(k)) foodDays.set(k, new Set()); foodDays.get(k).add(f.d); }));
    const work = [['lift', 'Weights'], ['cardio', 'Cardio'], ['dance', 'Dance'], ['yoga', 'Yoga']].map(([k, name]) => ({ name, n: now.filter((d) => days[d]?.[k]).length })).filter((x) => x.n);
    const wrote = now.filter((d) => days[d]?.jr?.trim()), said = new Map(wrote.map((d) => [d, words(days[d].jr)])), topics = count([...said.values()]).filter((x) => x[1] > 1);

    // What shows up together. Every pair needs enough days on both sides, and a clear gap.
    const sl = now.map((d) => days[d]?.sleep).filter(has), usual = sl.length >= 7 ? L.middle(sl) : null, ateDays = new Set(meals.map((f) => f.d)), spendDays = new Map();
    buys.forEach((s) => spendDays.set(s.d, (spendDays.get(s.d) || 0) + s.a));
    const when = [];
    if (usual !== null) when.push({ on: 'after a short night', small: 4, skip: ['sleep', 'nextSleep'], f: (d) => has(days[d]?.sleep) ? days[d].sleep <= usual - 1 : null });
    when.push({ on: 'on workout days', small: 4, skip: ['sleep'], f: (d) => days[d] ? moved(days[d]) : null });
    when.push({ on: 'on days with an impulse buy', small: 4, skip: ['spent'], f: (d) => days[d] ? impulse.some((s) => s.d === d) : null });
    // Only from your first logged period on. Before that, a day without one may just not have been logged.
    const bled = (d) => ['some', 'light', 'medium', 'heavy'].includes(days[d]?.pf), firstFlow = Object.keys(days).filter(bled).sort()[0];
    if (firstFlow) {
      when.push({ on: 'on period days', small: 4, skip: [], f: (d) => days[d] && d >= firstFlow ? bled(d) : null });
      when.push({ on: 'in the five days before a period', small: 4, skip: [], f: (d) => !days[d] || d < firstFlow || bled(d) || d > L.addDays(today, -5) ? null : [1, 2, 3, 4, 5].some((n) => bled(L.addDays(d, n))) });
    }
    eaten.slice(0, 6).forEach(([k]) => when.push({ on: `on days you had ${k}`, small: 4, skip: ['sleep', 'spent'], f: (d) => ateDays.has(d) ? foodDays.get(k).has(d) : null }));
    topics.slice(0, 10).forEach(([k]) => when.push({ on: `on days you wrote about “${k}”`, small: 4, journal: true, skip: ['spent'], f: (d) => said.has(d) ? said.get(d).includes(k) : null }));
    const what = [['mood', 'mood', mood, 0.8], ['en', 'energy', (x) => x?.en, 0.8], ['fa', 'fatigue', (x) => x?.fa, 0.8], ['ir', 'irritability', (x) => x?.ir, 0.8], ['ax', 'anxiety', (x) => x?.ax, 0.8], ['sleep', 'sleep the night before', (x) => x?.sleep, 0.75], ['nextSleep', 'sleep the night after', null, 0.75], ['spent', 'spending', null, 0]];
    const pairs = [];
    for (const c of when) for (const [key, name, f, least] of what) {
      if (c.skip.includes(key)) continue;
      const yes = [], no = []; let guessed = 0;
      for (const d of now) {
        const on = c.f(d); if (on === null) continue;
        const from = key === 'nextSleep' ? days[L.addDays(d, 1)] : days[d];
        const v = key === 'spent' ? (d >= firstBuy ? spendDays.get(d) || 0 : null) : key === 'nextSleep' ? from?.sleep : f(from);
        if (!has(v)) continue;
        if ((key === 'sleep' || key === 'nextSleep') && from.slk === 'Estimate') guessed++;
        (on ? yes : no).push(v);
      }
      // Estimated nights are rough, so when they are most of the evidence the gap has to be bigger.
      const floor = key === 'spent' ? Math.max(100, 0.4 * (no.length ? mean(no) : 0)) : least + (guessed * 2 > yes.length + no.length ? 0.5 : 0), r = differ(yes, no, floor, c.small);
      if (r) pairs.push({ on: c.on, key, name, journal: !!c.journal, ...r });
    }
    // Say each thing once: no twins from two words that share the same days, and at most two about one measure.
    const seen = new Set(), per = {}, shown = pairs.sort((a, b) => b.strength - a.strength).filter((p) => {
      const id = [p.key, Math.min(p.na, p.nb), Math.min(p.a, p.b).toFixed(4), Math.max(p.a, p.b).toFixed(4)].join();
      if (seen.has(id) || (per[p.key] || 0) >= 2) return false;
      seen.add(id); per[p.key] = (per[p.key] || 0) + 1; return true;
    });
    return { from: now[0], to: today, logged, facts, spend: { total: L.sum(buys), n: buys.length, impulse: L.sum(impulse), cats, bought, heavy, hours }, food: { n: meals.length, top: [...often].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6) }, work: { days: active, kinds: work, week: span / 7 }, journal: { n: wrote.length, top: topics.slice(0, 8) }, pairs: shown.slice(0, 6) };
  }
  // Your days between one session and the next. A session's own day starts the stretch after it.
  // The 30 days before the first session come first, so even one session has something to compare with.
  function gaps({ days, sessions, today }) {
    const dates = [...new Set(sessions.map((s) => s.d))].filter((d) => d <= today).sort(); if (!dates.length) return [];
    const parts = [{ from: L.addDays(dates[0], -30), to: L.addDays(dates[0], -1), start: null }, ...dates.map((d, n) => ({ from: d, to: dates[n + 1] ? L.addDays(dates[n + 1], -1) : today, start: d, open: n === dates.length - 1 }))];
    const KEYS = { mood, en: (x) => x?.en, fa: (x) => x?.fa, ir: (x) => x?.ir, ax: (x) => x?.ax, sleep: (x) => x?.sleep };
    return parts.map((p) => {
      const list = []; for (let d = p.from; d <= p.to; d = L.addDays(d, 1)) list.push(d);
      const avg = {}; for (const k in KEYS) { const v = list.map((d) => KEYS[k](days[d])).filter(has); avg[k] = v.length ? { v: mean(v), n: v.length } : null; }
      const highs = list.filter((d) => has(days[d]?.hi)), lows = list.filter((d) => has(days[d]?.lo)), top = highs.reduce((a, d) => a === null || days[d].hi > days[a].hi ? d : a, null), low = lows.reduce((a, d) => a === null || days[d].lo < days[a].lo ? d : a, null);
      return { ...p, list, logged: list.filter((d) => days[d]).length, avg, top: top && { d: top, v: days[top].hi }, low: low && { d: low, v: days[low].lo }, active: list.filter((d) => moved(days[d])).length };
    });
  }
  // A usual clock time from times like 05:40 and 23:10. They sit on a circle, so midnight can't split them.
  // half: half of the times fall within this many minutes of it.
  function usualTime(list) {
    const v = list.filter(Boolean).map((t) => +t.slice(0, 2) * 60 + +t.slice(3)); if (!v.length) return null;
    const part = (f) => v.reduce((n, m) => n + f(m / 720 * Math.PI), 0), near = Math.atan2(part(Math.sin), part(Math.cos)) / Math.PI * 720, off = v.map((m) => ((m - near + 720) % 1440 + 1440) % 1440 - 720), mid = L.middle(off), at = Math.round(near + mid + 2880) % 1440;
    return { at, text: String(Math.floor(at / 60)).padStart(2, '0') + ':' + String(at % 60).padStart(2, '0'), half: Math.round(L.middle(off.map((x) => Math.abs(x - mid)))), n: v.length };
  }
  // Mood and the rest after shorter, usual and longer nights. A group needs three nights to show.
  function sleepMood({ days, dates }) {
    const nights = dates.filter((d) => has(days[d]?.sleep)); if (nights.length < 7) return null;
    const usual = L.middle(nights.map((d) => days[d].sleep)), GET = { mood, en: (x) => x.en, ir: (x) => x.ir, ax: (x) => x.ax };
    const groups = [['Shorter', (v) => v <= usual - 1], ['Usual', (v) => Math.abs(v - usual) < 1], ['Longer', (v) => v >= usual + 1]].map(([name, f]) => { const l = nights.filter((d) => f(days[d].sleep)), avg = {}; for (const k in GET) { const v = l.map((d) => GET[k](days[d])).filter(has); avg[k] = v.length >= 3 ? mean(v) : null; } return { name, n: l.length, avg }; });
    return { usual, groups, n: nights.length };
  }
  // How two things move together, by rank, so one odd day can't decide it. Null when it isn't clear.
  function together(pairs) {
    const n = pairs.length; if (n < 14) return null;
    const rank = (v) => { const s = [...v].sort((a, b) => a - b); return v.map((x) => (s.indexOf(x) + s.lastIndexOf(x)) / 2); }, a = rank(pairs.map((p) => p[0])), b = rank(pairs.map((p) => p[1])), ma = mean(a), mb = mean(b);
    const top = a.reduce((t, x, i) => t + (x - ma) * (b[i] - mb), 0), low = Math.sqrt(a.reduce((t, x) => t + (x - ma) ** 2, 0) * b.reduce((t, x) => t + (x - mb) ** 2, 0)), r = low ? top / low : 0;
    return Math.abs(r) >= 0.35 && Math.abs(r) * Math.sqrt(n - 1) >= 2.5 ? { r, n } : null;
  }
  // Sleep, exercise, workload and mood over a longer time, and what the day after looked like.
  // load: hours of study and calendar events for each day that has a known amount.
  function deep({ days, load, today, span = 90 }) {
    const list = [...Array(span)].map((_, n) => L.addDays(today, n - span)), GET = { mood, en: (x) => x?.en, fa: (x) => x?.fa, ir: (x) => x?.ir, ax: (x) => x?.ax, sleep: (x) => x?.sleep };
    const known = list.filter((d) => has(load[d])), some = known.map((d) => load[d]).sort((a, b) => a - b), third = some[Math.floor(some.length * 2 / 3)], half = some[Math.floor(some.length / 2)], more = third > half ? third : some.find((v) => v > half), busy = some.length >= 12 && more ? Math.max(more, 0.5) : null;
    const NAMES = { mood: 'mood', en: 'energy', fa: 'fatigue', ir: 'irritability', ax: 'anxiety', sleep: 'sleep' }, FEEL = ['mood', 'en', 'fa', 'ir', 'ax'];
    const when = [
      { on: 'The day after a workout', next: true, keys: FEEL, f: (d) => days[d] ? moved(days[d]) : null },
      { on: 'On busy days', keys: FEEL, f: (d) => busy === null || !has(load[d]) ? null : load[d] >= busy },
      { on: 'The day after a busy one', next: true, keys: [...FEEL, 'sleep'], f: (d) => busy === null || !has(load[d]) ? null : load[d] >= busy },
      { on: 'The night after a day with higher moods', next: true, keys: ['sleep'], f: (d) => { const m = mood(days[d]); return m === null ? null : m >= 1; } },
      { on: 'The night after a day with lower moods', next: true, keys: ['sleep'], f: (d) => { const m = mood(days[d]); return m === null ? null : m <= -1; } },
    ], after = [];
    when.forEach((w) => w.keys.forEach((k) => {
      const yes = [], no = []; list.forEach((d) => { const on = w.f(d), v = GET[k](days[w.next ? L.addDays(d, 1) : d]); if (on !== null && has(v)) (on ? yes : no).push(v); });
      const r = differ(yes, no, k === 'sleep' ? 0.75 : 0.8, 5); if (r) after.push({ on: w.on, key: k, name: NAMES[k], ...r });
    }));
    const line = (a, b, f, g) => { const r = together(list.map((d) => [f(d), g(d)]).filter((p) => has(p[0]) && has(p[1]))); return r && { a, b, up: r.r > 0, n: r.n, strength: Math.abs(r.r) }; };
    const get = (k) => (d) => GET[k](days[d]), work = (d) => load[d];
    const trends = [...['mood', 'en', 'fa', 'ir', 'ax'].map((k) => line('sleep', NAMES[k], get('sleep'), get(k))), ...['mood', 'fa', 'ax'].map((k) => line('workload', NAMES[k], work, get(k)))].filter(Boolean).sort((x, y) => y.strength - x.strength).slice(0, 4);
    return { logged: list.filter((d) => days[d]).length, busy, after: after.sort((x, y) => y.strength - x.strength).slice(0, 5), trends };
  }
  // Days you ate without a long gap, against days with one of six hours or more between two foods.
  // Only foods logged on the day itself have a real time, and a day needs two of them. Today isn't over, so it's left out.
  function regular({ days, foods: ate, today, span, rollover }) {
    const from = L.addDays(today, -span), at = new Map(), sets = { even: [], gappy: [] };
    ate.forEach((f) => { if (f.d < from || f.d >= today || L.appDay(f.t, rollover) !== f.d) return; if (!at.has(f.d)) at.set(f.d, []); at.get(f.d).push(f.t); });
    at.forEach((t, d) => { if (t.length < 2) return; t.sort((a, b) => a - b); sets[t.some((x, n) => n && x - t[n - 1] >= 216e5) ? 'gappy' : 'even'].push(d); });
    const GET = { en: (d) => days[d]?.en, mood: (d) => mood(days[d]), nextSleep: (d) => days[L.addDays(d, 1)]?.sleep }, avg = (l, f) => { const v = l.map(f).filter(has); return v.length >= 3 ? mean(v) : null; };
    return { even: sets.even.length, gappy: sets.gappy.length, rows: Object.keys(GET).map((k) => ({ k, a: avg(sets.even, GET[k]), b: avg(sets.gappy, GET[k]) })) };
  }
  const api = { regular, usualTime, sleepMood, together, deep, gaps, differ, look, words, foods, mood, moved };
  if (typeof module !== 'undefined') module.exports = api; else root.Insight = api;
})(typeof window !== 'undefined' ? window : globalThis);
