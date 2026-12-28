/* Local field journal: records stay in this browser. */
(() => {
  const key = "leaphile-field-journal-v1";
  const root = document.getElementById("journal-list");
  const form = document.getElementById("journal-form");
  const status = document.getElementById("journal-status");
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function read() { const a=JSON.parse(localStorage.getItem(key)||"[]"); if(!Array.isArray(a)) throw Error("Invalid journal data"); return a; }
  function save(a) { localStorage.setItem(key,JSON.stringify(a)); }
  function render() {
    try {
      const a=read();
      root.innerHTML=a.length ? a.map((v,i)=>`<article class="card"><h3>${esc(v.field)}</h3><p>${esc(v.date)} · ${esc(v.crop)}</p><p style="white-space:pre-wrap">${esc(v.notes)}</p><button type="button" class="btn ghost" data-remove="${i}">Delete</button></article>`).join("") : "<p>No journal entries yet.</p>";
    } catch(e) { status.textContent="Cannot read journal: "+e.message; }
  }
  form.elements.date.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  form.addEventListener("submit",e=>{
    e.preventDefault();
    try {
      const f=new FormData(form), a=read();
      const item=Object.fromEntries(f.entries());
      if(!item.field.trim() || !item.notes.trim()) { status.textContent="Enter a field name and observations."; return; }
      a.unshift(item); save(a); form.elements.notes.value=""; status.textContent="Entry saved on this device."; render();
    } catch(e) { status.textContent="Could not save: "+e.message; }
  });
  root.addEventListener("click",e=>{
    const b=e.target.closest("[data-remove]"); if(!b || !confirm("Delete this journal entry?")) return;
    try { const a=read(); a.splice(Number(b.dataset.remove),1); save(a); render(); status.textContent="Entry deleted."; } catch(e) { status.textContent=e.message; }
  });
  document.getElementById("journal-export").onclick=()=>{
    try {
      const blob=new Blob([JSON.stringify(read(),null,2)],{type:"application/json"});
      const url=URL.createObjectURL(blob), a=document.createElement("a");
      a.href=url; a.download="leaphile-field-journal.json"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e) { status.textContent=e.message; }
  };
  render();
})();