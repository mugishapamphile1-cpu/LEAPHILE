/* Planning tools: transparent arithmetic, user-supplied assumptions. */
(()=>{const form=document.getElementById("scenario-form"),out=document.getElementById("scenario-result");
form.onsubmit=e=>{e.preventDefault();const d=new FormData(form),v=k=>Number(d.get(k)),area=v("area"),yieldKg=v("yield"),price=v("price"),cost=v("cost"),loss=v("loss")/100;
if(![area,yieldKg,price,cost,loss].every(Number.isFinite)||area<=0||yieldKg<0||price<0||cost<0||loss<0||loss>1){out.textContent="Check the inputs.";return;}
const kg=area*yieldKg*(1-loss),revenue=kg*price,total=area*cost,margin=revenue-total;
const fmt=n=>n.toLocaleString(undefined,{maximumFractionDigits:2});
out.replaceChildren();
for(const [k,val] of [["Saleable harvest",fmt(kg)+" kg"],["Gross revenue",fmt(revenue)+" RWF"],["Entered production costs",fmt(total)+" RWF"],["Estimated margin",fmt(margin)+" RWF"],["Break-even price",kg>0?fmt(total/kg)+" RWF/kg":"Unavailable"]]){const p=document.createElement("p");p.textContent=k+": "+val;out.append(p);}
};
})();
