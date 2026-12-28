/* Survey calculator: observed counts, not confirmed disease prevalence. */
(()=>{
const form=document.getElementById("survey-form"),out=document.getElementById("survey-result");
form.onsubmit=e=>{e.preventDefault();const d=new FormData(form),n=Number(d.get("sample")),k=Number(d.get("affected"));
if(!Number.isInteger(n)||!Number.isInteger(k)||n<1||k<0||k>n){out.textContent="Enter valid counts: affected cannot exceed inspected.";return;}
const p=k/n,z=1.96,den=1+z*z/n,center=(p+z*z/(2*n))/den,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/den;
const pct=v=>(100*v).toFixed(1)+"%";
out.replaceChildren();for(const s of ["Observed affected: "+k+" / "+n+" ("+pct(p)+")","Approximate 95% Wilson interval: "+pct(Math.max(0,center-half))+" – "+pct(Math.min(1,center+half)),"This describes the sampled plants, not a confirmed diagnosis. The interval assumes independent, representative observations; clustered or biased samples may invalidate it."]){const p=document.createElement("p");p.textContent=s;out.append(p);}
};
})();
