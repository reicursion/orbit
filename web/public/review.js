// The analysis on the Mental health tab: your days between sessions, beside what the sessions were about.
const RV = { at: null };
const REVIEW = [['mood', 'Mood', 0.5], ['sleep', 'Sleep', 0.5], ['en', 'Energy', 0.65], ['fa', 'Fatigue', 0.65], ['ir', 'Irritability', 0.65], ['ax', 'Anxiety', 0.65]];
const gapName = (g) => !g.start ? `Before ${L.short(L.addDays(g.to, 1))}` : g.open ? `Since ${L.short(g.start)}` : `${L.short(g.from)} to ${L.short(g.to)}`;
const listed = (a) => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
// One sentence on what changed. It needs three logged days on both sides.
function gapWords(g, was) {
  const both = REVIEW.filter(([k]) => g.avg[k]?.n >= 3 && was?.avg[k]?.n >= 3), than = was?.start ? 'the time between the sessions before' : 'the 30 days before that session';
  if (!both.length) return 'There are not enough logged days on both sides to compare yet. Three each is enough to start.';
  const out = both.map(([k, name, least]) => { const by = g.avg[k].v - was.avg[k].v; if (Math.abs(by) < least) return null; return k === 'sleep' ? `you slept about ${L.dur(Math.abs(by))} ${by < 0 ? 'less' : 'more'} a night` : `your ${name.toLowerCase()} was ${by < 0 ? 'lower' : 'higher'}`; }).filter(Boolean);
  return out.length ? `Compared with ${than}, ${listed(out)}.` : `Much like ${than}.`;
}
const Pairs = ({ a, few }) => a.pairs.length ? html`<ul class="found">${a.pairs.map((p) => html`<li key=${p.on + p.key}>${p.on[0].toUpperCase() + p.on.slice(1)}, ${p.name} averaged ${avg(p.key, p.a)}, against ${avg(p.key, p.b)} on other days.<small>${p.na} days against ${p.nb}</small></li>`)}</ul>` : html`<p>${few ? `This needs about two weeks of check-ins. You have ${a.logged} in this period.` : 'Nothing stands out clearly in this period.'}</p>`;
function Review() {
  const all = sessions(), D = daysObj(), t = today(), gaps = Insight.gaps({ days: D, sessions: all.map((s) => ({ ...s, steps: stepsOf(s) })), today: t });
  if (!gaps.length) return html`<div id="review"><${Name} i="chart">Between sessions<//><p>Once you add a session, this compares your mood, sleep and more from one session to the next.</p></div>`;
  // A stretch that has only just started says little, so the one before it opens first.
  const last = gaps.length - 1, first = gaps[last].logged < 3 && last > 1 ? last - 1 : last, found = gaps.findIndex((g) => g.start === RV.at), at = found > 0 ? found : first, g = gaps[at], was = gaps[at - 1];
  const mine = all.filter((s) => s.d === g.start).map((s) => ({ ...s, steps: stepsOf(s) })), one = { sum: mine.map((s) => s.sum).join(' '), ahead: mine.map((s) => s.ahead).join(' '), steps: mine.flatMap((s) => s.steps) }, did = one.steps.filter((x) => x.done).length;
  const from = gaps[1].start, span = Math.min(90, Math.max(30, Math.round((L.parse(t) - L.parse(from)) / 864e5) + 1)), look = Insight.look({ days: D, foods: foodItems(rows('foods'), true), spends: spent(), today: t, span }), pick = (n) => { RV.at = gaps[n].start; draw(); };
  const rate = (x) => `${x.active} of ${x.list.length}`;
  return html`<div class="stack" id="review"><div><div class="between"><${Name} i="chart">Between sessions<//><div class="arrows"><button aria-label="Session before" title="Session before" disabled=${at < 2} onClick=${() => pick(at - 1)}><${Icon} n="left"/></button><button aria-label="Session after" title="Session after" disabled=${at === last} onClick=${() => pick(at + 1)}><${Icon} n="right"/></button></div></div>
      <b>${gapName(g)}</b><small>${g.list.length} ${g.list.length === 1 ? 'day' : 'days'}, ${g.logged} logged</small></div>
    <div><div class="moodrow">${g.list.map((d) => { const v = Insight.mood(D[d]); return html`<button key=${d} aria-label=${`${L.short(d)}, ${L.has(v) ? 'mood ' + avg('mood', v) : 'no mood logged'}. Open this day`} title=${`${L.short(d)}${L.has(v) ? ': ' + avg('mood', v) : ''}`} style=${L.has(v) ? `background:var(--m${Math.round(v) + 4})` : ''} onClick=${() => { S.day = d === t ? null : d; go('today'); }}></button>`; })}</div><small>Your mood each day, in color. Tap one to open that day.</small></div>
    <div class="tip"><p>${gapWords(g, was)}</p>${g.top && g.low && html`<p>Highest mood ${signed(g.top.v)} on ${L.short(g.top.d)}, lowest ${signed(g.low.v)} on ${L.short(g.low.d)}.</p>`}</div>
    ${g.logged > 0 && html`<div class="facts"><i>Average</i><i>This time</i><i>Before</i>${REVIEW.filter(([k]) => g.avg[k]).map(([k, name]) => html`<span class="factname"><${Rated} k=${k} s="16"/>${name}</span><${Trend} k=${k} a=${g.avg[k].v} b=${was.avg[k]?.v}>${avg(k, g.avg[k].v)}<//><i>${was.avg[k] ? avg(k, was.avg[k].v) : '–'}</i>`)}<span class="factname"><${Rated} k="active" s="16"/>Workout days</span><${Trend} k="active" a=${g.active / g.list.length} b=${was.logged ? was.active / was.list.length : null}>${rate(g)}<//><i>${was.logged ? rate(was) : '–'}</i></div>`}
    ${one.steps.length > 0 && html`<div><b>From that session</b><p>${did} of ${one.steps.length} next steps completed.</p></div>`}
    ${last > 1 && html`<div><b>Every stretch</b>${gaps.map((x, n) => [x, n]).filter(([x, n]) => n && x.logged).reverse().slice(0, 8).map(([x, n]) => html`<button class="item" key=${x.start} aria-current=${n === at ? 'true' : null} onClick=${() => pick(n)}><span>${gapName(x)}<small>${[x.avg.mood && 'mood ' + avg('mood', x.avg.mood.v), x.avg.sleep && 'sleep ' + L.dur(x.avg.sleep.v), x.avg.ir && 'irritability ' + avg('ir', x.avg.ir.v), x.avg.ax && 'anxiety ' + avg('ax', x.avg.ax.v)].filter(Boolean).join(', ') || 'No mood or sleep logged'}</small></span></button>`)}</div>`}
    <div><b>What shows up together</b><small>Last ${span} days</small><${Pairs} a=${look} few=${look.logged < 14}/></div>
    <small>These are averages of what you logged, and some differences will be chance. They're something to talk over with your care team, not a diagnosis.</small></div>`;
}
