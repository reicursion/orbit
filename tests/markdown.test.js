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
assert.deepEqual(inline.map((part) => part.type), ['strong', 'text', 'delete', 'text', 'highlight', 'text', 'code', 'text', 'link', 'text']);
assert.equal(inline[0].children[1].type, 'emphasis');
assert.equal(inline[8].href, 'https://example.test/a?x=1&y=2');
assert.equal(inline[9].text, ' *literal*');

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
console.log('markdown ok');
