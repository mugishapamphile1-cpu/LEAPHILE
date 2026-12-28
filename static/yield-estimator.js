/* Historical yield estimates: not a trained yield model. */
(() => {
 const key="leaphile-farm-manager-v1";
 function render(){
 const target=document.getElementById("yield-estimates");if(!target)return;
 try{
 const rows=JSON.parse(localStorage.getItem(key)||"[]");
 target.replaceChildren();
 const valid=rows.filter(r=>r && r.harvest && r.yield!=="" && r.yield!=null && Number.isFinite(Number(r.yield)) && Number(r.yield)>=0 && Number(r.area)>0);
 if(!rows.length){target.textContent="Register fields in Farm Manager first.";return;}
 rows.forEach(r=>{
 const p=document.createElement("p");
 const history=valid.filter(h=>h!==r && h.crop===r.crop);
 if(r.harvest){p.textContent=r.name+": harvest already recorded."; }
 else if(!history.length){p.textContent=r.name+" ("+r.crop+"): no other harvested field with matching crop. Record a harvest to establish a baseline."; }
 else{
 const area=history.reduce((s,h)=>s+Number(h.area),0), kg=history.reduce((s,h)=>s+Number(h.yield),0);
 const estimate=kg/area*Number(r.area);
 p.textContent=r.name+" ("+r.crop+"): historical baseline "+estimate.toFixed(1)+" kg for "+r.area+" ha, using "+history.length+" harvested field(s), "+(kg/area).toFixed(1)+" kg/ha. Not a guaranteed harvest.";
 }
 target.appendChild(p);
 });
 }catch(e){target.textContent="Unable to read farm records: "+e.message;}
 }
 document.addEventListener("submit",()=>setTimeout(render,0));
 document.addEventListener("click",e=>{if(e.target.closest("[data-delete-farm]"))setTimeout(render,0);});
 window.addEventListener("storage",render);
 render();
})();