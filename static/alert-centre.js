/* Local alert triage. Scan results are crop-level, not linked to individual fields. */
(() => {
 const root=document.getElementById("alert-list"), refresh=document.getElementById("alert-refresh");
 const read=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch{return null}};
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 let generation=0;
 async function render(){
  const id=++generation;root.replaceChildren(el("p","Checking available records…"));
  const alerts=[], add=(priority,title,detail,source)=>alerts.push({priority,title,detail,source});
  const farms=read("leaphile-farm-manager-v1"), weather=read("leaphile-weather-v1");
  const now=new Date(), today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  if(Array.isArray(farms)) for(const f of farms){
   if(!f||!f.name)continue;
   if(f.harvest)continue;
   const logs=Array.isArray(f.growthLog)?f.growthLog.filter(x=>x&&x.date&&x.date<=today).sort((a,b)=>b.date.localeCompare(a.date)):[];
   if(!logs.length)add(2,"Record growth stage: "+f.name,"Inspect the crop and log its observed stage in Farm Manager.","Farm record");
   if(f.expected&&f.expected<=today)add(1,"Harvest review: "+f.name,"Expected harvest date has arrived or passed. Check actual maturity before harvesting.","Farm record");
   if(logs.length&&["Flowering","Tasseling and silking","Pod development","Grain filling"].includes(logs[0].stage))add(2,"Monitor moisture: "+f.name,"Inspect soil moisture and crop stress during "+logs[0].stage+".","Growth observation "+logs[0].date);
  }
  if(weather&&weather.crop){
   const cached=String(weather.source||"").includes("Cached forecast");
   const source=cached?String(weather.source):"Saved manual weather observation";
   if(weather.temp!==""&&weather.temp!=null&&Number(weather.temp)>=32)add(1,"Heat monitoring: "+weather.crop,"Check for heat stress and soil moisture. Verify current conditions before watering.",source);
   if(weather.rain!==""&&weather.rain!=null&&Number(weather.rain)>=20)add(1,"Drainage check: "+weather.crop,"Check for standing water and drainage problems. Verify current conditions.",source);
   if(weather.rain!==""&&weather.rain!=null&&Number(weather.rain)<5)add(2,"Moisture check: "+weather.crop,"Check soil moisture before deciding whether irrigation is needed.",source);
  }
  try{
   const r=await fetch("/api/scans?limit=20&offset=0");if(!r.ok)throw Error("unavailable");
   const d=await r.json();
   for(const s of (d.items||[])){
    if(s.status==="problem")add(1,"Possible plant problem: "+s.crop_name,"Latest scan record: "+s.prediction+". Inspect affected plants and consult a local extension officer before treatment. This scan is not linked to a specific field.","AI scan "+s.created_at);
    else if(s.status==="uncertain")add(2,"Review uncertain scan: "+s.crop_name,"Take a clearer photo and inspect the plant before making a treatment decision.","AI scan "+s.created_at);
   }
  }catch{add(3,"Scan history unavailable","Connect to the LEAPHILE server to include saved scan alerts.","Connection");}
  if(id!==generation)return;
  alerts.sort((a,b)=>a.priority-b.priority);root.replaceChildren();
  if(!alerts.length)root.append(el("p","No alerts from available records. Continue routine field inspections."));
  for(const a of alerts){
   const card=el("article","");card.className="card";
   card.append(el("small",["","Priority review","Routine monitoring","Information"][a.priority]),el("h3",a.title),el("p",a.detail),el("small",a.source));root.append(card);
  }
 }
 refresh.addEventListener("click",render);
 window.addEventListener("hashchange",()=>{if(location.hash==="#alerts")render()});
 if(location.hash==="#alerts")render();
})();
