const A = require('assert'), { deckCount } = require('../web/public/decks.js');
const day = (t) => new Date(t).toISOString().slice(0, 10), now = Date.parse('2026-12-28T10:00:00Z'), D = 864e5;
A.deepEqual(deckCount({}, '2026-12-28', day), { n: 0, due: 0, fresh: 0 });
A.deepEqual(deckCount({ cards: { a: { r: 1, due: now }, b: { r: 3, due: now + D }, c: {}, d: { r: 0 }, e: null, f: { r: 2, due: now - 9 * D } } }, '2026-12-28', day), { n: 5, due: 2, fresh: 2 });
