// Who owes what: the breakdown in Bianx's example, odd centavos, and discounts larger than a part
const L=require('../web/public/logic.js'),A=require('assert'),i=(w,a)=>({w,a});
A.deepEqual(L.split([i('me',450),i('them',350),i('both',200)],100,0),{total:900,their:400,mine:500});
A.deepEqual(L.split([i('me',450),i('them',350)],100,60),{total:760,their:330,mine:430});
A.deepEqual(L.half(180),{total:180,their:90,mine:90});for(const a of[0.01,99.99,180.55,33.33]){const h=L.half(a);A.equal(L.cents(h.their+h.mine),a);A(Math.abs(h.their-h.mine)<0.011)}
A.deepEqual(L.split([i('me',500),i('them',20)],100,0),{total:420,their:0,mine:420});A.deepEqual(L.split([i('them',500),i('me',20)],100,0),{total:420,their:420,mine:0});
A.equal(L.split([i('me',50)],100,0).total,-50);A.equal(L.split([i('me',NaN)],0,0).total!==L.split([i('me',NaN)],0,0).total,true);
for(let n=0;n<2000;n++){const r=()=>Math.round(Math.random()*99999)/100,x=L.split([i('me',r()),i('them',r()),i('both',r())],r()/9,r()/9);A.equal(L.cents(x.mine+x.their),x.total)}
console.log('split ok');
