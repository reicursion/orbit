// The Health tab: food, workouts, sleep and mental health. Food lives in food.js, mental health in mind.js.
const HEALTHVIEWS = ['Food', 'Workouts', 'Sleep', 'Period', 'Mental'];
const HealthViews = () => html`<div class="views5"><${Pick} top icons label="Health view" clear=${false} opts=${viewsOn(HEALTHVIEWS)} value=${S.hv} onPick=${(hv) => set({ hv, fw: 0, fs: 0, eatD: '', so: 0, at: '', msg: '' })}/></div>`;
const Health = () => S.hv === 'Workouts' ? html`<${Workouts}/>` : S.hv === 'Sleep' ? html`<${SleepPage}/>` : S.hv === 'Period' ? html`<${PeriodPage}/>` : S.hv === 'Mental' ? html`<${Mind}/>` : html`<${Food}/>`;
const Steps2 = ({ what, off, move }) => html`<button aria-label=${what + ' before'} title=${what + ' before'} onClick=${() => move(off - 1)}><${Icon} n="left"/></button><button aria-label=${what + ' after'} title=${what + ' after'} disabled=${!off} onClick=${() => move(off + 1)}><${Icon} n="right"/></button>`;

// Every workout as its own row, newest first.
const workoutList = () => [...Store.data.days.values()].flatMap((x) => [...WORK.filter(([k]) => x[k]).map(([k, t, i]) => ({ d: x.d, k, t, i, kc: x[BURN[k]], ...(k === 'dance' ? danceOf(x) : {}) })), ...(x.wo === 'Yes' && noKind(x) ? [{ d: x.d, k: 'any', t: 'Workout', i: 'gym' }] : [])]).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
const WorkoutRow = ({ w }) => html`<button class="item workrow" aria-label=${`${w.t}, ${L.short(w.d)}. ${w.k === 'any' ? 'Open this day' : 'Change it'}`} onClick=${() => w.k === 'any' ? openDay(w.d) : set({ work: { d: w.d, k: w.k } })}><i class=${'lead' + hue('work', w.k)}><${Icon} n=${w.i} s="18"/></i><span><small>${L.dayName(w.d, today())}${w.d.slice(0, 4) !== today().slice(0, 4) ? ', ' + w.d.slice(0, 4) : ''}</small><b>${w.k === 'dance' && w.song ? w.song : w.t}</b>${w.k === 'dance' && html`${[['Artist', w.artist], ['Coach', w.coach], ['Studio', w.studio], ['Note', w.note]].filter((y) => y[1]).map(([n, v]) => html`<small key=${n}>${n}: <em>${v}</em></small>`)}`}</span>${L.has(w.kc) && html`<b>${kcal(w.kc)}<small class="unit"> kcal</small></b>`}</button>`;
// Changes one workout without leaving the list. Each box saves by itself, so closing keeps it too.
function WorkDialog() {
  const ref = useRef(), { d, k } = S.work, x = Store.data.days.get(d) || {}, t = WORK.find((w) => w[0] === k)[1], close = () => ref.current.close();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} aria-label=${t} onClose=${() => set({ work: null })}><form class="stack" onSubmit=${(e) => { e.preventDefault(); document.activeElement?.blur(); close(); }}><div><h2>${t}</h2><small>${L.say(d, { weekday: 'long', month: 'long', day: 'numeric' })}</small></div>
    ${k === 'dance' && html`<div><${DanceDetails} d=${d} x=${x}/></div>`}<${BurnBox} d=${d} x=${x} k=${k}/><button class="main">Save</button><button type="button" class="line full" onClick=${() => { close(); S.work = null; openDay(d); }}>Open this day</button></form></dialog>`;
}
function Workouts() {
  const t = today(), range = L.week(t, S.fw), all = workoutList(), kinds = Object.fromEntries(WORK.map(([k, t]) => [t, k])), week = all.filter((w) => L.inside(w.d, range)), sum = burnedIn(range), dance = S.wk === 'Dance';
  const names = (k) => [...new Set(all.map((w) => w[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b)), pick = (k, key, label) => names(k).length > 0 && html`<label class="stack slim"><small>${label}</small><select id=${'work-' + k} value=${S[key]} onChange=${(e) => set({ [key]: e.target.value, wmore: 20 })}><option value="">All</option>${names(k).map((n) => html`<option value=${n}>${n}</option>`)}</select></label>`;
  const hit = all.filter((w) => (!S.wk || w.k === kinds[S.wk]) && (!dance || ((!S.wc || w.coach === S.wc) && (!S.ws || w.studio === S.ws))));
  return html`<header><${HealthViews}/><div class="between"><h1>Workouts</h1><div class="arrows"><${Steps2} what="Week" off=${S.fw} move=${(fw) => set({ fw })}/><${Arrange} tab="workouts"/></div></div><p>${L.short(range.from)} to ${L.short(range.to)}</p></header>
  <${Cards} tab="workouts" cards=${{
    wweek: html`<div class="stack" id="work-week"><div><${Name} i="gym">${S.fw ? 'That week' : 'This week'}<//><strong class="weeksum">${new Set(week.map((w) => w.d)).size} <small>workout ${new Set(week.map((w) => w.d)).size === 1 ? 'day' : 'days'}</small></strong>${sum > 0 && html`<small>${kcal(sum)} kcal burned</small>`}</div>${week.length > 0 && html`<${Bars} part="work" say=${(n) => n + (n === 1 ? ' day' : ' days')} list=${WORK.map(([k, n]) => [n, week.filter((w) => w.k === k).length]).filter((b) => b[1])}/>`}</div>`,
    wlog: html`<div class="stack" id="work-log"><${Pick} words tight part="work" label="Kind of workout" clear=${false} opts=${['All', ...Object.keys(kinds)]} value=${S.wk || 'All'} onPick=${(k) => set({ wk: k === 'All' ? '' : k, wc: '', ws: '', wmore: 20 })}/>
      ${dance && html`<div class="two">${pick('coach', 'wc', 'Coach')}${pick('studio', 'ws', 'Studio')}</div>`}
      <small role="status">${hit.length ? `${hit.length} ${dance ? (hit.length === 1 ? 'dance day' : 'dance days') : hit.length === 1 ? 'workout' : 'workouts'}` : all.length ? 'Nothing matches that.' : 'Workouts you tick on Today, or send from Apple Health, show here.'}</small>
      <div>${hit.slice(0, S.wmore).map((w) => html`<${WorkoutRow} key=${w.d + w.k} w=${w}/>`)}</div>${hit.length > S.wmore && html`<button class="line full" onClick=${() => set({ wmore: S.wmore + 30 })}>Show earlier ones</button>`}</div>`,
  }}/>`;
}

// When you fell asleep and woke up. With both times and no length yet, the length fills in by itself.
function SleepTimes({ d, x }) {
  const clean = (v) => { if (!v.trim()) return null; const m = cleanTime(v); return m === null ? undefined : hhmm(m); };
  const save = (k) => (v) => {
    const was = Store.data.days.get(d) || {}, now = { ...was, [k]: v }, p = { [k]: v }, long = (y) => y.bt && y.wu ? Math.round(((mins(y.wu) - mins(y.bt) + 1440) % 1440) / 60 * 1e4) / 1e4 : null, len = long(now);
    // A length that came from these two times follows them when you correct one.
    if (len > 0 && len <= 16 && (!L.has(was.sleep) || was.sleep === long(was))) Object.assign(p, { sleep: len, slk: now.slk || 'Estimate' });
    putDay(d, p);
  };
  const box = (k, t) => html`<label class="attime"><small>${t}</small><${Auto} id=${'sleep-' + k} aria-label=${`${t}, like ${L.tm('05:40')}`} inputmode="text" placeholder="--:--" autocomplete="off" value=${L.tm(x[k])} check=${clean} save=${save(k)}/></label>`;
  return html`<div class="sleeptimes">${box('bt', 'Asleep')}${box('wu', 'Awake')}</div>`;
}
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
function SleepPage() {
  const t = today(), D = daysObj(), back = (n, from = t) => [...Array(n)].map((_, i) => L.addDays(from, -i)), nights = (l) => l.filter((d) => L.has(D[d]?.sleep)), of = (n) => { const l = nights(back(n)); return { n: l.length, v: l.length ? l.reduce((a, d) => a + D[d].sleep, 0) / l.length : null }; };
  const w = of(7), m = of(30), bed = Insight.usualTime(back(30).map((d) => D[d]?.bt)), up = Insight.usualTime(back(30).map((d) => D[d]?.wu)), timed = Math.min(bed?.n || 0, up?.n || 0), sm = Insight.sleepMood({ days: D, dates: back(90) });
  const list = back(14, L.addDays(t, S.so * 14)), rowsT = list.map((d) => { const x = D[d] || {}; return { d, x, s: x.bt && x.wu ? mins(x.bt) : null, len: x.bt && x.wu ? (mins(x.wu) - mins(x.bt) + 1440) % 1440 : 0 }; }), on = rowsT.filter((r) => r.s !== null), clocks = on.length > 0;
  // The chart starts a little before your earliest bedtime here, wherever in the day that is.
  const mid = clocks ? Insight.usualTime(on.map((r) => r.x.bt)).at : 0, rel = (s) => ((s - mid + 720) % 1440 + 1440) % 1440 - 720, lo = clocks ? Math.floor((mid + Math.min(...on.map((r) => rel(r.s)))) / 60) * 60 : 0, hi = clocks ? Math.ceil((mid + Math.max(...on.map((r) => rel(r.s) + r.len))) / 60) * 60 : 720, wide = Math.max(240, Math.ceil((hi - lo) / 240) * 240), x0 = (r) => (mid + rel(r.s) - lo) / wide * 100;
  const ticks = [...Array(5)].map((_, n) => lo + wide * n / 4), hourText = (v) => clocks ? L.tm(hhmm(((Math.round(v) % 1440) + 1440) % 1440), true) : Math.round(v / 60) + ' h', spread = (u) => u.half < 5 ? 'Nearly the same every night' : `Half of these within ${L.dur(u.half / 60)} of it`;
  return html`<header><${HealthViews}/><div class="between"><h1>Sleep</h1><div class="arrows"><${Steps2} what="Two weeks" off=${S.so} move=${(so) => set({ so })}/><${Arrange} tab="sleep"/></div></div><p>${L.short(list[13])} to ${L.short(list[0])}</p></header>
  <${Cards} tab="sleep" cards=${{
    savg: html`<div id="sleep-avg"><${Name} i="moon">Your average<//><div class="two avgs">${[['Last 7 days', w, 7], ['Last 30 days', m, 30]].map(([name, a, n]) => html`<div class="card" key=${name}><small>${name}</small><strong>${a.n ? L.dur(a.v) : '–'}</strong><small>${a.n} of ${n} nights logged</small></div>`)}</div></div>`,
    stimes: html`<div id="sleep-times"><${Name} i="clock">Your usual times<//>${timed >= 3 ? html`<div class="two avgs">${[['Asleep', bed], ['Awake', up]].map(([name, u]) => html`<div class="card" key=${name}><small>${name}</small><strong>${L.tm(u.text)}</strong><small>${spread(u)}</small></div>`)}</div><small class="under">From ${timed} nights in the last 30 days.</small>` : html`<p>This needs at least three nights with times. Apple Health can send them, or type them under Sleep on Today.</p>`}</div>`,
    snights: html`<div id="sleep-nights"><b>Each night, with that day's mood</b><div class="nights"><div class="scale" aria-hidden="true"><small></small><i>${ticks.slice(0, 4).map((v, n) => html`<small key=${n} style=${`left:${n * 25}%`}>${hourText(v)}</small>`)}</i><small></small><small></small></div>
      ${rowsT.map((r) => { const v = Insight.mood(r.x), est = r.x.slk === 'Estimate', has = L.has(r.x.sleep); return html`<button key=${r.d} aria-label=${`${L.short(r.d)}: ${has ? 'slept ' + L.dur(r.x.sleep) : 'no sleep logged'}${r.s !== null ? `, ${L.tm(r.x.bt)} to ${L.tm(r.x.wu)}` : ''}, ${L.has(v) ? 'mood ' + avg('mood', v) : 'no mood logged'}. Open this day`} title=${r.s !== null ? `${L.tm(r.x.bt)} to ${L.tm(r.x.wu)}` : ''} onClick=${() => openDay(r.d, 'sleep')}><small>${L.say(r.d, { weekday: 'short' }).slice(0, 2)} ${L.parse(r.d).getDate()}${lifeOn(r.d).slice(0, 1).map((e) => html`<span class="lifetag" title=${e.n}><${Icon} n=${lifeIcon(e)} s="12"/></span>`)}</small><i class=${lifeMark(r.d)}>${r.s !== null ? html`<u class=${'sl' + (est ? ' est' : '')} style=${`${sleepShade(r.x.sleep ?? r.len / 60)};left:${x0(r)}%;width:${r.len / wide * 100}%`}></u>` : !clocks && has && html`<u class=${'sl' + (est ? ' est' : '')} style=${`${sleepShade(r.x.sleep)};left:0;width:${Math.min(100, r.x.sleep / 12 * 100)}%`}></u>`}</i><small class="len">${has ? shortDur(r.x.sleep) : '–'}</small><em style=${L.has(v) ? `background:var(--m${Math.round(v) + 4})` : ''}>${L.has(v) ? signed(Math.round(v)) : ''}</em></button>`; })}</div>
      <small class="under">The square is that day's mood. ${rowsT.some((r) => r.x.slk === 'Estimate' && L.has(r.x.sleep)) ? 'A dashed bar is an estimate. ' : ''}${clocks && rowsT.some((r) => r.s === null && L.has(r.x.sleep)) ? 'Nights without times have no bar.' : ''}</small></div>`,
    smood: html`<div id="sleep-mood"><${Name} i="smile">Sleep and mood<//>${sm ? html`<p>Your usual is about ${L.dur(sm.usual)}. Shorter or longer means at least an hour away from it.</p><div class="facts four"><i>Nights</i><i>Mood</i><i>Energy</i><i>Irritab.</i>${sm.groups.map((g) => html`<span>${g.name}<small class="unit"> ${g.n}</small></span>${['mood', 'en', 'ir'].map((k) => html`<b key=${k}>${L.has(g.avg[k]) ? avg(k, g.avg[k]) : '–'}</b>`)}`)}</div><small class="under">Averages for the day you woke up, over the last 90 days. These happened together, which doesn't mean one caused the other.</small>` : html`<p>After about a week of logged nights, this shows your mood after shorter, usual and longer sleep.</p>`}</div>`,
  }}/>`;
}
const shortDur = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
