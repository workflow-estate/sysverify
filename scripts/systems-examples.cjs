// Small executable abstractions, not proofs of production source.
const eq=(a,b)=>({eq:[a,b]}),ne=(a,b)=>({ne:[a,b]}),and=(...x)=>({and:x}),or=(...x)=>({or:x}),not=x=>({not:[x]}),imp=(a,b)=>({implies:[a,b]});
const t=(name,when,set)=>({name,when,set}), p=(name,assert)=>({name,assert});
const done=and(eq("$a","done"),eq("$b","done"));
function deadlock(fixed=false){
 const phases=["idle","first","both","done"],owners=["free","a","b"];
 const trans=[];
 for(const id of ["a","b"]){const first=id==="a"||fixed?"x":"y",second=first==="x"?"y":"x",v="$"+id;
  trans.push(t(id+" acquire "+first,and(eq(v,"idle"),eq("$"+first,"free")),{[id]:"first",[first]:id}),
    t(id+" acquire "+second,and(eq(v,"first"),eq("$"+second,"free")),{[id]:"both",[second]:id}),
    t(id+" release both",eq(v,"both"),{[id]:"done",x:"free",y:"free"}));}
 return {name:"Two-lock ordering",variables:{a:phases,b:phases,x:owners,y:owners},initial:{a:"idle",b:"idle",x:"free",y:"free"},transitions:trans,invariants:[],deadlock:{terminal:done},covers:[{name:"Both workers finish",reach:done}]};
}
function refcount(fixed=false){
 return {name:"Reference lifetime",variables:{refs:[0,1,2],alive:[false,true],borrowed:[false,true],uaf:[false,true]},initial:{refs:1,alive:true,borrowed:false,uaf:false},transitions:[
 t("Borrow",and(eq("$alive",true),not("$borrowed")),{borrowed:true,refs:fixed?{add:["$refs",1]}:"$refs"}),
 t("Drop owner",eq("$refs",fixed?2:1),{refs:fixed?1:0,alive:fixed}),
 t("Drop sole owner",and(eq("$refs",1),not("$borrowed")),{refs:0,alive:false}),
 t("Use borrowed reference","$borrowed",{uaf:not("$alive")}),
 t("Release borrow", "$borrowed",fixed?{borrowed:false,refs:{sub:["$refs",1]},alive:ne("$refs",1)}:{borrowed:false})],
 invariants:[p("No use after free",not("$uaf"))]};
}
function fencing(fixed=false){
 return {name:"Stale lease writer",variables:{lease:["a","b"],epoch:[1,2],staleWrite:[false,true]},initial:{lease:"a",epoch:1,staleWrite:false},transitions:[
 t("Expire A and grant B",eq("$lease","a"),{lease:"b",epoch:2}),
 t("Delayed write from A",true,{staleWrite:fixed?false:ne("$epoch",1)}),
 t("Write from B",eq("$lease","b"),{})],invariants:[p("Reject stale lease writes",not("$staleWrite"))]};
}
function idempotency(fixed=false){
 return {name:"Duplicate delivery",variables:{applied:[0,1,2],seen:[false,true]},initial:{applied:0,seen:false},transitions:[
 t("Deliver operation",fixed?not("$seen"):{lt:["$applied",2]},{applied:{add:["$applied",1]},seen:true}),
 t("Duplicate acknowledged", "$seen",{})],invariants:[p("At most once effect",{lte:["$applied",1]})]};
}
function crash(fixed=false){
 return {name:"Crash-consistent publication",variables:{blob:[false,true],published:[false,true],durable:[false,true]},initial:{blob:false,published:false,durable:false},transitions:[
 t("Stage blob",not("$published"),{blob:true}),t("Persist blob","$blob",{durable:true}),
 t("Publish pointer",fixed?"$durable":"$blob",{published:true}),
 t("Crash and recover",true,{blob:"$durable"})],
 invariants:[p("Published data remains available after crashes",imp("$published","$blob"))]};
}
function progress(fixed=false){
 return {name:"Retry starvation",variables:{phase:["pending","retry","done"]},initial:{phase:"pending"},transitions:[
 t("Attempt",eq("$phase","pending"),{phase:"retry"}),
 t("Succeed",eq("$phase","retry"),{phase:"done"}),
 ...(fixed?[]:[t("Retry",eq("$phase","retry"),{phase:"pending"})])],
 invariants:[],progress:[{name:"Pending eventually finishes",trigger:eq("$phase","pending"),goal:eq("$phase","done")}]};
}
module.exports={deadlock,refcount,fencing,idempotency,crash,progress};
