/* Inspection clusters from manually recorded map observations, not diagnoses. */
(() => {
 const $=s=>document.querySelector(s);
 const read=()=>{try{const a=JSON.parse(localStorage.getItem("leaphile-field-maps-v1")||"[]");return Array.isArray(a)?a:[];}catch{return [];}};
 const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
 function clusters(obs){
   const a=obs.filter(o=>o.type==="Suspected disease" && Number.isFinite(o.x)&&Number.isFinite(o.y));
   const seen=new Set(), groups=[];
   for(let i=0;i<a.length;i++){if(seen.has(i))continue;const group=[],queue=[i];seen.add(i);
     while(queue.length){const j=queue.pop();group.push(a[j]);for(let k=0;k<a.length;k++){if(!seen.has(k)&&Math.hypot(a[j].x-a[k].x,a[j].y-a[k].y)<=20){seen.add(k);queue.push(k);}}}
     groups.push(group);
   }return groups.sort((a,b)=>b.length-a.length);
 }
 function render(){
   const out=$("#hotspot-results"), fields=read();out.replaceChildren();
   if(!fields.length){out.append(node("p","Create a field and add observations in Field Map first."));return;}
   fields.forEach(f=>{const card=node("div","");card.className="card";card.append(node("h3",f.name));
     const groups=clusters(Array.isArray(f.observations)?f.observations:[]);
     if(!groups.length)card.append(node("p","No suspected disease observations recorded."));
     groups.forEach((g,i)=>{const x=g.reduce((s,o)=>s+o.x,0)/g.length,y=g.reduce((s,o)=>s+o.y,0)/g.length;
       card.append(node("p","Zone "+(i+1)+": "+g.length+" observation(s), centre X "+x.toFixed(1)+"%, Y "+y.toFixed(1)+"%. "+(g.length>=3?"Priority: inspect this cluster and nearby plants.":"Inspect and record nearby plants.")));
     });out.append(card);
   });
 }
 $("#hotspot-refresh").onclick=render;
 window.addEventListener("hashchange",()=>{if(location.hash==="#hotspots")render();});
 render();
})();