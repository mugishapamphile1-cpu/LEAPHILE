/* LEAPHILE row-sweep detector UI. Never invents detections when model is absent. */
(() => {
  const $ = selector => document.querySelector(selector);
  let file = null, previewUrl = null, busy = false;
  const status = (message, kind = '') => { const el = $('#row-sweep-status'); el.className = kind ? 'notice ' + kind : ''; el.textContent = message; };
  async function checkModel() {
    const el = $('#row-sweep-model-status');
    try {
      const response = await fetch('/api/row-sweep/status'); const data = await response.json();
      el.className = 'notice ' + (data.ready ? 'ok' : 'warn');
      el.textContent = data.ready ? 'Detector runtime and model weights found. Ready for a test image.' : data.reason + ' Expected file: ' + data.model_path;
      $('#row-sweep-analyze').disabled = !data.ready || !file || busy;
    } catch (_) { el.className = 'notice error'; el.textContent = 'Could not check detector status. Start the LEAPHILE server and retry.'; }
  }
  function escapeText(value) { return String(value).replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[ch])); }
  function selectFile(next) {
    file = next || null; if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null;
    const preview = $('#row-sweep-preview');
    if (file) {
      if (!/^image\\/(jpeg|png|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) { file = null; preview.hidden = true; status('Choose a JPEG, PNG or WebP image no larger than 12 MB.', 'error'); }
      else { previewUrl = URL.createObjectURL(file); preview.src = previewUrl; preview.hidden = false; status('Image selected. Detector readiness is checked separately.', 'info'); }
    } else preview.hidden = true;
    $('#row-sweep-analyze').disabled = !file || busy; checkModel();
  }
  function renderResult(data) {
    const counts = data.counts.length ? data.counts.map(item => '<div class=\"detection-count\"><strong>' + item.count + '</strong><span>' + escapeText(item.label) + '</span></div>').join('') : '<p>No objects were detected above the selected confidence threshold.</p>';
    const rows = data.detections.map((item, index) => '<div class=\"row\"><div class=\"grow\"><b>' + (index + 1) + '. ' + escapeText(item.label) + '</b><small>Confidence ' + (item.confidence * 100).toFixed(1) + '% · box ' + item.box.map(v => Math.round(v)).join(', ') + '</small></div></div>').join('');
    $('#row-sweep-results').innerHTML = '<h2>Detection summary</h2><p><b>' + data.total_detections + '</b> candidate object(s) detected in a ' + data.width + ' × ' + data.height + ' image.</p><div class=\"detection-counts\">' + counts + '</div><h3>Individual detections</h3><div class=\"detection-list\">' + (rows || '<p class=\"empty\">No detections.</p>') + '</div><div class=\"notice warn\">' + escapeText(data.warning) + '</div>';
  }
  async function analyze() {
    if (!file || busy) return; busy = true; $('#row-sweep-analyze').disabled = true; status('Analyzing field image…', 'info');
    const form = new FormData(); form.append('image', file);
    try {
      const response = await fetch('/api/row-sweep/analyze?confidence=' + encodeURIComponent($('#row-sweep-confidence').value), {method:'POST', body:form});
      const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.detail || 'Field image analysis failed.');
      renderResult(data); status('Detection finished. Verify the estimates in the field.', 'ok');
    } catch (error) { status(error.message, 'error'); }
    finally { busy = false; $('#row-sweep-analyze').disabled = !file; checkModel(); }
  }
  $('#row-sweep-file').addEventListener('change', event => selectFile(event.target.files[0]));
  $('#row-sweep-analyze').addEventListener('click', analyze); checkModel();
})();