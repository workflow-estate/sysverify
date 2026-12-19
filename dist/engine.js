(function(g){
"use strict";
const primitive=x=>x===null||["string","boolean","number"].includes(typeof x)&& (typeof x!=="number"||Number.isFinite(x));
const same=(a,b)=>Object.is(a,b)||a===b;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const ops={eq:2,ne:2,lt:2,lte:2,gt:2,gte:2,not:1,and:-1,or:-1,add:2,sub:2,implies:2};
function expression(e,vars,depth=0){
 if(depth>40)throw Error("Expression nesting exceeds 40.");
 if(primitive(e)){if(typeof e==="string"&&e.startsWith("$")&&!own(vars,e.slice(1)))throw Error("Unknown variable "+e);return;}
 if(!obj(e)||Object.keys(e).length!==1) throw Error("Expected a literal, $variable or single-operator expression.");
 const [op]=Object.keys(e),a=e[op];if(!own(ops,op)||!Array.isArray(a)|| (ops[op]===-1?a.length<1:a.length!==ops[op]))throw Error("Invalid operator or argument count: "+op);
 a.forEach(x=>expression(x,vars,depth+1));
}
function evalExpr(e,s){
 if(primitive(e))return typeof e==="string"&&e.startsWith("$")?s[e.slice(1)]:e;
 const [op]=Object.keys(e),a=e[op].map(x=>evalExpr(x,s));
 const bool=x=>{if(typeof x!=="boolean")throw Error(op+" requires Boolean operands");return x;};
 const num=x=>{if(typeof x!=="number")throw Error(op+" requires numeric operands");return x;};
 switch(op){case"eq":return same(a[0],a[1]);case"ne":return !same(a[0],a[1]);case"not":return !bool(a[0]);case"and":return a.map(bool).every(Boolean);case"or":return a.map(bool).some(Boolean);case"implies":return !bool(a[0])||bool(a[1]);case"lt":return num(a[0])<num(a[1]);case"lte":return num(a[0])<=num(a[1]);case"gt":return num(a[0])>num(a[1]);case"gte":return num(a[0])>=num(a[1]);case"add":return num(a[0])+num(a[1]);case"sub":return num(a[0])-num(a[1]);}
}
function truth(e,s){const r=evalExpr(e,s);if(typeof r!=="boolean")throw Error("Guard/invariant must evaluate to Boolean.");return r;}
function validate(m){
 if(!obj(m)||typeof m.name!=="string"||!m.name.trim()||!obj(m.variables)||!obj(m.initial)||!Array.isArray(m.transitions)||!Array.isArray(m.invariants)||!m.invariants.length)throw Error("Required: name, variables, initial, transitions, nonempty invariants.");
 const ks=Object.keys(m.variables);if(!ks.length||ks.length>30||m.transitions.length>200||m.invariants.length>50)throw Error("Model exceeds limits: 1–30 variables, 200 transitions, 50 invariants.");
 for(const k of ks){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid variable name: "+k);
 let d=m.variables[k];if(!Array.isArray(d)||!d.length||d.length>100||!d.every(x=>primitive(x)&&!(typeof x==="string"&&x.startsWith("$")))||new Set(d).size!==d.length)throw Error("Invalid finite domain: "+k);
 if(!own(m.initial,k)||!d.some(x=>same(x,m.initial[k])))throw Error("Invalid initial value: "+k);}
 if(Object.keys(m.initial).length!==ks.length)throw Error("Initial state must specify exactly the defined variables.");
 let names=new Set();for(const t of m.transitions){if(!obj(t)||typeof t.name!=="string"||!t.name.trim()||names.has(t.name)||!obj(t.set)||!own(t,"when"))throw Error("Transitions need unique names, when and set.");names.add(t.name);expression(t.when,m.variables);for(const k of Object.keys(t.set)){if(!own(m.variables,k))throw Error("Unknown assignment: "+k);expression(t.set[k],m.variables);}}
 names=new Set();for(const i of m.invariants){if(!obj(i)||typeof i.name!=="string"||!i.name.trim()||names.has(i.name)||!own(i,"assert"))throw Error("Invariants need unique names and assert.");names.add(i.name);expression(i.assert,m.variables);}
 return m;
}
function check(m,limit=10000){
 validate(m);if(!Number.isInteger(limit)||limit<1||limit>100000)throw Error("State limit must be 1–100,000.");
 let ts=performance.now(),ks=Object.keys(m.variables),key=s=>JSON.stringify(ks.map(k=>s[k]));
 let states=[{s:{...m.initial},parent:-1,action:"Initial state",depth:0}],seen=new Map([[key(m.initial),0]]),violations=m.invariants.map(()=>null),edges=0,deadlocks=0,truncated=false,explored=0,deepest=0;
 for(let i=0;i<states.length;i++){
  let cur=states[i];explored++; deepest=Math.max(deepest,cur.depth);
  for(let j=0;j<m.invariants.length;j++)if(violations[j]===null&&!truth(m.invariants[j].assert,cur.s))violations[j]=i;
  let enabled=0;for(const t of m.transitions){
   if(!truth(t.when,cur.s))continue;
   const next={...cur.s};for(const [k,v] of Object.entries(t.set)){let x=evalExpr(v,cur.s);if(!m.variables[k].some(y=>same(x,y)))throw Error(t.name+" assigns "+JSON.stringify(x)+" outside domain of "+k);next[k]=x;}
   enabled++;edges++;let k=key(next);if(!seen.has(k)){if(states.length>=limit){truncated=true;continue;}seen.set(k,states.length);states.push({s:next,parent:i,action:t.name,depth:cur.depth+1});}
  }if(!enabled)deadlocks++;
 }
 let trace=i=>{const r=[];while(i>=0){const n=states[i];r.unshift({state:n.s,action:n.action});i=n.parent;}return r;};
 return {model:m.name,states:explored,edges,deadlocks,truncated,deepest,ms:Math.round(performance.now()-ts),properties:m.invariants.map((p,j)=>({name:p.name,status:violations[j]!==null?"failed":truncated?"unknown":"passed",trace:violations[j]===null?[]:trace(violations[j])}))};
}
const eq=(a,b)=>({eq:[a,b]}),and=(...x)=>({and:x}),or=(...x)=>({or:x}),not=x=>({not:[x]});
const provision=(fixed=false)=>({name:fixed?"Safe firmware rollout":"Firmware rollout race",variables:{phase:["idle","draining","updating","ready"],inFlight:[0,1],verified:[false,true]},initial:{phase:"idle",inFlight:0,verified:false},transitions:[
{name:"Accept workload",when:eq("$phase","idle"),set:{inFlight:1}},
{name:"Finish workload",when:eq("$inFlight",1),set:{inFlight:0}},
{name:"Begin drain",when:eq("$phase","idle"),set:{phase:"draining"}},
{name:"Apply firmware",when:fixed?and(eq("$phase","draining"),eq("$inFlight",0)):eq("$phase","draining"),set:{phase:"updating"}},
{name:"Verify firmware",when:eq("$phase","updating"),set:{verified:true}},
{name:"Return to service",when:eq("$phase","updating"),set:{phase:"ready"}},
{name:"Start next cycle",when:eq("$phase","ready"),set:{phase:"idle",verified:false}}].map(t=>fixed&&t.name==="Return to service"?{...t,when:and(eq("$phase","updating"),eq("$verified",true))}:t),
invariants:[{name:"No active workload during firmware update",assert:{implies:[eq("$phase","updating"),eq("$inFlight",0)]}},{name:"Ready implies firmware verified",assert:{implies:[eq("$phase","ready"),eq("$verified",true)]}}]});
const mutex=(fixed=false)=>({name:fixed?"Atomic lock acquisition":"Mutex check-then-set",variables:{a:["idle","checked","critical"],b:["idle","checked","critical"],lock:[false,true]},initial:{a:"idle",b:"idle",lock:false},transitions:["a","b"].flatMap(p=>[{name:p.toUpperCase()+" checks lock",when:and(eq("$"+p,"idle"),eq("$lock",false)),set:{[p]:"checked"}},{name:p.toUpperCase()+" acquires",when:fixed?and(eq("$"+p,"checked"),eq("$lock",false)):eq("$"+p,"checked"),set:{[p]:"critical",lock:true}},{name:p.toUpperCase()+" releases",when:eq("$"+p,"critical"),set:{[p]:"idle",lock:false}}]),invariants:[{name:"Mutual exclusion",assert:not(and(eq("$a","critical"),eq("$b","critical")))}]});
const secure=(fixed=false)=>({name:fixed?"Verified boot chain":"Secure boot bypass",variables:{stage:["reset","loaded","booted"],signed:[false,true],checked:[false,true]},initial:{stage:"reset",signed:false,checked:false},transitions:[{name:"Load signed image",when:eq("$stage","reset"),set:{stage:"loaded",signed:true}},{name:"Load untrusted image",when:eq("$stage","reset"),set:{stage:"loaded",signed:false}},{name:"Verify signature",when:and(eq("$stage","loaded"),eq("$signed",true)),set:{checked:true}},{name:"Boot image",when:fixed?and(eq("$stage","loaded"),eq("$checked",true)):eq("$stage","loaded"),set:{stage:"booted"}},{name:"Reboot",when:true,set:{stage:"reset",signed:false,checked:false}}],invariants:[{name:"Only authenticated images execute",assert:{implies:[eq("$stage","booted"),and(eq("$signed",true),eq("$checked",true))]}}]});
const examples={provision,mutex,secure};
const prompt=(description,code="")=>`You are a systems software verification engineer. Translate the following design into a SMALL finite-state abstraction for SysVerify. Return ONLY a valid JSON object, no markdown. Do not claim the abstraction proves the implementation. Model possible interleavings as separate atomic transitions. Include plausible safety invariants and failure paths. All variable domains must be arrays of unique finite primitive values. Use exactly this schema (example):
${JSON.stringify(mutex(),null,2)}
Expressions: literal null/string/number/boolean; "$variable" references; objects with one operator and argument array: eq, ne (any values); lt,lte,gt,gte,add,sub (numeric); and,or (one or more Boolean operands); not (one Boolean); implies (two Boolean operands). Guards and assertions must be Boolean. Assignments are simultaneous and reference the old state. All assignments must stay in declared domains, including on failure paths. Output at most 30 variables, 200 transitions, 50 invariants. No arbitrary code. Model only safety, not liveness. Use short descriptive names.
DESIGN:
${description}
${code?"CURRENT MODEL (optional context):\n"+code:""}`;
g.SysVerify={validate,check,examples,prompt};
if(typeof module!=="undefined")module.exports=g.SysVerify;
})(globalThis);
