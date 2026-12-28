/* Crop timeline: estimates and observed stages are separate. */
(() => {
 const root=document.getElementById("timeline-results");
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const stages={Beans:["Emergence","Vegetative growth","Flowering","Pod development","Maturity"],Cassava:["Establishment","Vegetative growth","Storage root bulking","Harvest readiness"],Maize:["Emergence","Vegetative growth","Tasseling and silking","Grain filling","Maturity"],Other:["Establishment","Vegetative growth","Flowering","Fruit or seed development","Maturity"]};
 const day=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||""))return NaN;const n=Date.parse(s+"T00:00:00Z");return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:NaN;};
 const now=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());};
 function render(){
 try{
 const fields=JSON.parse(localStorage.getItem("leaphile-farm-manager-v1")||"[]");
 if(!Array.isArray(fields))throw Error("Invalid farm records");
 if(!fields.length){root.innerHTML='<div class="card"><p>No fields registered yet.</p><a href="#farms">Open Farm Manager</a></div>';return;}
 root.innerHTML=fields.map(f=>{
 const start=day(f.planted),end=day(f.expected),today=now(),valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
 const pct=valid?Math.max(0,Math.min(100,Math.round((today-start)/(end-start)*100))):null;
 const logs=(Array.isArray(f.growthLog)?f.growthLog:[]).filter(l=>Number.isFinite(day(l.date))&&day(l.date)<=today&&(!Number.isFinite(start)||day(l.date)>=start)).sort((a,b)=>b.date.localeCompare(a.date));
 const last=logs[0], order=stages[f.crop]||stages.Other;
 const remaining=Number.isFinite(end)?Math.round((end-today)/86400000):null;
 const age=Number.isFinite(start)&&today>=start?Math.floor((today-start)/86400000):null;
 const harvested=!!f.harvest&&Number.isFinite(day(f.harvest))&&day(f.harvest)<=today;
 const timing=harvested?"Harvest recorded on "+f.harvest:remaining===null?"No expected harvest date":remaining>0?"Expected harvest in "+remaining+" days":remaining===0?"Expected harvest today":"Expected date passed by "+(-remaining)+" days; check maturity";
 return '<article class="card"><h3>'+esc(f.name)+' · '+esc(f.crop)+'</h3><p>'+esc(timing)+'</p><p>Planted: '+esc(f.planted||"Not recorded")+' · Expected harvest: '+esc(f.expected||"Not recorded")+'</p><p>Planting age: '+(age===null?"Unavailable":age+" days")+'</p>'+
 (pct===null?'<p>Enter valid planting and expected harvest dates in Farm Manager to see the calendar timeline.</p>':'<label>Planned calendar progress: '+pct+'%<progress max="100" value="'+pct+'" style="width:100%"></progress></label><small>Elapsed planned time, not biological maturity.</small>')+
 '<h4>Observed growth stages</h4><p>'+(last?'Latest: '+esc(last.stage)+' on '+esc(last.date):'No valid growth observation recorded.')+'</p><ol>'+order.map(s=>'<li>'+esc(s)+(last&&last.stage===s?' — latest observed':'')+'</li>').join("")+'</ol><a href="#farms">Record growth observation</a></article>';
 }).join("");
 }catch(e){root.textContent="Could not read farm records: "+e.message;}
 }
 document.getElementById("timeline-refresh").onclick=render;
 window.addEventListener("hashchange",()=>{if(location.hash==="#timeline")render();});
 window.addEventListener("storage",render);render();
})();
