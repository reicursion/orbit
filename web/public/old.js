// For an iPhone or iPad that stops at an older iOS. It does nothing where the browser already knows these things.
(function () {
  if (CSS.supports('color', 'light-dark(#fff,#000)')) return;
  if (!AbortSignal.any) AbortSignal.any = (list) => { const c = new AbortController(), stop = (s) => c.abort(s.reason); for (const s of list) { if (s.aborted) { stop(s); break; } s.addEventListener('abort', () => stop(s), { once: true }); } return c.signal; };
  const form = HTMLFormElement.prototype;
  form.requestSubmit ||= function () { const b = document.createElement('button'); b.hidden = true; this.append(b); b.click(); b.remove(); };

  // Colors. light-dark(a, b) becomes the one that fits now, and color-mix(a 20%, b) becomes a, see-through, because b is what lies behind it.
  // For that, every color --x also gets --x-rgb, its three numbers.
  let dark = false;
  const style = document.querySelector('style'), sheet = style.textContent, was = new WeakMap(), NAMED = { white: '#fff', black: '#000' };
  const rgb = (c) => { const h = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(NAMED[c] || c)?.[1]; return h && (h.length === 3 ? [...h].map((x) => x + x) : h.match(/../g)).map((x) => parseInt(x, 16)); };
  const numbers = (c) => rgb(c)?.join() || (/^var\(--/.test(c) ? c.replace(/var\((--[\w-]+)/g, 'var($1-rgb').replace(/#[\da-f]+/gi, (x) => rgb(x)?.join() || x) : '');
  const parts = (s) => { const out = ['']; let deep = 0; for (const x of s) { if (x === ',' && !deep) { out.push(''); continue; } deep += x === '(' ? 1 : x === ')' ? -1 : 0; out[out.length - 1] += x; } return out.map((x) => x.trim()); };
  function mix(one, two) {
    const [, c, much = '50%'] = /^(#[\da-f]+|var\(.*?\)+|\w+)(?:\s+(.+))?$/i.exec(one) || [], a = c && rgb(c), b = rgb(two), n = parseFloat(much) / 100;
    if (a && b && n >= 0) return `rgb(${a.map((x, i) => Math.round(x * n + b[i] * (1 - n)))})`;
    return c && numbers(c) ? `rgba(${numbers(c)},${much})` : one;
  }
  function plain(s) {
    for (;;) {
      const at = s.search(/(light-dark|color-mix)\(/); if (at < 0) return s;
      const from = s.indexOf('(', at) + 1; let to = from; for (let deep = 1; deep; to++) { if (to >= s.length) return s; deep += s[to] === '(' ? 1 : s[to] === ')' ? -1 : 0; }
      const p = parts(s.slice(from, to - 1)); s = s.slice(0, at) + (s[at] === 'l' ? p[dark ? 1 : 0] : mix(plain(p[1]), plain(p[2]))) + s.slice(to);
    }
  }
  const all = (s) => plain(s).replace(/(--[\w-]+):\s*(#[\da-f]+|var\(--[^;}]*\))(?=\s*(?:[;}]|$))/gi, (x, k, v) => numbers(v) ? `${x};${k}-rgb:${numbers(v)}` : x);

  // What the screens set by themselves goes the same way.
  const text = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'cssText'), put = Element.prototype.setAttribute;
  Object.defineProperty(CSSStyleDeclaration.prototype, 'cssText', { ...text, set(v) { const s = String(v ?? ''); if (/--|light-dark|color-mix/.test(s)) { was.set(this, s); text.set.call(this, all(s)); } else { was.delete(this); text.set.call(this, s); } } });
  Element.prototype.setAttribute = function (k, v) { return put.call(this, k, typeof v === 'string' && /light-dark\(|color-mix\(/.test(v) ? plain(v) : v); };

  window.Old = { paint(now) {
    dark = now; style.textContent = all(sheet);
    for (const el of document.querySelectorAll('[style]')) { const s = was.get(el.style); if (s) el.style.cssText = s; }
  } };
  const t = document.documentElement.dataset.theme; Old.paint(t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
})();
