/* Farm intelligence: descriptive local-record analytics, not trained predictions. */
(() => {
 const root=document.getElementById("intelligence-results");
 const read=k=>{const a=JSON.parse(localStorage.getItem(k)||"[]");if(!Array.isArray(a))throw Error("Invalid records: "+k);return a;};
 const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 const num=v=>v!==""&&v!=null&&Number.isFinite(Number(v))?Number(v):NaN;
 const fmt=n=>n.toLocaleString(undefined,{maximumFractionDigits:1});
 function render(){
 try{
 const f=read("leaphile-farm-manager-v1"),tasks=read("leaphile-tasks-v1"),maps=read("leaphile-field-maps-v1"),plans=read("leaphile-treatment-plans-v1"),now=today();
 const obs=maps.flatMap(m=>(m.observations||[]).map(o=>({...o,field:m.name})));
 const pending=tasks.filter(t=>!t.done), late=pending.filter(t=>t.date&&t.date<now);
 const card=(title,lines,link)=>{const c=el("article","");c.className="card";c.append(el("h3",title));lines.forEach(l=>c.append(el("p",l)));if(link){const a=el("a","Open records");a.href=link;c.append(a);}root.append(c);};
 root.replaceChildren();
 const harvested=f.filter(v=>v.harvest&&v.harvest<=now&&num(v.area)>0&&num(v.yield)>=0);
 const forecasts=f.filter(v=>!v.harvest).map(v=>{
 const hist=harvested.filter(h=>h.crop===v.crop),area=hist.reduce((s,h)=>s+num(h.area),0),kg=hist.reduce((s,h)=>s+num(h.yield),0);
 return v.name+": "+(area&&num(v.area)>0?fmt(kg/area*num(v.area))+" kg baseline from "+hist.length+" harvested field(s)":"insufficient matching harvest or area data");
 });
 card("1. Harvest quantity baseline",forecasts.length?forecasts:["No unharvested fields."],"#farms");
 const crops=[...new Set(harvested.map(v=>v.crop))];
 card("2. Historical yield benchmarks",crops.length?crops.map(c=>{const h=harvested.filter(v=>v.crop===c);return c+": "+fmt(h.reduce((s,v)=>s+num(v.yield),0)/h.reduce((s,v)=>s+num(v.area),0))+" kg/ha across "+h.length+" field(s).";}):["No valid harvest records."],"#farms");
 card("3. Harvest readiness review",f.filter(v=>!v.harvest&&v.expected).map(v=>v.name+": "+v.expected+(v.expected<=now?" — check maturity now":" — planned date")).concat(["Dates are plans, not maturity measurements."]),"#timeline");
 const counts={};obs.forEach(o=>counts[o.type]=(counts[o.type]||0)+1);
 card("4. Field observation breakdown",Object.keys(counts).length?Object.entries(counts).map(([k,n])=>k+": "+n):["No mapped observations."],"#map");
 card("5. Inspection priorities",obs.filter(o=>o.type==="Suspected disease"||o.type==="Pest damage").map(o=>o.field+" · "+o.date+" · "+o.type+" — "+o.note).slice(0,20).concat(["Verify observations in the field; not confirmed diagnoses."]),"#hotspots");
 card("6. Overdue work",late.length?late.map(t=>t.field+" · "+t.kind+" · "+t.date):["No overdue tasks."],"#tasks");
 card("7. Upcoming work",pending.filter(t=>t.date>=now).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10).map(t=>t.date+" · "+t.field+" · "+t.kind).concat(["Showing up to 10 upcoming tasks."]),"#tasks");
 const reviews=plans.filter(p=>p.state!=="Closed"&&p.follow&&p.follow<=now);
 card("8. Treatment follow-up review",reviews.length?reviews.map(p=>p.field+" · "+p.issue+" · due "+p.follow):["No due treatment follow-ups."],"#treatments");
 card("9. Growth observation coverage",f.map(v=>{const logs=Array.isArray(v.growthLog)?v.growthLog:[];return v.name+": "+logs.length+" observation(s)"+(logs.length?"":" — record a stage");}).concat(["Observed stages are not inferred from disease scans."]),"#farms");
 card("10. Record quality checks",f.flatMap(v=>{const issues=[];if(!(num(v.area)>0))issues.push("missing valid area");if(!v.planted)issues.push("missing planting date");if(!v.expected)issues.push("missing expected harvest date");if(v.expected&&v.planted&&v.expected<v.planted)issues.push("harvest date before planting");return issues.length?[v.name+": "+issues.join(", ")]:[];}).concat(["Review records before using estimates."]),"#farms");
 }catch(e){root.textContent="Unable to read local records: "+e.message;}
 }
 document.getElementById("intelligence-refresh").onclick=render;
 window.addEventListener("hashchange",()=>{if(location.hash==="#intelligence")render();});
 window.addEventListener("storage",render);render();
})();
