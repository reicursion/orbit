const {splitSession:s,splitSteps:t,readDate:r}=require('../web/public/mind.js'),A=require('assert'),L=require('../web/public/logic.js'),T='2026-12-23';
const want={d:'2026-12-18',sum:'You talked about sleep.\n\nWork came up too.',ahead:'A busy January.',steps:['Set an alarm','Email the clinic about the form','Walk twice']};
const eq=(x)=>{const{found,...o}=s(x,T);A(o.steps.every(y=>!y.t));o.steps=o.steps.map(y=>y.n);A.deepEqual(o,want);A.equal(found,4)};
eq('Date\nDecember 18, 2026\n\nSession Summary\nYou talked about sleep.\n\nWork came up too.\n\nLooking Ahead\nA busy January.\n\nNext Steps\n1. Set an alarm\n2. Email the clinic\nabout the form\n3. Walk twice');
eq('**Date:** Dec 18, 2026\r\n## Session summary:\r\nYou talked about sleep.\r\n\r\nWork came up too.\r\n**Looking ahead**\r\nA busy January.\r\n**Next steps:**\r\n- Set an alarm\r\n- Email the clinic about the form\r\n- Walk twice');
eq('DATE: 2026-12-18\nSUMMARY: You talked about sleep.\n\nWork came up too.\nLOOKING AHEAD: A busy January.\nNEXT STEPS: 1. Set an alarm 2. Email the clinic about the form 3. Walk twice');
eq('Date 18 December\nSession summary\nYou talked about sleep.\n\nWork came up too.\nLooking ahead\nA busy January.\nNext steps (3)\nSet an alarm\nEmail the clinic about the form\nWalk twice');
A.equal(s('Session summary\nLooking ahead, you feel hopeful.\nDates with friends help.\nLooking ahead\nx',T).sum,'Looking ahead, you feel hopeful.\nDates with friends help.');
A.equal(s('Friday, December 18th, 2026\nSession summary\nhi',T).d,'2026-12-18');A.equal(s('just some text',T).found,0);
for(const[a,b]of[['12/18/2026','2026-12-18'],['18/12/2026','2026-12-18'],['18th of December 2026','2026-12-18'],['Dec 30','2025-12-30'],['Feb 30, 2026',''],['March 3, 2026 at 4:00 PM','2026-03-03'],['3 may 2026','2026-05-03']])A.equal(r(a,T),b,a);
A.deepEqual(t('☐ One\n☐ Two'),['One','Two']);A.deepEqual(t(''),[]);A.deepEqual(t('2 walks a week\nSleep by 6'),['2 walks a week','Sleep by 6']);
// Old scales
A.deepEqual([-3,-2,-1,0,1,2,3].map(v=>L.today5({hi:v}).hi),[-4,-3,-1,0,1,3,4]);A.deepEqual([0,1,2,3].map(v=>L.today5({ir:v}).ir),[0,2,3,5]);
A.deepEqual(L.today5({hi:3,hi2:2,en:1,fa:3,fa2:null,lo:null,sleep:5}),{hi:2,hi2:2,en:2,fa:null,fa2:null,lo:null,sleep:5});A.equal(L.today5(undefined),undefined);A.deepEqual(L.keep5({hi:4,sleep:6}),{hi2:4,sleep:6});
{const{readSteps:q,pairSteps:p,stepsBox:x}=require('../web/public/mind.js'),W=[{n:'Confirm the plan with your clinic',t:'Contact the clinic within the next week to confirm the plan, and ask about the schedule.'},{n:'Schedule the tests',t:'Arrange the appointments within two weeks. Bring the results to your next visit.'}],[a,c]=W;
const flat=`${a.n}\n${a.t}\n${c.n}\n${c.t}`;for(const v of[flat,flat.replace(/\n/g,'\n\n'),`Small, gentle actions to carry into your week\n0 of 2 completed\n${flat}`,`1. ${a.n}\n${a.t}\n2. ${c.n}\n${c.t}`,`- **${a.n}**\n${a.t}\n- **${c.n}**\n${c.t}`,x(W)])A.deepEqual(q(v),W,v);
A.deepEqual(q(x([{n:'Walk'},a])),[{n:'Walk'},a]);A.deepEqual(q('One\nTwo'),[{n:'One'},{n:'Two'}]);A.deepEqual(p([{n:a.n,done:true},{n:a.t,done:false},{n:'Walk',done:false}]),[{...a,done:true},{n:'Walk',done:false}]);
const z=s(`Date: Dec 18, 2026\nLooking ahead\nA calm week.\nNext Steps for You\nSmall, gentle actions to carry into your week\n0 of 2 completed\n${flat}`,T);A.deepEqual(z.steps,W);A.equal(z.ahead,'A calm week.');}
console.log('mind ok');
