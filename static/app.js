/* LEAPHILE app: navigation, dashboard, scanner, webcam, history, settings. */
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUS = { healthy: "Healthy", problem: "Potential problem", uncertain: "Uncertain" };
  const TITLES = { survey: "Survey Analysis", forecast: "Yield Scenarios", backup: "Local Backup", sampling: "Sampling Planner", audit: "Farm Audit", scenarios: "Harvest Scenarios", intelligence: "Farm Intelligence", timeline: "Crop Growth Timeline", overview: "Farm Overview", tasks: "Farm Tasks", hotspots: "Disease Hotspots", map: "Field Map", treatments: "Treatment Planner", alerts: "Farm Alert Centre", weather: "Weather Intelligence", dashboard: "Dashboard", scanner: "AI Scanner", webcam: "Live Webcam", field: "Field Scanner",
    diseases: "Disease Centre", history: "Scan History", reports: "Field Reports", fertilizer: "Fertilizer Guide", soil: "Soil Calculator", journal: "Field Journal", farms: "Farm Manager", settings: "Settings" };

  const paths = {
    leaf: "M5 20C5 9 12 4 21 4c0 11-5 16-13 15M5 20c2-5 6-8 10-10",
    grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10",
    camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z",
    field: "M3 20h18M5 20C7 13 9 10 12 9M19 20c-2-7-4-10-7-11M12 9V4M12 5c3-3 5-2 6-2 0 2-2 4-6 3",
    book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14",
    clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l4 2",
    file: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
    gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M4.9 4.9L7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.900 19.100L7 17M17 7l2.100-2.100",
    upload: "M12 16V4M7 9l5-5 5 5M4 17v3h16v-3",
    menu: "M4 6h16M4 12h16M4 18h16",
    pin: "M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  };
  const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

  async function api(url, options = {}) {
    if (options.body) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(options.body);
    }
    let response;
    try { response = await fetch(url, options); }
    catch { throw new Error("Cannot reach the LEAPHILE server. Check that uvicorn is still running."); }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = data && data.detail;
      throw new Error(typeof detail === "string" ? detail
        : Array.isArray(detail) ? detail.map(d => `${d.loc.slice(1).join(" ")}: ${d.msg}`).join("; ")
        : `Server error (${response.status}). Look at the terminal for details.`);
    }
    return data;
  }

  const state = { crops: [], settings: {}, picked: {} };
  async function refreshOfflineQueueStatus() {
    const el = $("#offline-queue-status");
    if (!el || !LP.offlineQueue) return;
    try {
      const pending = await LP.offlineQueue.list();
      el.hidden = pending.length === 0;
      if (!pending.length) { el.innerHTML = ""; return; }
      el.innerHTML = `<b>${pending.length} scan(s) waiting to synchronize.</b> These are stored on this device and are not yet in server Scan History. <button class="btn ghost" id="offline-retry" type="button">Retry sync</button>`;
      $("#offline-retry", el).addEventListener("click", async () => {
        const button = $("#offline-retry", el);
        button.disabled = true;
        button.textContent = "Synchronizing…";
        try {
          const result = await LP.offlineQueue.sync();
          if (result.synced) {
            toast(result.synced + " offline scan(s) synchronized.", false);
            await history().catch(fail);
            await dashboard().catch(fail);
          }
        } catch (error) { console.warn("LEAPHILE offline sync:", error); }
        await refreshOfflineQueueStatus();
      });
    } catch (error) {
      el.hidden = false;
      el.textContent = "Offline scan storage could not be checked: " + error.message;
    }
  }


  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
    const btn = $("#theme-btn");
    if (btn) btn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  const formatDate = iso => { const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleString(); };
  const badge = status => `<span class="badge ${esc(status)}">${STATUS[status] || esc(status)}</span>`;
  const thumb = src => src ? `<img class="thumb" src="${esc(src)}" alt="">` : `<span class="thumb blank">${icon("leaf")}</span>`;
  const message = (el, text = "", type = "info") => {
    el.innerHTML = !text ? "" : type === "loading" ? `<div class="loading">${esc(text)}</div>` : `<div class="notice ${type}">${esc(text)}</div>`;
  };
  const fail = error => { console.error(error); toast(error.message, true); };
  let toastTimer;
  function toast(text, isError) {
    const el = $("#toast");
    el.textContent = text; el.className = isError ? "error" : ""; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 5000);
  }
  function openModal(html) {
    $("#modal-body").innerHTML = html;
    const modal = $("#modal"); if (!modal.open) modal.showModal(); modal.scrollTop = 0;
  }

  /* ---------- result display (shared) ---------- */
  const list = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`;
  const bars = probabilities => probabilities.map(p => {
    const percent = (p.probability * 100).toFixed(1);
    return `<div class="bar"><span>${esc(p.label)}</span><b>${percent}%</b><i><em style="width:${percent}%"></em></i></div>`;
  }).join("");

  function recCards(rec) {
    if (!rec) return "";
    const sections = [
      ["🌱 Fertilizer", rec.fertilizer],
      ["💧 Water management", rec.water],
      ["🦠 Disease management", rec.disease],
      ["🐛 Pest management", rec.pest],
      ["🌾 Soil improvement", rec.soil],
      ["📅 Farming schedule", rec.schedule],
      ["📋 Next steps", rec.next_steps],
    ];
    let html = "";
    if (rec.summary) html += `<div class="rec-summary">${esc(rec.summary)}</div>`;
    if (rec.warnings && rec.warnings.length) {
      html += `<div class="rec-card warning"><h4>⚠️ Important warnings</h4><ul>${rec.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul></div>`;
    }
    html += `<div class="rec-grid">`;
    for (const [title, items] of sections) {
      if (items && items.length) {
        html += `<div class="rec-card"><h4>${title}</h4><ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
      }
    }
    html += `</div>`;
    if (rec.fertilizer_note) {
      html += `<div class="notice info"><b>Fertilizer note:</b> ${esc(rec.fertilizer_note)}<br><small>${esc(rec.fertilizer_disclaimer || "")}</small></div>`;
    } else if (rec.fertilizer_disclaimer) {
      html += `<div class="notice info"><small>${esc(rec.fertilizer_disclaimer)}</small></div>`;
    }
    if (rec.contact_specialist) {
      html += `<div class="notice warn"><b>Contact a specialist:</b> Confirm this result with a local agricultural extension officer (e.g. RAB) before spending money on treatment.</div>`;
    }
    if (rec.follow_up_days) {
      html += `<div class="notice info">Suggested follow-up inspection in about ${esc(rec.follow_up_days)} day(s).</div>`;
    }
    if (rec.diagnosis_label) html += `<div class="notice info"><b>${esc(rec.diagnosis_label)}</b><br>${esc(rec.diagnostic_basis || "")}</div>`;
    if (rec.soil_test_fields?.length) html += `<h4>Soil information to collect</h4>${list(rec.soil_test_fields)}`;
    if (rec.sources?.length) html += `<h4>Agricultural sources</h4><ul>${rec.sources.filter(x => typeof x.url === "string" && x.url.startsWith("https://")).map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a></li>`).join("")}</ul>`;
    return html;
  }

  function advice(result) {
    const p = result.profile;
    const more = p ? `<button class="btn ghost" data-profile="${p.id}">Open full profile</button>` : "";
    let html = "";
    if (result.recommendations) {
      html += recCards(result.recommendations);
    } else if (result.status === "uncertain") {
      html += `<div class="notice warn"><b>Not confident enough to recommend treatment.</b> The model's best guess was below your ${esc(result.threshold ?? state.settings.uncertainty_threshold)}% threshold. Retake the photo (one leaf, plain background, good light), try more leaves, or ask an extension officer.</div>`;
    } else if (p) {
      html += `<h3>Recommendations</h3><p>${esc(p.summary)}</p>${list(p.management)}<h3>Prevention</h3>${list(p.prevention)}`;
    } else {
      html += `<div class="notice warn">There is no profile for this class yet, so detailed recommendations are limited.</div>`;
    }
    return html + more;
  }

  function resultHTML(result) {
    return `<div class="result-head">${badge(result.status)}<h2>${esc(result.prediction)}</h2>
      <p class="confidence">${result.confidence.toFixed(1)}% <small>model confidence, not guaranteed accuracy</small></p></div>
      <h3>All class probabilities</h3>${bars(result.probabilities)}${advice(result)}`;
  }

  /* Analyzes a picture, saves it to history and shows the result. */
  async function analyzeAndSave({ crop, canvas, source, statusEl, resultEl }) {
    message(statusEl, "Loading the AI model and analyzing", "loading");
    resultEl.innerHTML = `<p class="empty">Analyzing...</p>`;
    let body;
    try {
      const predictions = await LP.ai.predict(crop, canvas);
      body = { crop, source, predictions, thumbnail: LP.ai.thumbnail(canvas) };
    } catch (error) {
      resultEl.innerHTML = `<p class="empty">No result.</p>`;
      return message(statusEl, error.message, "error");
    }
    let growth = null;
    if (window.LPGrowthAI) {
      try { growth = await LPGrowthAI.predict(crop, canvas); }
      catch (error) { console.warn("Growth model unavailable:", error); }
    }
    const showGrowth = () => {
      showGrowth();
      if (growth && window.LPGrowth) LPGrowth.showPrediction(resultEl, growth);
    };
    const save = async () => {
      try {
        const result = await api("/api/scans", { method: "POST", body });
        resultEl.innerHTML = resultHTML(result) + (window.LPGrowth ? LPGrowth.render(crop) : "");
        if (window.LPGrowth) LPGrowth.bind(resultEl);
        message(statusEl, "Saved to scan history.", "ok");
      } catch (error) {
        const serverUnavailable = !navigator.onLine || error.message.includes("Cannot reach the LEAPHILE server");
        if (serverUnavailable && LP.offlineQueue) {
          try {
            await LP.offlineQueue.enqueue(body);
            await refreshOfflineQueueStatus();
            const ranked = [...body.predictions].sort((a, b) => b.probability - a.probability);
            const top = ranked[0];
            resultEl.innerHTML = `<div class="result-head">${badge("uncertain")}<h2>${esc(top.label)}</h2>
              <p class="confidence">${(top.probability * 100).toFixed(1)}% <small>model confidence; awaiting server validation</small></p></div>
              <h3>All class probabilities</h3>${bars(ranked)}
              <div class="notice warn">Saved on this device only. Pending upload to LEAPHILE server; it is not yet in Scan History.</div>`;
            if (window.LPGrowth) { resultEl.insertAdjacentHTML("beforeend", LPGrowth.render(crop)); showGrowth(); }
            message(statusEl, "Offline scan stored safely on this device. It will sync when the server is reachable.", "ok");
            return;
          } catch (queueError) {
            message(statusEl, "Analyzed, but local queue failed: " + queueError.message, "error");
          }
        } else {
          message(statusEl, "Analyzed, but not saved: " + error.message, "error");
        }
        resultEl.innerHTML = `<p class="empty">The result was not saved.</p><button class="btn">Try saving again</button>`;
        $("button", resultEl).onclick = save;
      }
    };
    await save();
  }

  /* ---------- crop pickers ---------- */
  const available = () => state.crops.filter(c => c.available);
  const cropByKey = key => state.crops.find(c => c.key === key);

  function setCrop(area, key) {
    state.picked[area] = key;
    $$(`[data-crop-picker="${area}"] button`).forEach(b => b.classList.toggle("active", b.dataset.crop === key));
  }

  function buildPickers() {
    $$("[data-crop-picker]").forEach(box => {
      const area = box.dataset.cropPicker;
      if (!available().length) { box.innerHTML = `<div class="notice error">No trained model was found. Copy your beans and cassava folders into models/.</div>`; return; }
      box.innerHTML = available().map(c => `<button type="button" data-crop="${c.key}">${esc(c.name)}</button>`).join("");
      const preferred = available().some(c => c.key === state.picked[area]) ? state.picked[area]
        : available().some(c => c.key === state.settings.default_crop) ? state.settings.default_crop : available()[0].key;
      setCrop(area, preferred);
      box.onclick = event => {
        const key = event.target.dataset.crop;
        if (!key || key === state.picked[area]) return;
        if (area === "field" && !LP.field.canChangeCrop()) return;
        setCrop(area, key);
        if (area === "scanner") clearResult("scan");
        if (area === "webcam") clearResult("cam");
        LP.ai.loadModel(key).catch(() => {});       // warm up; errors are shown when analyzing
      };
    });
    $$("[data-crop-select]").forEach(select => {
      const keepFirst = select.options[0] && select.options[0].value === "" ? select.options[0].outerHTML : "";
      const value = select.value;
      select.innerHTML = keepFirst + state.crops.map(c => `<option value="${c.key}">${esc(c.name)}${c.available ? "" : " (no model yet)"}</option>`).join("");
      if (value) select.value = value;
    });
  }

  function clearResult(prefix) {
    $(`#${prefix}-result`).innerHTML = `<p class="empty">No result yet.</p>`;
    message($(`#${prefix}-status`));
  }

  /* ---------- dashboard ---------- */
  const modelState = c => c.available ? ["ok", `Ready - ${c.labels.length} classes`]
    : c.planned ? ["off", "Planned - no model yet"] : ["bad", c.error || `Missing: ${c.missing_files.join(", ") || "class labels"}`];

  function scanRows(items, actions) {
    if (!items.length) return `<p class="empty">No scans yet.</p>`;
    return items.map(s => `<div class="row">${thumb(s.thumbnail)}
      <div class="grow"><b>${esc(s.prediction)}</b><small>${esc(s.crop_name)} · ${esc(formatDate(s.created_at))} · ${esc(s.source)}</small></div>
      <span>${s.confidence.toFixed(1)}%</span>${badge(s.status)}
      ${actions ? `<button class="btn ghost" data-view="${s.id}">View</button><button class="btn danger" data-delete="${s.id}">Delete</button>` : ""}</div>`).join("");
  }

  async function dashboard() {
    const data = await api("/api/dashboard");
    const cards = [["Total scans", data.total, "scan"], ["Healthy predictions", data.healthy, "leaf"],
      ["Potential disease or damage", data.problem, "book"], ["Uncertain", data.uncertain, "clock"],
      ["Supported crops", data.supported_crops, "field"], ["Field reports", data.field_reports, "file", `${data.field_samples} plants sampled`]];
    $("#stats").innerHTML = cards.map(([name, value, image, note]) =>
      `<div class="stat">${icon(image)}<strong>${value}</strong><span>${name}</span>${note ? `<small>${note}</small>` : ""}</div>`).join("");
    $("#dash-recent").innerHTML = scanRows(data.recent);
    $("#dash-crops").innerHTML = state.crops.map(c => `<button class="crop" data-scan-crop="${c.key}" ${c.available ? "" : "disabled"}>
      ${icon("leaf")}<b>${esc(c.name)}</b><small>${c.available ? "Scan now" : "No model yet"}</small></button>`).join("");
    $("#dash-models").innerHTML = state.crops.filter(c => !c.planned).map(c => {
      const [type, text] = modelState(c);
      return `<li><span class="dot ${type}"></span><b>${esc(c.name)}</b><span>${esc(text)}</span></li>`;
    }).join("") || `<li>No model folders found.</li>`;
  }

  /* ---------- scanner ---------- */
  let scanCanvas = null;
  async function chooseFile(file) {
    try {
      scanCanvas = await LP.ai.readImage(file);
      $("#preview").src = scanCanvas.toDataURL("image/jpeg", 0.9);
      $("#preview").hidden = false; $("#drop").hidden = true; $("#reset-scan").hidden = false;
      $("#analyze").disabled = !state.picked.scanner;
      clearResult("scan");
    } catch (error) { message($("#scan-status"), error.message, "error"); }
  }
  function resetScanner() {
    scanCanvas = null; $("#file").value = ""; $("#preview").hidden = true; $("#drop").hidden = false;
    $("#analyze").disabled = true; $("#reset-scan").hidden = true; clearResult("scan");
  }

  function dropzone(zone, handler) {
    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("over"));
    zone.addEventListener("drop", e => { e.preventDefault(); zone.classList.remove("over"); handler([...e.dataTransfer.files]); });
  }

  /* ---------- webcam ---------- */
  let camera;
  function cameraUI(mode) {   // off | live | shot
    $("#cam-video").hidden = mode !== "live";
    $("#cam-shot").hidden = mode !== "shot";
    $("#cam-placeholder").hidden = mode !== "off";
    $("#cam-start").hidden = mode !== "off";
    $("#cam-capture").hidden = mode !== "live";
    $("#cam-again").hidden = mode !== "shot";
    $("#cam-stop").hidden = mode === "off";
  }
  async function startCamera() {
    const status = $("#cam-status");
    message(status, "Waiting for camera permission", "loading");
    $("#cam-start").disabled = true; $("#cam-stop").hidden = false;
    try {
      if (!(await camera.start($("#cam-select").value))) return;
      cameraUI("live"); message(status);
      const devices = await LP.ai.listCameras();
      const select = $("#cam-select"), current = select.value;
      select.innerHTML = `<option value="environment">Rear camera (mobile)</option><option value="user">Front camera</option>` +
        devices.map(d => `<option value="${esc(d.deviceId)}">${esc(d.label)}</option>`).join("");
      select.value = current;
    } catch (error) { cameraUI("off"); message(status, error.message, "error"); }
    finally { $("#cam-start").disabled = false; }
  }
  function stopCamera() { camera.stop(); cameraUI("off"); $("#cam-start").disabled = false; message($("#cam-status")); }

  async function analyzeShot(canvas) {
    $("#cam-shot").src = canvas.toDataURL("image/jpeg", 0.9);
    cameraUI("shot");
    if (!camera.stream) { $("#cam-stop").hidden = true; $("#cam-again").hidden = true; $("#cam-start").hidden = false; }
    if (!state.picked.webcam) return message($("#cam-status"), "No trained model is available.", "error");
    await analyzeAndSave({ crop: state.picked.webcam, canvas, source: "webcam", statusEl: $("#cam-status"), resultEl: $("#cam-result") });
  }

  /* ---------- history ---------- */
  const PAGE = 30;
  let historyItems = [], historyRequest = 0;
  async function history(append) {
    const request = ++historyRequest;
    const query = new URLSearchParams({ search: $("#h-search").value, crop: $("#h-crop").value,
      status: $("#h-status").value, limit: PAGE, offset: append ? historyItems.length : 0 });
    const data = await api(`/api/scans?${query}`);
    if (request !== historyRequest) return;           // a newer search has started
    historyItems = append ? historyItems.concat(data.items) : data.items;
    $("#h-list").innerHTML = scanRows(historyItems, true);
    $("#h-more").hidden = historyItems.length >= data.total;
  }

  async function viewScan(id) {
    const scan = await api(`/api/scans/${id}`);
    openModal(`${scan.thumbnail ? `<img class="preview" src="${esc(scan.thumbnail)}" alt="">` : ""}
      <p><small>${esc(scan.crop_name)} · ${esc(formatDate(scan.created_at))}</small></p>${resultHTML(scan)}`);
  }

  async function deleteScan(id) {
    if (!confirm("Delete this scan record? This cannot be undone.")) return;
    await api(`/api/scans/${id}`, { method: "DELETE" });
    toast("Scan deleted."); await history();
  }

  /* ---------- settings ---------- */
  function fillSettings() {
    $("#s-threshold").value = $("#s-threshold-value").textContent = state.settings.uncertainty_threshold;
    $("#s-thumbs").checked = state.settings.save_thumbnails;
    $("#s-crop").value = state.settings.default_crop;
    $("#s-models").innerHTML = state.crops.map(c => {
      const [type, text] = modelState(c);
      return `<div class="model"><span class="dot ${type}"></span><b>${esc(c.name)}</b> <span>${esc(text)}</span>
        ${c.labels.length ? `<small>Classes: ${c.labels.map(esc).join(", ")}</small>` : ""}
        ${c.unmatched_labels.length ? `<div class="notice warn">No disease profile matches: ${c.unmatched_labels.map(esc).join(", ")}</div>` : ""}</div>`;
    }).join("");
  }
  async function saveSettings(event) {
    event.preventDefault();
    try {
      state.settings = await api("/api/settings", { method: "PUT", body: {
        uncertainty_threshold: Number($("#s-threshold").value), save_thumbnails: $("#s-thumbs").checked, default_crop: $("#s-crop").value } });
      state.picked = {};
      if (LP.field.isEmpty()) buildPickers();
      message($("#s-status"), "Settings saved.", "ok");
    } catch (error) { message($("#s-status"), error.message, "error"); }
  }
  async function testModels() {
    const status = $("#s-test-status");
    message(status, "Loading models", "loading");
    const lines = [];
    for (const crop of available()) {
      try { const model = await LP.ai.loadModel(crop.key); lines.push(`${crop.name}: loaded (${model.getClassLabels().length} classes)`); }
      catch (error) { lines.push(`${crop.name}: ${error.message}`); }
    }
    message(status, lines.join(" | ") || "No model files found.", lines.every(l => l.includes("loaded (")) && lines.length ? "ok" : "error");
  }


  /* Theme */
  applyTheme(state.settings.theme || localStorage.getItem("lp-theme") || "light");
  $("#theme-btn")?.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("lp-theme", next);
    state.settings.theme = next;
    api("/api/settings", { method: "PUT", body: {
      uncertainty_threshold: state.settings.uncertainty_threshold,
      save_thumbnails: state.settings.save_thumbnails,
      default_crop: state.settings.default_crop,
      theme: next
    }}).catch(() => {});
  });

  /* Fertilizer guide */
  async function loadFertilizer() {
    const search = $("#fert-search")?.value || "";
    const crop = $("#fert-crop")?.value || "";
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (crop) q.set("crop", crop);
    const items = await api("/api/fertilizers?" + q.toString());
    const box = $("#fert-list");
    if (!items.length) {
      box.innerHTML = `<p class="empty">No fertilizer entries match.</p>`;
      return;
    }
    box.innerHTML = items.map(f => `
      <div class="fert-card" data-fert="${esc(f.slug)}">
        <h3>${esc(f.name)}</h3>
        <div class="meta"><span class="cat-pill">${esc(f.type)}</span> ${esc((f.nutrients||[]).join(", "))}</div>
        <p>${esc(f.benefits)}</p>
      </div>`).join("");
    box.onclick = e => {
      const card = e.target.closest("[data-fert]");
      if (!card) return;
      const f = items.find(x => x.slug === card.dataset.fert);
      if (!f) return;
      openModal(`
        <h2>${esc(f.name)}</h2>
        <p><span class="cat-pill">${esc(f.type)}</span></p>
        <h3>Nutrients</h3><p>${esc((f.nutrients||[]).join(", "))}</p>
        <h3>Suitable crops</h3><p>${esc((f.suitable_crops||[]).filter(c=>c!=="all").join(", ") || "Most crops")}</p>
        <h3>Benefits</h3><p>${esc(f.benefits)}</p>
        <h3>Application timing</h3><p>${esc(f.application_timing)}</p>
        <h3>Methods</h3>${list(f.application_methods||[])}
        <h3>Soil requirements</h3><p>${esc(f.soil_requirements)}</p>
        <h3>Safety</h3><p>${esc(f.safety)}</p>
        <h3>Cost note (RWF)</h3><p>${esc(f.estimated_cost_rwf_note || "Verify locally.")}</p>
        <div class="notice warn">Never apply quantities without a soil test, crop stage and local agronomic advice. LEAPHILE does not prescribe rates.</div>
      `);
    };
  }
  $("#fert-search")?.addEventListener("input", () => { clearTimeout(window._fertT); window._fertT = setTimeout(() => loadFertilizer().catch(fail), 300); });
  $("#fert-crop")?.addEventListener("change", () => loadFertilizer().catch(fail));

  /* ---------- navigation ---------- */
  async function refreshCrops() {
    state.crops = await api("/api/crops");
    if (LP.field.isEmpty()) buildPickers();
  }

  async function route() {
    const [page, argument] = location.hash.slice(1).split("/");
    const name = TITLES[page] ? page : "dashboard";
    $$(".page").forEach(s => s.classList.toggle("active", s.id === `page-${name}`));
    $$("#nav a").forEach(a => a.classList.toggle("active", a.hash === `#${name}`));
    $("#page-title").textContent = TITLES[name];
    document.body.classList.remove("nav-open");
    if (name !== "webcam") stopCamera();            // always release cameras when leaving
    if (name !== "field") LP.field.stopCamera();
    window.scrollTo(0, 0);
    try {
      if (name === "dashboard") await dashboard();
      if (name === "history") await history();
      if (name === "diseases") await LP.diseases.show();
      if (name === "fertilizer") await loadFertilizer();
      if (name === "reports") await LP.field.showReports(argument);
      if (name === "settings") fillSettings();
      $("#banner").hidden = true;
    } catch (error) {
      $("#banner").textContent = error.message; $("#banner").hidden = false;
    }
  }

  async function start() {
    $$("[data-icon]").forEach(el => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
    camera = new LP.ai.Camera($("#cam-video"));

    $("#menu-btn").onclick = () => document.body.classList.toggle("nav-open");
    $("#scrim").onclick = () => document.body.classList.remove("nav-open");
    $("#modal-close").onclick = () => $("#modal").close();
    document.addEventListener("click", event => {
      const target = event.target.closest("[data-go],[data-scan-crop],[data-view],[data-delete],[data-profile]");
      if (!target) return;
      const d = target.dataset;
      if (d.go) location.hash = d.go;
      if (d.scanCrop) { setCrop("scanner", d.scanCrop); clearResult("scan"); location.hash = "scanner"; }
      if (d.view) viewScan(d.view).catch(fail);
      if (d.delete) deleteScan(d.delete).catch(fail);
      if (d.profile) LP.diseases.open(Number(d.profile)).catch(fail);
    });

    $("#file").onchange = e => e.target.files[0] && chooseFile(e.target.files[0]);
    dropzone($("#drop"), files => files[0] && chooseFile(files[0]));
    // Stops the browser from opening a photo that is dropped outside a drop area.
    ["dragover", "drop"].forEach(type => window.addEventListener(type, e => e.preventDefault()));
    $("#reset-scan").onclick = resetScanner;
    $("#analyze").onclick = async () => {
      if (!scanCanvas) return;
      $("#analyze").disabled = true;
      await analyzeAndSave({ crop: state.picked.scanner, canvas: scanCanvas, source: "upload", statusEl: $("#scan-status"), resultEl: $("#scan-result") });
      $("#analyze").disabled = !scanCanvas;
    };

    $("#cam-start").onclick = startCamera;
    $("#cam-stop").onclick = stopCamera;
    $("#cam-again").onclick = () => { cameraUI(camera.stream ? "live" : "off"); clearResult("cam"); };
    $("#cam-select").onchange = () => camera.stream && startCamera();
    $("#cam-capture").onclick = async () => {
      try { await analyzeShot(camera.capture()); } catch (error) { message($("#cam-status"), error.message, "error"); }
    };
    $("#cam-file").onchange = async e => {
      const file = e.target.files[0]; e.target.value = "";
      if (!file) return;
      try { camera.stop(); await analyzeShot(await LP.ai.readImage(file)); } catch (error) { message($("#cam-status"), error.message, "error"); }
    };
    window.addEventListener("pagehide", () => { stopCamera(); LP.field.stopCamera(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { stopCamera(); LP.field.stopCamera(); } });

    let typing;
    $("#h-search").oninput = () => { clearTimeout(typing); typing = setTimeout(() => history().catch(fail), 250); };
    $("#h-crop").onchange = $("#h-status").onchange = () => history().catch(fail);
    $("#h-more").onclick = () => history(true).catch(fail);
    $("#s-threshold").oninput = e => ($("#s-threshold-value").textContent = e.target.value);
    $("#settings-form").onsubmit = saveSettings;
    $("#s-test").onclick = testModels;

    LP.diseases.init();
    try {
      state.settings = await api("/api/settings");
      applyTheme(state.settings.theme || localStorage.getItem("lp-theme") || "light");
      await LP.field.init();
      await refreshCrops();
    } catch (error) {
      $("#banner").textContent = error.message; $("#banner").hidden = false;
    }
    window.addEventListener("hashchange", route);
    const syncPendingScans = async () => {
      if (!LP.offlineQueue) return;
      try {
        const result = await LP.offlineQueue.sync();
        if (result.synced) {
          toast(result.synced + " offline scan(s) synchronized. " + result.remaining + " still pending.", false);
          await history().catch(fail);
          await dashboard().catch(fail);
        }
        await refreshOfflineQueueStatus();
      } catch (error) { console.warn("LEAPHILE offline sync:", error); }
    };
    window.addEventListener("online", syncPendingScans);
    syncPendingScans();
    await route();
  }

  Object.assign(LP, { $, $$, esc, api, icon, state, badge, thumb, bars, list, message, toast, fail, openModal,
    formatDate, dropzone, cropByKey, resultHTML, STATUS, start });
})();
