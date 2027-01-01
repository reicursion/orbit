// The Google script: what a send from the iPhone says, keeps and hands to Orbit
const A=require('assert'),fs=require('fs'),mock=require('./gmock.js');const G=mock(fs.readFileSync(__dirname+'/../web/public/helper.txt','utf8').replace('__KEY__','k').replace('__TOKEN__','t').replace('__DATABASE__','d'));G.token='t';
const ask=(x={})=>JSON.parse(G.post(JSON.stringify({key:'k',from:Date.now(),to:Date.now()+864e5,ops:[],...x})));let a=ask();A.equal(a.v,8);A.equal(a.health,null);A.equal(a.tried,null);
const send=(b)=>G.post(typeof b==='string'?b:JSON.stringify(b),{health:a.hkey}),day=n=>new Date(Date.UTC(2026,11,23)-n*864e5).toISOString().slice(0,10);
A.equal(G.post('{}',{health:'bad'}).includes("didn't accept"),true);A.equal(ask().tried,null);
let s=send({sleep:'Sleep',weight:'Weight',workouts:'Workouts'});A(s.includes('sleep field holds the typed word "Sleep"')&&s.includes('Workouts variable'));A.equal(ask().tried.said,s);A.equal(ask().health,null);
A(send({workouts:' | Running\n | Walking'}).includes('no date before'));A(send({workouts:'Dec 22 at 18:30 Running'}).includes('starts with "Dec 22 at 18:30 Running"'));A(send({sleep:'',workouts:''}).includes('was empty'));A(send('oops').includes('could not read'));A(send({}).includes('no fields'));A(send({naps:'x'}).includes('named "naps"'));
s=send({sleep:'2026-12-22T05:00:00+08:00|2026-12-22T10:00:00+08:00|Core',workouts:'Workouts'});A(s.startsWith('Sent to Orbit: 1 sleep, 0 workout')&&s.includes('typed word "Workouts"'));
// 45 nights with many stages, whichever end comes first
const lines=[...Array(45*90)].map((_,i)=>`${day(Math.floor(i/90))}T05:00:00+08:00|${day(Math.floor(i/90))}T05:04:00+08:00|Core`);A(lines.join('\n').length>190000);
for(const l of[lines,[...lines].reverse()]){s=send({sleep:l.join('\n')});const h=ask().health;A.equal(s,`Sent to Orbit: ${h.sleep.split('\n').length} sleep, 0 workout and 0 weight entries.`);A(h.sleep.length<=200000&&h.sleep.includes(day(0))&&h.sleep.split('\n').every(x=>x.split('|').length===3));const bytes=[...G.props].reduce((n,[k,v])=>n+k.length+Buffer.byteLength(v),0);A(bytes<450000,bytes);const r=ask({have:h.at});A.deepEqual(r.health,{at:h.at,same:true})}
send({sleep:lines[0]});A.equal([...G.props.keys()].filter(k=>/^health-\d/.test(k)).length,1);A.equal(ask({have:5}).health.sleep,lines[0]);
// Subjects, backups and the university sheet
a=ask();A.equal(a.subjects.length,4);A.deepEqual(a.subjects[2],{id:'sub3',n:'Leap',code:'GED0121',term:'Y1 - Midyear',c:'green'});A.equal(a.deadlines.find(x=>x.id==='p1').sid,'sub1');
const go=x=>JSON.parse(G.post(JSON.stringify({key:'k',...x})));A.equal(JSON.parse(G.post(JSON.stringify({key:'no',go:'list'}))).error,'key');
for(let i=0;i<75;i++){const d=new Date(Date.UTC(2026,8,20)+i*864e5);G.now=+d;A(go({go:'save',name:`orbit-${d.toISOString().slice(0,10)}.json`,data:'{"a":'+i+'}'}).ok)}
let fl=go({go:'list'}).files.map(x=>x.n);A.equal(fl.length,16,fl.join());A(fl.includes('orbit-2026-09-30.json')&&fl.includes('orbit-2026-10-31.json')&&fl.includes('orbit-2026-12-03.json')&&fl.includes('orbit-2026-11-20.json'),fl.join());
G.files.push({id:'own',name:'orbit-notes.txt',data:'mine',dir:'dir1',at:1,trash:false});go({go:'save',name:'orbit-2026-12-03.json',data:'{"again":1}'});fl=go({go:'list'}).files;A.equal(fl.filter(x=>x.n==='orbit-2026-12-03.json').length,1);A.equal(go({go:'open',id:fl.find(x=>x.n==='orbit-2026-12-03.json').id}).data,'{"again":1}');A(!G.files.find(f=>f.id==='own').trash);A(go({go:'open',id:'own'}).why.includes("isn't in the folder"));A(go({go:'save',name:'x.json',data:'1'}).error);
for(let i=0;i<7;i++){G.now+=1000;go({go:'save',name:'orbit-before-restore-'+i+'.json',data:'1'})}A.equal(go({go:'list'}).files.filter(x=>x.n.includes('before')).length,5);
G.books.b1=mock.book();let b=go({go:'sheet',id:'b1'});A.deepEqual(b.tabs.map(x=>x.n),['GPA Calculator','CURRICULUM PLAN','Grade Calculator']);const T=()=>G.books.b1.tabs['GPA Calculator'];
const w=(o,w,k=[])=>go({go:'sheet',id:'b1',ops:[{o,tab:'GPA Calculator',w,k}]}).results[o];
A(w('o1',[{r:10,c:13,v:'A',was:''}],[{r:10,c:10,v:'PSY1204'}]).ok);A.equal(T()[10][13],'A');A.equal(G.files.filter(f=>f.name.includes('before Orbit')).length,1);
A(w('o1',[{r:10,c:13,v:'F',was:''}]).ok);A.equal(T()[10][13],'A');A(w('o2',[{r:10,c:13,v:'B',was:''}]).why.includes('changed'));A(w('o3',[{r:10,c:14,v:4,was:4}]).why.includes('formula'));A(w('o4',[{r:11,c:13,v:'B',was:''},{r:10,c:13,v:'B',was:'C'}]).why);A.equal(T()[11][13],'');A(w('o5',[{r:10,c:13,v:'',was:'A'}],[{r:10,c:10,v:'PSY9999'}]).why);A.equal(T()[10][13],'A');A(w('o6',[{r:10,c:13,v:'',was:'A'}]).ok);A.equal(T()[10][13],'');A.equal(G.files.filter(f=>f.name.includes('before Orbit')).length,1);
A(go({go:'sheet',id:'zz'}).why.includes('permission'));console.log('helper ok');
