const L=globalThis.L=require('../web/public/logic.js');const M=require('../web/public/mind.js');globalThis.readDate=M.readDate;
const {healthTime:t,readHealth:r0,healthPatch:p0}=require('../web/public/health.js'),p=(...a)=>{const o=p0(...a);for(const k of['lifth','cardioh','danceh'])delete o[k];return o},r=(...a)=>{const o=r0(...a);for(const d in o){delete o[d].bt;delete o[d].wu}return o},A=require('assert'),N='2026-12-23',want=Date.parse('2026-12-23T05:40Z')/6e4;
for(const x of['2026-12-23T05:40:00+08:00','2026-12-23 05:40','Dec 23, 2026 at 5:40\u202fAM','23 Dec 2026 at 05:40','December 23, 2026 at 5:40:10 AM','12/23/26, 5:40 AM','23/12/2026, 05:40','23.12.2026 05:40'])A.equal(t(x,N),want,x);
A.equal(t('3/1/2026, 05:40','2026-01-03'),Date.parse('2026-01-03T05:40Z')/6e4);A.equal(t('1/3/2026, 05:40','2026-01-03'),Date.parse('2026-01-03T05:40Z')/6e4);A.equal(t('12:10 AM','x'),null);A.equal(t('Dec 23, 2026 at 12:10 AM',N)%1440,10);A.equal(t('',N),null);
const z=(d,h)=>`2026-12-${d}T${h}:00+08:00`;
// Watch stages, an overlapping phone entry, awake left out
let s=[[23,'06:00',23,'07:00','Core'],[23,'07:00',23,'08:00','Deep'],[23,'08:00',23,'08:10','Awake'],[23,'08:10',23,'11:00','REM'],[23,'05:30',23,'11:10','In Bed'],[23,'06:30',23,'07:30','Asleep'],[22,'06:00',22,'11:15','Core'],[21,'09:00',21,'11:00','Core']].map(([a,b,c,d,v])=>`${z(a,b)}|${z(c,d)}|${v}`).join('\n');
let g=r({sleep:s,workouts:`${z(23,'02:00')} | Dance\n${z(23,'13:00')}|Traditional Strength Training\n${z(22,'12:00')}|Outdoor Run\n${z(23,'14:00')}|Yoga\n${z(22,'15:00')}|Cardio Dance`},N,9);
A.deepEqual(g,{'2026-12-23':{sleep:4.8333,slk:'Recorded',lift:true,yoga:true},'2026-12-22':{sleep:5.25,slk:'Recorded',cardio:true,dance:true},'2026-12-21':{sleep:2,slk:'Recorded'}});
A.deepEqual(r({sleep:`${z(22,'23:40')}|${z(23,'06:45')}|In Bed`},N,9),{'2026-12-23':{sleep:7.0833,slk:'Estimate'}});
A.deepEqual(r({sleep:`${z(23,'06:00')}|${z(23,'07:00')}|3\n${z(23,'07:00')}|${z(23,'07:30')}|2\n${z(23,'06:00')}|${z(23,'08:00')}|0`},N,9),{'2026-12-23':{sleep:1,slk:'Recorded'}});
A.deepEqual(r({sleep:'junk\n|||\nx|y|z'},N,9),{});A.deepEqual(r({},N,9),{});
const h={sleep:5,slk:'Recorded'};A.deepEqual(p({},h),{sleep:5,slk:'Recorded',slh:5});A.deepEqual(p({sleep:4},h),{});A.deepEqual(p({sleep:4,slh:4},h),{sleep:5,slk:'Recorded',slh:5});A.deepEqual(p({sleep:6,slh:6},h),{});A.deepEqual(p({sleep:null,slh:4},h),{});A.deepEqual(p({sleep:3,slh:4},h),{});A.deepEqual(p({lift:null},{lift:true,dance:true}),{dance:true});
// Up to 90 days, a cut-off oldest night, and weight
const nights=n=>[...Array(n)].map((_,i)=>`${z(23-i,'05:00')}|${z(23-i,'10:00')}|Core`).join('\n');A.equal(Object.keys(r({sleep:nights(7)},N,9,690)).length,7);{const far=[...Array(120)].map((_,i)=>{const d=L.addDays(N,-i);return`${d}T05:00:00+08:00|${d}T10:00:00+08:00|Core`}).join('\n'),k=Object.keys(r({sleep:far},N,9,690)).sort();A.equal(k.length,90);A.equal(k[0],L.addDays(N,-89))}
const cut=`${z(21,'09:35')}|${z(21,'11:00')}|Core\n${z(22,'05:00')}|${z(22,'10:00')}|Core`;A.deepEqual(Object.keys(r({sleep:cut},N,9,570)),['2026-12-22']);A.equal(Object.keys(r({sleep:cut},N,9,900)).length,2);
A.deepEqual(r({weight:`${z(23,'12:00')}|60.44|kg\n${z(23,'10:00')}|61|kg\n${z(22,'12:00')}|132.3|lb\n${z(21,'12:00')}|60,5 kg\n${z(23,'03:00')}|59.9\n${z(20,'12:00')}|7|kg\n${z(20,'12:00')}|x`},N,9),{'2026-12-23':{wt:60.4},'2026-12-22':{wt:59.9},'2026-12-21':{wt:60.5}});
A.deepEqual(p({},{wt:60}),{wt:60,wth:60});A.deepEqual(p({wt:61},{wt:60}),{});A.deepEqual(p({wt:61,wth:61},{wt:60}),{wt:60,wth:60});A.deepEqual(p({wt:null,wth:61},{wt:60}),{});A.deepEqual(p({wt:62,wth:61},{wt:60}),{});
console.log('health ok');

// Calories burned: units, grouping, one workout logged by two apps, and never over your own number
{const e=require('../web/public/health.js').readEnergy;A.deepEqual(['312 kcal','312.5','1,305.4 kJ','1.305,4 kJ','312,5 kcal','312.125 kcal','1,305 kcal','1306000 J','','Yoga','0','99999','1 305 kcal'].map(e),[312,313,312,312,313,312,1305,312,null,null,null,null,1305]);
const w=`${z(23,'13:00')}|Traditional Strength Training|250 kcal\n${z(23,'13:04')}|Functional Strength Training|300 kcal\n${z(23,'15:00')}|Core Training|50\n${z(23,'16:00')}|Outdoor Walk\n${z(22,'16:00')}|Outdoor Run|400 kcal\n${z(22,'20:00')}|Walk|100 kcal`;
A.deepEqual(r({workouts:w},N,9),{'2026-12-23':{lift:true,kl:350,cardio:true},'2026-12-22':{cardio:true,kc:500}});
A.deepEqual(p({},{lift:true,kl:350}),{lift:true,kl:350,klh:350});A.deepEqual(p({lift:null},{lift:true,kl:350}),{});A.deepEqual(p({lift:true},{lift:true,kl:350}),{kl:350,klh:350});A.deepEqual(p({lift:true,kl:200},{lift:true,kl:350}),{});A.deepEqual(p({lift:true,kl:200,klh:200},{lift:true,kl:350}),{kl:350,klh:350});A.deepEqual(p({lift:true,kl:350,klh:350},{lift:true,kl:50}),{});A.deepEqual(p({lift:true,kl:null,klh:350},{lift:true,kl:350}),{});}
console.log('burned ok');

// Asleep and awake times: the longest sleep's own, and never over yours
{const g=r0({sleep:s},N,9);A.deepEqual([g['2026-12-23'].bt,g['2026-12-23'].wu],['06:00','11:00']);A.deepEqual([g['2026-12-22'].bt,g['2026-12-22'].wu],['06:00','11:15']);const o={bt:'06:00',wu:'11:00'};
let x=p({},o);A.equal(x.bt,'06:00');A.equal(x.wu,'11:00');A.equal(p({...x},{bt:'06:10',wu:'11:00',sleep:4.8}).bt,'06:10');A.equal('bt' in p({bt:'05:00',wu:'10:00'},o),false);}
console.log('times ok');
A.deepEqual(p0({lift:true,dance:null},{lift:true,dance:true}),{lifth:true,danceh:true});A.deepEqual(p0({lift:true,lifth:true},{lift:true}),{});
