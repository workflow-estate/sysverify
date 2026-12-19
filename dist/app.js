"use strict";
const $=id=>document.getElementById(id),E=SysVerify,fmt=x=>JSON.stringify(x,null,2),esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let result=null,selected=0,history=[];
try{history=JSON.parse(localStorage.getItem("sysverify.history")||"[]");if(!Array.isArray(history))history=[];}catch{}
function persist(){try{localStorage.setItem("sysverify.model",$("editor").value);localStorage.setItem("sysverify.history",JSON.stringify(history));}catch{}}
function go(view){for(const el of document.querySelectorAll("main>section"))el.classList.toggle("hidden",el.id!==view);for(const b of document.querySelectorAll("[data-view]"))b.classList.toggle("active",b.dataset.view===view);if(view==="history")renderHistory();}
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>go(b.dataset.view));
function setModel(m){E.validate(m);$("editor").value=fmt(m);$("editorStatus").textContent="Model ready";$("editorStatus").className="";invalidate();persist();}
function invalidate(){result=null;["states","edges","passed","failed"].forEach(s=>$(s).textContent="—");$("summary").textContent="Model changed · run verification";$("report").disabled=true;$("result").innerHTML='<div class="empty">Run verification to check the current model.</div>';}
function loadExample(fixed){setModel(E.examples[$("example").value](fixed));run();}
$("buggy").onclick=()=>loadExample(false);$("fix").onclick=()=>loadExample(true);
$("editor").addEventListener("input",()=>{invalidate();$("editorStatus").textContent="Unsaved changes";$("editorStatus").className="";persist();});
$("format").onclick=()=>{try{$("editor").value=fmt(JSON.parse($("editor").value));$("editorStatus").textContent="Formatted JSON";$("editorStatus").className="ok";persist();}catch(e){$("editorStatus").textContent=e.message;$("editorStatus").className="error";}};
function render(){
 if(!result)return;
 const p=result.properties,failed=p.filter(x=>x.status==="failed").length,passed=p.filter(x=>x.status==="passed").length;
 $("states").textContent=result.states.toLocaleString();$("edges").textContent=result.edges.toLocaleString();$("passed").textContent=passed+" / "+p.length;$("failed").textContent=failed;
 $("summary").textContent=(result.truncated?"State limit reached":"Exploration complete")+" · "+result.ms+" ms";
 $("report").disabled=false;
 $("result").innerHTML='<div class="callout">'+(result.truncated?"Exploration incomplete. Unviolated properties are unknown.":failed?"Safety violation found in the reachable state space.":"All safety properties hold in the complete reachable state space.")+'</div><div class="small">Maximum depth: '+result.deepest+' · Dead-end states: '+result.deadlocks+'</div><h3 style="margin-top:15px">Safety invariants</h3>'+p.map((x,i)=>'<button class="prop '+(selected===i?'selected':'')+'" data-property="'+i+'"><span>'+esc(x.name)+'</span><span class="status '+x.status+'">'+x.status.toUpperCase()+'</span></button>').join("")+'<div id="trace" class="trace"></div>';
 document.querySelectorAll("[data-property]").forEach(b=>b.onclick=()=>{selected=+b.dataset.property;render()});
 const chosen=p[selected],trace=chosen.trace;
 $("trace").innerHTML=trace.length?'<h3>Shortest counterexample</h3><div class="small">'+(trace.length-1)+' transition(s) to violation · changed values highlighted</div><div class="trace-list">'+trace.map((step,i)=>'<div class="trace-step"><span class="step-no">'+String(i).padStart(2,"0")+'</span><div><b>'+esc(step.action)+'</b><div class="state">'+Object.entries(step.state).map(([k,v])=>'<span class="'+(i&&!Object.is(trace[i-1].state[k],v)?'changed':'')+'">'+esc(k)+' = '+esc(JSON.stringify(v))+'</span>').join("")+'</div></div></div>').join("")+'</div><button id="copyTrace">Copy trace</button>':'<div class="empty">'+(chosen.status==="passed"?"No violation found after exhaustive exploration.":"No violation observed within the explored states.")+'</div>';
 if($("copyTrace"))$("copyTrace").onclick=async()=>{try{await navigator.clipboard.writeText(fmt(trace));$("copyTrace").textContent="Copied";}catch{$("copyTrace").textContent="Clipboard unavailable";}};
}
function run(){
 try{const m=JSON.parse($("editor").value);result=E.check(m,Number($("limit").value));selected=Math.max(0,result.properties.findIndex(x=>x.status==="failed"));$("editorStatus").textContent="Valid model";$("editorStatus").className="ok";history.unshift({time:new Date().toISOString(),model:m,result});history=history.slice(0,20);persist();render();}
 catch(e){invalidate();$("summary").textContent="Verification stopped";$("result").innerHTML='<div class="error">'+esc(e.message)+'</div>';$("editorStatus").textContent="Model error";$("editorStatus").className="error";}
}
$("run").onclick=run;$("headerRun").onclick=()=>{go("workbench");run();};document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();go("workbench");run();}});
function download(name,text){const u=URL.createObjectURL(new Blob([text],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$("download").onclick=()=>download("sysverify-model.json",$("editor").value);$("report").onclick=()=>{if(result)download("sysverify-report.json",fmt({specification:JSON.parse($("editor").value),result}));};
$("import").onclick=()=>$("file").click();$("file").onchange=async()=>{try{let f=$("file").files[0];if(f){if(f.size>1000000)throw Error("Model file too large");setModel(JSON.parse(await f.text()));}}catch(e){$("editorStatus").textContent=e.message;$("editorStatus").className="error";}finally{$("file").value="";}};
$("generate").onclick=()=>{let d=$("description").value.trim();if(!d){$("description").focus();$("description").placeholder="Describe the system first.";return;}$("prompt").value=E.prompt(d,$("includeModel").checked?$("editor").value:"");$("copyStatus").textContent="Ready to copy."};
$("copy").onclick=async()=>{if(!$("prompt").value)return;try{await navigator.clipboard.writeText($("prompt").value);$("copyStatus").textContent="Copied. Paste into your AI model.";}catch{$("prompt").select();$("copyStatus").textContent="Select and copy the prompt manually.";}};
$("aiImport").onclick=()=>{try{let v=$("aiJson").value.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"");setModel(JSON.parse(v));$("aiStatus").textContent="Model imported";go("workbench");run();}catch(e){$("aiStatus").textContent=e.message;$("aiStatus").className="error";}};
function renderHistory(){$("historyList").innerHTML=history.length?history.map((h,i)=>'<div class="history-item"><div><b>'+esc(h.result.model)+'</b><div class="small">'+esc(new Date(h.time).toLocaleString())+' · '+esc(h.result.states)+' states · '+h.result.properties.filter(p=>p.status==="failed").length+' failed</div></div><button data-history="'+i+'">Open model</button></div>').join(""):'<div class="empty">No verification runs yet.</div>';document.querySelectorAll("[data-history]").forEach(b=>b.onclick=()=>{let h=history[+b.dataset.history];setModel(h.model);result=h.result;selected=Math.max(0,result.properties.findIndex(x=>x.status==="failed"));go("workbench");render();});}
$("clear").onclick=()=>{if(confirm("Clear local verification history?")){history=[];persist();renderHistory();}};
try{const saved=localStorage.getItem("sysverify.model");setModel(saved?JSON.parse(saved):E.examples.provision());}catch{setModel(E.examples.provision());}run();
