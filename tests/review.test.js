// Days between sessions: where each stretch starts, averages
const I=require('../web/public/insight.js'),L=require('../web/public/logic.js'),A=require('assert');
const days={},put=(d,x)=>days[d]={d,...x};for(let i=0;i<30;i++)put(L.addDays('2026-11-19',-i),{hi:-1,lo:-1,sleep:4});for(let d='2026-11-20';d<'2026-12-18';d=L.addDays(d,1))put(d,{hi:1,lo:-1,sleep:6,jr:d<'2026-11-25'?'thesis again, tired':'fine'});put('2026-11-22',{hi:3,lo:-3,jr:'thesis'});put('2026-12-18',{hi:2,lo:2,lift:true});
const S=[{d:'2026-12-18',sum:'Thesis and sleep'},{d:'2026-11-20',sum:'We discussed your thesis.',ahead:'',steps:[{n:'Rest',t:'Ask for thesis help.'}]},{d:'2027-02-01',sum:'later'}],g=I.gaps({days,sessions:S,today:'2026-12-20'});
A.deepEqual(g.map(x=>[x.from,x.to,x.start,x.logged]),[['2026-10-21','2026-11-19',null,30],['2026-11-20','2026-12-17','2026-11-20',28],['2026-12-18','2026-12-20','2026-12-18',1]]);
A.equal(g[0].avg.mood.v,-1);A.equal(g[1].avg.mood.v,0);A.equal(g[1].avg.sleep.v,6);A.deepEqual(g[1].top,{d:'2026-11-22',v:3});A.deepEqual(g[1].low,{d:'2026-11-22',v:-3});A.equal(g[2].active,1);A.equal(g[2].avg.sleep,null);
A.deepEqual(I.gaps({days,sessions:[],today:'2026-12-20'}),[]);
A.equal(I.gaps({days:{},sessions:[{d:'2026-12-20'},{d:'2026-12-20'}],today:'2026-12-20'}).length,2);console.log('review ok');
