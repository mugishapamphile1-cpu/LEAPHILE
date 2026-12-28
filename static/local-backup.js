/* Local data portability. Explicit allowlist; never touches server databases. */
(()=>{
const keys=["farm-manager","field-journal","tasks","field-maps","treatment-plans","weather"].map(k=>"leaphile-"+k+"-v1");
const root=document.getElementById("backup-status"), file=document.getElementById("backup-file");
const status=t=>root.textContent=t;
function snapshot(){const data={};for(const k of keys){const raw=localStorage.getItem(k);if(raw!==null)data[k]=JSON.parse(raw);}return {format:"leaphile-local-backup",version:1,created:new Date().toISOString(),data};}
function validate(b){if(!b||b.format!=="leaphile-local-backup"||b.version!==1||!b.data||typeof b.data!=="object"||Array.isArray(b.data))throw Error("Unsupported backup format");for(const [k,v] of Object.entries(b.data)){if(!keys.includes(k))throw Error("Unknown record category");if(k.includes("weather")){if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid weather data");}else if(!Array.isArray(v)||v.some(x=>!x||typeof x!=="object"||Array.isArray(x)))throw Error("Invalid records: "+k);}return b;}
document.getElementById("backup-export").onclick=()=>{try{const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="leaphile-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status("Backup export requested. Keep the file somewhere private.");}catch(e){status("Export failed: "+e.message);}};
document.getElementById("backup-import").onclick=async()=>{try{const f=file.files[0];if(!f)throw Error("Choose a backup file first.");if(f.size>10000000)throw Error("Backup exceeds 10 MB.");const b=validate(JSON.parse(await f.text()));const entries=Object.entries(b.data);if(!entries.length)throw Error("Backup contains no records.");if(!confirm("Replace the listed local record categories with this backup? Export your current data first. Categories: "+entries.map(([k])=>k).join(", ")))return;
const old=entries.map(([k])=>[k,localStorage.getItem(k)]);try{for(const [k,v] of entries)localStorage.setItem(k,JSON.stringify(v));}catch(e){for(const [k,v] of old){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch{}}throw Error("Restore failed; rollback attempted. "+e.message);}
status("Restored. Reload the page to refresh all views.");file.value="";
}catch(e){status("Import failed: "+e.message);}};
document.getElementById("backup-inspect").onclick=()=>{try{const b=snapshot();status(Object.entries(b.data).map(([k,v])=>k+": "+(Array.isArray(v)?v.length+" records":"saved settings")).join(" · ")||"No local records.");}catch(e){status(e.message);}};
})();
