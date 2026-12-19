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
 if(!obj(m)||typeof m.name!=="string"||!m.name.trim()||!obj(m.variables)||!obj(m.initial)||!Array.isArray(m.transitions)||!Array.isArray(m.invariants))throw Error("Required: name, variables, initial, transitions, invariants (may be empty if another property is defined).");
 const ks=Object.keys(m.variables);if(!ks.length||ks.length>30||m.transitions.length>200||m.invariants.length>50)throw Error("Model exceeds limits: 1–30 variables, 200 transitions, 50 invariants.");
 for(const k of ks){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid variable name: "+k);
 let d=m.variables[k];if(!Array.isArray(d)||!d.length||d.length>100||!d.every(x=>primitive(x)&&!(typeof x==="string"&&x.startsWith("$")))||new Set(d).size!==d.length)throw Error("Invalid finite domain: "+k);
 if(!own(m.initial,k)||!d.some(x=>same(x,m.initial[k])))throw Error("Invalid initial value: "+k);}
 if(Object.keys(m.initial).length!==ks.length)throw Error("Initial state must specify exactly the defined variables.");
 let names=new Set();for(const t of m.transitions){if(!obj(t)||typeof t.name!=="string"||!t.name.trim()||names.has(t.name)||!obj(t.set)||!own(t,"when"))throw Error("Transitions need unique names, when and set.");names.add(t.name);expression(t.when,m.variables);for(const k of Object.keys(t.set)){if(!own(m.variables,k))throw Error("Unknown assignment: "+k);expression(t.set[k],m.variables);}}
 names=new Set();for(const i of m.invariants){if(!obj(i)||typeof i.name!=="string"||!i.name.trim()||names.has(i.name)||!own(i,"assert"))throw Error("Invariants need unique names and assert.");names.add(i.name);expression(i.assert,m.variables);}
 const groups=[["covers","reach"],["progress","trigger"]];
 for(const [field,expr] of groups){if(!own(m,field))continue;
  if(!Array.isArray(m[field])||m[field].length>50)throw Error(field+" must be an array of at most 50 properties.");
  for(const p of m[field]){if(!obj(p)||typeof p.name!=="string"||!p.name.trim()||names.has(p.name)||!own(p,expr))throw Error("Invalid or duplicate "+field+" property.");names.add(p.name);expression(p[expr],m.variables);if(field==="progress"){if(!own(p,"goal"))throw Error("Progress requires goal.");expression(p.goal,m.variables);}}}
 if(own(m,"deadlock")){if(!obj(m.deadlock)||!own(m.deadlock,"terminal"))throw Error("deadlock requires a terminal expression.");expression(m.deadlock.terminal,m.variables);}
 if(!m.invariants.length&&!m.covers?.length&&!m.progress?.length&&!own(m,"deadlock"))throw Error("At least one property is required.");
 return m;
}
function check(m,limit=10000){
 validate(m);if(!Number.isInteger(limit)||limit<1||limit>100000)throw Error("State limit must be 1–100,000.");
 const ts=performance.now(),ks=Object.keys(m.variables),key=s=>JSON.stringify(ks.map(k=>s[k])), progress=m.progress||[],covers=m.covers||[];
 const states=[{s:{...m.initial},parent:-1,action:"Initial state",depth:0}],seen=new Map([[key(m.initial),0]]),violations=m.invariants.map(()=>null),reached=covers.map(()=>null);
 let edges=0,deadlocks=0,unexpected=null,truncated=false,explored=0,deepest=0;
 const graph=[], reverse=[]; // allocated only for temporal checking
 const enabledCount=[];
 for(let i=0;i<states.length;i++){
  const cur=states[i];explored++;deepest=Math.max(deepest,cur.depth);
  for(let j=0;j<m.invariants.length;j++)if(violations[j]===null&&!truth(m.invariants[j].assert,cur.s))violations[j]=i;
  for(let j=0;j<covers.length;j++)if(reached[j]===null&&truth(covers[j].reach,cur.s))reached[j]=i;
  let enabled=0;if(progress.length)graph[i]=[];
  for(const t of m.transitions){
   if(!truth(t.when,cur.s))continue;
   const next={...cur.s};for(const [k,v] of Object.entries(t.set)){let x=evalExpr(v,cur.s);if(!m.variables[k].some(y=>same(x,y)))throw Error(t.name+" assigns "+JSON.stringify(x)+" outside domain of "+k);next[k]=x;}
   enabled++;edges++;const k=key(next);
   if(!seen.has(k)){if(states.length>=limit){truncated=true;continue;}seen.set(k,states.length);states.push({s:next,parent:i,action:t.name,depth:cur.depth+1});}
   if(progress.length){const to=seen.get(k);graph[i].push({to,action:t.name});(reverse[to]??=[]).push(i);}
  }
  enabledCount[i]=enabled;
  if(!enabled){deadlocks++;if(m.deadlock&&unexpected===null&&!truth(m.deadlock.terminal,cur.s))unexpected=i;}
 }
 const trace=i=>{const r=[];while(i>=0){const n=states[i];r.push({state:n.s,action:n.action});i=n.parent;}return r.reverse();};
 const status=(bad)=>bad!==null?"failed":truncated?"unknown":"passed";
 const properties=m.invariants.map((p,j)=>({name:p.name,kind:"invariant",status:status(violations[j]),trace:violations[j]===null?[]:trace(violations[j])}));
 if(m.deadlock)properties.push({name:"No unexpected deadlock",kind:"deadlock",status:status(unexpected),trace:unexpected===null?[]:trace(unexpected)});
 covers.forEach((p,j)=>properties.push({name:p.name,kind:"coverage",status:reached[j]!==null?"passed":truncated?"unknown":"failed",trace:reached[j]===null?[]:trace(reached[j])}));
 // Universal eventual response, including the current state; no fairness or implicit stuttering.
 // Remove goal states and states whose every outgoing edge leads to already-removed states.
 // Remaining states can follow a goal-free infinite cycle or a genuine terminal state.
 // On a truncated graph, only known edges/true terminal states can witness failure.
 for(const p of progress){
  const n=states.length, goal=states.map(r=>truth(p.goal,r.s)), trigger=states.map(r=>truth(p.trigger,r.s));
  const bad=goal.map(x=>!x), count=graph.map((es,i)=>es.filter(e=>!goal[e.to]).length);
  const queue=[];for(let i=0;i<n;i++)if(bad[i]&&count[i]===0&&enabledCount[i]!==0){bad[i]=false;queue.push(i);}
  for(let q=0;q<queue.length;q++)for(const from of reverse[queue[q]]||[])if(bad[from]&&--count[from]===0&&enabledCount[from]!==0){bad[from]=false;queue.push(from);}
  const start=trigger.findIndex((x,i)=>x&&bad[i]);
  const triggerReached=trigger.some(Boolean);
  if(start<0){properties.push({name:p.name,kind:"progress",status:truncated?"unknown":triggerReached?"passed":"unknown",triggerReached,trace:[],reason:!triggerReached?"trigger not reached":undefined});continue;}
  let path=trace(start),at=start,positions=new Map([[at,path.length-1]]),cycleStart=null;
  while(true){const e=graph[at].find(e=>bad[e.to]);if(!e)break;
   at=e.to;path.push({state:states[at].s,action:e.action});
   if(positions.has(at)){cycleStart=positions.get(at);break;}
   positions.set(at,path.length-1);
  }
  // Remaining graph contains either a genuine dead end or cycle, never a dropped edge alone.
  if(cycleStart===null&&enabledCount[at]!==0)throw Error("Progress witness construction failed.");
  properties.push({name:p.name,kind:"progress",status:"failed",triggerReached,trace:path,triggerIndex:trace(start).length-1,cycleStart,reason:cycleStart===null?"goal-free terminal state":"goal-free cycle"});
 }
 return {model:m.name,states:explored,edges,deadlocks,truncated,deepest,ms:Math.round(performance.now()-ts),properties};
}
const eq=(a,b)=>({eq:[a,b]}),and=(...x)=>({and:x}),or=(...x)=>({or:x}),not=x=>({not:[x]});
const lifecycle=(fixed=false)=>({name:fixed?"Safe task lifecycle":"Premature task completion",variables:{phase:["idle","working","finalizing","done"],pending:[0,1],validated:[false,true]},initial:{phase:"idle",pending:0,validated:false},transitions:[
{name:"Start task",when:eq("$phase","idle"),set:{phase:"working",pending:1}},
{name:"Complete subtask",when:eq("$pending",1),set:{pending:0}},
{name:"Begin finalization",when:fixed?and(eq("$phase","working"),eq("$pending",0)):eq("$phase","working"),set:{phase:"finalizing"}},
{name:"Validate result",when:eq("$phase","finalizing"),set:{validated:true}},
{name:"Complete task",when:fixed?and(eq("$phase","finalizing"),eq("$validated",true)):eq("$phase","finalizing"),set:{phase:"done"}},
{name:"Start next cycle",when:eq("$phase","done"),set:{phase:"idle",validated:false,pending:0}}],
invariants:[{name:"No unfinished subtasks during finalization",assert:{implies:[eq("$phase","finalizing"),eq("$pending",0)]}},{name:"Completed task has a validated result",assert:{implies:[eq("$phase","done"),eq("$validated",true)]}}]});
const mutex=(fixed=false)=>({name:fixed?"Atomic lock acquisition":"Mutex check-then-set",variables:{a:["idle","checked","critical"],b:["idle","checked","critical"],lock:[false,true]},initial:{a:"idle",b:"idle",lock:false},transitions:["a","b"].flatMap(p=>[{name:p.toUpperCase()+" checks lock",when:and(eq("$"+p,"idle"),eq("$lock",false)),set:{[p]:"checked"}},{name:p.toUpperCase()+" acquires",when:fixed?and(eq("$"+p,"checked"),eq("$lock",false)):eq("$"+p,"checked"),set:{[p]:"critical",lock:true}},{name:p.toUpperCase()+" releases",when:eq("$"+p,"critical"),set:{[p]:"idle",lock:false}}]),invariants:[{name:"Mutual exclusion",assert:not(and(eq("$a","critical"),eq("$b","critical")))}]});
const authorization=(fixed=false)=>({name:fixed?"Authorized operation":"Authorization bypass",variables:{stage:["idle","requested","applied"],permitted:[false,true],checked:[false,true]},initial:{stage:"idle",permitted:false,checked:false},transitions:[{name:"Request permitted operation",when:eq("$stage","idle"),set:{stage:"requested",permitted:true}},{name:"Request forbidden operation",when:eq("$stage","idle"),set:{stage:"requested",permitted:false}},{name:"Check permission",when:and(eq("$stage","requested"),eq("$permitted",true)),set:{checked:true}},{name:"Apply operation",when:fixed?and(eq("$stage","requested"),eq("$checked",true)):eq("$stage","requested"),set:{stage:"applied"}},{name:"Reset request",when:true,set:{stage:"idle",permitted:false,checked:false}}],invariants:[{name:"Only authorized operations are applied",assert:{implies:[eq("$stage","applied"),and(eq("$permitted",true),eq("$checked",true))]}}]});
const examples={lifecycle,mutex,authorization,...(typeof module!=="undefined"?require("./systems-examples.cjs"):{})};
const prompt=(description,code="")=>`You are a systems software verification engineer. Translate the following design into a SMALL finite-state abstraction for SysVerify. Return ONLY a valid JSON object, no markdown. Do not claim the abstraction proves the implementation. Model possible interleavings as separate atomic transitions. Include plausible safety invariants and failure paths. All variable domains must be arrays of unique finite primitive values. Use exactly this schema (example):
${JSON.stringify(mutex(),null,2)}
Expressions: literal null/string/number/boolean; "$variable" references; objects with one operator and argument array: eq, ne (any values); lt,lte,gt,gte,add,sub (numeric); and,or (one or more Boolean operands); not (one Boolean); implies (two Boolean operands). Guards and assertions must be Boolean. Assignments are simultaneous and reference the old state. All assignments must stay in declared domains, including on failure paths. Output at most 30 variables, 200 transitions, 50 invariants. No arbitrary code. Model only safety, not liveness. Use short descriptive names.
DESIGN:
${description}
${code?"CURRENT MODEL (optional context):\n"+code:""}`;
g.SysVerify={validate,check,examples,prompt};
if(typeof module!=="undefined")module.exports=g.SysVerify;
})(globalThis);
