// Dragging with a mouse, a finger or a pen, for What if and the Tasks board. On a touch screen, hold first, then drag.
const DG = { x: null, k: null, over: null, why: '', wait: null, from: null, at: null, last: 0, jump: 0 };
const dgClear = () => { clearTimeout(DG.wait); clearInterval(DG.edge); const on = !!DG.x; Object.assign(DG, { x: null, over: null, why: '', wait: null, from: null }); if (on) { DG.last = Date.now(); draw(); } };
function dgLift() { clearTimeout(DG.wait); DG.x = DG.from.x; DG.why = ''; navigator.vibrate?.(10); DG.edge = setInterval(dgEdge, 30); draw(); requestAnimationFrame(dgGhost); }
function dgGhost() { // the page can be zoomed, so one step is measured instead of assumed
  const g = document.getElementById('ghost'); if (!g || !DG.at) return; g.style.left = '0px'; const a = g.getBoundingClientRect().left; g.style.left = '100px'; const by = (g.getBoundingClientRect().left - a) / 100 || 1;
  g.style.left = Math.max(8, DG.at[0] / by - 60) + 'px'; g.style.top = Math.max(8, DG.at[1] / by - 74) + 'px';
}
function dgEdge() { // near the edge of the screen, the page moves on by itself
  if (DG.x && DG.k.scroll && DG.at) { const el = document.querySelector(DG.k.scroll), r = el?.getBoundingClientRect(), [x, y] = DG.at; if (r && x > r.left && x < r.right) { if (y > r.bottom - 44 && y < r.bottom + 20) el.scrollTop += 7; else if (y < r.top + 90 && y > r.top - 10) el.scrollTop -= 7; else return; dgOver(); } return; }
  const wide = document.querySelector(DG.k?.wide), main = document.getElementById('main'); if (!DG.x || !wide || !DG.at || (DG.k.still && innerWidth < 900)) return; const [x, y] = DG.at, a = wide.getBoundingClientRect(), m = main.getBoundingClientRect();
  if (y < m.top + 60) main.scrollTop -= 9; else if (y > m.bottom - 50) main.scrollTop += 9;
  const side = x < a.left + 34 ? -1 : x > a.right - 34 ? 1 : 0; if (!side) { DG.jump = 0; return; }
  if (!DG.jump) DG.jump = Date.now() - 350; else if (Date.now() - DG.jump > 700) { DG.jump = Date.now(); wide.scrollBy({ left: side * (wide.firstElementChild?.getBoundingClientRect().width || 300), behavior: 'smooth' }); }
}
function dgOver() {
  const to = (DG.k.find ? DG.k.find(...DG.at, DG.x) : document.elementFromPoint(...DG.at)?.closest(DG.k.over)?.dataset[DG.k.at]) || null; if (to === DG.over) return;
  DG.over = to; DG.why = to && to !== DG.k.home(DG.x) && DG.k.why ? DG.k.why(DG.x, to) : ''; draw();
}
// k says where things can land: over and at (which elements, and the data name that holds their id), home (where it is now), why (a reason it can't go there), drop.
function dgDown(e, x, k) {
  if (e.button || DG.x) return; DG.k = k; const touch = e.pointerType !== 'mouse'; DG.from = { x, at: [e.clientX, e.clientY], touch }; DG.at = [e.clientX, e.clientY];
  clearTimeout(DG.wait); if (k.now) dgLift(); else if (touch) DG.wait = setTimeout(dgLift, 350);
}
function dgMove(e) {
  if (!DG.from) return; const [x, y] = DG.from.at, far = Math.hypot(e.clientX - x, e.clientY - y);
  if (!DG.x) { if (far < 7) return; if (DG.from.touch) return dgClear(); DG.at = [e.clientX, e.clientY]; dgLift(); } // a finger that moves first is scrolling
  DG.at = [e.clientX, e.clientY]; dgGhost(); dgOver();
}
function dgUp() { const { x, over, k } = DG; dgClear(); if (x && over && over !== k.home(x)) k.drop(x, over); }
if (typeof window !== 'undefined') {
  addEventListener('pointermove', dgMove); addEventListener('pointerup', dgUp); addEventListener('pointercancel', dgClear);
  addEventListener('touchmove', (e) => { if (DG.x) e.preventDefault(); }, { passive: false }); // keeps the page still while a course is held
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && DG.x) dgClear(); });
}
const justDragged = () => Date.now() - DG.last < 300; // so letting go doesn't also count as a tap
