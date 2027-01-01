// A copy of everything, once a day, in the backup folder of your own Google Drive. The Google script writes it.
const BK = { busy: '', list: null, pick: null, say: '', bad: '', tried: 0 };
const bkSet = (p) => { Object.assign(BK, p); draw(); };
const canBackup = () => Link.on() && Link.view().v >= 8;
// The script's address and your secret key never go into a copy.
const noKeys = (data) => ({ ...data, prefs: data.prefs.filter((p) => !['backup', 'timer', 'study'].includes(p.id)).map((p) => { if (p.id !== 'link') return p; const { url, key, draft, ...rest } = p; return rest; }) });
const whyNot = (x) => /permission|authoriz|authoris/i.test(String(x)) ? "Google hasn't allowed your script to use Drive yet. In the script, choose allow at the top and press Run, then deploy it again." : TROUBLE[x] || (x === 'off' ? 'Connect your Google script first.' : `That didn't work: ${x}`);
// name: a day's copy, or the one made before a restore.
async function sendBackup(name) {
  const all = await Store.all(), out = await Link.ask({ go: 'save', name, data: JSON.stringify({ orbit: 1, saved: new Date().toISOString(), ...noKeys(all) }) }, 180000);
  Store.put('prefs', 'backup', { d: L.calDay(Date.now()), at: out.at, t: Date.now() }); return all;
}
const dailyName = () => `orbit-${L.calDay(Date.now())}.json`;
async function backupNow() {
  if (BK.busy) return; bkSet({ busy: 'save', say: '', bad: '' });
  try { await sendBackup(dailyName()); bkSet({ say: 'Backed up to your Google Drive.', list: null }); } catch (x) { bkSet({ bad: whyNot(x) }); } finally { bkSet({ busy: '' }); }
}
// Runs after each draw. One device does it for the day; the others see that it's done.
let bkWait = null;
function autoBackup() {
  if (bkWait || BK.busy || Store.state !== 'ready' || !canBackup() || !navigator.onLine || document.hidden || Store.data.prefs.get('backup')?.d === L.calDay(Date.now()) || Date.now() - BK.tried < 36e5) return;
  bkWait = setTimeout(async () => {
    BK.tried = Date.now(); BK.busy = 'auto';
    try { await Store.fresh('prefs', 'backup'); if (Store.data.prefs.get('backup')?.d !== L.calDay(Date.now())) await sendBackup(dailyName()); BK.bad = ''; } catch (x) { BK.bad = whyNot(x); } finally { bkWait = null; bkSet({ busy: '' }); }
  }, 15000);
}
const HELD = [['days', 'days'], ['foods', 'foods'], ['spends', 'purchases'], ['notes', 'Bucket items'], ['plans', 'plans'], ['studies', 'study sessions'], ['tasks', 'tasks'], ['sessions', 'consultation sessions'], ['meds', 'meds'], ['events', 'life events'], ['meals', 'saved meals'], ['tries', 'what ifs'], ['later', 'SPayLater items']];
const sizeText = (n) => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB';
const copyName = (f) => (/before-restore/.test(f.n) ? 'Before a restore, ' : '') + L.say(L.calDay(f.at), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
async function listBackups() { bkSet({ busy: 'list', bad: '', say: '' }); try { bkSet({ list: (await Link.ask({ go: 'list' })).files }); } catch (x) { bkSet({ bad: whyNot(x) }); } finally { bkSet({ busy: '' }); } }
async function openCopy(f) {
  bkSet({ busy: f.id, bad: '', say: '' });
  try { const data = JSON.parse((await Link.ask({ go: 'open', id: f.id }, 180000)).data); if (!data.orbit || !Array.isArray(data.days)) throw "that file isn't an Orbit copy"; bkSet({ pick: { f, data } }); } catch (x) { bkSet({ bad: whyNot(x instanceof Error ? 'it could not be read' : x) }); } finally { bkSet({ busy: '' }); }
}
// What has to change for the data here to match the copy. Nothing is written when it is the same already.
function restoreList(now, copy) {
  const out = [], sort = (x) => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x, text = (x) => JSON.stringify(sort(x));
  for (const col in now) {
    if (!Array.isArray(copy[col])) continue; // a list that didn't exist yet when the copy was made
    const have = new Map(now[col].map(({ id, ...d }) => [id, d])), then = new Set();
    copy[col].forEach(({ id, ...doc }) => {
      const old = have.get(id); then.add(id);
      if (col === 'prefs' && id === 'link') { const { url, key, draft } = old || {}; Object.entries({ url, key, draft }).forEach(([k, v]) => { if (v !== undefined) doc[k] = v; }); } // stays connected
      if (!old || text(old) !== text(doc)) out.push({ col, id, doc });
    });
    have.forEach((_, id) => { if (!then.has(id) && !(col === 'prefs' && ['link', 'backup', 'timer', 'study'].includes(id))) out.push({ col, id, doc: null }); });
  }
  return out;
}
async function restoreCopy() {
  const { data } = BK.pick; bkSet({ busy: 'restore', bad: '' });
  try {
    if (Store.busy()) throw 'some entries are still syncing. Try again in a moment.';
    const n = new Date(), now = await sendBackup(`orbit-before-restore-${n.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`);
    await Store.swap(restoreList(now, data)); keep.set('restored', Date.now()); location.reload();
  } catch (x) { bkSet({ busy: '', bad: whyNot(x instanceof Error ? x.message : x) }); }
}
function RestoreDialog() {
  const ref = useRef(), { f, data } = BK.pick, close = () => ref.current.close(), dates = data.days.map((x) => x.d || x.id).sort();
  useEffect(() => { ref.current.showModal(); }, []);
  return html`<dialog ref=${ref} aria-label="Restore a copy" onCancel=${(e) => { if (BK.busy) e.preventDefault(); }} onClose=${() => bkSet({ pick: null })}><div class="stack"><div><h2>${copyName(f)}</h2><small>Saved at ${L.clock(new Date(data.saved).getTime())}</small></div>
    <div><b>What it holds</b>${HELD.map(([k, t]) => html`<div class="between hold" key=${k}><span>${t[0].toUpperCase() + t.slice(1)}</span><b>${(data[k] || []).length.toLocaleString('en-US')}</b></div>`)}${dates.length > 0 && html`<small class="under">Days from ${L.say(dates[0], { month: 'short', day: 'numeric', year: 'numeric' })} to ${L.say(dates[dates.length - 1], { month: 'short', day: 'numeric', year: 'numeric' })}.</small>`}</div>
    <p>Restoring makes Orbit look the way it did then, on all your devices. What you have now is saved as its own copy first, so you can go back.</p>
    ${BK.bad && html`<p role="alert">${BK.bad}</p>`}<button class="main" disabled=${!!BK.busy} onClick=${restoreCopy}>${BK.busy === 'restore' ? 'Restoring…' : 'Restore this copy'}</button><button class="line" disabled=${!!BK.busy} onClick=${close}>Cancel</button></div></dialog>`;
}
function BackupSetting() {
  const last = Store.data.prefs.get('backup');
  useEffect(() => { if (keep.get('restored')) { keep.set('restored', null); toast('Your copy is back'); } }, []);
  return html`<div class="stack" id="backup"><div><h2>Backup</h2><small role="status">${last?.at ? `Last backed up ${L.when(last.at, today(), rollover())}.` : 'Not backed up yet.'}</small><small>${canBackup() ? 'Once a day when you open Orbit, into your backup folder in Google Drive. It keeps the last 14 days and one from each month.' : `${Link.on() ? 'Update your Google script' : 'Set up your Google script'} in the Calendar tab’s settings, and Orbit backs itself up to your Google Drive every day.`}</small></div>
    ${canBackup() && html`<div class="two"><button class="line" disabled=${!!BK.busy} onClick=${backupNow}>${BK.busy === 'save' || BK.busy === 'auto' ? 'Backing up…' : 'Back up now'}</button><button class="line" aria-expanded=${!!BK.list} disabled=${!!BK.busy} onClick=${() => BK.list ? bkSet({ list: null }) : listBackups()}>${BK.busy === 'list' ? 'Looking…' : 'Restore'}</button></div>`}
    ${BK.say && html`<p role="status">${BK.say}</p>`}${BK.bad && !BK.pick && html`<p role="alert">${BK.bad}</p>`}
    ${BK.list && html`<div>${BK.list.length ? html`<small>Pick one to see what's in it. Nothing changes yet.</small>${BK.list.map((f) => html`<button class="item" key=${f.id} disabled=${!!BK.busy} onClick=${() => openCopy(f)}><span>${copyName(f)}<small>${L.clock(f.at)}, ${sizeText(f.size)}</small></span>${BK.busy === f.id && html`<small>Opening…</small>`}</button>`)}` : html`<p>No copies yet.</p>`}</div>`}
    ${BK.pick && html`<${RestoreDialog}/>`}</div>`;
}
