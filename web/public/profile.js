// The Profile tab: name, birth chart, horoscope, tarot and the moon. The chart is worked out on this device (astro.js), and nothing is sent anywhere.
const PF = { edit: null, bad: '', pick: 'Sun', busy: false, failed: false, cities: null, near: '' };
const profile = () => Store.data.prefs.get('profile') || {}, saveProfile = (p) => Store.put('prefs', 'profile', { ...p, t: Date.now() });
// Loads the astronomy file the first time something needs it.
function skyLib() {
  if (window.Astronomy) return window.Astronomy;
  if (!PF.busy && !PF.failed) { PF.busy = true; const s = document.createElement('script'); s.src = '/lib/astronomy.js'; s.onload = () => { PF.busy = false; draw(); }; s.onerror = () => { PF.busy = false; PF.failed = true; s.remove(); draw(); }; document.head.append(s); }
  return null;
}
const skyAgain = () => { PF.failed = false; draw(); };
const SkyWait = () => PF.failed ? html`<p>This part couldn't load. Check your internet.</p><button class="line" onClick=${skyAgain}>Try again</button>` : html`<p role="status">Opening the sky…</p>`;
// Kept until what it was made from changes, so a tap doesn't work the whole sky out again.
const skyKept = {};
const keepSky = (k, from, make) => { const key = JSON.stringify(from); if (skyKept[k]?.key !== key) skyKept[k] = { key, v: make() }; return skyKept[k].v; };
const bornAt = (p) => { const z = p.city?.z || zone(), timed = !!(p.bt && p.city); return { ms: L.stamp(p.bd, timed ? cleanTime(p.bt) : 720, z), d0: L.stamp(p.bd, 0, z), d1: L.stamp(p.bd, 1439, z), timed, lat: p.city?.lat, lng: p.city?.lon }; };
const myChart = (A, p) => p.bd ? keepSky('chart', [p.bd, p.bt, p.city], () => Astro.chart(A, bornAt(p))) : null;
// The middle of Orbit's day, so every device gets the same lines all day.
const midDay = (d) => L.stamp(d, 720, zone());
const SIGNART = [
  'M12 21V9c0-4-2-6-4.500-6S4 5 4 7s1 3 2.500 3M12 9c0-4 2-6 4.500-6S20 5 20 7s-1 3-2.500 3', 'M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM5 3c1 4 3 6 7 6s6-2 7-6', 'M5 3c4 2.500 10 2.500 14 0M5 21c4-2.500 10-2.500 14 0M9 4.500v15M15 4.500v15', 'M20 8c-4-4-12-4-16 0M7 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 16c4 4 12 4 16 0M17 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  'M7 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 13c-2-3-3-5-2-7s8-4 9 1-4 8-3 12 4 2 5 1', 'M4 4c2 0 2 2 2 4v10M6 8c0-5 5-5 5 0v10M11 8c0-5 5-5 5 0v7c0 3 2 5 4 6M16 10c5-3 6 4-2 10', 'M4 20h16M4 16h5c-6-5-2-11 3-11s9 6 3 11h5', 'M4 4c2 0 2 2 2 4v10M6 8c0-5 5-5 5 0v10M11 8c0-5 5-5 5 0v8c0 3 1 4 4 4M18 17l3 3-3 3',
  'M4 20L20 4M12 4h8v8M7 11l6 6', 'M4 4c3 0 3 3 3 6v6M7 10c0-6 6-6 6 0v7c0 3-2 4-4 5M13 16a3.500 3.500 0 1 0 7 0 3.500 3.500 0 0 0-7 0z', 'M3 10l4-3 3 3 4-3 3 3 4-3M3 17l4-3 3 3 4-3 3 3 4-3', 'M6 3c4 5 4 13 0 18M18 3c-4 5-4 13 0 18M4 12h16',
];
const BODYART = {
  Sun: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11.500v1', Moon: 'M15 3a9 9 0 1 0 5 14A9 9 0 0 1 15 3z', Mercury: 'M12 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 15v7M9 19h6M8 3c1 5 7 5 8 0', Venus: 'M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 13v8M8 17h8', Mars: 'M10 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.500 9.500L21 3M15 3h6v6',
  Jupiter: 'M5 6c3-4 9-2 8 3-1 4-5 5-8 7h15M16 5v16', Saturn: 'M8 3v11M5 6h7M8 11c3-4 9-2 8 2-1 3-4 4-3 7 1 1.500 3 1 4 0', Uranus: 'M6 3v10M18 3v10M6 8h12M12 3v12M12 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', Neptune: 'M5 4c0 14 14 14 14 0M12 3v18M8 18h8', Pluto: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 5c0 10 12 10 12 0M12 12.500V21M8 17h8', Rising: 'M12 20V5M6 11l6-6 6 6M4 20h16',
};
const Drawn = ({ d, s = 18 }) => html`<svg aria-hidden="true" class="skyart" width=${s} height=${s} viewBox="0 0 24 24"><path d=${d}/></svg>`;
const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

// Birth details. Only the date is needed; time and city add the rising sign and the houses.
const plainText = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
async function loadCities() { if (PF.cities) return; try { const r = await fetch('/lib/cities.json'); if (!r.ok) throw 0; const v = await r.json(); PF.cities = v.c.map(([n, k, lat, lon, z]) => ({ n, k: v.k[k], lat, lon, z: v.z[z], q: plainText(n) })); } catch { PF.near = 'off'; } draw(); }
function cityHits(text) {
  const q = plainText(text.trim()); if (!q || !PF.cities) return [];
  return PF.cities.map((c) => [c.q.startsWith(q) ? 0 : c.q.includes(' ' + q) ? 1 : plainText(c.k).startsWith(q) ? 2 : 9, c]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || (b[1].k === 'Philippines') - (a[1].k === 'Philippines')).slice(0, 6).map((x) => x[1]);
}
const cityName = (c) => c ? `${c.n}, ${c.k}` : '';
const editProfile = () => { const p = profile(); PF.bad = ''; PF.edit = { n: p.n || '', bd: p.bd || '', bt: p.bt || '', city: p.city || null, q: cityName(p.city) }; loadCities(); draw(); };
function ProfileForm() {
  const f = PF.edit, on = (p) => { Object.assign(f, p); PF.bad = ''; draw(); }, hits = f.city ? [] : cityHits(f.q), none = !f.city && f.q.trim().length > 2 && PF.cities && !hits.length;
  const save = (e) => { e.preventDefault(); if (f.bd && f.bd > L.calDay(Date.now())) { PF.bad = 'That date is in the future.'; return draw(); } if (f.bt && cleanTime(f.bt) === null) { PF.bad = "That time can't be read. Try 8:30 pm or 20:30."; return draw(); } if (f.q.trim() && !f.city) { PF.bad = 'Pick the city from the list, or clear it.'; return draw(); } saveProfile({ n: f.n.trim() || null, bd: f.bd || null, bt: f.bt || null, city: f.city }); PF.edit = null; draw(); };
  return html`<form class="stack" id="profile-form" onSubmit=${save}><label><b>Name</b><input id="pf-name" autocomplete="off" value=${f.n} onInput=${(e) => on({ n: e.target.value })}/></label>
    <label class="between"><b>Birth date</b><input id="pf-date" class="date" type="date" value=${f.bd} onInput=${(e) => on({ bd: e.target.value })}/></label>
    <label class="between"><span><b>Birth time</b><small>Empty if you don't know it</small></span><${TimeBox} id="pf-time" aria-label="Birth time" placeholder=${L.tm('20:00')} value=${f.bt} on=${(bt) => on({ bt })}/></label>
    <div><label for="pf-city"><b>City you were born in</b></label><div class="suggest"><input id="pf-city" autocomplete="off" placeholder="Quezon City" value=${f.q} onInput=${(e) => on({ q: e.target.value, city: null })}/>${hits.length > 0 && html`<div class="options" aria-label="Cities">${hits.map((c) => html`<button type="button" key=${cityName(c)} onClick=${() => on({ city: { n: c.n, k: c.k, lat: c.lat, lon: c.lon, z: c.z }, q: cityName(c) })}><span>${c.n}</span><small>${c.k}</small></button>`)}</div>`}</div>
      ${none && html`<small>Not in the list. Pick the nearest bigger city; the chart will be almost the same.</small>`}${PF.near === 'off' && !PF.cities && html`<small>The city list couldn't load. Try again when you're online.</small>`}</div>
    <small>Saved in your account only. Your chart is worked out on this device.</small>${PF.bad && html`<p role="alert">${PF.bad}</p>`}
    <button class="main">Save</button>${profile().t && html`<button type="button" class="line" onClick=${() => { PF.edit = null; draw(); }}>Cancel</button>`}</form>`;
}
const either = (list) => list.map((n) => Astro.SIGNS[n]).join(' or ');
function Who() {
  const p = profile(); if (PF.edit) return html`<div id="who"><${ProfileForm}/></div>`;
  if (!p.bd) return html`<div id="who"><b>Your birth chart</b><p>Add your birth date to see your signs, chart and horoscope.</p><button class="main" onClick=${editProfile}>Add my birth details</button></div>`;
  const A = skyLib(), c = A && myChart(A, p); if (!c) return html`<div id="who"><${SkyWait}/></div>`;
  const of = (b) => c.planets.find((x) => x.b === b), moon = of('Moon');
  const rows3 = [['Sun', c.unsureSun ? either(c.unsureSun) : Astro.SIGNS[of('Sun').sign], of('Sun').sign], ['Moon', c.unsureMoon ? either(c.unsureMoon) : Astro.SIGNS[moon.sign], moon.sign], ['Rising', c.up ? Astro.SIGNS[c.up.sign] : null, c.up?.sign]];
  return html`<div id="who"><div class="big3">${rows3.map(([b, t, s]) => html`<div key=${b}><small>${b}</small>${t ? html`<${Drawn} d=${SIGNART[s]} s="28"/><b>${t}</b>` : html`<span class="nosign">–</span><b>Not known</b>`}</div>`)}</div>
    ${c.unsureMoon && html`<small>The moon changed signs that day, so your birth time and city would settle which one.</small>`}${c.unsureSun && html`<small>The sun changed signs that day, so your birth time and city would settle which one.</small>`}${!c.up && html`<small>The rising sign needs both your birth time and city.</small>`}</div>`;
}
// The wheel: signs around the edge, planets inside, and lines between planets that form an angle.
function Wheel({ c }) {
  const from = c.up ? c.up.asc : 0, at = (lon, r) => { const a = (180 + lon - from) * Math.PI / 180; return [160 + r * Math.cos(a), 160 - r * Math.sin(a)]; }, xy = (lon, r) => at(lon, r).map((v) => v.toFixed(1)).join(' ');
  const list = c.planets.map((p) => ({ ...p, to: p.lon })).sort((a, b) => a.lon - b.lon); // planets close together move apart so each can be read and tapped
  for (let n = 0; n < 80; n++) list.forEach((p, i) => { const q = list[(i + 1) % list.length], d = q.to - p.to + (i === list.length - 1 ? 360 : 0); if (d < 14) { p.to -= (14 - d) / 2; q.to += (14 - d) / 2; } });
  const pick = (b) => () => { PF.pick = b; draw(); };
  return html`<svg class="wheel" viewBox="0 0 320 320" role="group" aria-label="Birth chart">
    <circle cx="160" cy="160" r="156"/><circle cx="160" cy="160" r="122"/><circle cx="160" cy="160" r="72"/>
    ${Astro.SIGNS.map((s, n) => html`<g key=${s}><path d=${`M${xy(n * 30, 156)}L${xy(n * 30, 122)}`}/>${c.up && html`<path class="faint" d=${`M${xy(n * 30, 122)}L${xy(n * 30, 72)}`}/><text x=${at(n * 30 + 15, 82)[0]} y=${at(n * 30 + 15, 82)[1]}>${(n - c.up.sign + 12) % 12 + 1}</text>`}<g class="sign" transform=${`translate(${at(n * 30 + 15, 139).map((v) => (v - 9).toFixed(1)).join(' ')}) scale(.75)`}><title>${s}</title><path d=${SIGNART[n]}/></g></g>`)}
    ${c.lines.filter((l) => l.kind !== 'join').map((l) => html`<path key=${l.a + l.b} class=${`asp ${l.kind}${PF.pick === l.a || PF.pick === l.b ? ' on' : ''}`} d=${`M${xy(c.planets.find((p) => p.b === l.a).lon, 72)}L${xy(c.planets.find((p) => p.b === l.b).lon, 72)}`}/>`)}
    ${c.up && html`<path class="axis" d=${`M${xy(c.up.asc, 156)}L${xy(c.up.asc, 72)}`}/>`}
    ${list.map((p) => html`<g key=${p.b} class=${'body' + (PF.pick === p.b ? ' on' : '')} role="button" tabindex="0" aria-label=${`${p.b} in ${Astro.SIGNS[p.sign]}`} aria-pressed=${PF.pick === p.b} onClick=${pick(p.b)} onKeyDown=${(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.b)(); } }}><path class="tie" d=${`M${xy(p.lon, 122)}L${xy(p.lon, 117)}L${xy(p.to, 113)}`}/><circle cx=${at(p.to, 101)[0]} cy=${at(p.to, 101)[1]} r="12"/><path transform=${`translate(${at(p.to, 101).map((v) => (v - 7.2).toFixed(1)).join(' ')}) scale(.6)`} d=${BODYART[p.b]}/></g>`)}</svg>`;
}
function BirthChart() {
  const p = profile(), A = p.bd && !PF.edit && skyLib(), c = A && myChart(A, p); if (!c) return null;
  const all = [...c.planets, ...(c.up ? [{ b: 'Rising', sign: c.up.sign, deg: c.up.deg }] : [])], on = all.find((x) => x.b === PF.pick) || all[0], unsure = on.b === 'Moon' && c.unsureMoon;
  const met = c.lines.filter((l) => l.a === on.b || l.b === on.b).sort((a, b) => a.off - b.off).slice(0, 3).map((l) => `${l.name} ${l.a === on.b ? l.b : l.a}`);
  return html`<div id="chart"><b>Birth chart</b><${Wheel} c=${c}/>
    <div class="tip" id="chart-say" aria-live="polite"><b class="ih"><${Drawn} d=${BODYART[on.b]}/>${on.b} in ${unsure ? either(unsure) : Astro.SIGNS[on.sign]}${unsure ? '' : ` ${on.deg}°`}</b><p>This is ${Astro.MEANS[on.b]}.${unsure ? '' : ` In ${Astro.SIGNS[on.sign]}, it tends to be ${Astro.STYLE[on.sign]}.`}${on.house ? ` The ${nth(on.house)} house is about ${Astro.HOUSE[on.house - 1]}.` : ''}</p>${on.back && html`<small>Retrograde: from Earth it seemed to move backward that day. Often read as a more inward version.</small>`}${met.length > 0 && html`<small>Meets: ${met.join(', ')}.</small>`}</div>
    <div class="bodies" role="group" aria-label="Planets">${all.map((x) => html`<button type="button" key=${x.b} aria-pressed=${on.b === x.b} onClick=${() => { PF.pick = x.b; draw(); }}><${Drawn} d=${BODYART[x.b]} s="16"/><span>${x.b}<small>${x.b === 'Moon' && c.unsureMoon ? either(c.unsureMoon) : Astro.SIGNS[x.sign]}${x.back ? ', retrograde' : ''}</small></span></button>`)}</div>
    <small>${c.up ? 'Houses use whole signs: each sign is one house, starting from your rising sign.' : 'Without a birth time and city there are no houses.'} Solid lines are easier angles, dashed ones have more tension.</small></div>`;
}
// The day's lines, from your chart and where the moon and planets are that day.
function Horoscope({ short }) {
  const p = profile(); if (!p.bd) return short ? html`<div id="horoscope"><${Name} i="star">Horoscope<//><button class="link" onClick=${() => { go('me'); editProfile(); }}>Add your birth date first</button></div>` : null;
  if (PF.edit && !short) return null;
  const A = skyLib(), d = today(); if (!A) return html`<div id="horoscope"><${Name} i="star">Horoscope<//><${SkyWait}/></div>`;
  const c = myChart(A, p), sun = c.planets[0].sign, h = keepSky('horo', [d, zone(), p.bd, p.bt, p.city], () => Astro.horoscope(A, midDay(d), d, sun, c));
  return html`<div id="horoscope"><${Name} i="star">Horoscope for ${Astro.SIGNS[sun]}<//><small>${L.say(d, { weekday: 'long', month: 'short', day: 'numeric' })}</small><p>${h.main}</p>${h.touch && html`<p>${h.touch.text}</p>`}<p class="small1"><b>One small thing</b> ${h.small}</p>${!short && html`<small>From the moon in ${Astro.SIGNS[h.moonSign]}, your ${nth(h.area)} house counting from your ${h.from} sign${h.touch ? `, and ${h.touch.by} meeting your ${h.touch.to}` : ''}. Orbit's own words, for fun.</small>`}</div>`;
}
// One card a day, the same on every device. The last ones drawn stay out for a while.
const tarotToday = () => { const v = Store.data.prefs.get('tarot'); return v?.d === today() && TAROT[v.c] ? v : null; };
function drawTarot() {
  if (tarotToday()) return; const v = Store.data.prefs.get('tarot') || {}, was = v.was || [], left = TAROT.map((_, n) => n).filter((n) => !was.includes(n));
  const c = left[crypto.getRandomValues(new Uint32Array(1))[0] % left.length]; Store.put('prefs', 'tarot', { d: today(), c, was: [...was, c].slice(-10), t: Date.now() });
}
function TarotArt({ c }) {
  const mark = (d, x, y, s, k) => html`<path key=${k} transform=${`translate(${x - 12 * s} ${y - 12 * s}) scale(${s})`} d=${d}/>`;
  const n = c.rank, grid = n > 10 || c.suit === undefined ? [] : { 1: [[50, 78]], 2: [[50, 50], [50, 106]], 3: [[50, 42], [50, 78], [50, 114]], 4: [[32, 52], [68, 52], [32, 104], [68, 104]], 5: [[32, 46], [68, 46], [50, 78], [32, 110], [68, 110]], 6: [[32, 42], [68, 42], [32, 78], [68, 78], [32, 114], [68, 114]], 7: [[32, 42], [68, 42], [50, 60], [32, 78], [68, 78], [32, 114], [68, 114]], 8: [[32, 36], [68, 36], [32, 64], [68, 64], [32, 92], [68, 92], [32, 120], [68, 120]], 9: [[30, 40], [50, 40], [70, 40], [30, 78], [50, 78], [70, 78], [30, 116], [50, 116], [70, 116]], 10: [[32, 34], [68, 34], [50, 48], [32, 64], [68, 64], [32, 92], [68, 92], [50, 108], [32, 122], [68, 122]] }[n];
  return html`<svg class="tarotcard" viewBox="0 0 100 156" role="img" aria-label=${c.n}><rect x="1" y="1" width="98" height="154" rx="9"/><rect class="faint" x="6" y="6" width="88" height="144" rx="6"/>${c.major !== undefined ? mark(MAJORART[c.major], 50, 78, 2.9, 'm') : n > 10 ? [mark(COURTART[n], 50, 54, 1.7, 'c'), mark(SUITART[c.suit], 50, 100, 1.9, 's')] : grid.map(([x, y], k) => mark(SUITART[c.suit], x, y, n === 1 ? 2.8 : n < 4 ? 1.3 : n < 9 ? 1 : .8, k))}</svg>`;
}
const TarotBack = () => html`<svg class="tarotcard" aria-hidden="true" viewBox="0 0 100 156"><rect x="1" y="1" width="98" height="154" rx="9"/><rect class="faint" x="6" y="6" width="88" height="144" rx="6"/><circle class="faint" cx="50" cy="78" r="30"/><ellipse class="faint" cx="50" cy="78" rx="42" ry="13" transform="rotate(-24 50 78)"/><path transform="translate(35 63) scale(1.25)" d=${I.star}/></svg>`;
function Tarot() {
  if (PF.edit && S.tab === 'me') return null;
  const v = tarotToday(), c = v && TAROT[v.c];
  return html`<div id="tarot"><${Name} i="cards">Tarot of the day<//>${c ? html`<div class="tarotrow"><${TarotArt} c=${c}/><div role="status"><b>${c.n}</b><p>${c.say}</p><p class="small1"><b>To think about</b> ${c.ask}</p></div></div>` : html`<button class="tarotrow drawit" onClick=${drawTarot}><${TarotBack}/><span><b>Turn it over</b><small>One card for today</small></span></button>`}</div>`;
}
function MoonArt({ deg }) { // the lit part, right side first as it grows
  const r = 34, half = Astro.turn(deg) < 180, k = Math.cos(deg * Math.PI / 180), rx = Math.abs(k) * r, big = k < 0;
  return html`<svg class="moonart" aria-hidden="true" width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r=${r}/><path d=${`M38 4A${r} ${r} 0 0 ${half ? 1 : 0} 38 72A${rx.toFixed(1)} ${r} 0 0 ${big === half ? 1 : 0} 38 4z`}/></svg>`;
}
function MoonCard() {
  if (PF.edit) return null; const A = skyLib(); if (!A) return html`<div id="moon"><${Name} i="moon">Moon<//><${SkyWait}/></div>`;
  const m = keepSky('moon', [Math.floor(Date.now() / 36e5)], () => Astro.moon(A, Date.now())), on = (ts) => L.short(L.calDay(ts)), next = [['Full moon', m.full], ['New moon', m.fresh]].sort((a, b) => a[1] - b[1]);
  return html`<div id="moon"><${Name} i="moon">Moon tonight<//><div class="moonrow"><${MoonArt} deg=${m.deg}/><div><b>${m.name}</b><p>${m.lit}% lit, in ${Astro.SIGNS[m.sign]}</p><small>${next.map(([t, ts]) => `${t} ${on(ts)}`).join(', ')}</small></div></div></div>`;
}
// In Settings and behind Profile's gear. The form itself opens on Profile.
const BirthLink = () => html`<button class="line full" data-birth onClick=${() => { set({ arrange: null }); go('me'); editProfile(); }}><${Icon} n="star" s="18"/>${profile().bd ? 'Change birth details' : 'Add my birth details'}</button>`;
function ProfileSetting() {
  const p = profile(), flip = (k) => () => saveProfile({ [k]: profile()[k] ? null : true });
  return html`<div id="profile-set"><b>Also show on Today</b>${[['horoToday', 'Horoscope'], ['tarotToday', 'Tarot card']].map(([k, t]) => html`<label class="check1" key=${k}><input type="checkbox" role="switch" checked=${!!p[k]} onChange=${flip(k)}/><span>${t}</span></label>`)}</div><${BirthLink}/>`;
}
function Profile() {
  const p = profile();
  return html`<header><div class="between"><h1>${p.n || 'Profile'}</h1><${Arrange} tab="me"/></div>${p.bd && !PF.edit ? html`<p>Born ${L.say(p.bd, { month: 'long', day: 'numeric', year: 'numeric' })}${p.bt ? ', ' + L.tm(p.bt) : ''}${p.city ? ', ' + p.city.n : ''}</p>` : ''}</header>
  ${PF.edit && cardsOff('me').has('who') && html`<div class="cols one"><section><${ProfileForm}/></section></div>`}<${Cards} tab="me" cards=${{ who: html`<${Who}/>`, horo: html`<${Horoscope}/>`, tarot: html`<${Tarot}/>`, sky: html`<${MoonCard}/>`, chart: html`<${BirthChart}/>` }}/>`;
}
