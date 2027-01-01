const MarkdownCore = (() => {
  // Marks around words, longest first. Each only counts where someone would mean it: not inside a word, in a sum, or next to a space.
  const MARKS = [['***', 'both'], ['**', 'strong'], ['__', 'strong'], ['~~', 'delete'], ['==', 'highlight'], ['*', 'emphasis'], ['_', 'emphasis']];
  const WORD = /[\p{L}\p{N}]/u, LINK = /^\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/, URL = /^https?:\/\/[^\s<>"')\]]*[^\s<>"')\].,;:!?*_~=]/;
  const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/;
  const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
  const LIST = /^([ \t]*)([-+*•‣]|\d{1,9}[.)])[ \t]+(.*)$/; // the box turns "- " into a real bullet, so that counts too
  const QUOTE = /^ {0,3}>[ \t]?(.*)$/;
  const RULE = /^(?:-{3,}|_{3,}|\*{3,})$/;

  // Every part knows the marks around it (open and close), so the line you're writing can show them in the same place.
  function inline(text, depth = 0) {
    const value = String(text ?? ''), out = [], nest = (part) => depth < 8 ? inline(part, depth + 1) : [{ type: 'text', text: part }];
    const say = (part) => { const last = out[out.length - 1]; if (last?.type === 'text') last.text += part; else out.push({ type: 'text', text: part }); };
    const wrapped = (i) => {
      const before = value[i - 1] || ' ';
      for (const [mark, type] of MARKS) {
        if (!value.startsWith(mark, i)) continue;
        const first = value[i + mark.length], tight = mark === '*' || mark[0] === '_';
        if (!first || /\s/.test(first) || first === mark[0] || (tight && WORD.test(before))) continue;
        for (let end = value.indexOf(mark, i + mark.length + 1); end > 0; end = value.indexOf(mark, end + 1)) {
          const inner = value.slice(i + mark.length, end), next = value[end + mark.length] || ' ';
          if (inner.includes('\n\n')) break;
          if (/\s$/.test(inner) || (tight && WORD.test(next)) || (mark.length === 1 && (next === mark || inner.endsWith(mark)))) continue;
          if (mark === '**' && next === '*') continue;
          return { mark, type, inner, end: end + mark.length };
        }
      }
      return null;
    };
    for (let i = 0; i < value.length;) {
      const ch = value[i];
      if (ch === '\\' && /[\\`*_{}[\]()#+.!>~=|-]/.test(value[i + 1] || '')) { out.push({ type: 'escape', text: value[i + 1] }); i += 2; continue; }
      if (ch === '`') { const end = value.indexOf('`', i + 1); if (end > i + 1 && !value.slice(i, end).includes('\n')) { out.push({ type: 'code', text: value.slice(i + 1, end), open: '`', close: '`' }); i = end + 1; continue; } }
      if (ch === '[') { const m = value.slice(i).match(LINK); if (m) { out.push({ type: 'link', href: m[2], children: nest(m[1]), open: '[', close: `](${m[2]})` }); i += m[0].length; continue; } }
      if (ch === 'h' && !WORD.test(value[i - 1] || ' ')) { const m = value.slice(i).match(URL); if (m) { out.push({ type: 'link', href: m[0], children: [{ type: 'text', text: m[0] }], open: '', close: '' }); i += m[0].length; continue; } }
      const hit = '*_~='.includes(ch) && wrapped(i);
      if (hit) {
        if (hit.type === 'both') out.push({ type: 'strong', open: '**', close: '**', children: [{ type: 'emphasis', open: '*', close: '*', children: nest(hit.inner) }] });
        else out.push({ type: hit.type, open: hit.mark, close: hit.mark, children: nest(hit.inner) });
        i = hit.end; continue;
      }
      say(ch); i++;
    }
    return out;
  }

  function listLine(line) {
    const match = line.replace(/\t/g, '    ').match(LIST);
    if (!match) return null;
    const ordered = /^\d/.test(match[2]), task = match[3].match(/^\[([ xX]?)\](?:[ \t]+(.*))?$/);
    return {
      depth: Math.floor(match[1].length / 2),
      ordered,
      number: ordered ? parseInt(match[2], 10) : null,
      checked: task ? /x/i.test(task[1]) : null,
      text: task ? task[2] || '' : match[3]
    };
  }

  function headingLine(line) {
    const match = line.match(HEADING);
    return match && { level: match[1].length, text: match[2].replace(/[ \t]+#+[ \t]*$/, '') };
  }

  function isBlockStart(line) {
    return !!(FENCE.test(line) || headingLine(line) || QUOTE.test(line) || RULE.test(line.trim()) || listLine(line));
  }

  function closeFence(line, marker) {
    const match = line.trim().match(/^(`+|~+)\s*$/);
    return !!match && match[1][0] === marker[0] && match[1].length >= marker.length;
  }

  function blocks(text) {
    const lines = String(text ?? '').replace(/\r/g, '').split('\n'), out = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i], trimmed = line.trim();
      if (!trimmed) { i++; continue; }
      const fence = line.match(FENCE);
      if (fence) {
        const code = []; i++;
        while (i < lines.length && !closeFence(lines[i], fence[1])) code.push(lines[i++]);
        if (i < lines.length) i++;
        out.push({ type: 'codeBlock', language: fence[2], text: code.join('\n') });
        continue;
      }
      const heading = headingLine(line);
      if (heading) { out.push({ type: 'heading', ...heading }); i++; continue; }
      if (RULE.test(trimmed)) { out.push({ type: 'rule' }); i++; continue; }
      if (QUOTE.test(line)) {
        const quote = [];
        while (i < lines.length) {
          const part = lines[i].match(QUOTE);
          if (!part) break;
          quote.push(part[1].trim()); i++;
        }
        out.push({ type: 'quote', text: quote.join('\n') });
        continue;
      }
      const firstItem = listLine(line);
      if (firstItem) {
        const list = { type: 'list', ordered: firstItem.ordered, start: firstItem.number || 1, depth: firstItem.depth, items: [] };
        while (i < lines.length) {
          const item = listLine(lines[i]);
          if (!item || item.depth !== list.depth || item.ordered !== list.ordered) break;
          list.items.push({ text: item.text, checked: item.checked, line: i });
          i++;
        }
        out.push(list);
        continue;
      }
      const paragraph = [trimmed]; i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) paragraph.push(lines[i++].trim());
      out.push({ type: 'paragraph', text: paragraph.join('\n') });
    }
    return out;
  }

  function previewLines(text) {
    let fence = null;
    return String(text ?? '').replace(/\r/g, '').split('\n').map((line) => {
      if (fence) {
        if (closeFence(line, fence)) { fence = null; return { type: 'fence' }; }
        return { type: 'codeLine', text: line };
      }
      const opening = line.match(FENCE);
      if (opening) { fence = opening[1]; return { type: 'fence' }; }
      if (!line.trim()) return { type: 'blank' };
      const heading = headingLine(line);
      if (heading) return { type: 'heading', ...heading };
      if (RULE.test(line.trim())) return { type: 'rule' };
      const quote = line.match(QUOTE);
      if (quote) return { type: 'quote', text: quote[1] };
      const item = listLine(line);
      if (item) return { type: 'listItem', ...item };
      return { type: 'paragraph', text: line };
    });
  }

  // The marks at the start of a line, kept as typed, and the rest of it.
  function lineParts(line, type) {
    const re = { heading: /^ {0,3}#{1,6}[ \t]+/, quote: /^ {0,3}>[ \t]?/, listItem: /^[ \t]*(?:[-+*•‣]|\d{1,9}[.)])[ \t]+(?:\[[ xX]?\](?=[ \t]|$)[ \t]*)?/ }[type], head = re ? (line.match(re) || [''])[0] : '';
    return [head, line.slice(head.length)];
  }
  // Ticks or clears the checkbox on one line of a note.
  const tick = (text, at) => String(text ?? '').split('\n').map((l, i) => i === at ? l.replace(/^(\s*(?:[-+*•‣]|\d{1,9}[.)])[ \t]+)\[([ xX]?)\]/, (m, head, on) => `${head}[${/x/i.test(on) ? ' ' : 'x'}]`) : l).join('\n');

  const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function inlineHtml(text) { return inline(text).map(nodeHtml).join(''); }
  function nodeHtml(part) {
    if (part.type === 'text' || part.type === 'escape') return escapeHtml(part.text).replace(/\n/g, '<br>');
    if (part.type === 'code') return `<code>${escapeHtml(part.text)}</code>`;
    const children = part.children.map(nodeHtml).join('');
    if (part.type === 'link') return `<a href="${escapeHtml(part.href)}" rel="noopener noreferrer">${children}</a>`;
    const tag = { strong: 'strong', emphasis: 'em', delete: 'del', highlight: 'mark' }[part.type];
    return `<${tag}>${children}</${tag}>`;
  }
  function html(text) {
    return blocks(text).map((block) => {
      if (block.type === 'heading') return `<h${block.level}>${inlineHtml(block.text)}</h${block.level}>`;
      if (block.type === 'rule') return '<hr>';
      if (block.type === 'quote') return `<blockquote><p>${inlineHtml(block.text)}</p></blockquote>`;
      if (block.type === 'codeBlock') return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
      if (block.type === 'list') {
        const tag = block.ordered ? 'ol' : 'ul', start = block.ordered && block.start !== 1 ? ` start="${block.start}"` : '';
        return `<${tag}${start}>${block.items.map((item) => `<li>${item.checked === null ? '' : `<span class="md-task-check">${item.checked ? '✓' : '□'}</span>`}${inlineHtml(item.text)}</li>`).join('')}</${tag}>`;
      }
      return `<p>${inlineHtml(block.text)}</p>`;
    }).join('');
  }
  return { blocks, inline, previewLines, lineParts, tick, html };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MarkdownCore;
