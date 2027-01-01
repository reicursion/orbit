const L=globalThis.L=require('../web/public/logic.js');globalThis.Insight=require('../web/public/insight.js');const S=require('../web/public/study.js'),A=require('assert');L.setZone('Asia/Manila');
const at=(d,t)=>Date.parse(`${d}T${t}:00+08:00`),H=36e5,x=(d,a,b,sub='s',g)=>({id:d+a,d,s:at(d,a),e:at(d,b),sub,g:g||d+a});
A.equal(S.studied([x('2026-12-20','10:00','11:30')]),1.5*H);
A.deepEqual(S.bySubject([x('2026-12-20','10:00','11:00'),x('2026-12-20','12:00','14:00','b')]).map(y=>y.sub),['b','s']);
let q=S.sittings([x('2026-12-20','10:30','11:00','s','g'),x('2026-12-20','10:00','10:20','s','g')]);A.equal(q.length,1);A.equal(q[0].ms,50*6e4);A.equal(q[0].s,at('2026-12-20','10:00'));
q=S.byHour([x('2026-12-20','10:50','12:10')]);A.deepEqual(q.map(([h,l])=>[(h-at('2026-12-20','10:00'))/H,Math.round(l[0].ms/6e4)]),[[0,10],[1,60],[2,10]]);
A(S.facing(0,0)>.99&&S.facing(180,0)<-.99&&S.facing(-178,3)<-.9&&S.facing(90,0)<.01&&S.facing(0,85)<.1&&S.facing(60,0)>.4);
const days={},list=[];for(let i=0;i<60;i++){const d=L.addDays('2026-12-23',-i),short=i%3===0;days[d]={d,sleep:short?3:6,en:3,hi:0,lo:0};list.push({id:'n'+i,g:'n'+i,d,s:at(d,'22:10'),e:at(d,'22:10')+(short?1:3)*H*(1+(i%4)*.05),sub:i%5?'a':'b'})}
let r=S.studyLook({list,days,today:'2026-12-23',span:30});A.equal(r.n,30);A(r.before>0);A.equal(r.hours.from,22);A.equal(r.hours.to,1);A.equal(r.pairs[0].on,'after a short night');A(r.pairs[0].a<r.pairs[0].b);
r=S.studyLook({list:list.slice(0,40),days,today:'2026-12-23',span:30});A.equal(r.before,null);
r=S.studyLook({list:[],days,today:'2026-12-23',span:30});A.equal(r.total,0);A.equal(r.longest,null);
console.log('study ok');
