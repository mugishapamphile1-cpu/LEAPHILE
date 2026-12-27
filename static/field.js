/* LEAPHILE Field Scanner and Field Reports.
   Every sample is ONE leaf from ONE plant. A future drone / object-detection module could feed
   cropped leaf images into addSample() with its own "source" value. None is included today. */
(() => {
  const { $, $$, esc, api, icon, badge, thumb, list, message, toast, fail } = LP;
  let samples = [], camera, gps = null, busy = false, saved = false, checklist = {}, nextNumber = 1;

  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const payload = s => ({ plant_label: s.label.trim() || "Unnamed plant", predictions: s.predictions, thumbnail: s.thumbnail, source: s.source });
  const allAnalyzed = () => samples.length > 0 && samples.every(s => s.result);

  function buttons() {
    $("#f-analyze").disabled = busy || !samples.some(s => !s.result);
    $("#f-save").disabled = busy || saved || !allAnalyzed();
    $("#f-new").disabled = busy;
  }

  function render() {
    $("#f-samples").innerHTML = samples.map((s, i) => `<div class="sample">
      <img src="${esc(s.thumbnail)}" alt="">
      <input value="${esc(s.label)}" maxlength="80" data-label="${i}" aria-label="Plant name" ${saved ? "disabled" : ""}>
      ${s.result ? `${badge(s.result.status)}<b>${esc(s.result.prediction)}</b><small>${s.result.confidence.toFixed(1)}% confidence</small>`
        : s.error ? `<small class="err">${esc(s.error)}</small>` : `<small>Not analyzed</small>`}
      ${saved ? "" : `<button class="btn ghost" data-remove="${i}" ${busy ? "disabled" : ""}>Remove</button>`}</div>`).join("");
    buttons();
  }

  function invalidate() { $("#f-summary").innerHTML = ""; saved = false; }

  function addSample(canvas, source) {
    if (samples.length >= 100) throw new Error("A report can hold 100 samples. Save this one and start another.");
    invalidate();
    samples.push({ label: `Plant ${nextNumber++}`, canvas, source, thumbnail: LP.ai.thumbnail(canvas), predictions: null, result: null, error: "" });
    render();
  }

  async function addFiles(files) {
    if (busy) return toast("Wait for the analysis to finish.", true);
    if (saved) reset();
    const problems = [];
    for (const file of files) {
      try { addSample(await LP.ai.readImage(file), "upload"); }
      catch (error) { problems.push(`${file.name}: ${error.message}`); }
    }
    message($("#f-status"), problems.join(" | "), "error");
  }

  function summaryHTML(s) {
    const stat = (name, value) => `<div class="stat"><strong>${value}</strong><span>${name}</span></div>`;
    return `<h2>Field health summary</h2>
      <div class="stats">${stat("Plants sampled", s.total)}${stat("Healthy predictions", s.healthy)}
        ${stat("Potential disease predictions", s.problem)}${stat("Uncertain predictions", s.uncertain)}</div>
      <p>${esc(s.text)}</p>
      <p><b>Most frequently predicted condition:</b> ${s.most_frequent.length ? s.most_frequent.map(esc).join(", ") + (s.most_frequent.length > 1 ? " (tie)" : "") : "None - all results uncertain"}</p>
      <h3>Percentage of sampled plants</h3>${LP.bars(s.distribution.map(d => ({ label: `${d.condition} (${d.count})`, probability: d.percent / 100 })))}
      <h3>Recommended next steps</h3>${list(s.next_steps)}
    ${s.recommendations ? `<div class="rec-summary">${esc(s.recommendations.summary || "")}</div>
      ${s.recommendations.warnings?.length ? `<div class="rec-card warning"><h4>⚠️ Warnings</h4><ul>${s.recommendations.warnings.map(w=>`<li>${esc(w)}</li>`).join("")}</ul></div>` : ""}
      <div class="rec-grid">
        ${s.recommendations.disease?.length ? `<div class="rec-card"><h4>🦠 Disease management</h4><ul>${s.recommendations.disease.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>` : ""}
        ${s.recommendations.pest?.length ? `<div class="rec-card"><h4>🐛 Pest management</h4><ul>${s.recommendations.pest.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>` : ""}
        ${s.recommendations.next_steps?.length ? `<div class="rec-card"><h4>📋 Next steps</h4><ul>${s.recommendations.next_steps.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>` : ""}
      </div>
      <div class="notice info"><small>${esc(s.recommendations.fertilizer_disclaimer || "Fertilizer rates require soil tests and local advice. LEAPHILE does not prescribe quantities.")}</small></div>` : ""}`;
  }

  async function analyzeAll() {
    if (busy) return;
    const crop = LP.state.picked.field, status = $("#f-status");
    if (!crop) return message(status, "No trained model is available.", "error");
    busy = true; render();
    try {
      message(status, "Loading the AI model", "loading");
      await LP.ai.loadModel(crop);
      for (const [i, s] of samples.entries()) {
        if (s.result) continue;
        message(status, `Analyzing plant ${i + 1} of ${samples.length}`, "loading");
        try {
          s.predictions = await LP.ai.predict(crop, s.canvas);
          s.result = await api("/api/evaluate", { method: "POST", body: { crop, predictions: s.predictions } });
          s.error = "";
        } catch (error) { s.error = error.message; }
        render();
      }
      if (allAnalyzed()) {
        const summary = await api("/api/field-summary", { method: "POST", body: { crop, samples: samples.map(payload) } });
        $("#f-summary").innerHTML = `<div class="card">${summaryHTML(summary)}</div>`;
        message(status, "Analysis finished. Save the report to keep it.", "ok");
      } else message(status, "Some samples failed. Press Analyze all to retry them.", "error");
    } catch (error) { message(status, error.message, "error"); }
    finally { busy = false; render(); }
  }

  async function save() {
    const name = $("#f-name").value.trim(), date = $("#f-date").value, status = $("#f-status");
    if (!name || !date) return message(status, "Enter a field name and inspection date first.", "error");
    busy = true; buttons();
    try {
      const report = await api("/api/field-reports", { method: "POST", body: {
        field_name: name, crop: LP.state.picked.field, inspection_date: date,
        latitude: gps?.latitude ?? null, longitude: gps?.longitude ?? null, gps_accuracy: gps?.accuracy ?? null,
        checklist: Object.fromEntries($$("#checklist input").map(c => [c.value, c.checked])),
        notes: $("#f-notes").value, samples: samples.map(payload) } });
      saved = true; busy = false; render(); message(status);
      toast("Field report saved.");
      location.hash = `reports/${report.id}`;
    } catch (error) { busy = false; buttons(); message(status, error.message, "error"); }
  }

  function reset() {
    stopCamera(); samples = []; saved = false; nextNumber = 1; clearGps();
    $("#f-name").value = ""; $("#f-notes").value = ""; $("#f-date").value = today(); $("#f-files").value = "";
    $$("#checklist input").forEach(c => (c.checked = false));
    $("#f-summary").innerHTML = ""; message($("#f-status")); render();
  }

  function clearGps() { gps = null; $("#gps-clear").hidden = true; message($("#gps-status")); }
  function getGps() {
    const status = $("#gps-status");
    if (!navigator.geolocation) return message(status, "This browser does not support location.", "error");
    message(status, "Requesting location permission", "loading");
    navigator.geolocation.getCurrentPosition(position => {
      gps = position.coords; $("#gps-clear").hidden = false;
      message(status, `Location added: ${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)} (within about ${Math.round(gps.accuracy)} m)`, "ok");
    }, error => message(status, error.code === 1 ? "Location permission was denied. The report can be saved without it."
      : "Your location could not be found. The report can be saved without it.", "error"),
    { enableHighAccuracy: true, timeout: 15000 });
  }

  function cameraUI(open) {
    $("#f-cam-box").hidden = !open; $("#f-cam-capture").hidden = !open;
    $("#f-cam-stop").hidden = !open; $("#f-cam-start").hidden = open;
  }
  function stopCamera() { if (camera) { camera.stop(); cameraUI(false); } }
  async function startCamera() {
    cameraUI(true); message($("#f-status"), "Waiting for camera permission", "loading");
    try { if (await camera.start("environment")) message($("#f-status")); }
    catch (error) { cameraUI(false); message($("#f-status"), error.message, "error"); }
  }

  /* ---------- reports ---------- */
  async function showReports(id) {
    const detail = $("#report-detail"), overview = $("#report-list");
    detail.innerHTML = ""; overview.innerHTML = "";
    if (!id) {
      const reports = await api("/api/field-reports");
      overview.innerHTML = `<div class="card">${reports.map(r => `<div class="row">
        <span class="thumb blank">${icon("field")}</span>
        <div class="grow"><b>${esc(r.field_name)}</b><small>${esc(r.crop_name)} · ${esc(r.inspection_date)}</small></div>
        <span>${r.summary.total} plants · ${r.summary.problem} potential problem · ${r.summary.uncertain} uncertain</span>
        <a class="btn" href="#reports/${r.id}">Open</a></div>`).join("") || `<p class="empty">No field reports yet. Create one in the Field Scanner.</p>`}</div>`;
      return;
    }
    const r = await api(`/api/field-reports/${encodeURIComponent(id)}`);
    const location_ = r.latitude === null ? "Not recorded"
      : `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`;
    const labels = await api("/api/checklist");
    detail.innerHTML = `<div class="actions"><a class="btn ghost" href="#reports">Back to reports</a>
        <a class="btn" href="/api/field-reports/${r.id}/export.csv" download>Export CSV</a>
        <button class="btn danger" id="report-delete">Delete report</button></div>
      <div class="card"><h2>${esc(r.field_name)}</h2>
        <p><b>Crop:</b> ${esc(r.crop_name)} · <b>Inspection date:</b> ${esc(r.inspection_date)} · <b>GPS:</b> ${esc(location_)} · <b>Threshold:</b> ${r.threshold}%</p>
        ${r.notes ? `<p><b>Notes:</b> ${esc(r.notes)}</p>` : ""}
        <div class="notice">Results represent the sampled plants only, not every plant in the field.</div></div>
      <div class="card">${summaryHTML(r.summary)}</div>
      <div class="card"><h2>Individual plant results</h2><div class="samples">${r.samples.map(s => `<div class="sample">
        ${thumb(s.thumbnail)}<b>${esc(s.plant_label)}</b>${badge(s.status)}<span>${esc(s.prediction)}</span>
        <small>${s.confidence.toFixed(1)}% confidence</small></div>`).join("")}</div></div>
      <div class="card"><h2>Inspection checklist</h2><ul class="list">${Object.entries(labels).map(([k, text]) =>
        `<li><span class="dot ${r.checklist[k] ? "ok" : "off"}"></span><span>${esc(text)} - ${r.checklist[k] ? "done" : "not done"}</span></li>`).join("")}</ul></div>`;
    $("#report-delete").onclick = async () => {
      if (!confirm("Delete this field report and all its samples? This cannot be undone.")) return;
      try { await api(`/api/field-reports/${r.id}`, { method: "DELETE" }); toast("Report deleted."); location.hash = "reports"; }
      catch (error) { fail(error); }
    };
  }

  async function init() {
    camera = new LP.ai.Camera($("#f-video"));
    $("#f-date").value = today();
    $("#f-files").onchange = e => { const files = [...e.target.files]; e.target.value = ""; addFiles(files); };
    LP.dropzone($("#f-drop"), addFiles);
    $("#f-analyze").onclick = analyzeAll;
    $("#f-save").onclick = save;
    $("#f-new").onclick = () => { if (saved || !samples.length || confirm("Discard the unsaved samples?")) reset(); };
    $("#gps-btn").onclick = getGps;
    $("#gps-clear").onclick = clearGps;
    $("#f-cam-start").onclick = startCamera;
    $("#f-cam-stop").onclick = () => { stopCamera(); message($("#f-status")); };
    $("#f-cam-capture").onclick = () => {
      try {
        if (busy) throw new Error("Wait for the analysis to finish.");
        if (saved) { samples = []; nextNumber = 1; saved = false; }
        addSample(camera.capture(), "webcam");
        message($("#f-status"), `${samples.length} sample(s). Move to the next plant.`, "ok");
      } catch (error) { message($("#f-status"), error.message, "error"); }
    };
    $("#f-samples").addEventListener("input", e => { const i = e.target.dataset.label; if (i !== undefined) samples[i].label = e.target.value; });
    $("#f-samples").addEventListener("click", e => {
      const i = e.target.dataset.remove;
      if (i !== undefined) { samples.splice(Number(i), 1); invalidate(); message($("#f-status")); render(); }
    });
    window.addEventListener("beforeunload", e => { if (samples.length && !saved) { e.preventDefault(); e.returnValue = ""; } });
    render();
    const items = await api("/api/checklist");
    $("#checklist").innerHTML = Object.entries(items).map(([key, text]) =>
      `<label class="check"><input type="checkbox" value="${esc(key)}"> ${esc(text)}</label>`).join("");
  }

  LP.field = {
    init, showReports, stopCamera,
    isEmpty: () => samples.length === 0,
    canChangeCrop() {
      if (busy) return false;
      if (!samples.length) return true;
      if (saved) { reset(); return true; }
      if (!confirm("Changing crop clears the results. Keep the photos and analyze them again?")) return false;
      samples.forEach(s => Object.assign(s, { predictions: null, result: null, error: "" }));
      invalidate(); render();
      return true;
    },
  };
})();
