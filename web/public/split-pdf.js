// The split purchases as a real PDF, to share with your wife. It is written to her: "your part" is hers.
// Everything about how a PDF is put together stays in makePdf; splitPages only says what goes where.
const SplitPdf = (() => {
  const W = 595, H = 842, EDGE = 48, TEXT = [0.216, 0.208, 0.184], DIM = [0.44, 0.43, 0.41];

  // Which picture in the font belongs to each character.
  function glyphs(buf) {
    const v = new DataView(buf), n = v.getUint16(4), map = new Map(); let at = 0;
    for (let i = 0; i < n; i++) if (v.getUint32(12 + i * 16) === 0x636d6170) at = v.getUint32(20 + i * 16); // 'cmap'
    for (let i = 0; i < v.getUint16(at + 2); i++) {
      const t = at + v.getUint32(at + 8 + i * 8); if (v.getUint16(t) !== 4) continue;
      const seg = v.getUint16(t + 6) / 2, end = t + 14, start = end + seg * 2 + 2, delta = start + seg * 2, off = delta + seg * 2;
      for (let s = 0; s < seg; s++) for (let c = v.getUint16(start + s * 2); c <= v.getUint16(end + s * 2) && c < 0xffff; c++) {
        const o = v.getUint16(off + s * 2), g = o ? v.getUint16(off + s * 2 + o + (c - v.getUint16(start + s * 2)) * 2) : c;
        if (g || !o) map.set(c, (g + v.getInt16(delta + s * 2)) & 0xffff);
      }
      break;
    }
    return map;
  }
  // Letters the font doesn't have lose their accent, or are left out, like emoji.
  const clean = (map, s) => [...String(s)].map((c) => map.has(c.codePointAt(0)) ? c : [...c.normalize('NFKD')].filter((d) => map.has(d.codePointAt(0))).join('')).join('').replace(/\s+/g, ' ').trim();
  // Every letter in this font is equally wide: 0.6 of its size.
  const wide = (s, size) => s.length * size * 0.6;
  function wrap(s, size, room) {
    const max = Math.max(4, Math.floor(room / (size * 0.6))), out = []; let line = '';
    s.split(' ').forEach((w) => { while (w.length > max) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, max)); w = w.slice(max); } if (!line) line = w; else if ((line + ' ' + w).length <= max) line += ' ' + w; else { out.push(line); line = w; } });
    if (line || !out.length) out.push(line); return out;
  }

  // blocks: lists of rows that stay together on a page. A row is { t, r, size, bold, dim, in, gap } or { rule }.
  function pages(blocks, map) {
    const out = [[]]; let y = H - EDGE;
    const measure = (row) => { if (row.rule) return { h: 17 }; const size = row.size || 10, r = row.r ? clean(map, row.r) : '', x = EDGE + (row.in || 0), lines = wrap(clean(map, row.t), size, W - EDGE - x - (r ? wide(r, size) + 14 : 0)); return { size, r, x, lines, h: (row.gap || 0) + lines.length * size * 1.5 }; };
    const draw = (row, m) => {
      const page = out[out.length - 1]; if (row.rule) { page.push({ rule: y - 7 }); y -= m.h; return; }
      y -= row.gap || 0;
      m.lines.forEach((s, i) => { y -= m.size * 1.5; const at = y + m.size * 0.45; page.push({ s, x: m.x, y: at, size: m.size, bold: row.bold, dim: row.dim }); if (m.r && !i) page.push({ s: m.r, x: W - EDGE - wide(m.r, m.size), y: at, size: m.size, bold: row.bold, dim: row.dim }); });
    };
    blocks.forEach((rows) => {
      const all = rows.map(measure), h = all.reduce((a, m) => a + m.h, 0), room = H - EDGE * 2 - 20;
      if (y - h < EDGE + 20 && h <= room && out[out.length - 1].length) { out.push([]); y = H - EDGE; }
      rows.forEach((row, i) => { if (y - all[i].h < EDGE + 20) { out.push([]); y = H - EDGE; } draw(row, all[i]); });
    });
    out.forEach((p, i) => { const s = `Page ${i + 1} of ${out.length}`; p.push({ s, x: W - EDGE - wide(s, 8), y: 30, size: 8, dim: true }); });
    return out;
  }

  function makePdf(blocks, fonts, title) {
    const map = glyphs(fonts.regular), list = pages(blocks, map), text = new TextEncoder(), parts = [], at = []; let size = 0;
    const put = (x) => { const b = typeof x === 'string' ? text.encode(x) : new Uint8Array(x); parts.push(b); size += b.length; };
    const obj = (n, body, stream) => { at[n] = size; put(`${n} 0 obj\n`); if (stream === undefined) put(body); else { const b = typeof stream === 'string' ? text.encode(stream) : new Uint8Array(stream); put(`<<${body}/Length ${b.length}>>\nstream\n`); put(b); put('\nendstream'); } put('\nendobj\n'); };
    const hex = (n) => n.toString(16).padStart(4, '0'), code = (s) => [...s].map((c) => hex(map.get(c.codePointAt(0)))).join(''), num = (n) => String(Math.round(n * 100) / 100);
    const used = [...new Set(list.flat().flatMap((o) => o.s ? [...o.s] : []))].map((c) => [map.get(c.codePointAt(0)), c.codePointAt(0)]).sort((a, b) => a[0] - b[0]);
    put('%PDF-1.5\n%'); put(new Uint8Array([226, 227, 207, 211, 10]));
    const first = 13, kids = list.map((_, i) => first + i * 2);
    obj(1, '<</Type/Catalog/Pages 2 0 R/Lang(en)>>'); obj(2, `<</Type/Pages/Count ${list.length}/Kids[${kids.map((k) => k + ' 0 R').join(' ')}]>>`);
    const groups = []; for (let i = 0; i < used.length; i += 100) groups.push(used.slice(i, i + 100));
    obj(3, '', `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def\n/CMapName/Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000><ffff>\nendcodespacerange\n${groups.map((g) => `${g.length} beginbfchar\n${g.map(([a, b]) => `<${hex(a)}><${hex(b)}>`).join('\n')}\nendbfchar\n`).join('')}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`);
    [['regular', 'Regular', 4], ['bold', 'Bold', 8]].forEach(([k, style, n]) => {
      const name = '/JetBrainsMono-' + style;
      obj(n, `<</Type/Font/Subtype/Type0/BaseFont${name}/Encoding/Identity-H/DescendantFonts[${n + 1} 0 R]/ToUnicode 3 0 R>>`);
      obj(n + 1, `<</Type/Font/Subtype/CIDFontType2/BaseFont${name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 600/CIDToGIDMap/Identity/FontDescriptor ${n + 2} 0 R>>`);
      obj(n + 2, `<</Type/FontDescriptor/FontName${name}/Flags 5/FontBBox[-20 -300 620 1020]/ItalicAngle 0/Ascent 1020/Descent -300/CapHeight 730/StemV ${k === 'bold' ? 140 : 80}/FontFile2 ${n + 3} 0 R>>`);
      obj(n + 3, `/Length1 ${fonts[k].byteLength}`, fonts[k]);
    });
    obj(12, `<</Title(${title.replace(/[^\w ,.-]/g, '')})/Creator(Orbit)>>`);
    list.forEach((p, i) => {
      const n = first + i * 2;
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 4 0 R/F2 8 0 R>>>>/Contents ${n + 1} 0 R>>`);
      obj(n + 1, '', p.map((o) => o.rule ? `0.89 0.886 0.871 RG 0.8 w ${EDGE} ${num(o.rule)} m ${W - EDGE} ${num(o.rule)} l S` : `BT /F${o.bold ? 2 : 1} ${o.size} Tf ${(o.dim ? DIM : TEXT).join(' ')} rg ${num(o.x)} ${num(o.y)} Td <${code(o.s)}> Tj ET`).join('\n'));
    });
    const end = size, count = first + list.length * 2;
    put(`xref\n0 ${count}\n0000000000 65535 f \n${[...Array(count - 1)].map((_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${count}/Root 1 0 R/Info 12 0 R>>\nstartxref\n${end}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  // list: the purchases, newest first. all: what is still owed over every purchase, not only these.
  function blocks({ list, name, made, all, today }) {
    const waiting = list.filter((x) => x.split.how === 'later'), owed = L.sum(list.filter((x) => !x.back && x.split.how !== 'later').map((x) => ({ a: x.split.their }))), money = L.peso, day = (d) => L.say(d, { weekday: 'short', month: 'short', day: 'numeric', ...(d.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) });
    const top = [{ t: 'Split purchases', size: 18, bold: true }, { t: `${name}. Made ${made}.`, dim: true }, { t: 'Still to pay back', r: money(owed), size: 13, bold: true, gap: 14 }];
    if (all !== owed) top.push({ t: 'With purchases from other dates', r: money(all), dim: true });
    if (waiting.length) top.push({ t: `${waiting.length === 1 ? '1 purchase is' : waiting.length + ' purchases are'} not split yet, so ${waiting.length === 1 ? "it isn't" : "they aren't"} in that amount.`, dim: true });
    top.push({ rule: true });
    return [top, ...list.map((x) => {
      const s = x.split, rows = [{ t: x.n || 'Purchase', r: money(x.a), size: 11, bold: true }, { t: day(x.d), dim: true }];
      if (s.how === 'later') return [...rows, { t: 'Not split yet', gap: 4 }, { rule: true }];
      if (s.how === 'half') rows.push({ t: 'Split in half', gap: 4 });
      [['them', 'Yours'], ['me', 'Mine'], ['both', 'Shared']].forEach(([w, t]) => { const l = (s.items || []).filter((i) => i.w === w); if (!l.length) return; rows.push({ t, dim: true, gap: 4 }); l.forEach((i) => rows.push({ t: i.n || 'Item', r: L.has(i.a) ? money(i.a) : '', in: 14 })); });
      if (s.disc) rows.push({ t: 'Discount, half each', r: '-' + money(s.disc), gap: 4 });
      if (s.fee) rows.push({ t: 'Delivery or fees, half each', r: money(s.fee), gap: s.disc ? 0 : 4 });
      return [...rows, { t: 'My part', r: money(L.cents(x.a - s.their)), gap: 4 }, { t: 'Your part', r: money(s.their), bold: true }, { t: x.back ? `Paid back ${day(L.calDay(x.back))}` : s.their > 0 ? 'Not paid back yet' : 'Nothing to pay back', dim: true }, { rule: true }];
    })];
  }
  return { makePdf, blocks, glyphs, clean };
})();
if (typeof module !== 'undefined') module.exports = SplitPdf;

const SPLITS = { 'Not paid back': () => null, 'This month': () => L.month(today(), 0), 'Last month': () => L.month(today(), -1) };
let pdfReady = null;
// The two weights of the font, kept on the device with the rest of the app.
const pdfFonts = () => pdfReady ||= Promise.all(['regular', 'bold'].map((k) => fetch(`/lib/split-${k}.ttf`).then((r) => { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); }))).then(([regular, bold]) => ({ regular, bold }), (e) => { pdfReady = null; throw e; });
async function exportSplits() {
  if (!Store.whole('spends')) { Store.need('spends'); return set({ msg: 'Your older purchases are still loading. Try again in a moment.' }); }
  const range = SPLITS[S.splitof](), every = rows('spends').filter((x) => x.split), list = every.filter((x) => range ? L.inside(x.d, range) : !x.back && (x.split.how === 'later' || x.split.their > 0)).sort((a, b) => a.d === b.d ? b.t - a.t : a.d < b.d ? 1 : -1);
  if (!list.length) return set({ msg: range ? 'No split purchases in that month.' : 'Everything is paid back, so there is nothing to list.' });
  try {
    const name = range ? L.say(range.from, { month: 'long', year: 'numeric' }) : 'Not paid back yet', made = L.say(L.calDay(Date.now()), { month: 'long', day: 'numeric', year: 'numeric' });
    await saveFile(`split-purchases-${range ? range.from.slice(0, 7) : today()}.pdf`, SplitPdf.makePdf(SplitPdf.blocks({ list, name, made, all: L.sum(owedList().map((x) => ({ a: x.split.their }))), today: today() }), await pdfFonts(), 'Split purchases, ' + name));
  } catch { set({ msg: "Couldn't make the PDF. Check your internet and try again." }); }
}
