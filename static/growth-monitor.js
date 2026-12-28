/* Guided growth assessment: observed stage, not inferred from disease classifier. */
(() => {
 const stages={
 Beans:["Emergence","Vegetative growth","Flowering","Pod development","Maturity"],
 Cassava:["Establishment","Vegetative growth","Storage root bulking","Harvest readiness"],
 Maize:["Emergence","Vegetative growth","Tasseling and silking","Grain filling","Maturity"],
 Other:["Establishment","Vegetative growth","Flowering","Fruit or seed development","Maturity"]
 };
 const advice={
 "Emergence":"Check establishment, soil moisture and missing plants. Avoid waterlogging.",
 "Establishment":"Check survival and moisture; monitor weeds and replace failed plants where appropriate.",
 "Vegetative growth":"Monitor weeds, pests and leaf health. Check soil moisture and use soil-test-based nutrient advice.",
 "Flowering":"Protect flowers from stress. Monitor moisture and pests; seek local advice before treatment.",
 "Tasseling and silking":"Avoid moisture stress where irrigation is available. Monitor pests and pollination.",
 "Pod development":"Monitor moisture and pod damage. Avoid unnecessary disturbance.",
 "Storage root bulking":"Monitor weeds, pests and drainage. Root development cannot be confirmed from a leaf photo.",
 "Grain filling":"Monitor moisture and crop health; avoid premature harvest.",
 "Fruit or seed development":"Monitor moisture, pests and developing produce.",
 "Harvest readiness":"Check root size and variety-specific maturity with an extension worker before harvesting.",
 "Maturity":"Check crop-specific maturity and moisture before harvest; plan safe drying and storage."
 };
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 window.LPGrowth={render(crop){
 const name=Object.keys(stages).find(k=>k.toLowerCase()===String(crop).toLowerCase())||"Other";
 return `<div class="card growth-assessment"><h3>Growth level &amp; next actions</h3><p>The leaf disease model does not identify growth stage. Select the stage you observe in the field for guidance.</p><label>Observed growth stage <select class="growth-stage"><option value="">Select stage</option>${stages[name].map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select></label><div class="growth-advice" role="status"></div></div>`;
 },showPrediction(root, result){
 const out=root.querySelector(".growth-assessment");
 if(!out)return;
 const p=document.createElement("p");
 p.className="notice warn";
 p.textContent=result.uncertain
 ? "Growth AI is uncertain. Select the observed stage to receive guidance."
 : "Growth AI suggestion: "+result.label+" ("+(result.confidence*100).toFixed(1)+"% model confidence). Verify in the field and select the observed stage.";
 out.prepend(p);
 },bind(root){
 const select=root.querySelector(".growth-stage");if(!select)return;
 select.onchange=()=>{const out=root.querySelector(".growth-advice");out.textContent=select.value?(advice[select.value]||"Monitor crop health and consult local extension advice.")+" This is general guidance, not a confirmed diagnosis.":"";};
 }};
})();