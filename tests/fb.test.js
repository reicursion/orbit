const {chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert');
require('./serve.js');
(async()=>{const b=await chromium.launch();const errs=[];
const dev=async(w=390,h=844)=>{const c=await b.newContext({viewport:{width:w,height:h},timezoneId:'Asia/Manila',acceptDownloads:true});const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,200)));await p.goto('http://localhost:'+(process.env.PORT||5000)+'/');return{c,p}};
const login=async(p,mail,make,pass='secret12')=>{await p.waitForSelector('#email',{timeout:8000});if(make)await p.click('text=Create an account');await p.fill('#email',mail);await p.fill('#password',pass);await p.click('.main');};
const a=await dev();await login(a.p,'a@test.dev',true);await a.p.waitForSelector('nav');console.log('signed up');
await a.p.fill('#sleep-h','5');await a.p.press('#sleep-h','Enter');await a.p.fill('#sleep-m','30');await a.p.press('#sleep-m','Enter');await a.p.click('[aria-label="Daily meds"] [aria-label="Taken"]');await a.p.fill('#eat','Sinigang');await a.p.press('#eat','Enter');
const c2=await dev(1280,800);await login(c2.p,'a@test.dev',false,'wrongpass');await c2.p.waitForSelector("text=don't match");await login(c2.p,'a@test.dev',false);await c2.p.waitForSelector('text=Sinigang');A.equal(await c2.p.inputValue('#sleep-h')+':'+await c2.p.inputValue('#sleep-m'),'5:30');await c2.p.screenshot({path:'/tmp/fb-pc.png'});console.log('second device sees it');
await c2.p.fill('#sleep-h','6');await c2.p.press('#sleep-h','Enter');await c2.p.fill('#sleep-m','0');await c2.p.press('#sleep-m','Enter');await a.p.waitForFunction(()=>document.querySelector('#sleep-h').value==='6'&&document.querySelector('#sleep-m').value==='00');console.log('live sync');
// offline write, close, reopen offline, then sync
await a.p.waitForFunction(()=>!Store.busy()&&Store.kept());await a.p.evaluate(()=>navigator.serviceWorker.ready);await a.p.reload();await a.p.waitForSelector('nav');await a.p.waitForTimeout(500);
await a.c.setOffline(true);await a.p.click('nav [aria-label="Money"]');await a.p.fill('#item','Offline taho');await a.p.fill('#amount','25');await a.p.click('form.stack .main');await a.p.waitForSelector('text=Offline taho');A(await a.p.isVisible('text=Offline. New entries'));
await a.p.waitForTimeout(600);await a.p.close();a.p=await a.c.newPage();await a.p.goto('http://localhost:'+(process.env.PORT||5000)+'/');await a.p.waitForSelector('nav',{timeout:15000});await a.p.click('nav [aria-label="Money"]');await a.p.waitForSelector('text=Offline taho');A.deepEqual(await a.p.evaluate(()=>Promise.all(['/lib/astronomy.js','/lib/cities.json','/habits.js'].map(u=>fetch(u).then(r=>r.ok)))),[true,true,true]);console.log('offline reopen keeps it');
await c2.p.click('nav [aria-label="Money"]');A(!await c2.p.isVisible('text=Offline taho'));await a.c.setOffline(false);await c2.p.waitForSelector('text=Offline taho',{timeout:30000});console.log('synced after offline');
// delete on one, gone on the other
await c2.p.click('.item');await c2.p.click('dialog >> text=Delete');await a.p.waitForFunction(()=>!document.body.innerText.includes('Offline taho'));console.log('delete syncs');
// backup file, sign out clears
await c2.p.click('nav [aria-label="Settings"]');const [d]=await Promise.all([c2.p.waitForEvent('download'),c2.p.click('text=Save a copy')]);const j=JSON.parse(require('fs').readFileSync(await d.path(),'utf8'));A.equal(j.foods[0].n,'Sinigang');A.equal(j.days[0].sleep,6);console.log('backup');
await c2.p.click('text=Sign out');await c2.p.waitForSelector('#email',{timeout:8000});
// another person sees nothing, and is refused
await login(c2.p,'b@test.dev',true);await c2.p.waitForSelector('nav');A(!await c2.p.isVisible('text=Sinigang'));
const uidA=await a.p.evaluate(()=>firebase.auth().currentUser.uid);
const res=await c2.p.evaluate(async u=>{const f=firebase.firestore();const t=async g=>{try{await g();return 'ALLOWED'}catch(e){return e.code}};return[await t(()=>f.collection('users').doc(u).collection('days').get()),await t(()=>f.collection('users').doc(u).collection('days').doc('x').set({d:'x'})),await t(()=>f.collection('users').get())]},uidA);console.log('other person:',res);A(res.every(x=>x==='permission-denied'));
await c2.p.screenshot({path:'/tmp/fb-b.png'});const n=await dev();await n.p.waitForSelector('#email',{timeout:8000});await n.p.screenshot({path:'/tmp/fb-login.png'});
console.log('errors',[...new Set(errs)]);await b.close();console.log('FB OK');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
