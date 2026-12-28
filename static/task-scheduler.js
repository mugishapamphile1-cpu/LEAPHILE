/* Browser-local task planner; reminders are shown while app is open. */
(() => {
 const $=s=>document.querySelector(s), key="leaphile-tasks-v1";
 const read=()=>{try{const a=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(a)?a:[];}catch{return [];}};
 const save=a=>{try{localStorage.setItem(key,JSON.stringify(a));return true;}catch{$("#task-status").textContent="Could not save: browser storage unavailable.";return false;}};
 const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 function render(){
   const a=read(),out=$("#task-list"),now=today();out.replaceChildren();
   const pending=a.filter(t=>!t.done),over=pending.filter(t=>t.date<now),due=pending.filter(t=>t.date===now);
   $("#task-summary").textContent=over.length+" overdue · "+due.length+" due today · "+pending.length+" pending";
   if(!a.length){out.append(el("p","No tasks yet."));return;}
   a.slice().sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)).forEach(t=>{
     const card=el("div","");card.className="card";
     const state=t.done?"Completed":t.date<now?"Overdue":t.date===now?"Due today":"Upcoming";
     card.append(el("h3",t.kind+" — "+t.field),el("p",t.date+" · "+state),el("p",t.note));
     const toggle=el("button",t.done?"Reopen":"Mark complete");toggle.className="btn";toggle.onclick=()=>{const a=read(),v=a.find(x=>x.id===t.id);if(v){v.done=!v.done;if(save(a))render();}};
     const del=el("button","Delete");del.className="btn ghost";del.onclick=()=>{if(confirm("Delete this task?")&&save(read().filter(x=>x.id!==t.id)))render();};
     card.append(toggle,del);out.append(card);
   });
 }
 $("#task-form").onsubmit=e=>{e.preventDefault();const v=e.target.elements,field=v.field.value.trim();if(!field)return;
   const a=read();a.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2),field,kind:v.kind.value,date:v.date.value,note:v.note.value.trim(),done:false});
   if(save(a)){e.target.reset();$("#task-status").textContent="Task saved.";render();}
 };
 $("#task-export").onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:"application/json"}));const a=el("a","");a.href=u;a.download="leaphile-tasks.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 window.addEventListener("hashchange",()=>{if(location.hash==="#tasks")render();});
 window.addEventListener("storage",render);
 render();
})();