// Works out what a caught thought is, and when it is due, from its words alone. Nothing leaves the device.
(function (root) {
  const L = typeof module !== 'undefined' ? require('./logic.js') : root.L;
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WEEKDAY = 'sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?', MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const pad = (n) => String(n).padStart(2, '0');
  const real = (y, m, d) => { const t = new Date(y, m, d, 12); return t.getMonth() === ((m % 12) + 12) % 12 && t.getDate() === d ? L.ymd(t) : null; };

  function dateIn(s, base) {
    const b = L.parse(base), y = b.getFullYear();
    let m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (m) return real(+m[1], m[2] - 1, +m[3]);
    m = s.match(new RegExp(`\\b(${MONTH})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`)) || s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\b`));
    if (m) {
      const word = isNaN(m[1]) ? m[1] : m[2], mo = MONTHS.indexOf(word.slice(0, 3)), d = +(isNaN(m[1]) ? m[2] : m[1]), on = real(y, mo, d);
      return on && on < base ? real(y + 1, mo, d) : on;
    }
    if (/\bday after tomorrow\b/.test(s)) return L.addDays(base, 2);
    if (/\b(tomorrow|tmrw?|tomorow|tommorow|bukas)\b/.test(s)) return L.addDays(base, 1);
    if (/\b(today|tonight|tonite|later|mamaya)\b/.test(s)) return base;
    m = s.match(/\bin (a|an|one|two|three|four|five|six|\d{1,2}) (day|week|month)s?\b/);
    if (m) {
      const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1]] || +m[1];
      if (m[2] !== 'month') return L.addDays(base, n * (m[2] === 'week' ? 7 : 1));
      const last = new Date(y, b.getMonth() + n + 1, 0, 12).getDate();
      return L.ymd(new Date(y, b.getMonth() + n, Math.min(b.getDate(), last), 12));
    }
    m = s.match(new RegExp(`\\b(next )?(${WEEKDAY})\\b`)) || s.match(/\b(?:on|by|this|before|(next)) (sun|mon|tues?|wed|thurs?|fri|sat)\b/);
    if (m) {
      const day = DAYS.findIndex((d) => d.startsWith(m[2].slice(0, 3))), ahead = (day - b.getDay() + 7) % 7 || 7;
      // "Next Friday" means the one in next week, not the one coming up in this week.
      return L.addDays(base, m[1] && ahead + b.getDay() < 7 ? ahead + 7 : ahead);
    }
    if (/\bnext week\b/.test(s)) return L.addDays(base, 7);
    m = s.match(/\b(?:on|by|before|due|until)(?: on)?(?: the)? (\d{1,2})(?:st|nd|rd|th)\b/) || s.match(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/);
    if (m && +m[1] >= 1 && +m[1] <= 31) for (let n = 0; n < 12; n++) { const on = real(y, b.getMonth() + n, +m[1]); if (on && on >= base) return on; }
    return null;
  }
  function timeIn(s) {
    let m = s.match(/\b(\d{1,2})(?::([0-5]\d))? ?(am|pm)\b/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return pad(+m[1] % 12 + (m[3] === 'pm' ? 12 : 0)) + ':' + (m[2] || '00');
    m = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (m) return pad(+m[1]) + ':' + m[2];
    return /\b(at|by|before) noon\b/.test(s) ? '12:00' : null;
  }

  const VERBS = 'call|text|message|email|e-mail|reply|respond|answer|pay|send|submit|finish|start|continue|complete|clean|wash|fix|book|reserve|schedule|reschedule|renew|cancel|return|refund|refill|study|review|read|write|draft|edit|print|scan|sign|fill|check|ask|tell|remind|bring|take|make|do|get|pick|drop|pack|unpack|water|feed|walk|cook|prep|prepare|plan|organize|sort|update|upload|download|install|register|apply|enroll|visit|go|meet|attend|charge|change|replace|find|look|throw|cut|fold|iron|sweep|vacuum|mop|move|put|set|deposit|transfer|withdraw|follow|confirm|request|claim|practice|learn|watch|magbayad|bayaran|tawagan|linisin|gawin';
  const TODO = new RegExp(`^(?:please |pls |also |then |and )?(?:i )?(?:(?:really )?(?:need|have|want|got) to |must |should |gotta |gonna |remember to |don'?t forget(?: to)? |kailangan(?: kong)? )?(?:${VERBS})\\b`);
  const MUST = /\b(need to|have to|must|remember to|don'?t forget|gotta|deadline|due|appointment|asap|kailangan)\b/;
  const BUY = /^(?:please |pls |also |i )?(?:(?:need|have|want) to |must |should |gotta |remember to |don'?t forget to )?(?:buy|purchase|restock|order|bili|bumili|bibili)\b|^(?:to buy|shopping|groceries|grocery)\b|^(?:need|we need|out of|running out of|no more) (?!to\b)/;
  const IDEA = /\bideas?\b|^(?:what if|maybe (?:i|we) (?:can|could|should)|it would be (?:cool|nice|fun)|imagine)\b/;
  const ASK = /\b(?:ask|tell|mention|bring up|talk to)\b.*\b(?:psychiatrist|psych|therapist|doctor|doc|dr)\b|\bside effects?\b/;
  const PLACE = '(?:in|on|under|behind|inside|beside|near|at|next to|on top of|sa|nasa)', THING = '(?:keys?|wallet|passport|charger|glasses|remote|phone|ipad|laptop|watch|ids?|cards?|bag|umbrella|airpods|earphones|headphones|documents?|papers?|receipts?|meds|vitamins|notebook|usb|cash)';
  const WHERE = new RegExp(`\\b(?:is|are|'s|nasa)\\b.*\\b${PLACE} |\\bnasa\\b|^(?:i )?(?:left|parked|hid|stored|kept|placed)\\b.*\\b${PLACE} |^i put\\b.*\\b${PLACE} |^(?:the |my |car |house |spare )*${THING}\\b.*\\b${PLACE} `);
  const PAST = /^(?:i |we |she |he |they |just )*(?:met|went|saw|felt|had|was|were|did|got|ate|slept|woke|came|made|took|forgot|bought|said|talked|walked|worked|finished|cleaned|called|paid|submitted|watched|studied|cried)\b/;
  const LEAD = /^(ask|ideas?|to-?dos?|to do|tasks?|buy|shopping|notes?|where)\s*[:\-–]\s*/;
  const KIND = { a: 'ask', i: 'idea', t: 'todo', b: 'buy', s: 'buy', n: 'note', w: 'where' };

  // base is the day it was written, so "tomorrow" keeps meaning the same day later on.
  function read(text, base) {
    const s = String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(), lead = s.match(LEAD), past = !lead && PAST.test(s);
    let due = past ? null : dateIn(s, base), time = past ? null : timeIn(s);
    const urgent = !past && /\b(urgent|asap|p1)\b|!!/.test(s), soon = /\b(today|tonight|tonite|later|mamaya)\b/.test(s) && due === base;
    let kind;
    if (lead) kind = KIND[lead[1][0]];
    else if (past && ASK.test(s)) kind = 'ask';
    else if (past) kind = WHERE.test(s) && /^(?:i )?(?:left|parked|hid|stored|kept|placed|put)/.test(s) ? 'where' : 'note';
    else if (ASK.test(s)) kind = 'ask';
    else if (BUY.test(s)) kind = 'buy';
    else if (IDEA.test(s)) kind = 'idea';
    else if (TODO.test(s) || MUST.test(s) || urgent) kind = 'todo';
    else if (time || (due && !soon)) kind = 'todo';
    else kind = WHERE.test(s) ? 'where' : 'note';
    if (kind !== 'todo' && kind !== 'buy') { due = null; time = null; } else if (time && !due) due = base;
    return { kind, due, time, urgent: urgent && (kind === 'todo' || kind === 'buy') };
  }
  // What a saved note is now: your own choices win over the guess.
  function note(x, base) {
    const r = read(x.n, base), kind = x.g || r.kind, act = kind === 'todo' || kind === 'buy';
    let { due, time } = r;
    if (act && x.g && !due && r.kind !== kind) { const again = read((kind === 'buy' ? 'buy: ' : 'todo: ') + x.n, base); due = again.due; time = again.time; }
    if (x.du !== undefined && x.du !== null) { if (x.du !== due) time = null; due = x.du || null; }
    return { kind, due: act ? due : null, time: act ? time : null, urgent: act && r.urgent, done: (act || kind === 'ask') && !!x.done };
  }
  const order = (a, b) => (b.urgent - a.urgent) || (a.due || '9999').localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99') || b.t - a.t;
  const api = { read, note, order };
  if (typeof module !== 'undefined') module.exports = api; else root.Sorter = api;
})(typeof window !== 'undefined' ? window : globalThis);
