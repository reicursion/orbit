const MarkdownCore = (() => {
  const INLINE = /\\([\\`*_{}\[\]()#+.!>~=|{}-])|\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|==([\s\S]+?)==|`([^`\n]+)`|\*([^*\n]+)\*|_([^_\n]+)_/g;
  const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/;
  const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
  const LIST = /^([ \t]*)([-+*]|\d+[.)])[ \t]+(.*)$/;
  const QUOTE = /^ {0,3}>[ \t]?(.*)$/;
  const RULE = /^(?:-{3,}|_{3,}|\*{3,})$/;

  function inline(text, depth = 0) {
    const value = String(text ?? ''), out = [], re = new RegExp(INLINE.source, 'g');
    const addText = (part) => {
      const last = out[out.length - 1];
      if (last?.type === 'text') last.text += part;
      else out.push({ type: 'text', text: part });
    };
    let at = 0;
    for (const match of value.matchAll(re)) {
      if (match.index > at) addText(value.slice(at, match.index));
      if (match[1]) addText(match[1]);
      else if (match[2]) out.push({ type: 'link', href: match[3], children: depth < 8 ? inline(match[2], depth + 1) : [{ type: 'text', text: match[2] }] });
      else if (match[4] || match[5]) out.push({ type: 'strong', children: depth < 8 ? inline(match[4] || match[5], depth + 1) : [{ type: 'text', text: match[4] || match[5] }] });
      else if (match[6]) out.push({ type: 'delete', children: depth < 8 ? inline(match[6], depth + 1) : [{ type: 'text', text: match[6] }] });
      else if (match[7]) out.push({ type: 'highlight', children: depth < 8 ? inline(match[7], depth + 1) : [{ type: 'text', text: match[7] }] });
      else if (match[8]) out.push({ type: 'code', text: match[8] });
      else out.push({ type: 'emphasis', children: depth < 8 ? inline(match[9] || match[10], depth + 1) : [{ type: 'text', text: match[9] || match[10] }] });
      at = match.index + match[0].length;
    }
    if (at < value.length) addText(value.slice(at));
    return out;
  }

  function listLine(line) {
    const match = line.replace(/\t/g, '    ').match(LIST);
    if (!match) return null;
    const ordered = /^\d/.test(match[2]), task = match[3].match(/^\[([ xX])\][ \t]+(.*)$/);
    return {
      depth: Math.floor(match[1].length / 2),
      ordered,
      number: ordered ? parseInt(match[2], 10) : null,
      checked: task ? /x/i.test(task[1]) : null,
      text: task ? task[2] : match[3]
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
        out.push({ type: 'quote', text: quote.join(' ') });
        continue;
      }
      const firstItem = listLine(line);
      if (firstItem) {
        const list = { type: 'list', ordered: firstItem.ordered, start: firstItem.number || 1, depth: firstItem.depth, items: [] };
        while (i < lines.length) {
          const item = listLine(lines[i]);
          if (!item || item.depth !== list.depth || item.ordered !== list.ordered) break;
          list.items.push({ text: item.text, checked: item.checked });
          i++;
        }
        out.push(list);
        continue;
      }
      const paragraph = [trimmed]; i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) paragraph.push(lines[i++].trim());
      out.push({ type: 'paragraph', text: paragraph.join(' ') });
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

  const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function inlineHtml(text) {
    return inline(text).map((part) => {
      if (part.type === 'text') return escapeHtml(part.text);
      if (part.type === 'code') return `<code>${escapeHtml(part.text)}</code>`;
      const children = part.children.map((child) => htmlForInlineNode(child)).join('');
      if (part.type === 'link') return `<a href="${escapeHtml(part.href)}" rel="noopener noreferrer">${children}</a>`;
      const tag = { strong: 'strong', emphasis: 'em', delete: 'del', highlight: 'mark' }[part.type];
      return `<${tag}>${children}</${tag}>`;
    }).join('');
  }
  function htmlForInlineNode(part) {
    if (part.type === 'text') return escapeHtml(part.text);
    if (part.type === 'code') return `<code>${escapeHtml(part.text)}</code>`;
    const children = part.children.map(htmlForInlineNode).join('');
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
  return { blocks, inline, previewLines, html };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MarkdownCore;
