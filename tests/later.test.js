// SPayLater: the bill dates, the payments of a purchase, and what each bill adds up to
global.L=require('../web/public/logic.js');const T=require('../web/public/later.js'),A=require('assert'),P=(()=>{Object.assign(global,require('../web/public/tasks.js'));return require('../web/public/plan-money.js')})();
const due=(s)=>T.laterBill(s).due;A.deepEqual(T.laterBill('2026-12-24'),{from:'2026-11-25',to:'2026-12-24',due:'2027-01-05'});A.equal(due('2026-12-25'),'2027-02-05');A.equal(due('2027-01-01'),'2027-02-05');A.equal(due('2027-02-28'),'2027-04-05');A.equal(T.laterBill('2027-01-24',-1).due,'2027-01-05');A.equal(T.dueAfter('2026-12-05',2),'2027-02-05');
const parts=(x)=>T.laterParts(x).map(p=>[p.due,p.a]);A.deepEqual(parts({a:418.9,c:'2026-12-20',sp:{n:3}}),[['2027-01-05',139.63],['2027-02-05',139.63],['2027-03-05',139.64]]);A.deepEqual(parts({a:59.5,c:'2026-12-26'}),[['2027-02-05',59.5]]);A.deepEqual(parts({a:300,c:'2026-12-20',sp:{n:3,first:'2027-02-05'}}).map(x=>x[0]),['2027-02-05','2027-03-05','2027-04-05']);
A.equal(L.sum(T.laterParts({a:1000.01,c:'2026-12-20',sp:{n:3}})),1000.01);
const lamp={id:'a',n:'Lamp',a:660,c:'2026-12-12',t:10,sp:{n:3}},mug={id:'b',n:'Mug',a:180,c:'2026-12-28',t:20},boots={id:'c',n:'Boots',a:299,k:2,of:3,due:'2027-01-05',t:30};
const go=(o={})=>T.laterBook({buys:[lamp,mug],typed:[boots],marks:new Map(),today:'2027-01-01',...o}),amounts=(b)=>b.coming.map(x=>[x.due,x.a]);
let b=go();A.equal(b.closed,'2027-01-05');A.equal(b.open,'2027-02-05');A.deepEqual(amounts(b),[['2027-01-05',519],['2027-02-05',699],['2027-03-05',220]]);A.equal(b.bills[0].open,false);A.equal(b.bills[1].open,true);A.deepEqual(b.bills[0].items.map(x=>[x.e.x.n,x.p.k]),[['Boots',2],['Lamp',1]]);
// What the app says counts, plus what was bought after it was typed
const m=(k,v)=>new Map([['sp-'+k,v]]);A.deepEqual(amounts(go({marks:m('2027-01-05',{said:1118,saidAt:40,saidOn:'2027-01-01'})}))[0],['2027-01-05',1118]);
b=go({buys:[lamp,mug,{id:'d',n:'Fan',a:90,c:'2027-01-02',t:60}],marks:m('2027-02-05',{said:800,saidAt:50,saidOn:'2027-01-01'}),today:'2027-01-02'});A.deepEqual(amounts(b)[1],['2027-02-05',890]);A.equal(b.bills[1].sum,789);
// Paid, paid early and returned
b=go({marks:m('2027-01-05',{paid:true,at:70})});A.deepEqual(amounts(b).map(x=>x[0]),['2027-02-05','2027-03-05']);A.equal(b.all[0].left,440);A.equal(b.bills[0].paidAt,70);
b=go({buys:[{...lamp,sp:{n:3,early:'2027-01-01',kept:0,at:80}},mug]});A.deepEqual(amounts(b),[['2027-01-05',299],['2027-02-05',479]]);A.equal(b.all[0].rest,660);
b=go({buys:[{...lamp,sp:{n:3,gone:'2027-01-06',kept:1,at:80}}],typed:[],today:'2027-01-06',marks:m('2027-01-05',{paid:true,at:75})});A.deepEqual(amounts(b),[]);A.equal(b.bills[0].a,220);A.equal(b.all[0].rest,440);
b=go({buys:[{...lamp,sp:{n:3,gone:'2027-01-01',kept:0,at:80}}],typed:[],marks:m('2027-01-05',{said:500,saidAt:40,saidOn:'2027-01-01'})});A.deepEqual(amounts(b),[['2027-01-05',280]]);
// A bill long past counts as paid
A.equal(T.laterBook({buys:[lamp],typed:[],marks:new Map(),today:'2027-02-26'}).all[0].left,220);
// The Plan takes off each bill, and what was paid after you typed what you have
const plan=(later)=>P.planMoney({bal:{MariBank:{a:5000,t:100,d:'2027-01-01'}},spends:[],flows:[],atome:[],later,to:'2027-02-10',today:'2027-01-01'});
let p=plan([{key:'sp-1',due:'2027-01-05',a:1000,open:false},{key:'sp-2',due:'2027-02-05',a:500,open:true},{key:'sp-3',due:'2027-03-05',a:200,open:true}]);A.equal(p.end,3500);A.deepEqual(p.lines.map(x=>[x.kind,x.a,x.open]),[['later',-1000,false],['later',-500,true]]);
p=plan([{key:'sp-1',due:'2027-01-05',a:1000,paid:true,paidAt:150},{key:'sp-0',due:'2026-12-05',a:700,paid:true,paidAt:50}]);A.equal(p.start,4000);A.equal(p.lines.length,0);
const S=require('../web/public/sort.js');const sp=S.asSpend||S.Sorter?.asSpend;for(const t of ['desk fan 750 spay','desk fan 750 spaylater','desk fan 750 with spay later'])A.deepEqual([sp(t).n,sp(t).a,sp(t).p],['Desk fan',750,'SPayLater'],t);
console.log('later ok');
