/* Transparent sample-based yield scenarios. No trained model. */
(()=>{
const form=document.getElementById("forecast-form"),out=document.getElementById("forecast-result");
const el=(t,s)=>{const e=document.createElement(t);e.textContent=s;return e;};
const fmt=n=>n.toLocaleString(undefined,{maximumFractionDigits:1});
form.onsubmit=e=>{e.preventDefault();try{
const d=new FormData(form),crop=d.get("crop"),area=Number(d.get("area")),change=Number(d.get("change"));
if(!(area>0)||!Number.isFinite(change)||change<0||change>100)throw Error("Check area and uncertainty range.");
const records=JSON.parse(localStorage.getItem("leaphile-farm-manager-v1")||"[]");
if(!Array.isArray(records))throw Error("Invalid farm records.");
const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const h=records.filter(v=>v.crop===crop&&v.harvest&&v.harvest<=today&&v.area!==""&&v.yield!==""&&v.area!=null&&v.yield!=null&&Number.isFinite(Number(v.area))&&Number(v.area)>0&&Number.isFinite(Number(v.yield))&&Number(v.yield)>=0);
out.replaceChildren();if(!h.length){out.textContent="No valid matching historical harvests. Add harvest quantity in kg and area in ha in Farm Manager.";return;}
const kg=h.reduce((s,v)=>s+Number(v.yield),0),ha=h.reduce((s,v)=>s+Number(v.area),0),rate=kg/ha,base=rate*area;
out.append(el("h3",crop+" historical scenario"),el("p","Based on "+h.length+" harvested field(s), "+fmt(ha)+" ha total. Weighted yield: "+fmt(rate)+" kg/ha."));
for(const [name,v] of [["Lower scenario",base*(1-change/100)],["Baseline",base],["Upper scenario",base*(1+change/100)]])out.append(el("p",name+": "+fmt(v)+" kg"));
out.append(el("p","The range is your chosen sensitivity assumption, not a statistical confidence interval. Weather, soil, variety and disease are not modeled. Validate with local agronomic advice."));
}catch(e){out.textContent=e.message;}};
})();
