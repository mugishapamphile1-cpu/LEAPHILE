/* Weather guidance: manual observations or optional Open-Meteo forecast. */
(() => {
 const form=document.getElementById("weather-form"), out=document.getElementById("weather-result");
 const key="leaphile-weather-v1";
 const num=(v,min,max)=>v!==""&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
 function show(w){
  const lines=[];
  if(num(w.rain,0,1000)) lines.push(Number(w.rain)>=20?"Rain is expected or recorded in substantial amounts. Check drainage before irrigation.":Number(w.rain)<5?"Low rainfall: check soil moisture before deciding whether to irrigate.":"Check soil moisture and crop needs before watering.");
  if(num(w.temp,-30,60)&&Number(w.temp)>=32)lines.push("Hot conditions: inspect for heat stress and check moisture.");
  if(w.crop==="Beans")lines.push("For beans, monitor moisture around flowering and pod development.");
  if(w.crop==="Maize")lines.push("For maize, moisture is especially important around tasseling and grain filling.");
  if(w.crop==="Cassava")lines.push("For cassava, check drainage and establishment; avoid waterlogging.");
  out.replaceChildren();
  const title=document.createElement("h3");title.textContent="Weather guidance";out.append(title);
  for(const line of [w.source||"Manual observation",...lines,"These are general indicators, not a field-specific irrigation schedule or planting guarantee. Check local forecasts and soil conditions."]){const p=document.createElement("p");p.textContent=line;out.append(p);}
 }
 function read(){return Object.fromEntries(new FormData(form));}
 function save(w){try{localStorage.setItem(key,JSON.stringify(w));}catch(e){out.append(document.createTextNode(" Local storage unavailable."));}}
 form.addEventListener("submit",e=>{e.preventDefault();const w=read();w.source="Manual rainfall and temperature observation";show(w);save(w);});
 document.getElementById("weather-fetch").addEventListener("click",async()=>{
  const w=read();if(!num(w.lat,-90,90)||!num(w.lon,-180,180)){out.textContent="Enter valid latitude and longitude for the field first.";return;}
  const b=document.getElementById("weather-fetch");b.disabled=true;out.textContent="Loading forecast…";
  try{
   const url=new URL("https://api.open-meteo.com/v1/forecast");
   url.search=new URLSearchParams({latitude:w.lat,longitude:w.lon,daily:"precipitation_sum,temperature_2m_max",timezone:"auto",forecast_days:"3"});
   const r=await fetch(url);if(!r.ok)throw Error("Forecast service unavailable");
   const d=await r.json();if(!d.daily||!d.daily.time?.length)throw Error("No forecast returned");
   out.replaceChildren();const h=document.createElement("h3");h.textContent="Three-day forecast (Open-Meteo)";out.append(h);
   d.daily.time.forEach((date,i)=>{const p=document.createElement("p");p.textContent=date+": "+(d.daily.precipitation_sum[i]??"unknown")+" mm rain; max "+(d.daily.temperature_2m_max[i]??"unknown")+" °C";out.append(p);});
   const summary=document.createElement("div");const rain=d.daily.precipitation_sum[0],temp=d.daily.temperature_2m_max[0];
   show({...w,rain,temp,source:"Today's forecast, not measured field conditions"});summary.append(...out.childNodes);out.replaceChildren(h,...d.daily.time.map((date,i)=>{const p=document.createElement("p");p.textContent=date+": "+(d.daily.precipitation_sum[i]??"unknown")+" mm rain; max "+(d.daily.temperature_2m_max[i]??"unknown")+" °C";return p;}),summary);
   save({...w,rain,temp,source:"Cached forecast for "+d.daily.time[0]+" (may be stale)"});
  }catch(e){out.textContent="Forecast unavailable: "+e.message+". Enter observations manually instead.";}finally{b.disabled=false;}
 });
 try{const w=JSON.parse(localStorage.getItem(key)||"null");if(w){for(const [k,v] of Object.entries(w)){const el=form.elements.namedItem(k);if(el)el.value=v;}show(w);}}catch(e){}
})();