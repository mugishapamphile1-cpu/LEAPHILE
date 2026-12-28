/* Optional, separately trained Teachable Machine growth-stage models.
 * Install model.json, metadata.json and weights.bin in models/growth/<crop>/.
 * Enable the crop in growth-models.json only after validation.
 */
(() => {
 const cache = new Map();
 let config;
 const getConfig = () => config || (config = fetch("/static/growth-models.json").then(r => {
   if (!r.ok) throw new Error("Growth configuration unavailable");
   return r.json();
 }).catch(e => { config = null; throw e; }));
 async function predict(crop, canvas) {
   const key = String(crop).toLowerCase();
   const cfg = (await getConfig())[key];
   if (!cfg || cfg.enabled !== true) return null;
   if (!/^[a-z]+$/.test(key)) throw new Error("Invalid crop");
   if (!cache.has(key)) {
     const promise = (async () => {
       await window.LP.ai.loadModel(key);
       return window.tmImage.load(`/models/growth/${key}/model.json`, `/models/growth/${key}/metadata.json`);
     })().catch(e => { cache.delete(key); throw e; });
     cache.set(key, promise);
   }
   const model = await cache.get(key);
   const results = (await model.predict(canvas)).map(p => ({label:p.className, probability:p.probability})).sort((a,b) => b.probability-a.probability);
   if (!results.length || !Number.isFinite(results[0].probability)) throw new Error("No growth prediction");
   const threshold = Number.isFinite(cfg.threshold) ? Math.max(0, Math.min(1, cfg.threshold)) : 0.8;
   return {label:results[0].label, confidence:results[0].probability, uncertain:results[0].probability < threshold};
 }
 window.LPGrowthAI = {predict};
})();
