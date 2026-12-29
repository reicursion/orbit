process.env.TZ='Asia/Manila';const {chromium}=require('../../tests/pw.js'),A=require('assert'),fs=require('fs'),path=require('path');require('../../tests/serve.js');const errs=[];
const bridge=fs.readFileSync(path.resolve(__dirname,'../Orbit/bridge.js'),'utf8');
(async()=>{const b=await chromium.launch();
const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Manila',serviceWorkers:'block'});const p=global.P=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(String(e)));
await p.clock.install({time:new Date('2026-12-26T20:00:00+08:00')});
await p.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true,configurable:true});window.orbitDevice='iPhone';window.Q=[];window.sent=[];window.fail=false;
 const at=Date.parse('2026-12-26T20:00:00+08:00');
 window.webkit={messageHandlers:{orbit:{postMessage:async m=>{sent.push(JSON.parse(JSON.stringify(m)));if(m.do==='take')return Q.splice(0);if(m.do==='status')return 'unknown';if(m.do==='ask')return 'granted';if(m.do==='plan')return {n:m.list.length,at:m.list[0]&&m.list[0].at};if(m.do==='test')return true;if(m.do==='about')return {on:false,kind:'Face ID',until:Date.parse('2027-01-03T00:21:00+08:00')};if(m.do==='lock')return {on:m.on,kind:'Face ID',until:Date.parse('2027-01-03T00:21:00+08:00')};if(m.do==='period'){if(window.noWrite)throw new Error("Orbit isn't allowed to save your period.");return true}if(m.do==='healthAsk'){if(fail)throw new Error("This device doesn't have Apple Health.");return true}
 if(m.do==='health')return{at,sleep:'2026-12-25 06:10 | 2026-12-25 11:00 | Core\n2026-12-26 05:40 | 2026-12-26 11:20 | In Bed\n2026-12-26 06:00 | 2026-12-26 08:00 | Core\n2026-12-26 08:00 | 2026-12-26 08:10 | Awake\n2026-12-26 08:10 | 2026-12-26 11:10 | REM',weight:'2026-12-26 12:00 | 61.24 | kg',workouts:'2026-12-26 02:00 | Dance | 312 kcal\n2026-12-25 17:00 | Strength Training | 150 kcal\n2026-12-25 18:00 | Other',...(m.period?{flow:window.flow||[]}:{})};return true}}}}});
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
{A.equal(new Date(get(pl,'again-')[0].at).toISOString(),'2026-12-26T12:00:00.000Z');const g=get(pl,'again-').filter(x=>x.at>Date.parse('2026-12-27T09:00:00+08:00'));console.log(pl.list.length,g.length);A.equal(new Date(g[0].at).toISOString(),'2026-12-27T04:15:00.000Z');A.equal(g[1].at-g[0].at,9e5);A(g.length>=4);A(g.every(x=>/meds and vitamins/.test(x.body)&&x.kind==='meds'&&x.also[0]==='vit'),'one for both');A.equal(new Set(pl.list.map(x=>x.id)).size,pl.list.length);A.equal(get(pl,'meds-').length,7)}
{const only=await E(()=>{const v=OrbitApp.plan(Date.parse('2026-12-27T19:50:00+08:00')).list.filter(x=>x.id.startsWith('again-')&&x.at<Date.parse('2026-12-28T09:00:00+08:00'));return v.map(x=>new Date(x.at).toISOString())});console.log('last repeats',only);A.equal(only.at(-1),'2026-12-27T12:00:00.000Z','8 hours')}
{const near=await E(()=>OrbitApp.plan(Date.parse('2026-12-27T10:00:00+08:00')).list.filter(x=>x.id.startsWith('again-')&&x.at<Date.parse('2026-12-28T09:00:00+08:00')).length);A.equal(near,32,'a whole day of repeats fits')}
// winding down: off for someone new, then an hour before the usual sleep time, which is the next morning
{const W=()=>E(()=>OrbitApp.plan().list.filter(x=>x.id.startsWith('wind-')).map(x=>[new Date(x.at).toISOString(),x.body]));A.equal((await W()).length,0);await p.click('#rm-wind');let w=await W();console.log(w[0]);A.equal(w[0][0],'2026-12-26T21:00:00.000Z');A(w.length>=4);A(/Time to wind down/.test(w[0][1])&&!/undefined|NaN/.test(w[0][1]));
await p.selectOption('#rm-wind-min','90');A.equal((await W())[0][0],'2026-12-26T20:30:00.000Z');await p.selectOption('#rm-wind-min','60');await p.screenshot({path:'/tmp/ios-wind.png',fullPage:true});
const full=await E(()=>OrbitApp.plan(Date.parse('2026-12-27T10:00:00+08:00')).list);A(full.length<=60);A(full.filter(x=>x.id.startsWith('again-')).length>=24,'repeats keep their room');A.equal(full.filter(x=>/^meds-/.test(x.id)).length,8-1,'a week of doses');}
A(await E(()=>sent.some(m=>m.do==='ask')&&sent.some(m=>m.do==='plan'&&m.list.length)));
A.equal(await E(()=>{const m=document.getElementById('main');return m.scrollWidth<=m.clientWidth}),true);
A(await E(async()=>{const at=OrbitApp.plan().list[0].at;return OrbitApp.plan(at-1000).list[0].at===at&&OrbitApp.plan(at+30000).list[0].at===at&&OrbitApp.plan(at+61000).list[0].at!==at}),'kept while due');
await p.click('#rm-test');await wait(()=>/5 seconds/.test(document.getElementById('ios').textContent),'test');A.match(await E(()=>document.getElementById('rm-next').textContent),/^Next: Dec 26, \d\d:\d\d\. \d+ waiting/);await E(()=>document.getElementById('rm-next').scrollIntoView({block:'end'}));await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-next.png'});
await E(()=>document.getElementById('ios').scrollIntoView());await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-set.png'});
{const put=(v)=>E(v=>{const i=[...document.querySelectorAll('#ios input[type=time]')][0];i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))},v);
for(const [v,first,last] of [['08:00','00:15','08:00'],['22:00','14:15','21:00'],['04:30','20:45','21:00'],['12:00','04:15','12:00']]){await put(v);const g=await E(()=>OrbitApp.plan().list.filter(x=>x.id.startsWith('again-meds')).map(x=>x.at));const all=await E(()=>{const o=[];for(let n=Date.parse('2026-12-27T04:00:00Z');n<Date.parse('2026-12-28T10:00:00Z');n+=9e5)for(const x of OrbitApp.plan(n).list)if(x.id.startsWith('again-meds')&&x.at-n<9e5&&x.at>=n)o.push(new Date(x.at).toISOString().slice(11,16));return [...new Set(o)]});console.log(v,all.length,all[0],all.at(-1));A(all.includes(first)&&all.includes(last),v+' '+all)}}
// classes: the room, only with a place, never all-day, hidden or past
{await E(()=>{const s=Date.parse('2026-12-28T21:00:00+08:00'),ev=(id,o)=>({id,cal:'c1',n:id,s,e:s+54e5,...o});window.was=[Link.on,Link.view];const old=Link.view();Link.on=()=>true;const evs=[ev('Statistics',{loc:' B204 '}),ev('No room',{}),ev('Whole day',{all:true,loc:'Hall'}),ev('Call',{loc:'https://meet.example/x'}),ev('Lab',{loc:'204',s:s+36e5}),ev('Late',{loc:'B1',s:s+9*864e5}),ev('Past',{loc:'B1',s:s-5*864e5})];window.dl=[{id:'d1',n:'Reading',sub:'Abnormal Psych',col:'green',st:'Not started',d:'2026-12-27',due:'2026-12-27'},{id:'d2',n:'No subject',st:'Not started',d:'2026-12-28',due:'2026-12-28'}];Link.view=()=>({...old,events:evs,deadlines:dl})});
{const d=await E(()=>OrbitApp.state().due);A.deepEqual(d,[{n:'Reading',d:'2026-12-27',c:'#448361'},{n:'No subject',d:'2026-12-28',c:null}]);await E(()=>{dl.length=0})}
let c=get(await E(()=>OrbitApp.plan()),'place-');A.deepEqual(c.map(x=>[x.title,x.body]),[['Statistics','B204. Starts at 21:00, in 15 min.'],['Call','Online. Starts at 21:00, in 15 min.'],['Lab','Room 204. Starts at 22:00, in 15 min.']]);A.equal(new Date(c[0].at).toISOString(),'2026-12-28T12:45:00.000Z');
{const e=await E(()=>OrbitApp.state().events);A.deepEqual(e.filter(x=>x.n!=='Past').slice(0,2).map(x=>[x.n,x.loc]),[['Statistics','B204'],['No room',null]]);A(e.every(x=>/^#/.test(x.c)))}
A.equal(await E(()=>{const l=Link.view().events;for(let n=1;n<20;n++)l.push({...l[0],id:'x'+n,s:l[0].s+n*36e5});const c=OrbitApp.plan().list.filter(x=>x.kind==='place').length;l.length=7;return c}),8,'8 at most');
await p.selectOption('#rm-place-min','60');c=get(await E(()=>OrbitApp.plan()),'place-');A.equal(c[0].body,'B204. Starts at 21:00, in 1 hour.');A.equal(new Date(c[0].at).toISOString(),'2026-12-28T12:00:00.000Z');
await E(()=>document.getElementById('rm-place').scrollIntoView());await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-place.png'});
// when to leave, worked out by the web app: remembered per place, or per name without one
if(await E(()=>typeof leaveTimes==='function')){await E(()=>Store.put('prefs','leave',{by:{'p:b204':{go:40,rd:30},'n:no room':{go:20,rd:0}},t:Date.now()}));const lv=()=>E(()=>OrbitApp.plan().list.filter(x=>x.kind==='leave').map(x=>[x.title,x.body,new Date(x.at).toISOString()]));A.equal((await lv()).length,0,'off for someone new');await p.click('#rm-leave');const l=await lv();console.log(l);
A.deepEqual(l,[['Statistics','Start getting ready. Leave at 20:20. Starts at 21:00.','2026-12-28T11:50:00.000Z'],['Statistics','Time to leave for B204. Starts at 21:00.','2026-12-28T12:20:00.000Z'],['No room','Time to leave. Starts at 21:00.','2026-12-28T12:40:00.000Z']]);
await E(()=>Store.put('prefs','features',{off:['leave'],t:Date.now()}));A.equal((await lv()).length,0);await p.waitForTimeout(200);A.equal(await p.locator('#rm-leave').count(),0,'no switch for what is off');await E(()=>{Store.put('prefs','features',{off:[],t:Date.now()});Store.put('prefs','leave',{by:{},t:Date.now()})});await p.waitForTimeout(100);await p.click('#rm-leave')}
await p.click('#rm-place');A.equal(get(await E(()=>OrbitApp.plan()),'place-').length,0);await E(()=>{[Link.on,Link.view]=was})}
await p.click('[data-set="ios-remind"] button.item');
// lock
A.match(await E(()=>document.getElementById('ios-until').textContent),/Jan 3, 00:21/);await p.click('[data-set="ios-lock"] button.item');await p.click('#ios-lock');await wait(()=>sent.some(m=>m.do==='lock'&&m.on===true)&&/Face ID/.test(document.querySelector('[data-set="ios-lock"] button.item').textContent),'lock');await E(()=>document.getElementById('ios').scrollIntoView());await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-lock.png'});await p.click('[data-set="ios-lock"] button.item');
// health
await p.click('[data-set="ios-health"] button.item');await p.click('#ios-health');await wait(()=>Store.data.days.get('2026-12-26')?.sleep&&Store.data.days.get('2026-12-25')?.lift,'health');
const D=await E(()=>Object.fromEntries(Store.data.days));console.log(JSON.stringify(D));A.equal(D['2026-12-26'].sleep,5);A.equal(D['2026-12-26'].bt,'06:00');A.equal(D['2026-12-26'].wt,61.2);A.equal(D['2026-12-25'].dance,true);A.equal(D['2026-12-25'].kd,312);A.equal(D['2026-12-25'].lift,true);
await p.waitForTimeout(300);await p.screenshot({path:'/tmp/ios-health.png'});
// the period, both ways
{if(!await E(()=>typeof periodStart==='function')){console.log('period: the web part is not there yet, so a stand-in is used');A.equal(await p.locator('#ios-period').count(),0,'hidden without the tracker');await E(()=>{window.periodStart=d=>d==='2026-11-20';draw()})}
await E(()=>{window.flow=[{d:'2026-12-20',v:'medium'}];putDay('2026-11-20',{pf:'light'});putDay('2026-11-21',{pf:'heavy'});putDay('2026-11-22',{pf:'none'});putDay('2026-12-19',{pf:'light',pfh:'light'});putDay('2026-12-20',{pf:'medium',pfh:'medium'});putDay('2026-12-18',{pf:'none',pfh:'light'})});
await p.waitForTimeout(100);await p.click('#ios-period');await wait(()=>sent.some(m=>m.do==='period'),'period sent');
A(await E(()=>sent.some(m=>m.do==='healthAsk'&&m.period)&&sent.filter(m=>m.do==='health').at(-1).period===true));
const s=await E(()=>sent.filter(m=>m.do==='period').at(-1));A.deepEqual(s.list,[{d:'2026-11-20',v:'light',first:true},{d:'2026-11-21',v:'heavy',first:false}]);A.equal(s.to,'2026-12-26');A.equal(s.from,'2024-12-27');
A.equal(await E(()=>Store.data.days.get('2026-12-19').pf),null,'removed in Health');A.deepEqual(await E(()=>{const x=Store.data.days.get('2026-12-18');return[x.pf,x.pfh]}),[null,null],'taken off here, then removed in Health');A.equal(await E(()=>Store.data.days.get('2026-12-20').pf),'medium');
const n=await E(()=>sent.filter(m=>m.do==='period').length);await p.clock.runFor(130000);A.equal(await E(()=>sent.filter(m=>m.do==='period').length),n,'only when it changed');
await E(()=>{noWrite=true;putDay('2026-11-23',{pf:'spot'})});await wait(()=>/isn't allowed to save/.test(document.getElementById('ios').textContent),'says so');await E(()=>{noWrite=false;putDay('2026-11-23',{pf:null})});await wait(()=>!/isn't allowed to save/.test(document.getElementById('ios').textContent),'clears');
await p.screenshot({path:'/tmp/ios-period.png'});}
await E(()=>{Store.put('days','2026-12-26',{sleep:4})});await p.click('text=Read now');await p.waitForTimeout(500);A.equal(await E(()=>Store.data.days.get('2026-12-26').sleep),4,'typed stays');
// actions
const act=async(a,f,n)=>{await E(a=>{Q.push(a);OrbitApp.poke()},a);await wait(f,n)},T=Date.parse('2026-12-26T12:03:00+08:00')+'';
await act({do:'meds',at:T},()=>Store.data.days.get('2026-12-26').meds==='Taken','meds');A.equal(await E(()=>Store.data.days.get('2026-12-26').mt),+T);
await p.waitForTimeout(100);{const now=await E(()=>OrbitApp.plan(Date.parse('2026-12-26T13:00:00+08:00')));A(now.done.includes('meds'));const g=get(now,'again-').filter(x=>x.at<Date.parse('2026-12-27T09:00:00+08:00'));A(g.length>0&&g.every(x=>x.kind==='vit'),'meds stop, vitamins go on')}
await p.click('.toast >> text=Undo');A.equal(await E(()=>Store.data.days.get('2026-12-26').meds),null);
await act({do:'meds',at:Date.parse('2026-12-27T05:00:00+08:00')+''},()=>Store.data.days.get('2026-12-26').meds==='Taken','late night is same day');
await act({do:'adhd',at:T},()=>Store.data.days.get('2026-12-26').adhd?.length===1,'adhd');
await act({do:'vit',at:T},()=>Store.data.days.get('2026-12-26').vit==='Taken','vit');
await act({do:'studyToggle',subject:''},()=>S.tab==='study'&&/Pick a subject/.test(S.toast?.text),'no subject');
await E(()=>Store.put('subjects','s1',{n:'Abnormal Psych',c:'pink',t:Date.now()}));
await act({do:'studyToggle',subject:'abnormal'},()=>running()?.on,'start');await p.clock.runFor(60000);
await act({do:'studyToggle',subject:''},()=>running()&&!running().on,'pause');
pl=await E(()=>OrbitApp.plan());A.equal(get(pl,'break').length,5);
await act({do:'studyToggle',subject:''},()=>running()?.on,'resume');await act({do:'studyFinish'},()=>!running(),'finish');
// widgets and the Dynamic Island
{const st=()=>E(()=>OrbitApp.state());await act({do:'studyResume',sub:'s1',task:'',step:'',at:await E(()=>Date.now()-6e5)+''},()=>running()?.on,'resumed from outside');
let x=await st();A.equal(x.study.n,'Abnormal Psych');A.match(x.study.c,/^#[0-9a-f]{6}$/);A.equal(x.study.on,true);A.equal(x.study.base,0);A.equal(x.study.since,await E(()=>running().s));A.equal(x.vit.how,'Taken');A.equal(x.adhd,+T);A.equal(new Date(x.until).toISOString(),'2026-12-27T01:00:00.000Z');
await act({do:'studyPause',at:await E(()=>running().s-1000)+''},()=>Q.length===0,'older pause');A.equal(await E(()=>running().on),true,'a tap meant for an earlier timer is ignored');
await act({do:'studyPause',at:await E(()=>Date.now()-3e5)+''},()=>running()&&!running().on,'paused from outside');x=await st();A(Math.abs(x.study.base-3e5)<2e3,'counts to the tap '+x.study.base);A.equal(x.study.on,false);A.equal(x.study.today,x.studied);A(x.study.today>=x.study.base);A(x.breaks.includes(5));
await act({do:'studyEnd',at:await E(()=>Date.now())+''},()=>!running(),'ended from outside');A.equal((await st()).study,null);A((await st()).studied>=3e5-2e3);
await wait(()=>{const l=sent.filter(m=>m.do==='show');return l.length>2&&l.at(-1).state.study===null},'told the widgets');
await act({do:'food'},()=>S.tab==='today'&&document.activeElement?.id==='ios-eat','food pop-up');await p.keyboard.type('Adobo, 300 kcal');await p.waitForTimeout(150);
{const b0=await p.locator('#ios-food').boundingBox();A(b0.y<80,'at the top');A(await E(()=>document.getElementById('ios-eat').value==='Adobo, 300 kcal'&&document.getElementById('ios-eat').getBoundingClientRect().bottom<350),'what you type is in sight');}
await p.screenshot({path:'/tmp/ios-food.png'});await p.keyboard.press('Enter');await wait(()=>[...Store.data.foods.values()].some(f=>f.n==='Adobo'&&f.kc===300)&&/Adobo/.test(document.getElementById('ios-had')?.textContent||''),'food saved');
A.equal(await E(()=>document.activeElement.id),'ios-eat');await p.keyboard.type('Ado');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/ios-food2.png'});await E(()=>set({fe:FE()}));
await p.locator('#ios-food button',{hasText:'Close'}).click();await wait(()=>!document.getElementById('ios-food')&&S.eatAt===null&&S.fe.n==='','closed');A.equal(await E(()=>/ios-|popUp|paintIt/.test(window.draw.toString())),false,'draw is back');
// Taken on an old reminder counts for its own day
A.equal(await E(()=>OrbitApp.plan().list.filter(x=>['meds','vit'].includes(x.kind)).every(x=>x.day&&x.end>x.at)),true);
await act({do:'meds',d:'2026-12-24',at:await E(()=>Date.now())+''},()=>Store.data.days.get('2026-12-24')?.meds==='Taken','old day');A.equal(await E(()=>Store.data.days.get('2026-12-24').mt),undefined);
// nothing changed: nothing is sent or worked out
await p.clock.runFor(4000);const n=await E(()=>sent.length);await p.clock.runFor(20000);const more=await E(n=>sent.slice(n).map(m=>m.do),n);A(more.length<=3,'quiet '+more)}
await act({do:'purchase',what:'Coffee',amount:'150'},()=>S.edit?.n==='Coffee','purchase');await p.waitForTimeout(200);await p.screenshot({path:'/tmp/ios-buy.png'});await p.click('dialog .main');await p.waitForTimeout(200);A.equal(await E(()=>[...Store.data.spends.values()][0].a),150);
await E(()=>set({edit:null}));pl=await E(()=>OrbitApp.plan());console.log(get(pl,'atome').map(x=>[x.id,new Date(x.at).toISOString(),x.body]));A.equal(get(pl,'atome').length,3);
await act({do:'catch',text:'buy milk'},()=>[...Store.data.notes.values()].some(n=>n.n==='buy milk'),'catch');
// countdowns: only what the widget needs. A past one is left out
A.deepEqual(await E(()=>{Store.put('prefs','countdown',{list:[{i:'b',n:'Trip',d:'2027-02-01',tm:null,sub:null},{i:'a',n:'Midterms',d:'2027-01-18',tm:'09:00',sub:'s1'},{i:'c',n:'Gone',d:'2026-12-20',tm:null,sub:null}],t:Date.now()});const c=OrbitApp.state().counts;Store.put('prefs','countdown',{list:[],t:Date.now()});return c.map(x=>[x.n,x.d,x.tm,/^#/.test(x.c||'')])}),[['Midterms','2027-01-18','09:00',true],['Trip','2027-02-01',null,false]]);
A.deepEqual(await E(()=>OrbitApp.state().counts),[]);
// a short subject name is the one the widgets get
A.deepEqual(await E(()=>{const was=Store.data.subjects.get('s1');Store.put('subjects','s1',{...was,sn:'Abpsy'});const a=subName('s1');Store.put('subjects','s1',{...was,sn:null});return[a,subName('s1')]}),['Abpsy','Abnormal Psych']);
// features turned off: no reminder, no switch, nothing on the widgets. With an older web app, stand-ins are used
{const real=await E(()=>typeof featureOn==='function');if(real){const l=await E(()=>FEATURES.map(x=>x.k));['meds','vit','adhd','food','study','calendar','money','period','leave'].forEach(k=>A(l.includes(k),k+' is a feature'))}else{console.log('features: stand-ins are used');await E(()=>{window.offNow=[];window.featureOn=k=>!offNow.includes(k)})}
const off=(...l)=>E(l=>{if(window.offNow)window.offNow=l;else OFF(l);draw()},l);
if(real)await E(()=>{window.OFF=l=>Store.put('prefs','features',{off:l,t:Date.now()})});
const kinds=()=>E(()=>[...new Set(OrbitApp.plan().list.map(x=>x.kind))]);A((await kinds()).includes('vit'));
await off('vit','food','study');console.log(await E(()=>OrbitApp.state().off));A.deepEqual((await E(()=>OrbitApp.state().off)).sort(),['food','study','vit']);A(!(await kinds()).includes('vit')&&(await kinds()).includes('meds'));A(!(await E(()=>OrbitApp.plan().list.some(x=>x.also||/vitamin/i.test(x.body)))),'no word of vitamins');
await off('calendar');A.equal((await E(()=>OrbitApp.state().events)).length,0);A(!(await kinds()).includes('place'));await off();A.deepEqual(await E(()=>OrbitApp.state().off),[]);A((await kinds()).includes('vit'));}
// when to leave: off for someone new, then the moment to get ready and the moment to go
if(await E(()=>typeof leaveTimes!=='function')){console.log('leave: a stand-in is used');await E(()=>{const at=Date.now()+36e5;window.leaveTimes=()=>[{id:'e1',n:'Abnormal Psychology',at,s:at+36e5,where:'Room B204',ready:at-18e5},{id:'e2',n:'Dentist',at:at+864e5,s:at+9e7,where:null,ready:null}];draw()});
const Lv=()=>E(()=>OrbitApp.plan().list.filter(x=>x.kind==='leave').map(x=>[x.id,x.title,x.body]));A.equal((await Lv()).length,0);
await p.click('nav [aria-label="Settings"]');await p.waitForSelector('#ios');if(!await p.locator('#rm-leave').count())await p.click('[data-set="ios-remind"] button');await p.click('#rm-leave');const l=await Lv();console.log(l);
A.deepEqual(l.map(x=>x[0]),['ready-e1','leave-e1','leave-e2']);A(/^Start getting ready\. Leave at .+\. Starts at .+\.$/.test(l[0][2]));A(/^Time to leave for Room B204\. Starts at/.test(l[1][2]));A(/^Time to leave\. Starts/.test(l[2][2]));await p.screenshot({path:'/tmp/ios-leave.png',fullPage:true});}
// the 10-minute timer in the Dynamic Island
{const end=await E(()=>{Store.put('notes','n10',{n:'Fold the laundry',t:Date.now()});startTimer('n10','Fold the laundry');return tenNow().end});A.deepEqual(await E(()=>OrbitApp.state().ten),{text:'Fold the laundry',end,min:10});
await act({do:'tenDone',end:'5'},()=>Q.length===0,'another timer');A.equal(await E(()=>!!tenNow()),true);await act({do:'tenDone',end:end+''},()=>!tenNow()&&Store.data.notes.get('n10').done>0,'ten done');A.equal(await E(()=>OrbitApp.state().ten),null)}
// Catch from a widget: a pop-up that shows what you type, above the keyboard
await act({do:'catch'},()=>document.activeElement?.id==='ios-catch-text','catch pop-up');await p.keyboard.type('return the library book');await wait(()=>/Tasks|To-do|To do|Bucket|Ideas|Remember/i.test(document.querySelector('#ios-catch [role=status]')?.textContent||''),'says where');
{const b0=await p.locator('#ios-catch').boundingBox();A(b0.y<80&&b0.y+b0.height<430,'above the keyboard '+JSON.stringify(b0));}
await p.screenshot({path:'/tmp/ios-catch.png'});await p.click('#ios-catch .catchsay');await p.waitForTimeout(100);await p.screenshot({path:'/tmp/ios-catch-pick.png'});await p.click('#ios-catch .catchsay');
await p.click('#ios-catch .two .line');await wait(()=>!document.getElementById('ios-catch')&&S.note==='return the library book','closing keeps the text');
await act({do:'catch'},()=>document.getElementById('ios-catch-text')?.value==='return the library book','text is back');await p.keyboard.press('Enter');await wait(()=>!document.getElementById('ios-catch')&&S.note===''&&[...Store.data.notes.values()].some(n=>n.n==='return the library book'),'saved with Enter');
await act({do:'check'},()=>S.tab==='today','check');await act({do:'nonsense'},()=>Q.length===0,'x');
A.deepEqual(errs,[]);console.log('ios ok');await b.close();process.exit(0)})().catch(async e=>{console.error(e,errs);try{await global.P.screenshot({path:'/tmp/fail.png'});console.log(await P.evaluate(()=>[Store.state,Store.stage,document.body.innerText.slice(0,300)]))}catch{}process.exit(1)});
