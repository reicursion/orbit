// Sleep times on a clock, sleep beside mood, and the deeper patterns
const I=require('../web/public/insight.js'),L=require('../web/public/logic.js'),A=require('assert'),t='2026-12-24';
let u=I.usualTime(['23:50','00:10','00:00']);A.equal(u.text,'00:00');A.equal(u.half,10);u=I.usualTime(['05:40','06:00',null,'06:20','05:50']);A.equal(u.text,'05:55');A.equal(u.n,4);A.equal(I.usualTime([null]),null);
let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,back=n=>[...Array(n)].map((_,i)=>L.addDays(t,-i));
let D={},load={};back(40).forEach((d,i)=>{const s=5+(i%5)*.75;D[d]={sleep:s,hi:Math.round(s-6),lo:Math.round(s-7),ir:s<6?3:1,en:3,ax:1,fa:2};load[d]=i%3?1:6});
const m=I.sleepMood({days:D,dates:back(90)});A.equal(m.usual,6.5);A(m.groups[0].avg.mood<m.groups[1].avg.mood&&m.groups[1].avg.mood<m.groups[2].avg.mood);A.equal(I.sleepMood({days:{},dates:back(9)}),null);
let r=I.deep({days:D,load,today:t});A(r.trends.some(x=>x.b==='mood'&&x.a==='sleep'&&x.up));A(r.trends.some(x=>x.b==='irritability'&&!x.up));A.equal(r.logged,39);
// Fatigue the day after a busy one
back(60).forEach((d,i)=>{const busy=i%4===0;load[d]=busy?7:1;D[d]={fa:2,sleep:6,hi:0,lo:0}});back(60).forEach(d=>{if(load[L.addDays(d,-1)]===7)D[d].fa=4});r=I.deep({days:D,load,today:t});A(r.after.some(x=>x.on==='The day after a busy one'&&x.key==='fa'&&x.a>x.b),JSON.stringify(r));
A.deepEqual(I.deep({days:{},load:{},today:t}).trends,[]);
let hits=0,any=0;for(let k=0;k<150;k++){const X={},W={};back(91).forEach(d=>{X[d]={sleep:5+rnd()*2,ir:Math.floor(rnd()*5),ax:Math.floor(rnd()*5),en:Math.floor(rnd()*5),fa:Math.floor(rnd()*5),hi:Math.floor(rnd()*4),lo:-Math.floor(rnd()*4),lift:rnd()<.4};W[d]=rnd()*8});const z=I.deep({days:X,load:W,today:t}),n=z.trends.length+z.after.length;hits+=n;any+=n>0}
console.log('false finds per 90 random days',hits/150,any/150);A(hits/150<.5);console.log('deep ok');
