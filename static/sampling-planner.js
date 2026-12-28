/* Field sampling planner: deterministic grid, not a disease prevalence estimate. */
(()=>{const form=document.getElementById("sampling-form"),out=document.getElementById("sampling-result");
form.onsubmit=e=>{e.preventDefault();const d=new FormData(form),rows=Number(d.get("rows")),cols=Number(d.get("cols")),plants=Number(d.get("plants"));
if(![rows,cols,plants].every(v=>Number.isInteger(v)&&v>0)||rows*cols>100||plants>20){out.textContent="Use up to 100 zones and 20 plants per zone.";return;}
out.replaceChildren();const p=document.createElement("p");p.textContent="Inspect "+(rows*cols*plants)+" plants across "+(rows*cols)+" zones. Select plants without choosing only visibly affected ones. Record each plant separately.";out.append(p);
const table=document.createElement("table");const head=document.createElement("tr");for(const s of ["Zone","X (%)","Y (%)","Plants"]){const th=document.createElement("th");th.textContent=s;head.append(th);}table.append(head);
for(let y=0;y<rows;y++){for(let x=0;x<cols;x++){const tr=document.createElement("tr");for(const s of [String.fromCharCode(65+y)+"-"+(x+1),((x+.5)*100/cols).toFixed(1),((y+.5)*100/rows).toFixed(1),plants]){const td=document.createElement("td");td.textContent=s;tr.append(td);}table.append(tr);}}out.append(table);
};})();
