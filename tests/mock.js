(()=>{const get=()=>JSON.parse(sessionStorage.db||'{}');const subs=[];window.writes=0;
const put=(d)=>{sessionStorage.db=JSON.stringify(d);subs.forEach(f=>f())};
const snap=(id,v)=>({id,exists:!!v,data:()=>v&&Object.freeze(structuredClone(v)),metadata:{fromCache:false}});
const chk=async()=>{await new Promise(r=>setTimeout(r,20));if(window.FAIL)throw{code:'revoked'}};
const doc=(p)=>{if(p.split('/').length%2)throw TypeError(p);return{id:p.split('/').pop(),path:p,collection:(c)=>col(p+'/'+c),
get:async()=>{await chk();return snap(p.split('/').pop(),get()[p])},set:async(v)=>{await chk();writes++;put({...get(),[p]:v})},
update:async(v)=>{await chk();const d=get();if(!d[p])throw{code:'invalid_argument'};writes++;put({...d,[p]:{...d[p],...v}})},delete:async()=>{await chk();const d=get();delete d[p];put(d)}}};
const col=(p,o=[],w=[],n=1e9)=>{if(p.split('/').length%2==0)throw TypeError(p);const run=()=>{const d=get();let r=Object.keys(d).filter(k=>k.startsWith(p+'/')&&k.split('/').length===p.split('/').length+1).map(k=>snap(k.split('/').pop(),d[k]));
for(const[f,,v]of w)r=r.filter(x=>x.data()[f]<=v);if(o[0])r.sort((a,b)=>(a.data()[o[0]]<b.data()[o[0]]?1:-1));r=r.slice(0,n);return{docs:r,size:r.length,empty:!r.length,metadata:{fromCache:false}}};
return{doc:(i)=>doc(p+'/'+i),orderBy:(...a)=>col(p,a,w,n),where:(...a)=>col(p,o,[...w,a],n),limit:(m)=>col(p,o,w,m),get:async()=>{await chk();return run()},onSnapshot:(f)=>{const g=()=>f(run());subs.push(g);setTimeout(g,10)}}};
window.saved=[];window.claude={use:async(n)=>({db:{doc,collection:col},user:{id:async()=>'u1'},downloads:{save:async(f)=>{saved.push(f);return{status:'saved'}}}})[n]||null}})();
