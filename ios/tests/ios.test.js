process.env.TZ='Asia/Manila';const {chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert'),fs=require('fs');require('./serve.js');const errs=[];
const bridge=fs.readFileSync('/home/claude/ios/Orbit/bridge.js','utf8');
(async()=>{const b=await chromium.launch();
const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Manila',serviceWorkers:'block'});const p=global.P=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-26T20:00:00+08:00')});
await p.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true,configurable:true});window.orbitDevice='iPhone';window.Q=[];window.sent=[];window.fail=false;
 const at=Date.parse('2026-12-26T20:00:00+08:00');
 window.webkit={messageHandlers:{orbit:{postMessage:async m=>{sent.push(JSON.parse(JSON.stringify(m)));if(m.do==='take')return Q.splice(0);if(m.do==='status')return 'unknown';if(m.do==='ask')return 'granted';if(m.do==='healthAsk'){if(fail)throw new Error("This device doesn't have Apple Health.");return true}
 if(m.do==='health')return{at,sleep:'2026-12-25 06:10 | 2026-12-25 11:00 | Core\n2026-12-26 05:40 | 2026-12-26 11:20 | In Bed\n2026-12-26 06:00 | 2026-12-26 08:00 | Core\n2026-12-26 08:00 | 2026-12-26 08:10 | Awake\n2026-12-26 08:10 | 2026-12-26 11:10 | REM',weight:'2026-12-26 12:00 | 61.24 | kg',workouts:'2026-12-26 02:00 | Dance | 312 kcal\n2026-12-25 17:00 | Strength Training | 150 kcal\n2026-12-25 18:00 | Other'};return true}}}}});
await p.goto('http://localhost:5000/');await p.addScriptTag({content:bridge}).catch(()=>p.evaluate(bridge));
await p.click('text=Create an account');await p.fill('#email','ios'+process.pid+'@test.dev');await p.fill('#password','secret12');await p.click('.main');await p.waitForSelector('nav');
const E=(f,a)=>p.evaluate(f,a),wait=async(f,n)=>{for(let i=0;i<80;i++){if(await E(f))return;await p.clock.runFor(300);await p.waitForTimeout(60)}A.fail('timed out '+n+' '+errs)};
A(await E(()=>!!window.OrbitApp),'bridge up');
// zones
A.equal(await E(()=>new Date(OrbitApp.moment('2026-12-27','05:00','Asia/Manila')).toISOString()),'2026-12-26T21:00:00.000Z');
A.equal(await E(()=>new Date(OrbitApp.moment('2026-07-04','12:00','America/New_York')).toISOString()),'2026-07-04T16:00:00.000Z');
A.equal(await E(()=>new Date(OrbitApp.moment('2026-11-01','12:00','America/New_York')).toISOString()),'2026-11-01T17:00:00.000Z');
// settings
await p.click('nav [aria-label="Settings"]');await p.waitForSelector('#ios');await p.click('[data-set="ios-remind"] button');await p.click('#rm-meds');await p.click('#rm-vit');await p.click('#rm-check');await p.click('#rm-atome');
let pl=await E(()=>OrbitApp.plan());const get=(l,k)=>l.list.filter(x=>x.id.startsWith(k));
A.equal(new Date(get(pl,'meds-')[0].at).toISOString(),'2026-12-27T04:00:00.000Z');A.equal(new Date(get(pl,'check-')[0].at).toISOString(),'2026-12-26T21:00:00.000Z');A.equal(get(pl,'atome').length,0);A(pl.list.length<=60);
A(await E(()=>sent.some(m=>m.do==='ask')&&sent.some(m=>m.do==='plan'&&m.list.length)));
A.equal(await E(()=>{const m=document.getElementById('main');return m.scrollWidth<=m.clientWidth}),true);
await E(()=>document.getElementById('ios').scrollIntoView());await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-set.png'});
await p.click('[data-set="ios-remind"] button.item');
// health
await p.click('[data-set="ios-health"] button.item');await p.click('#ios-health');await wait(()=>Store.data.days.get('2026-12-26')?.sleep&&Store.data.days.get('2026-12-25')?.lift,'health');
const D=await E(()=>Object.fromEntries(Store.data.days));console.log(JSON.stringify(D));A.equal(D['2026-12-26'].sleep,5);A.equal(D['2026-12-26'].bt,'06:00');A.equal(D['2026-12-26'].wt,61.2);A.equal(D['2026-12-25'].dance,true);A.equal(D['2026-12-25'].kd,312);A.equal(D['2026-12-25'].lift,true);
await p.waitForTimeout(300);await p.screenshot({path:'/tmp/ios-health.png'});
await E(()=>{Store.put('days','2026-12-26',{sleep:4})});await p.click('text=Read now');await p.waitForTimeout(500);A.equal(await E(()=>Store.data.days.get('2026-12-26').sleep),4,'typed stays');
// actions
const act=async(a,f,n)=>{await E(a=>{Q.push(a);OrbitApp.poke()},a);await wait(f,n)},T=Date.parse('2026-12-26T12:03:00+08:00')+'';
await act({do:'meds',at:T},()=>Store.data.days.get('2026-12-26').meds==='Taken','meds');A.equal(await E(()=>Store.data.days.get('2026-12-26').mt),+T);
A((await E(()=>OrbitApp.plan())).done.includes('meds'));
await p.click('.toast >> text=Undo');A.equal(await E(()=>Store.data.days.get('2026-12-26').meds),null);
await act({do:'meds',at:Date.parse('2026-12-27T05:00:00+08:00')+''},()=>Store.data.days.get('2026-12-26').meds==='Taken','late night is same day');
await act({do:'adhd',at:T},()=>Store.data.days.get('2026-12-26').adhd?.length===1,'adhd');
await act({do:'vit',at:T},()=>Store.data.days.get('2026-12-26').vit==='Taken','vit');
await act({do:'studyToggle',subject:''},()=>S.tab==='study'&&/Pick a subject/.test(S.toast?.text),'no subject');
await E(()=>Store.put('subjects','s1',{n:'Abnormal Psych',c:'Pink',t:Date.now()}));
await act({do:'studyToggle',subject:'abnormal'},()=>running()?.on,'start');await p.clock.runFor(60000);
await act({do:'studyToggle',subject:''},()=>running()&&!running().on,'pause');
pl=await E(()=>OrbitApp.plan());A.equal(get(pl,'break').length,5);
await act({do:'studyToggle',subject:''},()=>running()?.on,'resume');await act({do:'studyFinish'},()=>!running(),'finish');
await act({do:'purchase',what:'Coffee',amount:'150'},()=>S.edit?.n==='Coffee','purchase');await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-buy.png'});await p.click('dialog .main');await p.waitForTimeout(200);A.equal(await E(()=>[...Store.data.spends.values()][0].a),150);
await E(()=>set({edit:null}));pl=await E(()=>OrbitApp.plan());console.log(get(pl,'atome').map(x=>[x.id,new Date(x.at).toISOString(),x.body]));A.equal(get(pl,'atome').length,3);
await act({do:'catch',text:'buy milk'},()=>[...Store.data.notes.values()].some(n=>n.n==='buy milk'),'catch');await act({do:'check'},()=>S.tab==='today','check');await act({do:'nonsense'},()=>Q.length===0,'x');
A.deepEqual(errs,[]);console.log('ios ok');await b.close();process.exit(0)})().catch(async e=>{console.error(e,errs);try{await global.P.screenshot({path:'/tmp/fail.png'});console.log(await P.evaluate(()=>[Store.state,Store.stage,document.body.innerText.slice(0,300)]))}catch{}process.exit(1)});
