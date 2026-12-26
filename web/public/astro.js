// The sky for Profile: birth chart, moon phase and the day's lines. No screen code here. Everything is worked out on this device.
// Astronomy is the free Astronomy Engine in lib/, loaded only when it's needed.
(function (root) {
  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  const RAD = Math.PI / 180, turn = (d) => ((d % 360) + 360) % 360, signOf = (lon) => Math.floor(turn(lon) / 30), gap = (a, b) => { const d = Math.abs(turn(a - b)); return d > 180 ? 360 - d : d; };
  // Where a body is along the zodiac, in degrees from 0 Aries, as seen from Earth on that day.
  function place(A, body, t) {
    if (body === 'Sun') return A.SunPosition(t).elon;
    if (body === 'Moon') return A.EclipticGeoMoon(t).lon;
    const eq = A.GeoVector(body, t, true); return A.Ecliptic(eq).elon;
  }
  function sky(A, ms) {
    const at = A.MakeTime(new Date(ms)), next = A.MakeTime(new Date(ms + 36e5));
    return Object.fromEntries(BODIES.map((b) => { const lon = turn(place(A, b, at)), on = turn(place(A, b, next)); return [b, { lon, back: turn(on - lon) > 180 }]; }));
  }
  function rising(A, ms, lat, lng) {
    const t = A.MakeTime(new Date(ms)), ramc = turn(A.SiderealTime(t) * 15 + lng) * RAD, eps = A.e_tilt(t).tobl * RAD, f = lat * RAD;
    return { asc: turn(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(f) * Math.sin(eps))) / RAD), mc: turn(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) / RAD) };
  }
  const ASPECTS = [['conjunction', 0, 8, 'join'], ['sextile', 60, 5, 'soft'], ['square', 90, 7, 'hard'], ['trine', 120, 7, 'soft'], ['opposition', 180, 8, 'hard']];
  const aspect = (a, b, tight) => { const d = gap(a, b), hit = ASPECTS.find((x) => Math.abs(d - x[1]) <= (tight || x[2])); return hit && { name: hit[0], kind: hit[3], off: Math.abs(d - hit[1]) }; };
  // born: { ms, lat, lng, timed, d0, d1 }. Without a time the chart is for noon, with no rising sign or houses. d0 and d1 are the start and end of that day.
  function chart(A, born) {
    const at = sky(A, born.ms), up = born.timed ? rising(A, born.ms, born.lat, born.lng) : null, first = up ? signOf(up.asc) : null;
    const planets = BODIES.map((b) => ({ b, lon: at[b].lon, back: at[b].back && b !== 'Sun' && b !== 'Moon', sign: signOf(at[b].lon), deg: Math.floor(at[b].lon % 30), house: up ? (signOf(at[b].lon) - first + 12) % 12 + 1 : null }));
    const moons = born.timed ? null : [signOf(place(A, 'Moon', A.MakeTime(new Date(born.d0)))), signOf(place(A, 'Moon', A.MakeTime(new Date(born.d1))))];
    const lines = []; planets.forEach((p, i) => planets.slice(i + 1).forEach((q) => { const x = aspect(p.lon, q.lon); if (x) lines.push({ a: p.b, b: q.b, ...x }); }));
      const suns = born.timed ? null : [signOf(place(A, 'Sun', A.MakeTime(new Date(born.d0)))), signOf(place(A, 'Sun', A.MakeTime(new Date(born.d1))))];
    return { unsureSun: suns && suns[0] !== suns[1] ? suns : null, planets, up: up && { ...up, sign: first, deg: Math.floor(up.asc % 30) }, lines, unsureMoon: moons && moons[0] !== moons[1] ? moons : null };
  }
  const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  function moon(A, ms) {
    const t = A.MakeTime(new Date(ms)), deg = A.MoonPhase(t), find = (d) => A.SearchMoonPhase(d, t, 40).date.getTime();
    return { deg, name: PHASES[Math.round(deg / 45) % 8], lit: Math.round((1 - Math.cos(deg * RAD)) / 2 * 100), sign: signOf(place(A, 'Moon', t)), full: find(180), fresh: find(0) };
  }
  // The same day and sign always give the same line, on every device.
  const pick = (list, seed) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return list[((h ^ (h >>> 15)) >>> 0) % list.length]; };
  // Light lines, on purpose with nothing about money, health, medicine or big decisions.
  const AREA = [
    ['Today is about you. Say what you want in plain words, even if it is small.', 'A good day to do one thing your own way.'],
    ['Comfort matters today. Favorite food, soft clothes, a tidy corner.', 'Notice what already feels like enough.'],
    ['Conversations flow. A short message to someone you miss could make their day too.', 'Your curiosity is awake. Look up the thing you keep wondering about.'],
    ['Home is where your attention goes. One small corner made nicer is plenty.', 'A quiet day suits you. Old photos or a familiar song fit the mood.'],
    ['Play a little. Make something that does not need to be good.', 'Something silly could be the best part of the day.'],
    ['Small routines feel good today. Do one, then stop there.', 'Tidy one thing you use every day. It will thank you later.'],
    ['The people close to you are in focus. Ask one more question than usual.', 'Meeting halfway comes easier today, for you and for them.'],
    ['You see below the surface today. Let one thing be private.', 'A slower, deeper mood. A good day for a long talk or a good story.'],
    ['Your mind wants a wider view. A new song, a new street, a page of something different.', 'Let a question stay open. It can be interesting without an answer.'],
    ['Steady steps suit you today. One finished thing counts more than five started ones.', 'Someone notices the care you put in, even if they do not say it.'],
    ['Friends and shared interests feel light today. Join in as much or as little as you like.', 'A small hope is worth writing down.'],
    ['A softer day. Quiet time is not wasted time.', 'Let things be unfinished for a while. Rest has its own pace.'],
  ];
  const TOUCH = {
    Sun: { join: 'gets extra light, so it is easy to be seen as you are', soft: 'feels warm and easy', hard: 'may want attention. Kindness toward yourself helps' },
    Moon: { join: 'feels close to the surface', soft: 'gets a gentle lift from the day', hard: 'may feel tender. It passes in a few hours' },
    Mercury: { join: 'has words today. Write a line about it', soft: 'is easy to explain to someone you trust', hard: 'could get tangled in words. Saying it slowly helps' },
    Venus: { join: 'gets something sweet. Let yourself enjoy it', soft: 'is in good company', hard: 'wants a little more warmth than usual' },
    Mars: { join: 'feels more alive than usual. Take breaks between things', soft: 'has a steady push behind it', hard: 'may be quick to spark. A pause before replying helps' },
    Jupiter: { join: 'has more room than usual', soft: 'gets a kind word or a nice surprise', hard: 'may want too much at once. One thing is enough' },
    Saturn: { join: 'asks for patience, and is stronger than it feels', soft: 'stands on solid ground', hard: 'may feel slow today. Slow still counts' },
  };
  const PART = { Sun: 'Your sense of self', Moon: 'Your softer side', Mercury: 'The way you think and talk', Venus: 'What you love', Mars: 'Your drive' };
  const SMALL = ['Drink something warm and do nothing else while you have it.', 'Look at the sky for one minute.', 'Put on a song you loved at fifteen.', 'Send someone a photo that made you smile.', 'Name three colors around you.', 'Open a window for a while.', 'Write one line you would want to read next year.', 'Give one thing its proper place.', 'Take the slower way once.', 'Say thank you out loud, even to an object.', 'Leave one thing for tomorrow, on purpose.', 'Wear something that feels like you.', 'Eat one thing slowly.', 'Let a message wait until you feel like answering.', 'Pet an animal, or look at pictures of one.', 'Hum while you do something boring.', 'Sit somewhere you do not usually sit.', 'Notice one kind thing you do without thinking.', 'Doodle on the edge of a page.', 'Choose the softer light.', 'Stretch your hands and shoulders.', 'Reread a favorite page.', 'Compliment someone on something small.', 'Keep one promise to yourself, a tiny one.', 'Look for the moon.', 'Put your phone down for one song.', 'Make your bed or your table look inviting.', 'Laugh at something old.', 'Ask someone how their day was, and listen to all of it.', 'Do nothing for two minutes and call it done.'];
  // natal: the chart, or null with only a sun sign to go by.
  function horoscope(A, ms, day, sign, natal) {
    const now = sky(A, ms), moonSign = signOf(now.Moon.lon), base = natal?.up ? natal.up.sign : sign, area = (moonSign - base + 12) % 12, seed = day + SIGNS[sign];
    let best = null;
    if (natal) Object.keys(TOUCH).forEach((b) => natal.planets.filter((p) => PART[p.b] && !(p.b === 'Moon' && natal.unsureMoon) && (natal.up || p.b !== 'Moon')).forEach((p) => { const x = aspect(now[b].lon, p.lon, 2); if (x && (!best || x.off < best.off)) best = { ...x, by: b, to: p.b }; }));
    return { moonSign, area: area + 1, from: natal?.up ? 'rising' : 'sun', main: pick(AREA[area], seed), touch: best && { by: best.by, to: best.to, name: best.name, text: `${PART[best.to]} ${TOUCH[best.by][best.kind]}.` }, small: pick(SMALL, seed + 'small') };
  }
  const MEANS = { Sun: 'who you are at heart', Moon: 'how you feel and what comforts you', Mercury: 'how you think and talk', Venus: 'how you love and what you find beautiful', Mars: 'how you go after things', Jupiter: 'where you grow easily', Saturn: 'where you learn patience', Uranus: 'where you break the pattern, shared with people near your age', Neptune: 'what you dream about, shared with people near your age', Pluto: 'what changes you deeply, shared with your generation', Rising: 'the first impression you give, and how you meet the world' };
  const STYLE = ['direct, warm and quick to begin', 'steady, sensual and loyal', 'curious, playful and full of words', 'caring, protective and tied to home', 'generous, expressive and proud', 'careful, helpful and observant', 'fair, charming and fond of balance', 'intense, private and devoted', 'open, honest and hungry for the new', 'patient, dry-humored and dependable', 'original, friendly and independent', 'gentle, imaginative and tuned in to others'];
  const HOUSE = ['yourself and how you come across', 'comfort and what you value', 'talking, learning and siblings', 'home and family', 'play, romance and making things', 'daily routines', 'close partners', 'trust and deep bonds', 'travel, study and big questions', 'your work in the world', 'friends and hopes', 'quiet time and the inner world'];
  const api = { SIGNS, BODIES, MEANS, STYLE, HOUSE, TOUCH, AREA, SMALL, signOf, turn, gap, sky, rising, chart, moon, horoscope, pick };
  if (typeof module !== 'undefined') module.exports = api; else root.Astro = api;
})(typeof window !== 'undefined' ? window : globalThis);
