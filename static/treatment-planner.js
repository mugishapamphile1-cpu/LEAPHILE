/* Treatment planner: local records, no chemical prescriptions. */
(() => {
 const key="leaphile-treatment-plans-v1", form=document.getElementById("treatment-form"), list=document.getElementById("treatment-list"), status=document.getElementById("treatment-status");
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const read=()=>{const a=JSON.parse(localStorage.getItem(key)||"[]");if(!Array.isArray(a))throw Error("Invalid plan records");return a;};
 const save=a=>localStorage.setItem(key,JSON.stringify(a));
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 const guidance={Disease:"Inspect affected plants, document symptoms and ask an extension officer to confirm the cause before treatment.",Pests:"Inspect both sides of leaves and identify the pest with local expert help before choosing control measures.",Moisture:"Check soil moisture and drainage before changing irrigation.",Nutrition:"Review soil test results and crop stage with an agronomist before applying fertilizer.",Other:"Document symptoms and seek local advice if the cause is unclear."};
 function render(){
  try{const a=read();list.innerHTML=a.length?a.map((p,i)=>{
   const due=p.follow&&p.follow<=today()&&p.state!=="Closed";
   return `<article class="card"><h3>${esc(p.field)} · ${esc(p.crop)}</h3><p>${esc(p.issue)} · ${esc(p.state)} · Created ${esc(p.created)}</p>
   <p>${esc(guidance[p.issue]||guidance.Other)}</p><p>Planned action: ${esc(p.action)}</p><p>Follow-up: ${esc(p.follow||"Not scheduled")} ${due?"— Review due":""}</p>
   <p>Latest observation: ${esc(p.observation||"None")}</p>
   <form data-review="${i}"><label>Recovery assessment <select name="state"><option>Monitoring</option><option>Improving</option><option>Unchanged</option><option>Worsening</option><option>Closed</option></select></label>
   <label>Observation <input name="observation" maxlength="1000" required></label>
   <label>Next follow-up <input name="follow" type="date"></label><button class="btn" type="submit">Save review</button></form>
   ${p.reviews?.length?`<details><summary>Review history</summary><ul>${p.reviews.map(r=>`<li>${esc(r.date)} · ${esc(r.state)} · ${esc(r.observation)}</li>`).join("")}</ul></details>`:""}
   <button class="btn ghost" type="button" data-remove-plan="${i}">Delete plan</button></article>`;
  }).join(""):"<p>No treatment plans yet.</p>";}catch(e){status.textContent="Cannot read plans: "+e.message;}
 }
 form.elements.created.value=today();
 form.addEventListener("submit",e=>{e.preventDefault();try{
  const p=Object.fromEntries(new FormData(form));if(!p.field.trim()||!p.action.trim())throw Error("Enter field and planned action.");
  if(p.follow&&p.follow<p.created)throw Error("Follow-up must not precede creation.");
  p.state="Monitoring";p.reviews=[];const a=read();a.unshift(p);save(a);form.reset();form.elements.created.value=today();status.textContent="Plan saved on this device.";render();
 }catch(err){status.textContent=err.message;}});
 list.addEventListener("submit",e=>{const f=e.target.closest("[data-review]");if(!f)return;e.preventDefault();try{
  const a=read(),p=a[Number(f.dataset.review)],r=Object.fromEntries(new FormData(f));if(!p||!r.observation.trim())throw Error("Enter an observation.");
  if(r.follow&&r.follow<today())throw Error("Next follow-up cannot be in the past.");
  p.state=r.state;p.observation=r.observation;p.follow=r.follow;p.reviews=[...(p.reviews||[]),{...r,date:today()}];save(a);status.textContent="Review saved.";render();
 }catch(err){status.textContent=err.message;}});
 list.addEventListener("click",e=>{const b=e.target.closest("[data-remove-plan]");if(!b||!confirm("Delete this plan and its reviews?"))return;try{const a=read();a.splice(Number(b.dataset.removePlan),1);save(a);status.textContent="Plan deleted.";render();}catch(err){status.textContent=err.message;}});
 document.getElementById("treatment-export").onclick=()=>{try{const u=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="leaphile-treatment-plans.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch(e){status.textContent=e.message;}};
 render();
})();
