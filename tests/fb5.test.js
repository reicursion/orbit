const {chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert');require('./serve.js');
(async()=>{const b=await chromium.launch(),errs=[];
const ctx=(o={})=>b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Manila',...o});
const page=async(c,init)=>{const p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>errs.push(String(e)));if(init)await p.addInitScript(init);return p};
const bg=(p)=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor),W='rgb(255, 255, 255)',D='rgb(25, 25, 25)',U='http://localhost:'+(process.env.PORT||5000)+'/';
const c=await ctx();const p=await page(c);await p.goto(U);await p.click('text=Create an account');await p.fill('#email','s@test.dev');await p.fill('#password','secret12');await p.click('.main');await p.waitForSelector('nav');
await p.click('nav [aria-label="Settings"]');await p.evaluate(()=>set({setOpen:SETGROUPS}));A.equal(await p.textContent('[aria-label="Size"]'),'100%');
const fills=async(n)=>{const r=await p.evaluate(()=>{const r=document.getElementById('app').getBoundingClientRect(),f=document.querySelector('nav').getBoundingClientRect(),m=document.querySelector('.tabset')||document.getElementById('main');return[r.left,r.top,Math.round(r.width),Math.round(r.height),f.bottom<=innerHeight+1,m.scrollWidth<=m.clientWidth,innerWidth,innerHeight]});console.log(n,JSON.stringify(r));A(r[4]&&r[5])};
await fills(100);await p.click('[aria-label="Smaller"]');await p.click('[aria-label="Smaller"]');A.equal(await p.textContent('[aria-label="Size"]'),'90%');await fills(90);
await p.click('text=Dark');A.equal(await bg(p),D);await p.screenshot({path:'/tmp/s1.png'});
await p.click('nav [aria-label="Today"]');await p.screenshot({path:'/tmp/s2.png'});await p.click('[aria-label="Add purchase"]');await p.waitForSelector('dialog[open]');await p.waitForTimeout(200);await p.screenshot({path:'/tmp/s3.png'});await p.keyboard.press('Escape');
await p.reload();await p.waitForSelector('nav');A.equal(await bg(p),D);A.equal(await p.evaluate(()=>Look.size),90);
await p.click('nav [aria-label="Settings"]');await p.evaluate(()=>set({setOpen:SETGROUPS}));for(let i=0;i<8;i++)await p.click('[aria-label="Bigger"]');await fills(130);
await p.click('text=Match device');A.equal(await bg(p),W);await p.emulateMedia({colorScheme:'dark'});A.equal(await bg(p),D);await p.click('text=Light');A.equal(await bg(p),W);A.equal(await p.getAttribute('meta[name=theme-color]','content'),'#ffffff');
// another device of the same person keeps its own look
const c2=await ctx({viewport:{width:1280,height:800}}),q=await page(c2);await q.goto(U);await q.fill('#email','s@test.dev');await q.fill('#password','secret12');await q.click('.main');await q.waitForSelector('nav');A.deepEqual(await q.evaluate(()=>[Look.size,Look.theme]),[100,'auto']);await q.click('nav [aria-label="Settings"]');await q.evaluate(()=>set({setOpen:SETGROUPS}));await q.waitForTimeout(200);await q.screenshot({path:'/tmp/s4.png'});
// Home Screen phone starts at 90
const c3=await ctx(),h=await page(c3,()=>Object.defineProperty(navigator,'standalone',{value:true}));await h.goto(U);await h.waitForSelector('#email');A.equal(await h.evaluate(()=>Look.size),90);A.deepEqual(errs,[]);
// frozen device storage: opens anyway
const c4=await ctx(),f=await page(c4,()=>{window.addEventListener('DOMContentLoaded',()=>{});const i=setInterval(()=>{if(window.firebase?.firestore){clearInterval(i);firebase.firestore.Firestore.prototype.enablePersistence=()=>new Promise(()=>{})}},1)});await f.goto(U);await f.waitForSelector('#email',{timeout:20000});console.log('frozen storage opens');
// a broken file: message, then Repair
const c5=await ctx(),x=await page(c5);await x.route('**/app.js',r=>r.abort());await x.goto(U);await x.waitForSelector('#trouble');console.log(await x.textContent('#trouble small'));await x.screenshot({path:'/tmp/s5.png'});await x.unroute('**/app.js');await x.click('#trouble button');await x.waitForSelector('#email',{timeout:12000});A.equal(await x.locator('#trouble').count(),0);console.log('repair works');
console.log('LOOK OK');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
