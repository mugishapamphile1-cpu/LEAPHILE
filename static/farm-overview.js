/* Read-only overview of local farm records. */
(() => {
 const $=s=>document.querySelector(s);
 const read=k=>{try{const a=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(a)?a:[];}catch{return [];}};
 const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 function render(){
  const tasks=read("leaphile-tasks-v1"),fields=read("leaphile-farm-manager-v1"),maps=read("leaphile-field-maps-v1");
  const pending=tasks.filter(t=>!t.done),now=today(),late=pending.filter(t=>t.date&&t.date<now),due=pending.filter(t=>t.date===now);
  const observations=maps.flatMap(f=>Array.isArray(f.observations)?f.observations:[]);
  const out=$("#overview-results");out.replaceChildren();
  const card=(title,body,link)=>{const c=el("div","");c.className="card";c.append(el("h3",title),el("p",body));if(link){const a=el("a","Open section");a.href=link;c.append(a);}out.append(c);};
  card("Farm records",fields.length+" field record(s) on this device.","#farms");
  card("Scheduled work",late.length+" overdue · "+due.length+" due today · "+pending.length+" pending.","#tasks");
  card("Field observations",observations.length+" observation(s); "+observations.filter(o=>o.type==="Suspected disease").length+" marked as suspected disease.","#map");
  card("Disease inspection zones","Review clusters of nearby recorded observations. These are not confirmed outbreaks.","#hotspots");
  card("Growth monitoring","Review recorded growth and harvest progress.","#farms");
  card("Weather and alerts","Check forecast freshness and farm alerts before making decisions.","#alerts");
  card("Treatment follow-ups","Review care plans and follow-up observations.","#treatments");
  if(late.length||due.length){const c=el("div","");c.className="card";c.append(el("h3","Work to review today"));[...late,...due].sort((a,b)=>a.date.localeCompare(b.date)).forEach(t=>c.append(el("p",t.date+" · "+t.kind+" · "+t.field)));out.prepend(c);}
 }
 $("#overview-refresh").onclick=render;
 window.addEventListener("hashchange",()=>{if(location.hash==="#overview")render();});
 window.addEventListener("storage",render);render();
})();