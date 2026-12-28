/* Local schematic field map. Coordinates are relative percentages, not GPS. */
(() => {
  const key="leaphile-field-maps-v1";
  const $=s=>document.querySelector(s);
  const read=()=>{try {const a=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(a)?a:[];}catch{return [];}};
  const save=a=>{try{localStorage.setItem(key,JSON.stringify(a));return true;}catch{status("Storage unavailable; changes not saved.");return false;}};
  const status=t=>{$("#map-status").textContent=t;};
  const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  let selected="",point=null;
  const map=$("#field-map"), fields=$("#map-fields"), list=$("#map-observations");
  function render(){
    const a=read(); fields.replaceChildren();
    const blank=el("option","Select a field");blank.value="";fields.append(blank);
    a.forEach(f=>{const o=el("option",f.name);o.value=f.id;fields.append(o);});
    fields.value=selected;
    const f=a.find(x=>x.id===selected);
    map.replaceChildren();list.replaceChildren();
    $("#map-save").disabled=!f;
    if(!f){list.append(el("p","Create or select a field."));return;}
    (f.observations||[]).forEach((o,i)=>{
      const pin=el("span",String(i+1));pin.className="map-pin";pin.style.left=o.x+"%";pin.style.top=o.y+"%";pin.title=o.type;map.append(pin);
      const row=el("p",(i+1)+". "+o.type+" — "+o.note+" ("+o.date+") ");
      const del=el("button","Remove");del.type="button";del.className="btn ghost";
      del.onclick=()=>{if(!confirm("Remove this observation?"))return;const a=read(),f=a.find(x=>x.id===selected);if(!f)return;f.observations.splice(i,1);if(save(a)){point=null;render();status("Observation removed.");}};
      row.append(del);list.append(row);
    });
    if(point){const pin=el("span","+");pin.className="map-pin pending";pin.style.left=point.x+"%";pin.style.top=point.y+"%";map.append(pin);}
    if(!f.observations?.length)list.append(el("p","No observations yet."));
  }
  $("#map-create").onsubmit=e=>{e.preventDefault();const name=e.target.elements.fieldname.value.trim();if(!name)return;const a=read();const f={id:uid(),name,observations:[]};a.push(f);if(save(a)){selected=f.id;point=null;e.target.reset();render();status("Field created.");}};
  fields.onchange=()=>{selected=fields.value;point=null;render();};
  map.onclick=e=>{if(!selected)return;const r=map.getBoundingClientRect();point={x:Math.max(0,Math.min(100,100*(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(100,100*(e.clientY-r.top)/r.height))};render();status("Position selected. Save an observation below.");};
  $("#map-add").onsubmit=e=>{e.preventDefault();const a=read(),f=a.find(x=>x.id===selected);if(!f)return;
    const v=e.target.elements;const x=Number(v.x.value),y=Number(v.y.value);
    if(!point && (v.x.value===""||v.y.value==="")){status("Tap the map or enter both grid coordinates.");return;}
    const pos=point||{x,y};if(!Number.isFinite(pos.x)||!Number.isFinite(pos.y)||pos.x<0||pos.x>100||pos.y<0||pos.y>100)return;
    const note=v.note.value.trim();if(!note)return;
    f.observations.push({...pos,type:v.type.value,note,date:v.date.value});
    if(save(a)){point=null;e.target.reset();render();status("Observation saved.");}
  };
  $("#map-export").onclick=()=>{const blob=new Blob([JSON.stringify(read(),null,2)],{type:"application/json"});const u=URL.createObjectURL(blob);const a=el("a","");a.href=u;a.download="leaphile-field-maps.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  render();
})();