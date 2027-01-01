// "- " or "* " at the start of a line becomes a bullet in every note box. Enter starts the next one, and Enter on an empty one ends the list.
// Checkboxes ("[ ] " after a bullet), numbers and quotes carry on the same way.
// It runs before the box's own handler, so what gets saved already has the bullet. Boxes marked data-plain are left alone.
addEventListener('input', (e) => {
  const box = e.target; if (box.tagName !== 'TEXTAREA' || 'plain' in box.dataset || box.selectionStart !== box.selectionEnd) return;
  const at = box.selectionStart, text = box.value, from = text.lastIndexOf('\n', at - 1) + 1, line = text.slice(from, at), kind = e.inputType || '';
  if (/^insert(Text|CompositionText|ReplacementText)$/.test(kind)) {
    let m = line.match(/^(\s*)[-*]\s$/) || line.match(/^(\s*)• [-*•]\s$/); if (m) return box.setRangeText(m[1] + '• ', from, at, 'end');
    m = line.match(/^(\s*)(?:• )?\[([ xX]?)\]\s$/); if (m) return box.setRangeText(`${m[1]}• [${m[2].trim() ? 'x' : ' '}] `, from, at, 'end');
    m = line.match(/^(\s*)• (\d{1,3}[.)]|>|#{1,6})\s$/); if (m) box.setRangeText(m[1] + m[2] + ' ', from, at, 'end'); // a number, quote or heading typed on a new bullet takes its place
  } else if (kind === 'insertLineBreak' || kind === 'insertParagraph') {
    const before = text.slice(text.lastIndexOf('\n', from - 2) + 1, from - 1), m = from > 0 && !line && before.match(/^(\s*)(?:(•|-|\*) (\[[ xX]?\](?: |$))?|(\d{1,3})([.)]) |(>) ?)(.*)$/); if (!m) return;
    const [, gap, dot, task, num, end, quote, words] = m;
    if (words.trim()) box.setRangeText(gap + (dot ? dot + ' ' + (task ? '[ ] ' : '') : num ? +num + 1 + end + ' ' : quote + ' '), at, at, 'end'); else box.setRangeText('', from - 1 - before.length, at, 'end');
  } else if (kind === 'deleteContentBackward' && /^\s*•( \[[ xX]?\])?$/.test(line)) box.setRangeText('', from, at, 'end');
}, true);
