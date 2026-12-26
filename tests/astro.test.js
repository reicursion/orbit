// Birth charts against two published ones, time formats and week starts
const A=require('assert'),L0=require('../web/public/logic.js'),S=require('../web/public/astro.js'),vm=require('vm'),fs=require('fs'),L=L0.tm?L0:global.L;
const box={Date,Number,Math};box.window=box;box.globalThis=box;box.self=box;vm.runInNewContext(fs.readFileSync(__dirname+'/../web/public/lib/astronomy.js','utf8'),box);const E=box.Astronomy;
const near=(c,b,sign,deg)=>{const lon=b==='Rising'?c.up.asc:c.planets.find(p=>p.b===b).lon,want=S.SIGNS.indexOf(sign)*30+deg;A(Math.abs(lon-want)<.1,`${b} ${lon} ${want}`)};
let c=S.chart(E,{ms:Date.parse('1961-07-01T18:45Z'),lat:52.83,lng:.5,timed:true});near(c,'Rising','Sagittarius',18.4);near(c,'Moon','Aquarius',25.03);near(c,'Sun','Cancer',9.67);
c=S.chart(E,{ms:Date.parse('1879-03-14T10:50Z'),lat:48.4,lng:10,timed:true});near(c,'Rising','Cancer',11.63);near(c,'Moon','Sagittarius',14.52);near(c,'Sun','Pisces',23.5);
const d=Date.parse('1995-06-15T04:00Z');c=S.chart(E,{ms:d,d0:d-43200000,d1:d+43200000,timed:false});A.equal(c.up,null);A.equal(c.planets[0].house,null);
const h=S.horoscope(E,d,'2026-12-26',2,c);A.deepEqual(S.horoscope(E,d,'2026-12-26',2,c),h);A.equal(h.from,'sun');
const all=JSON.stringify([S.AREA,S.TOUCH,S.SMALL])+fs.readFileSync(__dirname+'/../web/public/tarot.js','utf8').replace(/^\/\/.*$/gm,'');A(!/\b(money|medicine|medication|meds|doctor|diagnos|invest|quit|debt|salary)\b/i.test(all));
const t=JSON.parse(fs.readFileSync(__dirname+'/../web/public/lib/cities.json','utf8'));A(t.c.length>1500);t.z.forEach(z=>new Intl.DateTimeFormat('en',{timeZone:z}));A(t.c.every(x=>Math.abs(x[2])<=90&&Math.abs(x[3])<=180&&t.k[x[1]]&&t.z[x[4]]));
A.equal(L.week('2026-12-27',0).from,'2026-12-21');L.setWeek(0);A.equal(L.week('2026-12-27',0).from,'2026-12-27');A.equal(L.week('2026-12-26',-1).from,'2026-12-13');L.setWeek(1);
A.equal(L.tm('20:05'),'20:05');L.setTwelve(true);A.equal(L.tm('20:05'),'8:05 PM');A.equal(L.tm('00:00',true),'12 AM');L.setTwelve(false);console.log('astro ok');
