const assert=require('node:assert/strict'),{examples,check}=require('./dist/engine.js');
for(const [k,f] of Object.entries(examples)){let buggy=check(f()),fixed=check(f(true));assert(buggy.properties.every(p=>p.status==='failed'),k);assert(fixed.properties.every(p=>p.status==='passed'),k);assert(check(f(true),1).properties.every(p=>p.status==='unknown'),k);console.log(k,buggy.states,fixed.states,buggy.properties.map(p=>p.trace.length));}
let m=examples.mutex();m.invariants[0].assert=true;assert.equal(check(m).properties[0].status,'passed');
m.invariants[0].assert={"eq":["$missing",true]};assert.throws(()=>check(m),/Unknown variable/);
m=examples.mutex();m.transitions[0].set.lock=2;assert.throws(()=>check(m),/outside domain/);
console.log('All verification engine tests passed');
