(() => {
  "use strict";
  const form = document.getElementById("soil-form");
  if (!form) return;
  const out = document.getElementById("soil-result");
  const units = {ha: 1, m2: 0.0001, acre: 0.40468564224};
  const products = {custom: null, urea: [46,0,0], dap: [18,46,0], npk: [17,17,17], mop: [0,0,60]};
  const product = form.elements.product;
  const grades = ["n","p","k"].map(k => form.elements[k]);
  function setGrade() {
    const grade = products[product.value];
    grades.forEach((el,i) => { el.readOnly = !!grade; if (grade) el.value = grade[i]; });
  }
  product.addEventListener("change", setGrade);
  setGrade();
  form.addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(form);
    const area = Number(f.get("area")) * units[f.get("unit")];
    const rate = Number(f.get("rate"));
    const grade = ["n","p","k"].map(k => Number(f.get(k)));
    if (!Number.isFinite(area) || area <= 0 || !Number.isFinite(rate) || rate < 0 ||
        grade.some(v => !Number.isFinite(v) || v < 0 || v > 100) || grade.reduce((a,b)=>a+b,0)>100) {
      out.textContent = "Check area, rate and fertilizer label percentages.";
      return;
    }
    const kg = area * rate;
    const fmt = n => n.toLocaleString(undefined,{maximumFractionDigits:3});
    const ph = f.get("ph");
    let soil = "No soil pH entered. Obtain a soil test before choosing amendments.";
    if (ph !== "") {
      const v = Number(ph);
      soil = v < 5.5 ? "Acidic soil: ask a soil specialist about lime requirement; pH alone cannot determine the rate." :
        v > 7.5 ? "Alkaline soil: nutrient availability may be affected. Request a soil assessment." :
        "Within the broad pH range often used for farming; crop-specific needs still vary.";
    }
    out.replaceChildren();
    const add = (tag, value) => { const el=document.createElement(tag); el.textContent=value; out.appendChild(el); };
    add("h3","Calculated fertilizer quantity");
    add("p",fmt(kg)+" kg of product for "+fmt(area)+" ha.");
    add("p","N: "+fmt(kg*grade[0]/100)+" kg; P₂O₅: "+fmt(kg*grade[1]/100)+" kg; K₂O: "+fmt(kg*grade[2]/100)+" kg.");
    add("h3","Soil assessment");
    add("p",soil);
    add("p","Calculation uses the entered product rate, not a recommended rate. Confirm the rate with a qualified agronomist or an applicable RAB recommendation.");
  });
  form.addEventListener("reset",()=>{setTimeout(setGrade,0);out.textContent="";});
})();
