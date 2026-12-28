/* Smart farm manager: local records, not synchronized. */
(() => {
 const key="leaphile-farm-manager-v1", root=document.getElementById("farm-list"), form=document.getElementById("farm-form"), status=document.getElementById("farm-status");
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function read(){const a=JSON.parse(localStorage.getItem(key)||"[]");if(!Array.isArray(a))throw Error("Invalid farm records");return a;}
 function save(a){localStorage.setItem(key,JSON.stringify(a));}
 const stages={Beans:["Emergence","Vegetative growth","Flowering","Pod development","Maturity"],Cassava:["Establishment","Vegetative growth","Storage root bulking","Harvest readiness"],Maize:["Emergence","Vegetative growth","Tasseling and silking","Grain filling","Maturity"],Other:["Establishment","Vegetative growth","Flowering","Fruit or seed development","Maturity"]};
 const actions={"Emergence":"Check establishment and soil moisture.","Establishment":"Check survival and drainage.","Vegetative growth":"Monitor weeds, moisture and leaf health.","Flowering":"Monitor moisture stress and flower damage.","Tasseling and silking":"Monitor moisture stress and pollination.","Pod development":"Monitor pod health and moisture.","Storage root bulking":"Check drainage and pest damage; roots need separate assessment.","Grain filling":"Monitor crop health and moisture.","Fruit or seed development":"Monitor developing produce and moisture.","Maturity":"Verify crop maturity before harvest.","Harvest readiness":"Verify root maturity with a local extension worker."};
 function day(s){return /^\\d{4}-\\d{2}-\\d{2}$/.test(s||"")?Date.parse(s+"T00:00:00Z"):NaN;}
 function today(){const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());}
 function growthSummary(v){
 const age=Math.floor((today()-day(v.planted))/86400000), remaining=Math.ceil((day(v.expected)-today())/86400000);
 const logs=[...(v.growthLog||[])].sort((a,b)=>b.date.localeCompare(a.date));const last=logs[0];
 let parts=[Number.isFinite(age)&&age>=0?"Planting age: "+age+" days":"Planting age: unavailable"];
 if(Number.isFinite(remaining))parts.push(remaining>0?"Expected harvest in "+remaining+" days":remaining===0?"Expected harvest today":"Expected harvest date passed by "+(-remaining)+" days");
 if(last){parts.push("Latest observed stage: "+last.stage+" ("+last.date+")");parts.push(actions[last.stage]||"Check crop health.");
 const prev=logs[1], order=stages[v.crop]||stages.Other;
 if(prev&&order.indexOf(last.stage)<order.indexOf(prev.stage))parts.push("Stage appears earlier than the previous observation; verify the records and inspect the field.");
 else if(prev&&last.stage===prev.stage&&last.date!==prev.date)parts.push("Same stage as previous observation; check variety and local conditions if concerned.");
 }else parts.push("Log an observed stage to get guidance.");
 return esc(parts.join(" · "));
 }
 function growthHistory(v){const logs=[...(v.growthLog||[])].sort((a,b)=>b.date.localeCompare(a.date));return logs.length?`<details><summary>Growth observations (${logs.length})</summary><ul>${logs.map(l=>`<li>${esc(l.date)} — ${esc(l.stage)} ${esc(l.notes||"")}</li>`).join("")}</ul></details>`:"";}
 function render(){try{const a=read();const harvested=a.filter(v=>v.yield!=="" && v.yield!=null && Number.isFinite(Number(v.yield)) && Number(v.area)>0);
const area=harvested.reduce((t,v)=>t+Number(v.area),0), kg=harvested.reduce((t,v)=>t+Number(v.yield),0);
document.getElementById("farm-summary").textContent="Registered fields: "+a.length+" · Recorded harvest: "+kg.toFixed(2)+" kg"+(area?" · Yield on fields with harvest records: "+(kg/area).toFixed(2)+" kg/ha":" · No yield records yet");
root.innerHTML=a.length?a.map((v,i)=>`<article class="card"><h3>${esc(v.name)}</h3><p>Crop: ${esc(v.crop)} · Area: ${esc(v.area)} ha</p><p>Planted: ${esc(v.planted||"Not recorded")}</p><p>Expected harvest: ${esc(v.expected||"Not recorded")}</p><p>Harvested: ${esc(v.harvest||"Not recorded")} · Yield: ${esc(v.yield||"Not recorded")} kg</p><div class="growth-tracker"><h4>Growth tracking</h4><p>${growthSummary(v)}</p>
<form data-growth="${i}"><label>Observation date <input name="date" type="date" required></label>
<label>Observed stage <select name="stage" required><option value="">Select stage</option>${(stages[v.crop]||stages.Other).map(x=>`<option>${esc(x)}</option>`).join("")}</select></label>
<label>Notes <input name="notes" maxlength="500"></label><button class="btn" type="submit">Log growth</button></form>
${growthHistory(v)}</div><button class="btn ghost" type="button" data-edit="${i}">Edit</button> <button class="btn ghost" type="button" data-delete-farm="${i}">Delete</button></article>`).join(""):"<p>No fields registered.</p>";}catch(e){status.textContent=e.message;}}
 let editing=-1;
 form.addEventListener("submit",e=>{e.preventDefault();try{const a=read(), v=Object.fromEntries(new FormData(form));if(!v.name.trim())throw Error("Enter a field name.");if(v.planted&&v.expected&&v.expected<v.planted)throw Error("Expected harvest must follow planting.");if(editing>=0){if(!a[editing])throw Error("Record no longer exists.");v.growthLog=a[editing].growthLog||[];a[editing]=v;}else a.push(v);save(a);editing=-1;form.reset();status.textContent="Field saved on this device.";render();}catch(e){status.textContent="Save failed: "+e.message;}});
 root.addEventListener("submit",e=>{const f=e.target.closest("form[data-growth]");if(!f)return;e.preventDefault();try{const a=read(),v=a[Number(f.dataset.growth)], entry=Object.fromEntries(new FormData(f));if(!v||!entry.stage||!Number.isFinite(day(entry.date)))throw Error("Enter a valid observation.");if(day(entry.date)>today())throw Error("Observation cannot be in the future.");if(v.planted&&entry.date<v.planted)throw Error("Observation is before planting.");v.growthLog=[...(v.growthLog||[]),entry];save(a);render();status.textContent="Growth observation saved on this device.";}catch(err){status.textContent=err.message;}});
 root.addEventListener("click",e=>{const b=e.target.closest("[data-edit],[data-delete-farm]");if(!b)return;try{const a=read();if(b.dataset.edit!==undefined){editing=Number(b.dataset.edit);const v=a[editing];if(!v)return;for(const [k,val] of Object.entries(v)){if(form.elements.namedItem(k))form.elements.namedItem(k).value=val;}status.textContent="Editing field. Save to apply changes.";form.scrollIntoView();}else if(confirm("Delete this field record?")){a.splice(Number(b.dataset.deleteFarm),1);save(a);editing=-1;form.reset();render();status.textContent="Field deleted.";}}catch(e){status.textContent=e.message;}});
 document.getElementById("farm-cancel").onclick=()=>{editing=-1;form.reset();status.textContent="Edit cancelled.";};
 document.getElementById("farm-export").onclick=()=>{try{const u=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="leaphile-farms.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch(e){status.textContent=e.message;}};
 render();
})();