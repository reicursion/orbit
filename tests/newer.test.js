// Opens from the saved copy, and shows a newer version at a quiet moment without mixing files
const {chromium}=require('./pw.js'),A=require('assert'),http=require('http');require('./serve.js');const P=+(process.env.PORT||5000);
let ver=0,slow=0,asked=[];
const px=http.createServer((q,r)=>{const u=q.url.split('?')[0];asked.push(u);setTimeout(()=>http.get({port:P,path:q.url},s=>{const b=[];s.on('data',x=>b.push(x));s.on('end',()=>{let t=Buffer.concat(b);
if(ver&&u==='/sw.js')t=Buffer.from(t.toString().replace(/app-\d+/,'app-9'+ver));if(ver&&(u==='/logic.js'||u==='/app.js'))t=Buffer.from(t+`\nwindow.V${u==='/app.js'?'app':'logic'}=${ver};`);
const h={...s.headers};delete h['content-length'];delete h['transfer-encoding'];r.writeHead(s.statusCode,h);r.end(t)})}),slow)}).listen(P+60);
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage(),errs=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(String(e)));let loads=0;p.on('load',()=>loads++);
const E=(f,a)=>p.evaluate(f,a).catch(()=>null),till=async(f,n,a)=>{for(let i=0;i<120;i++){if(await E(f,a))return;await p.waitForTimeout(100)}A.fail('timed out: '+n+' '+errs)};
const url=`http://localhost:${P+60}/`;await p.goto(url);await p.click('text=Create an account');await p.fill('#email','newer'+process.pid+'@test.dev');await p.fill('#password','secret12');await p.click('.main');await p.waitForSelector('nav');
await till(()=>!!navigator.serviceWorker.controller,'first save');A.equal(loads,1,'the first save never reloads');
// opens at once on a slow connection
slow=1500;await p.goto(url);let t=Date.now();await p.reload();await p.waitForSelector('nav');t=Date.now()-t;console.log('opened in',t);A(t<4000,'fast '+t);
await p.waitForTimeout(2500);slow=0;
// a new version shows by itself while nothing is touched, whole
ver=1;asked=[];loads=0;await p.reload();A.equal(await E(()=>window.Vapp),undefined,'opens the saved one first');await till(()=>window.Vapp===1&&window.Vlogic===1,'new one');A.equal(loads,2,'one quiet reload');
await p.waitForTimeout(3500);A.equal(loads,2,'and no more');
// after typing it waits for the next open
ver=2;await p.reload();await p.waitForSelector('#catch');await p.fill('#catch','keys');await till(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting,'saved, waiting');await p.waitForTimeout(800);
A.equal(await p.inputValue('#catch'),'keys');A.equal(await E(()=>Vapp),1);A.equal(await E(()=>Vlogic),1);
// the bar waits for what is typed, then offers the update; a running timer carries on
const bar=p.locator('.newbar'),none=async n=>A.equal(await bar.count(),0,n);await none('not over something typed');
await p.fill('#catch','');await bar.waitFor();A.match(await bar.innerText(),/A newer Orbit is ready/);
for(const[w,h]of[[390,844],[1280,800]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(150);const at=await p.evaluate(()=>['.newbar','main','#catch','nav'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.top,r.bottom,r.left,r.right]}));A.equal(at[0][0],0,'bar on top '+w);A(at[1][0]>=at[0][1]-1&&at[2][0]>=at[0][1]-1,'nothing under it '+at);A(at[1][1]<=h&&at[3][1]<=h,'fits '+at);if(process.env.SHOW)await p.screenshot({path:`/tmp/wnewer${w}.png`})}
await p.click('nav [aria-label="Settings"]');await till(()=>/Version 91/.test(document.querySelector('#version')?.innerText),'its number');A.match(await p.innerText('#version'),/A newer one is ready/);
await p.locator('#version').scrollIntoViewIfNeeded();if(process.env.SHOW)await p.screenshot({path:'/tmp/wnewerset.png'});
await p.setViewportSize({width:390,height:844});await p.click('nav [aria-label="Money"]');await p.locator('main form input').first().fill('Shoes');await p.waitForTimeout(500);await none('not over a form');
await p.click('nav [aria-label="Today"]');await p.waitForTimeout(600);await none('a draft on another tab counts');
await p.click('nav [aria-label="Money"]');await p.locator('main form input').first().fill('');await bar.waitFor();
await E(()=>Store.put('prefs','study',{sub:'bio',on:Date.now(),p:0,t:Date.now()}));await p.waitForTimeout(700);
await bar.locator('button').click();await till(()=>window.Vapp===2&&window.Vlogic===2,'after Update');await p.waitForSelector('nav');A(await E(()=>!!Store.data.prefs.get('study')?.on),'timer carried on');await none('gone after it');
await E(()=>Store.put('prefs','study',{sub:null,on:null,p:0,t:Date.now()}));
A.deepEqual(await E(()=>caches.keys()),['app-92']);
// Settings: this is the newest; then it finds one
await p.click('nav [aria-label="Settings"]');await till(()=>/Version 92/.test(document.querySelector('#version')?.innerText),'new number');await p.click('#version button');await till(()=>/newest version/.test(document.querySelector('#version').innerText),'newest');
ver=4;await p.click('#version button');await till(()=>/A newer one is ready/.test(document.querySelector('#version').innerText),'found');await p.click('#version button');await till(()=>window.Vapp===4,'updated from Settings');
// typed something: the next open has it
ver=5;await p.reload();await p.waitForSelector('#catch');await p.fill('#catch','keys');await till(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting,'waiting');await p.fill('#catch','');await p.reload();await till(()=>window.Vapp===5&&window.Vlogic===5,'next open');
// tapping only, then looking away
ver=6;await p.reload();await p.waitForSelector('nav');await p.click('nav [aria-label="Money"]');await till(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting,'waiting again');await p.waitForTimeout(500);A.equal(await E(()=>Vapp),5,'not while in use');
await E(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});dispatchEvent(new Event('visibilitychange'))});await till(()=>window.Vapp===6&&window.Vlogic===6,'after looking away');
await p.waitForSelector('nav');await c.setOffline(true);await p.reload();await p.waitForSelector('nav');A.equal(await E(()=>Vapp),6);A.deepEqual(errs,[]);console.log('NEWER OK');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
