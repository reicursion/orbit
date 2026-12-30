// The daily briefing, the weekly report, deeper patterns, exports, and the analysis you bring back from Claude.
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Calendars the "Next" line leaves out. Sleep and work are out until you say otherwise.
const briefSkips = (id) => Store.data.prefs.get('link')?.skip?.[id] ?? /\b(sleep|work)\b/i.test(calOf(id)?.n || '');
function BriefSetting() {
  const flip = (id) => Store.put('prefs', 'link', { skip: { ...Store.data.prefs.get('link')?.skip, [id]: !briefSkips(id) }, t: Date.now() }), cals = Link.on() ? Link.view().cals.filter((c) => !hidden().includes(c.id)) : [];
  return html`<${AteSetting}/>${cals.length > 0 && html`<div id="brief-cals"><b>Calendars in Your day</b><small>Untick one to leave it out of the “Next” line. Your Calendar tab doesn't change.</small>${cals.map((c) => html`<label class="check1" key=${c.id}><input type="checkbox" class="tinted" style=${eventStyle({ cal: c.id })} checked=${!briefSkips(c.id)} onChange=${() => flip(c.id)}/><span>${c.n}</span></label>`)}</div>`}`;
}
const dueWords = (d) => { const n = daysLeft(d), on = L.say(d, { weekday: 'short', month: 'short', day: 'numeric' }); return n < 0 ? `Was due ${on}` : n > 1 ? `Due ${on}` : `Due ${leftText(d)}, ${on}`; };
// The same color as the Timer and the Tasks board, or the one from Notion when the subject isn't here.
const SubDot = ({ x }) => { const s = deadlineSub(x); return s ? html`<${Tone} id=${s.id}/>` : html`<${Dot} x=${x}/>`; };
function Brief({ x }) {
  useEffect(() => { if (featureOn('study')) watchDecks(); }, []);
  const d = today(), now = Date.now(), end = L.stamp(L.addDays(d, 1), rollover() * 60, zone()), on = Link.on(), events = on && featureOn('calendar') ? shownEvents().filter((e) => !briefSkips(e.cal)) : [], out = [];
  const whole = events.filter((e) => e.all && onDay(e, d)), next = events.filter((e) => !e.all && e.e > now && e.s < end).sort((a, b) => a.s - b.s), first = next[0];
  if (L.has(x.sleep)) out.push(['moon', `You slept ${L.dur(x.sleep)}${x.slk === 'Estimate' ? ', about' : ''}.`, () => { S.hv = 'Sleep'; go('health'); }]);
  if (next.length || whole.length) out.push(['cal', [first && `${first.s <= now ? 'Now' : 'Next'}: ${first.n || 'Busy'}, ${first.s <= now ? 'until ' + L.tell(first.e, clockZone()) : `${L.dayIn(first.s, zone()) > L.calDay(now) ? 'tomorrow ' : ''}${L.tell(first.s, clockZone())}`}.`, next.length > 1 && `${some(next.length - 1, 'more event')} after that.`, whole.length > 0 && `All day: ${whole.slice(0, 2).map((e) => e.n || 'Busy').join(', ')}${whole.length > 2 ? ` and ${whole.length - 2} more` : ''}.`].filter(Boolean).join(' '), () => { CV.day = null; CV.view = 'Day'; go('calendar'); }]);
  out.push(...apptLine(), ...dateLines());
  const due = dueSoon().filter((y) => daysLeft(dueDay(y)) <= 3), urgent = () => set({ urgent: true });
  due.slice(0, 6).forEach((y) => out.push(['flag', html`<${SubDot} x=${y}/>${y.n}<small>${dueWords(dueDay(y))}</small>`, () => paint({ due: y.id })]));
  if (due.length > 6) out.push(['flag', `${some(due.length - 6, 'more deadline')} close by.`, urgent]);
  const cd = featureOn('study') ? cometDue() : { due: 0, decks: 0 };
  if (cd.due > 0) out.push(['cards', `${some(cd.due, 'Comet card')} ready to review${cd.decks > 1 ? ` in ${some(cd.decks, 'deck')}` : ''}.`, () => { ST.view = 'Timer'; go('study'); }]);
  const plans = plansOn(d).filter((p) => !p.done).length, todo = dueList(d).length, low = lowMeds(), bill = atomeDue();
  if (plans || todo) out.push(['todo', [plans && some(plans, 'plan'), todo && some(todo, 'to-do')].filter(Boolean).join(' and ') + ' for today.', plans ? null : urgent]);
  if (low.length) out.push(['pill', `${low.map((y) => y.m.n).join(' and ')} ${low.length === 1 ? 'needs' : 'need'} a refill soon.`, urgent]);
  if (bill) out.push(['bill', `Atome, ${L.peso(bill.a)}, ${bill.cal > bill.due ? 'was due' : 'is due'} ${L.short(bill.due)}.`, urgent]);
  return html`<div id="brief" class="daycard"><${Name} i="sun" h=" sunny">Your day<//>${out.map(([i, t, f], n) => f ? html`<button class=${'briefline' + (i === 'moon' ? ' night' : '')} key=${n} onClick=${f}><${Icon} n=${i} s="17"/><span>${t}</span></button>` : html`<div class="briefline" key=${n}><${Icon} n=${i} s="17"/><span>${t}</span></div>`)}${!out.some((o) => o[0] !== 'moon') && html`<p>Nothing scheduled or due today.</p>`}<${FreeTime}/></div>`;
}

// Leaves out the lines of parts you turned off.
const LINEFEAT = { pill: 'meds', leaf: 'vit', bolt: 'adhd', gym: 'workouts', music: 'workouts', habit: 'habits', book: 'study', food: 'food', wallet: 'money', flag: 'calendar' }, partOn = (icon) => !LINEFEAT[icon] || featureOn(LINEFEAT[icon]);
// One week, beside the one before it.
function WeekReport() {
  const t = today(), D = daysObj(), r = L.week(t, S.wr), p = L.week(t, S.wr - 1), dates = (w) => [...Array(7)].map((_, n) => L.addDays(w.from, n)).filter((d) => d <= t), now = dates(r), then = dates(p), open = r.to >= t;
  const mean = (l, f) => { const v = l.map((d) => D[d] && f(D[d])).filter(L.has); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, count = (l, f) => l.filter((d) => D[d] && f(D[d])).length;
  const facts = [['mood', 'Mood', Insight.mood], ['sleep', 'Sleep', (x) => x.sleep], ['en', 'Energy', (x) => x.en], ['fa', 'Fatigue', (x) => x.fa], ['ir', 'Irritability', (x) => x.ir], ['ax', 'Anxiety', (x) => x.ax]].map(([k, name, f]) => [k, name, mean(now, f), mean(then, f)]).filter((f) => f[2] !== null);
  const both = facts.filter((f) => f[3] !== null), LEAST = { mood: 0.5, sleep: 0.5 }, moved = both.filter(([k, , a, b]) => Math.abs(a - b) >= (LEAST[k] || 0.65)).map(([k, name, a, b]) => k === 'sleep' ? `you slept about ${L.dur(Math.abs(a - b))} ${a < b ? 'less' : 'more'} a night` : `your ${name.toLowerCase()} was ${a < b ? 'lower' : 'higher'}`);
  const logged = count(now, () => true), took = (k) => count(now, (x) => x[k] === 'Taken' || x[k] === 'Late'), has = (k) => count(now, (x) => x[k]) > 0, adhd = now.reduce((n, d) => n + (D[d]?.adhd?.length || 0), 0);
  const work = WORK.map(([k, name]) => [name, count(now, (x) => x[k])]).filter((w) => w[1]), days = count(now, Insight.moved), kc = burnedIn(r), ate = eaten(rows('foods').filter((f) => L.inside(f.d, r))), study = studied(studyList().filter((x) => L.inside(x.d, r))), money = L.sum(spent().filter((x) => L.inside(x.d, r)));
  const v = Link.view(), dues = Link.on() ? [...v.deadlines, ...v.done].filter((y) => dueDay(y) && L.inside(dueDay(y), r)).sort((a, b) => dueDay(a) < dueDay(b) ? -1 : 1) : [], did = rows('notes').filter((n) => n.done && ['todo', 'buy'].includes(sortNote(n).kind) && L.inside(L.appDay(n.done, rollover()), r)).length, plans = rows('plans').filter((y) => L.inside(y.d, r)), planned = plans.filter((y) => y.done).length;
  const line = (i, name, text) => html`<div class=${'report' + hue('meds', { pill: 'meds', leaf: 'vit', bolt: 'adhd' }[i])} key=${name}><${Icon} n=${i} s="18"/><span><b>${name}</b><small>${text}</small></span></div>`;
  return html`<header><${Views}/><div class="between"><h1>${open ? 'This week' : 'Your week'}</h1><div class="arrows"><${Steps2} what="Week" off=${S.wr} move=${(wr) => { Store.need('days'); set({ wr }); }}/><${Arrange} tab="back"/></div></div><p>${L.short(r.from)} to ${L.short(r.to)}, ${some(logged, 'day')} logged</p><div class=${featureOn('recap') ? 'two weekgo' : 'weekgo'}><button class="line full" onClick=${openReset}><${Icon} n="sync" s="18"/>Weekly reset</button>${featureOn('recap') && html`<button class="line full" onClick=${() => { RC.off = -1; set({ view: 'Recap' }); }}><${Icon} n="star" s="18"/>Monthly recap</button>`}</div></header>
  ${!logged && !dues.length && !money && !study ? html`<div class="cols one"><p>Nothing logged in this week${open ? ' yet' : ''}.</p></div>` : html`<div class="cols"><section id="week-report">
    <div><${Name} i="smile">Mood by day<//><div class="weekmood">${dates({ from: r.from }).map((d) => { const m = Insight.mood(D[d]); return html`<button key=${d} aria-label=${`${L.short(d)}, ${L.has(m) ? 'mood ' + avg('mood', m) : 'no mood logged'}. Open this day`} title=${L.short(d)} onClick=${() => openDay(d, 'mood')}><i style=${L.has(m) ? `background:var(--m${Math.round(m) + 4})` : ''}>${L.has(m) ? signed(Math.round(m)) : ''}</i><small>${L.say(d, { weekday: 'short' })}</small>${lifeOn(d).slice(0, 1).map((e) => html`<${Icon} n=${lifeIcon(e)} s="14"/>`)}</button>`; })}</div>${lifeIn(r.from, r.to).map((e) => html`<button class="item lifeline" key=${e.id} onClick=${() => openLife(e)}><${Icon} n=${lifeIcon(e)} s="16"/><span>${e.n}</span><small>${lifeDates(e)}</small></button>`)}</div>
    <div class="tip"><p>${!facts.length ? 'No check-ins to compare in this week.' : !both.length ? 'Nothing was logged in the week before, so there is no comparison yet.' : moved.length ? `Compared with the week before, ${listed(moved)}.` : 'Much like the week before.'}</p></div>
    ${facts.length > 0 && html`<div class="facts"><i>Average</i><i>${open ? 'So far' : 'This week'}</i><i>Before</i>${facts.map(([k, name, a, b]) => html`<span class="factname"><${Rated} k=${k} s="16"/>${name}</span><${Trend} k=${k} a=${a} b=${b}>${avg(k, a)}<//><i>${b === null ? '–' : avg(k, b)}</i>`)}</div>`}</section>
  <section><div>${[has('meds') && ['pill', 'Daily meds', `Taken on ${some(took('meds'), 'day')}, from ${some(count(now, (x) => x.meds), 'day')} you logged them.`], has('vit') && ['leaf', 'Vitamins', `Taken on ${some(took('vit'), 'day')}.`], adhd > 0 && ['bolt', 'ADHD meds', `${some(adhd, 'dose')}.`],
      days > 0 && ['gym', 'Workouts', `${some(days, 'day')}: ${work.length ? work.map(([n, c]) => `${n} ${c}`).join(', ') : 'logged'}${kc ? `. ${kcal(kc)} kcal burned` : ''}.`], habitLine(r) && ['habit', 'Habits', habitLine(r) + '.'], study > 0 && ['book', 'Study', `${studyDur(study)}.`],
      periodLine(r) && ['drop', 'Period', periodLine(r) + '.'],
      dues.length > 0 && ['flag', 'Deadlines', dues.map((y) => `${y.n} (${y.st === 'Submitted' ? 'submitted' : L.short(dueDay(y))})`).join(', ') + '.'], (did > 0 || plans.length > 0) && ['todo', 'Done', [did > 0 && some(did, 'item') + ' from your Bucket', plans.length > 0 && `${planned} of ${some(plans.length, 'plan')}`].filter(Boolean).join(', ') + '.'],
      ate > 0 && ['food', 'Food', `${kcal(ate)} kcal, from what has calories.`], money > 0 && ['wallet', 'Spending', `${L.peso(money)}.`]].filter((l) => l && partOn(l[0])).map((l) => line(...l))}</div></section></div>`}`;
}

// Workload: study time, plus the hours in your calendar. Google only sends recent events, so each past day keeps its own total.
const eventHours = (d) => { const a = L.stamp(d, rollover() * 60, zone()), b = L.stamp(L.addDays(d, 1), rollover() * 60, zone()); return Math.round(shownEvents().filter((e) => !e.all && e.e > a && e.s < b).reduce((n, e) => n + Math.min(e.e, b) - Math.max(e.s, a), 0) / 36e4) / 10; };
function keepLoad() {
  if (Store.state !== 'ready' || !Link.on() || Link.busy() || Link.error || Date.now() - Link.view().at > 36e5) return;
  for (let n = 1; n <= 5; n++) { const d = L.addDays(today(), -n), x = Store.data.days.get(d); if (x && !L.has(x.ev)) putDay(d, { ev: eventHours(d) }); }
}
function loadByDay() {
  const D = Store.data.days, out = {}, list = studyList(), first = list.reduce((a, x) => x.d < a ? x.d : a, '9999'), sum = new Map(); list.forEach((x) => sum.set(x.d, (sum.get(x.d) || 0) + (x.e - x.s) / 36e5));
  const kept = [...D.values()].filter((x) => L.has(x.ev)).length >= 12;
  D.forEach((x, d) => { if (kept ? L.has(x.ev) : d >= first) out[d] = (kept ? x.ev : 0) + (sum.get(d) || 0); });
  return out;
}
function Deeper() {
  const a = Insight.deep({ days: daysObj(), load: loadByDay(), today: today() }), up = (s) => s[0].toUpperCase() + s.slice(1);
  return html`<div id="deeper"><b>Deeper patterns</b><small>Sleep, exercise, workload and mood over the last 90 days</small>${a.trends.length + a.after.length ? html`<ul class="found">${a.trends.map((x) => html`<li key=${x.a + x.b}>${up(x.a === 'sleep' ? 'more sleep' : 'more workload')} mostly came with ${x.up ? (x.b === 'mood' ? 'higher mood' : 'more ' + x.b) : x.b === 'mood' ? 'lower mood' : 'less ' + x.b}.<small>${x.n} days</small></li>`)}${a.after.map((x) => html`<li key=${x.on + x.key}>${x.on}, ${x.name} averaged ${avg(x.key, x.a)}, against ${avg(x.key, x.b)} otherwise.<small>${x.na} days against ${x.nb}</small></li>`)}</ul>` : html`<p>${a.logged < 14 ? `This needs about two weeks of check-ins. You have ${a.logged}.` : 'Nothing moves together clearly yet.'}</p>`}
    <small class="under">Workload is your study time${Link.on() ? ' and the hours in your calendar' : ''}. ${a.busy === null ? 'It needs about 12 days before it can be compared.' : ''}</small></div>`;
}

// Your days in plain lines, for pasting into a chat.
const SCALE_NOTE = () => `Mood runs from -4 (extremely low) to +4 (extremely high). Energy, fatigue, irritability and anxiety run from 0 to 5, and energy 3 is my usual. My day runs past midnight, until ${hourName(rollover())}. A missing item means I didn't log it.`;
function dayLines(from, to, { journal, plain }) {
  const D = daysObj(), foods = rows('foods'), spends = spent(), studies = studyList(), out = [];
  for (let d = from; d <= to; d = L.addDays(d, 1)) {
    const x = D[d] || {}, ate = plain ? [] : foods.filter((f) => f.d === d).map((f) => foodText(f) + (kcOf(f) !== null ? ` (${kcal(kcOf(f))} kcal)` : '')), got = plain ? [] : spends.filter((s) => s.d === d).map((s) => `${s.n || s.cat} ${L.peso(s.a)}${s.k === 'Impulse' ? ' (impulse)' : ''}`), read = studies.filter((y) => y.d === d);
    const bits = [L.has(x.sleep) && `slept ${L.dur(x.sleep)}${x.bt && x.wu ? ` from ${x.bt} to ${x.wu}` : ''}${x.slk ? ' (' + x.slk.toLowerCase() + ')' : ''}`, (L.has(x.lo) || L.has(x.hi)) && `mood ${[x.lo, x.hi].filter(L.has).map(signed).join(' to ')}`, ...['en', 'fa', 'ir', 'ax'].map((k) => L.has(x[k]) && `${GUIDE[k].t.toLowerCase()} ${x[k]}`), x.meds && `daily meds ${x.meds.toLowerCase()}`, x.adhd?.length && `ADHD meds ${x.adhd.length}x`, plain && x.sp && `spending ${x.sp.toLowerCase()}`, !plain && flowText(x) && `period: ${flowText(x).toLowerCase()}`, !plain && x.ps?.length && `period symptoms: ${symptomText(x)}`, workText(x, plain) && `workout: ${workText(x, plain)}${burned(x) ? `, ${kcal(burned(x))} kcal burned` : ''}`, read.length && `studied ${studyDur(studied(read))}${plain ? '' : ` (${bySubject(read).map((y) => `${subName(y.sub)} ${studyDur(y.ms)}`).join('; ')})`}`, ate.length && `ate: ${ate.join('; ')}`, got.length && `bought: ${got.join('; ')}`, journal && x.jr?.trim() && `wrote: "${x.jr.trim().replace(/\s+/g, ' ')}"`].filter(Boolean);
    if (bits.length) out.push(`${L.say(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${bits.join(', ')}`);
  }
  return out;
}
const sessionText = (s) => [L.say(s.d, { month: 'short', day: 'numeric', year: 'numeric' }), s.sum && 'Session summary: ' + s.sum, s.ahead && 'Looking ahead: ' + s.ahead, s.steps?.length && 'Next steps: ' + stepsOf(s).map((y) => stepText(y) + (y.done ? ' (done)' : '')).join('; ')].filter(Boolean).join('\n');
async function copyOut(text, at) {
  try { await navigator.clipboard.writeText(text); set({ at, msg: 'Copied. Paste it into a chat with Claude.' }); } catch { set({ at, msg: "Couldn't copy here. Check that the browser allows it, then try again." }); }
}
const Said = ({ at }) => S.at === at && S.msg && html`<p role="status">${S.msg}</p>`;
const OpenClaude = () => html`<a class="line" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Open Claude</a>`;
function logPrompt(span, { journal, ses }) {
  const t = today(), from = L.addDays(t, 1 - span), out = dayLines(from, t, { journal }), list = ses ? sessions().filter((s) => s.d >= from && s.d <= t) : [];
  if (!out.length) return '';
  return `Here is my own daily log from ${L.short(from)} to ${L.short(t)}. Please look for patterns in my sleep, mood, food, spending, workouts and studying${journal ? ', and in what I wrote' : ''}, and tell me how I seem to be doing compared with my own usual. Say which days support each point and what is only a guess. Please don't diagnose me or suggest changing medication.\n\n${SCALE_NOTE()}\n\n${out.join('\n')}${list.length ? `\n\nSummaries of my consultation sessions in this period:\n\n${list.map(sessionText).join('\n\n')}` : ''}`;
}
function copyForClaude() {
  const prompt = logPrompt(S.cspan, { journal: S.withJr, ses: S.copySes });
  if (!prompt) return set({ at: 'copy', msg: 'There is nothing logged in this period yet.' });
  copyOut(prompt, 'copy');
}
const outBox = (id, k, t) => html`<label class="check1"><input id=${id} type="checkbox" checked=${S[k]} onChange=${(e) => set({ [k]: e.target.checked })}/><span>${t}</span></label>`, outAs = (at, f) => () => { S.at = at; S.msg = ''; f(); };
function SplitExport() {
  useEffect(() => { pdfFonts().catch(() => {}); }, []); // ready before you tap, because an iPhone only opens its share sheet right after a tap
  return html`<div class="stack"><button class="line full" onClick=${outAs('splitpdf', exportSplits)}><${Icon} n="save" s="18"/>Split purchases, for my wife</button><${Pick} words label="Which purchases" clear=${false} opts=${Object.keys(SPLITS)} value=${S.splitof} onPick=${(splitof) => set({ splitof, msg: '' })}/><small>A PDF with each purchase, who had what, and each part. Nothing else from Orbit is in it.</small><${Said} at="splitpdf"/></div>`;
}
function ReportExport() {
  const n = sessions().filter((s) => s.d > L.addDays(today(), -30)).length;
  return html`<div class="stack"><button class="line full" onClick=${outAs('report', report)}><${Icon} n="save" s="18"/>For my psychiatrist</button><small>The last 30 days as a page you can print. It leaves out your journal, food and purchases.</small>${outBox('with-life', 'withLife', 'Include my life events')}${S.withLife && outBox('with-lifenotes', 'withLifeNotes', 'Include how they were and my notes on them')}${featureOn('smoke') && outBox('with-smoke', 'withSmoke', 'Include cigarettes per day')}${featureOn('period') && outBox('with-flow', 'withFlow', 'Include my period')}${outBox('with-ask', 'withAsk', `Include my questions (${asks().length})`)}${outBox('with-meds', 'withMeds', `Include my med list (${medList().length})`)}${outBox('with-ses', 'withSes', `Include my sessions from these days (${n})`)}<${Said} at="report"/></div>`;
}
function ClaudeExport() {
  const SPANS = { Week: 7, Month: 30, '3 months': 90 };
  return html`<div class="stack"><button class="line full" onClick=${copyForClaude}><${Icon} n="note" s="18"/>Copy for Claude</button><${Pick} over label="How far back" clear=${false} opts=${Object.keys(SPANS)} value=${Object.keys(SPANS).find((k) => SPANS[k] === S.cspan)} onPick=${(k) => set({ cspan: SPANS[k], msg: '' })}/>${outBox('with-journal', 'withJr', 'Include what I wrote')}${outBox('with-ses2', 'copySes', 'Include my session summaries')}<small>Copies your log so you can paste it into a chat. Nothing is sent until you paste it.</small><${Said} at="copy"/></div>`;
}
const SaveCopy = () => html`<div class="stack"><button class="line full" onClick=${outAs('save', backup)}><${Icon} n="save" s="18"/>Save a copy</button><small>Everything you've logged, in one file.</small><${Said} at="save"/></div>`;
const Exports = () => html`<div class="stack exports" id="exports"><${SplitExport}/><${ReportExport}/><${ClaudeExport}/></div>`;

// Markdown entered by the user or returned by Claude is rendered as text and safe elements, never as raw HTML.
const MD_MARK = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|~~([^~]+)~~|`([^`]+)`|\*([^*\n]+)\*|_([^_\n]+)_/g;
function mdParts(text, links = true) {
  const value = String(text ?? ''), out = []; let at = 0;
  for (const m of value.matchAll(MD_MARK)) {
    if (m.index > at) out.push(value.slice(at, m.index));
    if (m[1]) out.push(links ? html`<a href=${m[2]} rel="noopener noreferrer">${mdParts(m[1])}</a>` : html`<span title=${m[2]}>${mdParts(m[1], false)}</span>`);
    else if (m[3] || m[4]) out.push(html`<strong>${m[3] || m[4]}</strong>`);
    else if (m[5]) out.push(html`<del>${m[5]}</del>`);
    else if (m[6]) out.push(html`<code>${m[6]}</code>`);
    else out.push(html`<em>${m[7] || m[8]}</em>`);
    at = m.index + m[0].length;
  }
  if (at < value.length) out.push(value.slice(at));
  return out;
}
const InlineMarkdown = ({ t, links = true }) => html`<span class="md-inline">${mdParts(t, links)}</span>`;
function richBlocks(text) {
  const out = [];
  String(text).replace(/\r/g, '').split('\n').forEach((raw) => {
    const l = raw.trim(), last = out[out.length - 1]; if (!l || /^[-*_]{3,}$/.test(l)) { if (last) last.end = true; return; }
    const head = l.match(/^#{1,6}\s+(.*)$/), item = l.match(/^(?:[-*•‣]|\d{1,2}[.)])\s+(.*)$/);
    if (head) out.push({ k: 'h', t: head[1].replace(/\*\*/g, '') }); else if (item) { const ordered = /^\d/.test(item[0]); if (last?.k === 'l' && last.ordered === ordered) { last.l.push(item[1]); last.end = false; } else out.push({ k: 'l', l: [item[1]], ordered }); } else if (last?.k === 'p' && !last.end) last.t += ' ' + l; else out.push({ k: 'p', t: l });
  });
  return out;
}
function richInline(text) {
  const out = [];
  richBlocks(text).forEach((b, n) => {
    if (n) out.push(html`<br/>`);
    if (b.k === 'h') out.push(html`<strong><${InlineMarkdown} t=${b.t} links=${false}/></strong>`);
    else if (b.k === 'l') b.l.forEach((t, i) => { if (i) out.push(html`<br/>`); out.push(`${b.ordered ? `${i + 1}.` : '•'} `, html`<${InlineMarkdown} t=${t} links=${false}/>`); });
    else { out.push(html`<${InlineMarkdown} t=${b.t} links=${false}/>`); }
  });
  return html`<span class="rich-inline">${out}</span>`;
}
const Rich = ({ text, inline = false }) => inline ? richInline(text) : html`<div class="rich">${richBlocks(text).map((b, n) => b.k === 'h' ? html`<h3 key=${n}><${InlineMarkdown} t=${b.t}/></h3>` : b.k === 'l' ? b.ordered ? html`<ol key=${n}>${b.l.map((t, m) => html`<li key=${m}><${InlineMarkdown} t=${t}/></li>`)}</ol>` : html`<ul key=${n}>${b.l.map((t, m) => html`<li key=${m}><${InlineMarkdown} t=${t}/></li>`)}</ul>` : html`<p key=${n}><${InlineMarkdown} t=${b.t}/></p>`)}</div>`;
const htmlEscape = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function markdownInlineHtml(text) {
  const value = String(text ?? ''); let out = '', at = 0;
  for (const m of value.matchAll(MD_MARK)) {
    out += htmlEscape(value.slice(at, m.index));
    if (m[1]) out += `<a href="${htmlEscape(m[2])}" rel="noopener noreferrer">${markdownInlineHtml(m[1])}</a>`;
    else if (m[3] || m[4]) out += `<strong>${htmlEscape(m[3] || m[4])}</strong>`;
    else if (m[5]) out += `<del>${htmlEscape(m[5])}</del>`;
    else if (m[6]) out += `<code>${htmlEscape(m[6])}</code>`;
    else out += `<em>${htmlEscape(m[7] || m[8])}</em>`;
    at = m.index + m[0].length;
  }
  return out + htmlEscape(value.slice(at));
}
function markdownHtml(text) {
  return richBlocks(text).map((b) => {
    if (b.k === 'h') return `<h3>${markdownInlineHtml(b.t)}</h3>`;
    if (b.k === 'l') { const tag = b.ordered ? 'ol' : 'ul'; return `<${tag}>${b.l.map((t) => `<li>${markdownInlineHtml(t)}</li>`).join('')}</${tag}>`; }
    return `<p>${markdownInlineHtml(b.t)}</p>`;
  }).join('');
}
const answers = () => rows('answers').sort(byTime);
function mindPrompt() {
  const all = sessions().filter((s) => s.d <= today()).slice(0, 10);
  if (!all.length) return '';
  const t = today(), oldest = L.addDays(all[all.length - 1].d, -14), limit = L.addDays(t, -120), from = oldest < limit ? limit : oldest, lines = dayLines(from, t, { journal: S.aiJr, plain: true });
  return `These are summaries of my own consultation sessions, newest first, and my daily check-ins from ${L.short(from)} to ${L.short(t)}. I live with bipolar 1 and ADHD, and I have a care team. Please read everything together and write a short, warm, plain analysis with these headings:

## Themes coming up
What keeps returning across the sessions, and what seems to be changing. Go by meaning, not by repeated words.
## How it's looking
How my mood, sleep, energy, irritability and anxiety moved between one session and the next, compared with what we talked about.
## What seems to help
Anything that came before steadier or better days, including next steps I finished.
## Small suggestions
Up to four gentle, doable ideas that follow from the session recaps.
## To bring to my next session
Two or three questions or observations.

Say which session or days each point comes from, and what is only a guess. Please don't diagnose me or suggest starting, stopping or changing medication. If something looks worrying, say so kindly and suggest I contact my care team. Keep it under 500 words.

${SCALE_NOTE()}

SESSIONS

${all.map(sessionText).join('\n\n')}

DAILY CHECK-INS

${lines.join('\n') || 'None logged in this time.'}`;
}
function copyMind() {
  const prompt = mindPrompt();
  if (!prompt) return set({ at: 'mind', msg: 'Add a session first, so there is something to look at.' });
  copyOut(prompt, 'mind');
}
async function runMindAI() {
  if (AI.mindBusy) return;
  const prompt = mindPrompt();
  if (!prompt) { Object.assign(AI, { mindErr: 'Add a session first, so there is something to look at.' }); return draw(); }
  Object.assign(AI, { mindBusy: true, mindText: '', mindErr: '' }); draw();
  try {
    const full = await askGemini(prompt, (partial) => { AI.mindText = partial; draw(); });
    Store.put('answers', uid(), { a: full, by: 'Gemini', t: Date.now() });
    Object.assign(AI, { mindBusy: false, mindText: '', mindErr: '' });
    set({ aiAll: false, aiOld: false, at: '', msg: '' });
  } catch (e) {
    Object.assign(AI, { mindBusy: false, mindText: '', mindErr: aiErrorMessage(e) });
    draw();
  }
}
function FromClaude() {
  const list = answers(), last = list[0], text = S.aiText.trim(), on = (a) => L.say(L.calDay(a.t), { month: 'short', day: 'numeric', year: 'numeric' });
  const save = (e) => { e.preventDefault(); if (!text) return; Store.put('answers', uid(), { a: text, t: Date.now() }); set({ aiText: '', aiAll: false, at: '', msg: '' }); };
  const drop = (x) => { const { id, ...doc } = x; Store.remove('answers', id); toast('Deleted', () => { Store.put('answers', id, doc); set({ toast: null }); }); }, long = last && last.a.length > 900;
  const geminiBox = html`<div class="stack"><button type="button" class="main" disabled=${AI.mindBusy} onClick=${runMindAI}>${AI.mindBusy ? 'Analyzing with Gemini…' : 'Analyze with Gemini'}</button>${AI.mindErr && html`<p role="alert">${AI.mindErr}</p>`}${AI.mindBusy && AI.mindText && html`<div class="richbox"><${Rich} text=${AI.mindText}/></div>`}</div>`;
  const steps = html`${geminiBox}<ol class="steps"><li><b>Copy</b><p>Your sessions and the check-ins around them, with instructions for Claude.</p><label class="check1"><input id="ai-journal" type="checkbox" checked=${S.aiJr} onChange=${(e) => set({ aiJr: e.target.checked })}/><span>Include my journal</span></label><button type="button" class="line full" onClick=${copyMind}><${Icon} n="note" s="18"/>Copy for the analysis</button><${Said} at="mind"/></li>
    <li><b>Paste it into Claude</b><p>Nothing leaves Orbit until you paste it there.</p><${OpenClaude}/></li>
    <li><b>Paste the answer here</b><form class="stack" onSubmit=${save}><${MarkdownEditor} id="ai-text" data-plain rows="3" aria-label="Claude's answer" placeholder="Paste Claude's answer" value=${S.aiText} onInput=${(e) => set({ aiText: e.target.value })}/><button class="main" disabled=${!text}>Keep it</button></form></li></ol>`;
  return html`<div class="stack" id="claude"><${Name} i="chat">AI analysis<//>
    ${last ? html`<small>From ${on(last)}${last.by ? `, by ${last.by}` : ''}</small><div class=${long && !S.aiAll ? 'richbox short' : 'richbox'}><${Rich} text=${last.a}/></div>${long && html`<button class="link" onClick=${() => set({ aiAll: !S.aiAll })}>${S.aiAll ? 'Show less' : 'Read all of it'}</button>`}<small>Written by AI from what you logged, so it can be wrong. It's something to talk over with your care team.</small><div class="two"><button class="line" aria-expanded=${S.aiOld === 'new'} onClick=${() => set({ aiOld: S.aiOld === 'new' ? false : 'new' })}>New analysis</button><button class="line" onClick=${() => drop(last)}>Delete</button></div>${S.aiOld === 'new' && steps}` : html`<p>Themes from your sessions, how things look between them, and gentle suggestions. Run it right here with Gemini, or copy it into your own Claude app.</p>${steps}`}
    ${list.length > 1 && html`<div>${list.slice(1, 13).map((x) => html`<details key=${x.id}><summary>${on(x)}${x.by ? ` · ${x.by}` : ''}</summary><${Rich} text=${x.a}/><button class="link" onClick=${() => drop(x)}>Delete</button></details>`)}</div>`}</div>`;
}
