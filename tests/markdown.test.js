const assert = require('node:assert/strict');
const Markdown = require('../web/public/markdown.js');

const blocks = Markdown.blocks('# Main title\n## Smaller title ##\n\n- [x] Done\n- [ ] Next\n\n4. First\n5. Second\n\n> A quote\n\n```js\nconst value = "<tag>";\n```\n\n---');
assert.deepEqual(blocks.map((block) => block.type), ['heading', 'heading', 'list', 'list', 'quote', 'codeBlock', 'rule']);
assert.equal(blocks[0].level, 1);
assert.equal(blocks[1].text, 'Smaller title');
assert.deepEqual(blocks[2].items.map((item) => item.checked), [true, false]);
assert.equal(blocks[3].start, 4);
assert.equal(blocks[4].text, 'A quote');
assert.equal(blocks[5].text, 'const value = "<tag>";');

const inline = Markdown.inline('**bold _inside_** ~~removed~~ ==marked== `code` [site](https://example.test/a?x=1&y=2) \\*literal\\*');
assert.deepEqual(inline.map((part) => part.type), ['strong', 'text', 'delete', 'text', 'highlight', 'text', 'code', 'text', 'link', 'text', 'escape', 'text', 'escape']);
assert.equal(inline[0].children[1].type, 'emphasis');
assert.equal(inline[8].href, 'https://example.test/a?x=1&y=2');
assert.equal(Markdown.html('\\*literal\\*'), '<p>*literal*</p>');

const preview = Markdown.previewLines('# Heading\n- [ ] Task\n> Quote\n```js\nconst value = 1;\n```');
assert.deepEqual(preview.map((line) => line.type), ['heading', 'listItem', 'quote', 'fence', 'codeLine', 'fence']);
assert.equal(preview[0].level, 1);
assert.equal(preview[1].checked, false);

const safeHtml = Markdown.html('# Safe\n\n<script>alert(1)</script>\n\n[good](https://example.test) [bad](javascript:alert(1))');
assert.match(safeHtml, /<h1>Safe<\/h1>/);
assert.match(Markdown.html('*italic*'), /<em>italic<\/em>/);
assert.match(safeHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
assert.doesNotMatch(safeHtml, /href="javascript:/i);
assert.match(safeHtml, /href="https:\/\/example\.test/);

// What the box itself types: a real bullet, also in front of a checkbox
const typed = Markdown.blocks('• first\n• [ ] pack\n• [x] book\n  • deeper');
assert.deepEqual(typed.map((b) => [b.type, b.depth, b.items.map((i) => [i.text, i.checked, i.line])]), [['list', 0, [['first', null, 0], ['pack', false, 1], ['book', true, 2]]], ['list', 1, [['deeper', null, 3]]]]);
assert.equal(Markdown.tick('a\n• [ ] b\n- [x] c', 1), 'a\n• [x] b\n- [x] c'); assert.equal(Markdown.tick('a\n• [ ] b\n- [x] c', 2), 'a\n• [ ] b\n- [ ] c'); assert.equal(Markdown.tick('a', 0), 'a');
// Words with signs in them stay as they are
for (const plain of ['snake_case_name', '2*3*4', '5 * 3 * 2', 'a == b == c', '**', '****', '* *', '~~ ~~', 'f**k this', '__init__x']) assert.deepEqual(Markdown.inline(plain).map((p) => p.type).filter((t) => t !== 'text'), plain === 'f**k this' ? [] : [], plain);
const kinds = (t) => Markdown.inline(t).filter((p) => p.type !== 'text').map((p) => p.type);
assert.deepEqual(kinds('(*yes*), _so_ and **bold**!'), ['emphasis', 'emphasis', 'strong']); assert.deepEqual(kinds('un**believ**able'), ['strong']);
assert.equal(Markdown.html('***both***'), '<p><strong><em>both</em></strong></p>'); assert.equal(Markdown.html('**a *b***'), '<p><strong>a <em>b</em></strong></p>');
assert.equal(Markdown.html('one\ntwo'), '<p>one<br>two</p>'); assert.match(Markdown.html('see https://example.test/a_b_c.'), /<a href="https:\/\/example\.test\/a_b_c"[^>]*>https:\/\/example\.test\/a_b_c<\/a>\./);
// The line you're on keeps every letter: its signs and its words put together are what you typed
const back = (ps) => ps.map((p) => p.type === 'text' ? p.text : p.type === 'escape' ? '\\' + p.text : p.type === 'code' ? p.open + p.text + p.close : p.open + back(p.children) + p.close).join('');
for (const l of ['# A **b** c', '• [ ] x ~~y~~', '  3. ***z*** `q*`', '> [s](https://e.test) \\*n\\*', 'https://e.test/x **un *even**', '• [x]', '•  [ ]  two']) { const t = Markdown.previewLines(l)[0], [h, r] = Markdown.lineParts(l, t.type); assert.equal(h + back(Markdown.inline(r)), l); }
console.log('markdown ok');
