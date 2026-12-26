const I=require('/home/claude/life/kit/public/insight.js'),L=require('/home/claude/life/kit/public/logic.js'),A=require('assert');
A.deepEqual(I.foods('2 cups of rice and adobo, iced coffee'),['rice','adobo','iced coffee']);A.deepEqual(I.words("I didn't sleep, work was stressful. Work!"),['sleep','work','stressful']);
const today='2026-12-23',days={},foods=[],spends=[];let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
for(let i=0;i<60;i++){const d=L.addDays(today,-i),short=i%4===0,gym=i%3===1;days[d]={d,sleep:(short?4:6)+rnd()*.3,ir:short?2+(rnd()<.5?1:0):(rnd()<.4?1:0),hi:rnd()<.5?1:0,lo:0,lift:gym||undefined,jr:short?'work was stressful':'played games'};foods.push({n:'Rice and '+(i%2?'egg':'adobo'),d,t:1});const c=d;spends.push({n:'Milk tea',a:i<30?100:200,cat:'Food',k:i%2?'Impulse':'Planned',d,c,t:new Date(d+'T23:00:00+08:00').getTime()})}
let r=I.look({days,foods,spends,today,span:30});console.log(JSON.stringify(r,null,1).slice(0,3500));
A(r.pairs.some(p=>p.on==='after a short night'&&p.key==='ir'));A(!r.pairs.some(p=>p.on.includes('workout')&&p.key==='ir'&&p.strength>8));A.equal(r.spend.total,3000);A.equal(r.facts.find(f=>f.key==='spent').before,6000);A.deepEqual(r.spend.hours,{from:18,to:0,n:15,of:15});
// pure noise should rarely produce findings
let hits=0;for(let k=0;k<200;k++){const D={};for(let i=0;i<30;i++){const d=L.addDays(today,-i);D[d]={sleep:5+rnd()*2,ir:Math.floor(rnd()*3),ax:Math.floor(rnd()*3),en:Math.floor(rnd()*4),fa:Math.floor(rnd()*3),hi:Math.floor(rnd()*3),lo:-Math.floor(rnd()*3),lift:rnd()<.4}}hits+=I.look({days:D,foods:[],spends:[],today,span:30}).pairs.length}console.log('false finds per 30 random days',hits/200);
A.equal(I.look({days:{},foods:[],spends:[],today,span:7}).pairs.length,0);console.log('insight ok')
