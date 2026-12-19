"use strict";
const assert=require('node:assert/strict'),{examples,check}=require('./engine.js');
for(const [k,f] of Object.entries(examples)){
 const buggy=check(f()),fixed=check(f(true)),limited=check(f(true),1);
 assert(buggy.properties.some(p=>p.status==='failed'),k);
 assert(fixed.properties.every(p=>p.status==='passed'),k);
 assert(limited.properties.some(p=>p.status==='unknown'),k);
 assert(limited.properties.every(p=>p.status!=='failed'),k);
 console.log(k,buggy.states,fixed.states,buggy.properties.filter(p=>p.status==='failed').map(p=>p.trace.length));
}
const deadlock=check(examples.deadlock());
assert.equal(deadlock.properties[0].kind,"deadlock");
assert.equal(deadlock.properties[0].trace.at(-1).state.a,"first");
assert.equal(deadlock.properties[0].trace.at(-1).state.b,"first");
assert.equal(deadlock.properties[1].status,"passed");
const lasso=check(examples.progress()).properties[0];
assert.equal(lasso.cycleStart,0);
assert.deepEqual(lasso.trace[lasso.cycleStart].state,lasso.trace.at(-1).state);
const halted=examples.progress(true);halted.transitions.pop();
const tail=check(halted).properties[0];assert.equal(tail.status,"failed");assert.equal(tail.cycleStart,null);
const vacuous=examples.progress(true);vacuous.progress[0].trigger=false;
assert.equal(check(vacuous).properties[0].status,"unknown");
const self=examples.progress(true);self.transitions.push({name:"Pause forever",when:{"eq":["$phase","pending"]},set:{}});
assert.equal(check(self,1).properties[0].status,"failed"); // real cycle even in otherwise truncated search
const goalAtTrigger=examples.progress(true);goalAtTrigger.progress[0].goal=true;
assert.equal(check(goalAtTrigger).properties[0].status,"passed");
const unreachable=examples.deadlock(true);unreachable.covers[0].reach=false;
assert.equal(check(unreachable).properties.find(p=>p.kind==="coverage").status,"failed");
assert.equal(check(unreachable,1).properties.find(p=>p.kind==="coverage").status,"unknown");
let m=examples.mutex();m.invariants[0].assert=true;assert.equal(check(m).properties[0].status,'passed');
m.invariants[0].assert={"eq":["$missing",true]};assert.throws(()=>check(m),/Unknown variable/);
m=examples.mutex();m.transitions[0].set.lock=2;assert.throws(()=>check(m),/outside domain/);
console.log('All verification engine tests passed');
