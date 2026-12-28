/* Farm audit: 50 descriptive checks, no trained predictions. */
(() => {
const root=document.getElementById("audit-results");
const read=k=>{const a=JSON.parse(localStorage.getItem("leaphile-"+k+"-v1")||"[]");if(!Array.isArray(a))throw Error(k+" is invalid");return a;};
const n=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):NaN;
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
const date=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const fmt=v=>Number.isFinite(v)?v.toLocaleString(undefined,{maximumFractionDigits:2}):"Unavailable";
function render(){
try{
const f=read("farm-manager"),t=read("tasks"),m=read("field-maps"),p=read("treatment-plans"),now=date();
const o=m.flatMap(x=>(x.observations||[]).map(v=>({...v,field:x.name})));
const active=f.filter(x=>!x.harvest),har=f.filter(x=>x.harvest&&x.harvest<=now),pending=t.filter(x=>!x.done);
const count=(a,fn)=>a.filter(fn).length;
const sum=(a,k)=>{const b=a.map(x=>n(x[k])).filter(Number.isFinite);return b.length?fmt(b.reduce((s,v)=>s+v,0)):"Unavailable";};
const unique=a=>[...new Set(a.filter(Boolean))].join(", ")||"None";
const logs=f.flatMap(x=>(x.growthLog||[]).map(v=>({...v,field:x.name})));
const groups=[
["Field inventory",[
["Total fields",f.length],["Active fields",active.length],["Harvested fields",har.length],["Recorded crops",unique(f.map(x=>x.crop))],["Total recorded area (ha)",sum(f,"area")]]],
["Crop portfolio",[
["Bean fields",count(f,x=>x.crop==="Beans")],["Cassava fields",count(f,x=>x.crop==="Cassava")],["Maize fields",count(f,x=>x.crop==="Maize")],["Other crop fields",count(f,x=>!["Beans","Cassava","Maize"].includes(x.crop))],["Fields without crop",count(f,x=>!x.crop)]]],
["Planting calendar",[
["Missing planting date",count(f,x=>!x.planted)],["Future planting dates",count(f,x=>x.planted>now)],["Planted in last 30 days",count(f,x=>x.planted&&days(x.planted,now)>=0&&days(x.planted,now)<=30)],["Missing harvest plan",count(active,x=>!x.expected)],["Harvest plan before planting",count(f,x=>x.expected&&x.planted&&x.expected<x.planted)]]],
["Harvest planning",[
["Expected today",count(active,x=>x.expected===now)],["Expected date passed",count(active,x=>x.expected&&x.expected<now)],["Expected within 14 days",count(active,x=>x.expected&&days(now,x.expected)>=0&&days(now,x.expected)<=14)],["Expected within 30 days",count(active,x=>x.expected&&days(now,x.expected)>=0&&days(now,x.expected)<=30)],["Future harvest records",count(f,x=>x.harvest>now)]]],
["Harvest records",[
["Recorded harvest (kg)",sum(har,"yield")],["Harvested area (ha)",sum(har,"area")],["Missing harvest quantity",count(har,x=>!Number.isFinite(n(x.yield)))],["Missing positive area",count(har,x=>!(n(x.area)>0))],["Valid yield records",count(har,x=>n(x.area)>0&&n(x.yield)>=0)]]],
["Growth monitoring",[
["Growth observations",logs.length],["Fields without growth logs",count(f,x=>!(x.growthLog||[]).length)],["Observed stages",unique(logs.map(x=>x.stage))],["Growth logs without date",count(logs,x=>!x.date)],["Growth logs dated in future",count(logs,x=>x.date>now)]]],
["Field mapping",[
["Mapped fields",m.length],["Mapped observations",o.length],["Suspected disease pins",count(o,x=>x.type==="Suspected disease")],["Pest damage pins",count(o,x=>x.type==="Pest damage")],["Healthy area pins",count(o,x=>x.type==="Healthy area")]]],
["Water and nutrition observations",[
["Water stress pins",count(o,x=>x.type==="Water stress")],["Nutrient concern pins",count(o,x=>x.type==="Nutrient concern")],["Pins without notes",count(o,x=>!x.note)],["Pins without date",count(o,x=>!x.date)],["Fields with observations",count(m,x=>(x.observations||[]).length>0)]]],
["Work scheduling",[
["Pending tasks",pending.length],["Completed tasks",count(t,x=>x.done)],["Overdue tasks",count(pending,x=>x.date&&x.date<now)],["Tasks due today",count(pending,x=>x.date===now)],["Tasks due next 7 days",count(pending,x=>x.date&&days(now,x.date)>0&&days(now,x.date)<=7)]]],
["Treatment follow-up",[
["Total plans",p.length],["Closed plans",count(p,x=>x.state==="Closed")],["Open plans",count(p,x=>x.state!=="Closed")],["Follow-ups due",count(p,x=>x.state!=="Closed"&&x.follow&&x.follow<=now)],["Open plans without follow-up",count(p,x=>x.state!=="Closed"&&!x.follow)]]]
];
root.replaceChildren();
for(const [name,items] of groups){const card=el("article","");card.className="card";card.append(el("h3",name));const list=el("ul","");for(const [label,value] of items)list.append(el("li",label+": "+value));card.append(list);root.append(card);}
}catch(e){root.textContent="Cannot read records: "+e.message;}
}
document.getElementById("audit-refresh").onclick=render;
window.addEventListener("hashchange",()=>{if(location.hash==="#audit")render();});
window.addEventListener("storage",render);render();
})();
