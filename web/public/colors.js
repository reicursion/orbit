// The colors you can turn on and off, one switch for each part. The same on every device.
const HUES = {
  cat: { name: 'Category colors', say: 'Purchases and what your money went to', of: { Food: 'orange', Transport: 'blue', School: 'green', Health: 'red', Fun: 'purple', Bills: 'slate', Shopping: 'pink', Gifts: 'teal', Other: 'gray' } },
  work: { name: 'Workouts', say: 'Weights, cardio, dance and yoga', of: { lift: 'blue', cardio: 'orange', dance: 'purple', yoga: 'green', Weights: 'blue', Cardio: 'orange', Dance: 'purple', Yoga: 'green' } },
  meds: { name: 'Meds', say: 'Daily meds, vitamins and ADHD meds icons', of: { meds: 'blue', vit: 'green', adhd: 'orange' } },
  board: { name: 'Tasks board', say: 'Columns and priority. Colors you picked yourself stay', of: { High: 'red', Medium: 'orange' } },
  bucket: { name: 'Bucket', say: 'One for each group', of: { todo: 'blue', buy: 'green', where: 'teal', idea: 'orange', ask: 'purple', note: 'pink' } },
  life: { name: 'Life events', say: 'One for each kind, and its line on the charts', of: { party: 'pink', people: 'orange', trip: 'teal', show: 'purple', exam: 'red', school: 'blue', work: 'slate', sick: 'green', med: 'steel', hard: 'gray', big: 'brown', other: 'gray' } },
  tabs: { name: 'Tab icons', say: 'The icons in the menu', of: { today: 'orange', study: 'blue', calendar: 'red', money: 'green', health: 'pink', back: 'purple', caught: 'teal', me: 'brown' } },
};
const colorsOff = () => Store.data.prefs.get('colors')?.off || [], hueOn = (part) => !colorsOff().includes(part);
// The class that gives something its color, or nothing while that part is off.
const hue = (part, k) => part && hueOn(part) && HUES[part].of[k] ? ' hue h-' + HUES[part].of[k] : '';
// A column you haven't colored gets one from what its status means.
const columnColor = (st, first) => !hueOn('board') ? null : /submitted|done|closed|complete/i.test(st) ? 'green' : /ready|review|finali/i.test(st) ? 'purple' : /progress|doing/i.test(st) ? 'blue' : first || /not started|to.?do/i.test(st) ? 'gray' : null;
const priName = (n) => Object.keys(PRI).find((k) => PRI[k] === n);
function ColorSwitch({ parts }) {
  const flip = (part) => { const off = colorsOff(); Store.put('prefs', 'colors', { off: off.includes(part) ? off.filter((x) => x !== part) : [...off, part], t: Date.now() }); };
  return html`<div><b>Colors</b>${parts.map((k) => html`<label class="check1" key=${k}><input type="checkbox" role="switch" data-part=${k} checked=${hueOn(k)} onChange=${() => flip(k)}/><span>${HUES[k].name}<small>${HUES[k].say}</small></span></label>`)}</div>`;
}
const ColorSetting = () => html`<div id="colors"><${ColorSwitch} parts=${Object.keys(HUES)}/></div>`;
