// Ask Orbit: common questions answered from your own numbers. When a question asks for more than that, it says so
// and copies the question with your log for Claude. The reading and counting has no screen code, so it can be tested alone.
(function (root) {
  const L = typeof module !== 'undefined' ? require('./logic.js') : root.L, has = L.has;
  const one = (v) => String(Math.round(v * 10) / 10), plus = (v) => { const r = Math.round(v * 10) / 10; return (r > 0 ? '+' : '') + (r || 0); }, num = (v) => Math.round(v).toLocaleString('en-US');
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, mood = (x) => { const v = [x?.lo, x?.hi].filter(has); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, level = (k) => (d, c) => c.days[d]?.[k] ?? null;
  const total = (list, d) => { const l = (list || []).filter((x) => x.d === d); return l.length ? l.reduce((a, x) => a + x.v, 0) : null; };
  // sum: amounts that add up over days. least: how big a difference has to be before it's called one.
  const M = {
    burned: { re: /\bburn(ed|t|ing)?\b/, n: 'calories burned', sum: 1, f: (v) => num(v) + ' kcal', get: (d, c) => { const x = c.days[d], v = x && ['kl', 'kc', 'kd'].map((k) => x[k]).filter(has); return v?.length ? v.reduce((a, b) => a + b, 0) : null; } },
    kcal: { re: /\b(k?cals?|calories?)\b/, n: 'calories eaten', sum: 1, f: (v) => num(v) + ' kcal', get: (d, c) => total(c.kcal, d) },
    mood: { re: /\b(moods?|feel(ing|s)?|felt)\b/, n: 'mood', least: 0.5, f: plus, get: (d, c) => mood(c.days[d]) },
    sleep: { re: /\b(sleep|slept|sleeping|asleep|nights?)\b/, n: 'sleep', least: 0.5, f: (v) => L.dur(v), get: level('sleep') },
    en: { re: /\b(energy|energetic)\b/, n: 'energy', least: 0.65, f: one, get: level('en') },
    fa: { re: /\b(fatigued?|tired(ness)?|exhaust(ed|ion))\b/, n: 'fatigue', least: 0.65, f: one, get: level('fa') },
    ir: { re: /\b(irritab(le|ility)|irritated)\b/, n: 'irritability', least: 0.65, f: one, get: level('ir') },
    ax: { re: /\b(anxi(ety|ous))\b/, n: 'anxiety', least: 0.65, f: one, get: level('ax') },
    wt: { re: /\b(weigh|weighed|weight)\b/, n: 'weight', least: 0.3, f: (v) => one(v) + ' kg', get: level('wt') },
    study: { re: /\b(stud(y|ied|ying))\b/, n: 'study time', sum: 1, f: (v) => L.dur(v), get: (d, c) => total(c.study, d) },
    spend: { re: /\b(spen[dt]|spending|cost|money|expenses?)\b/, n: 'spending', sum: 1, f: (v) => L.peso(Math.round(v * 100) / 100), get: (d, c) => total(c.spend, d) },
  };
  // Things that either happened that day or didn't.
  const Y = {
    dance: { re: /\bdanc(e|ed|ing|es)\b/, n: 'danced', get: (x) => !!x.dance }, yoga: { re: /\byoga\b/, n: 'did yoga', get: (x) => !!x.yoga }, cardio: { re: /\bcardio\b/, n: 'did cardio', get: (x) => !!x.cardio }, lift: { re: /\b(weights|lift(ed|ing)?|weight training)\b/, n: 'did weights', get: (x) => !!x.lift },
    work: { re: /\b(work(ed|ing)?[ -]?outs?|exercis(e|ed|ing)|gym)\b/, n: 'worked out', get: (x) => !!(x.lift || x.cardio || x.dance || x.yoga || x.wo === 'Yes') },
    adhd: { re: /\badhd\b/, n: 'took ADHD meds', get: (x) => (x.adhd?.length || 0) > 0 }, vit: { re: /\bvitamins?\b/, n: 'took your vitamins', get: (x) => x.vit === 'Taken' || x.vit === 'Late' },
    meds: { re: /\b(meds?|medications?|medicines?)\b/, n: 'took your daily meds', get: (x) => x.meds === 'Taken' || x.meds === 'Late' },
  };
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], MRE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)', WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, couple: 2, few: 3 };
  function period(q, t) {
    let m; const cut = (r) => ({ ...r, to: r.to > t ? t : r.to }), y = +t.slice(0, 4), pad = (n) => String(n).padStart(2, '0'), year = q.match(/\b(20\d\d)\b/)?.[1];
    if ((m = q.match(new RegExp('\\b' + MRE + '\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b')))) { const mm = MON.indexOf(m[1].slice(0, 3)) + 1; let d = `${year || y}-${pad(mm)}-${pad(m[2])}`; if (L.ymd(L.parse(d)) !== d) return null; if (d > t && !year) d = `${y - 1}${d.slice(4)}`; return { from: d, to: d, name: 'on ' + L.short(d) }; }
    if ((m = q.match(new RegExp('\\b(?:in|during|for|of|this|last) ' + MRE + '\\b')))) { const mm = MON.indexOf(m[1].slice(0, 3)) + 1, yy = year ? +year : `${y}-${pad(mm)}-01` > t ? y - 1 : y, r = cut(L.month(`${yy}-${pad(mm)}-15`, 0)); return { ...r, name: 'in ' + L.say(r.from, { month: 'long' }) + (yy !== y ? ' ' + yy : '') }; }
    if (/\byesterday\b|\blast night\b/.test(q)) { const last = /last night/.test(q); return last ? { from: t, to: t, name: 'last night' } : { from: L.addDays(t, -1), to: L.addDays(t, -1), name: 'yesterday' }; }
    if (/\b(today|tonight)\b/.test(q)) return { from: t, to: t, name: 'today' };
    if ((m = q.match(/\b(?:last|past|previous) (\d{1,3}|one|two|three|four|five|six|seven|ten|(?:a )?couple(?: of)?|few) (day|night|week|month)s?\b/))) { const n = +m[1] || WORD[m[1].replace(/^a | of$/g, '')], days = Math.min(730, n * { day: 1, night: 1, week: 7, month: 30 }[m[2]]); return days > 0 ? { from: L.addDays(t, 1 - days), to: t, name: `in the last ${days} days` } : null; }
    if (/\blast week\b/.test(q)) return { ...L.week(t, -1), name: 'last week' };
    if (/\b(this|the past|past) week\b|\bso far this week\b/.test(q)) return { ...cut(L.week(t, 0)), name: 'this week' };
    if (/\blast month\b/.test(q)) return { ...L.month(t, -1), name: 'last month' };
    if (/\bthis month\b/.test(q)) return { ...cut(L.month(t, 0)), name: 'this month' };
    if (/\bthis year\b/.test(q)) return { from: `${y}-01-01`, to: t, name: 'this year' };
    if (/\blast year\b/.test(q)) return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, name: 'last year' };
    if (/\b(ever|all time|so far|in total)\b/.test(q)) return { from: '2000-01-01', to: t, name: 'since you started', all: true };
    return { from: L.addDays(t, -29), to: t, name: 'in the last 30 days', free: true };
  }
  const range = (r, c) => { const first = r.all ? [...Object.keys(c.days), ...(c.spend || []).map((x) => x.d), ...(c.foods || []).map((x) => x.d)].reduce((a, b) => b < a ? b : a, r.to) : r.from, out = []; for (let d = first; d <= r.to; d = L.addDays(d, 1)) out.push(d); return out; };
  // These ask for a reason, advice, or a mix of things. Counting can't answer them.
  const DEEP = /\b(why|should|could|would|because|cause[sd]?|affect(s|ed|ing)?|effects?|impact|relat(ed|ion|ionship)|connect(ed|ion)|link(ed)?|correlat\w*|explain|advice|suggest\w*|recommend\w*|improve|help(s|ed|ing)?|trigger\w*|patterns?|predict|will|after|before|when i|whenever|without|not|didn'?t|don'?t|never|skip(ped)?|miss(ed)?|between|since|until|weekends?|weekdays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|except|other than|per hour|wake|woke|bedtime|than usual)\b/;
  const plain = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}.,'₱\- ]/gu, ' ').replace(/\s+/g, ' ').trim(), esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = (q, names) => [...new Set(names.map(plain))].filter((n) => n.length > 2 && new RegExp(`(^|[^\\p{L}\\p{N}])${esc(n.replace(/s$/, ''))}(e?s)?($|[^\\p{L}\\p{N}])`, 'u').test(q)).sort((a, b) => b.length - a.length)[0];
  const stem = (n) => plain(n).replace(/s$/, ''), holds = (name, item) => (' ' + plain(name) + ' ').includes(' ' + stem(item));
  function answer(question, c) {
    const q = plain(question).replace(/\?/g, ''), t = c.today; if (!q || DEEP.test(q)) return null;
    const last = /\blast time\b|\bwhen (did|was|were)\b.*\blast\b|\bmost recent(ly)?\b|\blast (ate|had|bought|danced|worked|studied)\b/.test(q), r = period(last ? q.replace(/\blast\b(?! (week|month|night|year|\d))/g, '') : q, t); if (!r) return null;
    const list = range(last && r.free ? { ...r, from: '2000-01-01', all: true } : r, c), times = /\bhow (many|often)\b|\btimes\b/.test(q);
    // Something you ate or bought, by name. Buying words and money words look at purchases first.
    const buying = /\b(b[uo]y|bought|buying|spen[dt]|spending|cost|purchase[ds]?|paid|pay)\b/.test(q), cat = buying && named(q, (c.spend || []).map((s) => s.cat || '')), food = named(q, (c.foods || []).map((f) => f.n)), buy = named(q, (c.spend || []).map((s) => s.n || ''));
    const item = buying ? buy || (!cat && food) : food || buy, from = buying ? (buy || cat ? 'spend' : 'foods') : food ? 'foods' : 'spend';
    const thing = item || (buying && cat);
    if (thing) {
      const hit = item ? (c[from] || []).filter((x) => holds(x.n || '', item)) : c.spend.filter((s) => plain(s.cat || '') === cat), inR = new Set(list), now = hit.filter((x) => inR.has(x.d)), did = from === 'foods' && item ? 'logged' : 'bought', name = item ? `“${item}”` : cat, ds = [...new Set(now.map((x) => x.d))].sort().reverse(), amount = from === 'foods' ? Math.round(now.reduce((a, x) => a + (x.q || 1), 0) * 100) / 100 : now.length;
      if (last || (/\bwhen\b/.test(q) && !times)) return ds.length ? { text: `The last time you ${did} ${name} was ${L.dayName(ds[0], t)}.`, days: ds.slice(0, 5) } : { text: `I found no ${name} ${r.name}.`, days: [] };
      if (from === 'spend' && !times) return { text: now.length ? `You spent ${L.peso(L.sum(now.map((x) => ({ a: x.v }))))} on ${name} ${r.name}, over ${many(now.length, 'purchase')}.` : `I found nothing bought for ${name} ${r.name}.`, days: ds.slice(0, 5) };
      return { text: now.length ? `You ${did} ${name} ${many(now.length, 'time')} ${r.name}, on ${many(ds.length, 'day')}${amount !== now.length ? `. That's ${amount} in all` : ''}.` : `I found no ${name} ${r.name}.`, days: ds.slice(0, 5) };
    }
    // Buying something that isn't in your log shouldn't turn into an answer about all spending.
    if (/\b(on|buy|bought|eat|ate|drink|drank)\b/.test(q) && /\b(on|buy|bought|eat|ate|drink|drank) (?!(?:the |my )?(?:average|today|this|last|average|nights?|days?|most|least|yesterday|in\b|each|per|a day|it|out|worst|best|calories|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))\p{L}+/u.test(q)) return null;
    const lim = q.match(/\b(less than|under|below|fewer than|more than|over|above|at least)\s+(-?\d+(?:\.\d+)?)/), yes = Object.keys(Y).filter((k) => Y[k].re.test(q)), nums = Object.keys(M).filter((k) => M[k].re.test(q));
    let keys = nums.filter((k) => !(k === 'kcal' && nums.includes('burned')) && !(k === 'wt' && yes.includes('lift')) && !(k === 'sleep' && nums.length > 1 && !/\bsle?ep|asleep/.test(q))), acts = yes.filter((k) => !(k === 'meds' && (yes.includes('adhd'))) && !(k === 'work' && yes.length > 1) );
    if (keys.includes('burned')) { if (acts.length) return null; }
    if (keys.length + acts.length !== 1) return null;
    if (acts.length) {
      if (/\b(best|worst|long|longest|minutes|hours|much|coach|studio|song|artist|dose|mg)\b/.test(q)) return null;
      const y = Y[acts[0]], ds = list.filter((d) => c.days[d] && y.get(c.days[d])).reverse(), logged = list.filter((d) => c.days[d]).length;
      if (last || /\bwhen\b/.test(q)) return { text: ds.length ? `The last time you ${y.n} was ${L.dayName(ds[0], t)}.` : `I found no day where you ${y.n} ${r.name}.`, days: ds.slice(0, 5) };
      if (!logged) return { text: `Nothing is logged ${r.name}.`, days: [] };
      return { text: ds.length ? `You ${y.n} on ${many(ds.length, 'day')} ${r.name}, from ${many(logged, 'day')} with a check-in.` : `You logged no day where you ${y.n} ${r.name}.`, days: ds.slice(0, 5) };
    }
    const k = keys[0], m = M[k], vals = list.map((d) => ({ d, v: m.get(d, c) })).filter((x) => has(x.v));
    if (!vals.length) return { text: `Nothing is logged for ${m.n} ${r.name}.`, days: [] };
    if (lim) { const v = +lim[2], less = /less|under|below|fewer/.test(lim[1]), ds = vals.filter((x) => less ? x.v < v : lim[1] === 'at least' ? x.v >= v : x.v > v).map((x) => x.d).reverse(); return { text: `${many(ds.length, k === 'sleep' ? 'night' : 'day')} ${r.name} had ${m.n} ${lim[1]} ${m.f(v)}, out of ${vals.length} logged.`, days: ds.slice(0, 10) }; }
    if (last) return { text: `The last ${m.n} you logged was ${m.f(vals[vals.length - 1].v)}, ${L.dayName(vals[vals.length - 1].d, t)}.`, days: [vals[vals.length - 1].d] };
    const low = /\b(worst|lowest|least|shortest|smallest|min(imum)?)\b/.test(q), high = /\b(best|highest|most|longest|biggest|greatest|max(imum)?)\b/.test(q);
    if (low || high) { const flip = ['fa', 'ir', 'ax'].includes(k) && /\b(best|worst)\b/.test(q), up = flip ? low : high, s = [...vals].sort((a, b) => (up ? b.v - a.v : a.v - b.v) || (a.d < b.d ? 1 : -1)), top = s[0], tie = s.filter((x) => x.v === top.v); return { text: `Your ${up ? 'highest' : 'lowest'} ${m.n} ${r.name} was ${m.f(top.v)}, on ${L.short(top.d)}${tie.length > 1 ? ` and ${many(tie.length - 1, 'other day')}` : ''}.`, days: s.slice(0, 3).map((x) => x.d), vals: s.slice(0, 3).map((x) => m.f(x.v)) }; }
    if (times && !/\b(hours?|minutes?|calories|k?cals?|much)\b/.test(q)) { const ds = vals.filter((x) => !m.sum || x.v > 0); return m.sum ? { text: `${many(ds.length, 'day')} ${r.name} had ${m.n}.`, days: ds.slice(-5).reverse().map((x) => x.d) } : null; }
    if (r.from === r.to) return { text: `Your ${m.n} ${r.name} was ${m.f(vals[0].v)}.`, days: [r.from] };
    const add = (l) => l.reduce((a, x) => a + x.v, 0), n = list.length, before = r.all ? [] : [...Array(n)].map((_, i) => L.addDays(r.from, i - n)).map((d) => ({ d, v: m.get(d, c) })).filter((x) => has(x.v)), a = add(vals) / vals.length, av = /\baverage|per (day|night)|a (day|night)\b/.test(q), sum = m.sum && !av, prior = `the ${n} days before that`;
    let text = sum ? `Your ${m.n} ${r.name} came to ${m.f(add(vals))}, over ${many(vals.length, 'day')}.` : `Your ${m.n} averaged ${m.f(a)} ${r.name}, from ${many(vals.length, k === 'sleep' ? 'night' : 'day')}.`;
    if (sum) { if (before.length) text += ` In ${prior} it was ${m.f(add(before))}.`; }
    else if (vals.length >= 3 && before.length >= 3) { const b = add(before) / before.length, near = m.sum ? Math.abs(a - b) < Math.abs(b) * 0.1 : Math.abs(a - b) < m.least; text += near ? ` That is close to ${prior} (${m.f(b)}).` : ` That is ${a > b ? 'higher' : 'lower'} than ${prior} (${m.f(b)}).`; }
    const weeks = []; if (n >= 14 && n <= 100) for (let i = 0; i < n; i += 7) { const part = list.slice(i, i + 7), v = vals.filter((x) => x.d >= part[0] && x.d <= part[part.length - 1]); if (v.length) weeks.push({ name: part.length > 1 ? `${L.short(part[0])} to ${L.short(part[part.length - 1])}` : L.short(part[0]), text: m.f(sum ? add(v) : add(v) / v.length) }); }
    return { text, days: [], weeks: weeks.length > 1 ? weeks : [] };
  }
  const api = { answer, period };
  if (typeof module !== 'undefined') module.exports = api; else root.Asker = api;
})(typeof window !== 'undefined' ? window : globalThis);

if (typeof module === 'undefined') {
  const TRY = ['How has my mood changed this month?', 'How much did I sleep last week?', 'What was my best mood this month?', 'How often did I work out this month?', 'How much did I spend last week?', 'When did I last dance?'];
  const data = () => ({ today: today(), days: daysObj(), foods: foodItems(rows('foods'), true).map((f) => ({ d: f.d, n: f.n, q: countOf(f) })), kcal: rows('foods').filter((f) => kcOf(f) !== null).map((f) => ({ d: f.d, v: kcOf(f) })), spend: spent().map((s) => ({ d: s.d, n: s.n, cat: s.cat, v: s.a })), study: studyList().map((s) => ({ d: s.d, v: (s.e - s.s) / 36e5 })) });
  const copyAsk = (q) => {
    const t = today(), r = Asker.period(q.toLowerCase(), t), late = L.addDays(t, -89), from = !r || r.free ? late : r.from < L.addDays(t, -364) ? L.addDays(t, -364) : r.from > L.addDays(t, -29) ? L.addDays(t, -29) : r.from, lines = dayLines(from, t, { journal: S.withJr });
    if (!lines.length) return set({ at: 'ask', msg: 'There is nothing logged yet to go with it.' });
    copyOut(`My question: ${q}\n\nPlease answer it from my own daily log below, from ${L.short(from)} to ${L.short(t)}. Say which days support the answer and what is only a guess. If the log can't answer it, say so. Please don't diagnose me or suggest changing medication.\n\n${SCALE_NOTE()}\n\n${lines.join('\n')}`, 'ask');
  };
  window.AskOrbit = function AskOrbit() {
    const go1 = (q) => set({ askQ: q, asked: q.trim(), at: '', msg: '' }), a = S.asked && Asker.answer(S.asked, data()), send = (e) => { e.preventDefault(); if (S.askQ.trim()) go1(S.askQ); };
    return html`<header><${Views}/><div class="between"><h1>Ask Orbit</h1><${Arrange} tab="back"/></div><p>Answers come from what you logged, on this device.</p></header><div class="cols one"><section id="ask-orbit"><form class="add" onSubmit=${send}><input id="ask-q" type="text" aria-label="Your question" placeholder="How has my mood changed this month?" autocomplete="off" value=${S.askQ} onInput=${(e) => set({ askQ: e.target.value })}/><button class="main" aria-label="Ask" title="Ask" disabled=${!S.askQ.trim()}><${Icon} n="chat"/></button></form>
      ${S.asked && html`<div class="tip" role="status" id="answer"><small>${S.asked}</small><p>${a ? a.text : 'I can only count and average, and this needs more than that. Claude can look at it for you.'}</p></div>`}
      ${a?.weeks?.length > 0 && html`<div class="weeksum2">${a.weeks.map((w) => html`<div class="between" key=${w.name}><span>${w.name}</span><b>${w.text}</b></div>`)}</div>`}
      ${a?.days?.length > 0 && html`<div class="chips">${a.days.map((d, n) => html`<button key=${d} onClick=${() => openDay(d)}>${L.dayName(d, today())}${a.vals ? ': ' + a.vals[n] : ''}</button>`)}</div>`}
      ${S.asked && html`<div class="stack"><button class="line full" onClick=${() => copyAsk(S.asked)}><${Icon} n="note" s="18"/>${'Copy it for Claude'}</button><label class="check1"><input id="ask-journal" type="checkbox" checked=${S.withJr} onChange=${(e) => set({ withJr: e.target.checked })}/><span>Include what I wrote</span></label><${Said} at="ask"/>${S.at === 'ask' && S.msg.startsWith('Copied') && html`<${OpenClaude}/>`}</div>`}
      <div><b>Try one of these</b><div class="tries">${TRY.map((q) => html`<button class="item" key=${q} onClick=${() => go1(q)}><span>${q}</span></button>`)}</div></div></section></div>`;
  };
}
