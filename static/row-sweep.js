/* LEAPHILE Row-Sweep detector UI. */
(() => {
 const $ = s => document.querySelector(s); let file = null, url = null, busy = false;
 const status = (message, kind='') => { const el=$('#row-sweep-status'); el.className=kind?'notice '+kind:''; el.textContent=message; };
 const esc = value => String(value).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 async function check() { try { const r=await fetch('/api/row-sweep/status'); const d=await r.json(); const el=$('#row-sweep-model-status'); el.className='notice '+(d.ready?'ok':'warn'); el.textContent=d.ready?'Detector weights and runtime found.':d.reason+' Expected: '+d.model_path; $('#row-sweep-analyze').disabled=!d.ready||!file||busy; } catch(e) { $('#row-sweep-model-status').className='notice error'; $('#row-sweep-model-status').textContent='Could not check detector status. Start the server and retry.'; } }
 function choose(next) { $('#row-sweep-results').innerHTML='<p class="empty">Field detection results will appear here when a trained model is available.</p>'; file=next||null; if(url) URL.revokeObjectURL(url); url=null; const img=$('#row-sweep-preview'); if(file && (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)) { file=null; img.hidden=true; status('Choose JPEG, PNG or WebP up to 12 MB.','error'); } else if(file) { url=URL.createObjectURL(file); img.src=url; img.hidden=false; status('Image selected.','info'); } else img.hidden=true; $('#row-sweep-analyze').disabled=!file||busy; check(); }
 function drawDetections(d) {
  const results = $('#row-sweep-results'), selected = file;
  if (!selected) return;
  const img = new Image(), objectUrl = URL.createObjectURL(selected);
  img.onload = () => {
   try {
    if (file !== selected || !results.isConnected) return;
    const canvas = document.createElement('canvas'), scale = Math.min(1,1200/d.width);
    canvas.width = Math.max(1,Math.round(d.width*scale));
    canvas.height = Math.max(1,Math.round(d.height*scale));
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#00ff88'; ctx.lineWidth=Math.max(2,canvas.width/400);
    d.detections.forEach(item => { const [x1,y1,x2,y2]=item.box; ctx.strokeRect(x1*scale,y1*scale,(x2-x1)*scale,(y2-y1)*scale); });
    canvas.setAttribute('role','img'); canvas.setAttribute('aria-label','Field image with candidate detection boxes');
    canvas.style.cssText='display:block;max-width:100%;height:auto;margin:12px 0;border-radius:8px';
    const heading=document.createElement('h3'); heading.textContent='Candidate detection overlay';
    results.prepend(canvas); results.prepend(heading);
   } finally { URL.revokeObjectURL(objectUrl); }
  };
  img.onerror=()=>URL.revokeObjectURL(objectUrl); img.src=objectUrl;
 }
 function show(d) { const counts=d.counts.map(x=>'<div class="detection-count"><strong>'+x.count+'</strong><span>'+esc(x.label)+'</span></div>').join('')||'<p>No objects detected above this threshold.</p>'; const rows=d.detections.map((x,i)=>'<div class="row"><div class="grow"><b>'+(i+1)+'. '+esc(x.label)+'</b><small>Confidence '+(x.confidence*100).toFixed(1)+'% · box '+x.box.map(Math.round).join(', ')+'</small></div></div>').join(''); $('#row-sweep-results').innerHTML='<h2>Detection summary</h2><p><b>'+d.total_detections+'</b> candidate objects · '+d.width+' × '+d.height+' pixels</p><div class="detection-counts">'+counts+'</div><h3>Individual detections</h3><div class="detection-list">'+(rows||'<p class="empty">No detections.</p>')+'</div><div class="notice warn">'+esc(d.warning)+'</div>'; drawDetections(d); }
 async function analyze() { if(!file||busy)return; busy=true; $('#row-sweep-analyze').disabled=true; status('Analyzing field image…','info'); const form=new FormData(); form.append('image',file); try { const r=await fetch('/api/row-sweep/analyze?confidence='+encodeURIComponent($('#row-sweep-confidence').value),{method:'POST',body:form}); const d=await r.json().catch(()=>({})); if(!r.ok)throw new Error(d.detail||'Analysis failed.'); show(d); status('Detection finished. Verify estimates in the field.','ok'); } catch(e) { status(e.message,'error'); } finally { busy=false; $('#row-sweep-analyze').disabled=!file; check(); } }
 $('#row-sweep-file').addEventListener('change',e=>choose(e.target.files[0])); $('#row-sweep-analyze').addEventListener('click',analyze); check();
})();