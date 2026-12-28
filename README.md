# LEAPHILE Ultimate — Plant Intelligence Platform

Professional agricultural AI screening platform for leaf-level disease, pest and nutrient symptom detection.

**Version 3.0 (Ultimate)** — built on your V2 foundation with Smart Agricultural Recommendations, Fertilizer Guide, dark/light mode, expanded Disease Centre, and preserved model/database compatibility.

---

## Important before you start

1. **Backup** your current folder (models + `scans.db`).
2. This package does **not** include your trained models or database.
3. Copy your existing folders into place:
   - `models/beans/` → `model.json`, `metadata.json`, `weights.bin`
   - `models/cassava/` → same three files
   - Optional: `models/maize/` when you train a maize model
4. If you already have `scans.db`, place it in the project root. The app upgrades the schema safely and keeps your history.

---

## Folder structure

```
LEAPHILE-Ultimate/
├── main.py                 # FastAPI server + API
├── database.py             # SQLite schema, safe upgrades, profiles
├── recommendations.py      # Smart recommendation engine
├── requirements.txt
├── START.bat               # Windows one-click start
├── README.md
├── scans.db                # created/upgraded automatically
├── backups/                # automatic DB backups on upgrade
├── data/
│   ├── disease_profiles.json
│   ├── fertilizer_guide.json
│   └── recommendation_rules.json
├── models/
│   ├── beans/              # YOUR trained model files
│   ├── cassava/
│   └── maize/              # optional, for later
└── static/
    ├── index.html
    ├── style.css
    ├── app.js
    ├── ai.js
    ├── field.js
    └── disease-centre.js
```

---

## Install and run

### Windows (recommended)

Double-click **START.bat**, or in a terminal:

```bat
cd path\to\LEAPHILE-Ultimate
py -m pip install -r requirements.txt
py -m uvicorn main:app --reload
```

Open **http://127.0.0.1:8000** in Chrome or Edge. Press Ctrl+F5 once after updates.

### Requirements

- Python 3.10+
- Internet on first load (TensorFlow.js + Teachable Machine from CDN)
- Your trained Teachable Machine image models in `models/<crop>/`

---

## What’s new in Ultimate

### Smart Agricultural Recommendations
After every scan you get structured cards:

- 🌱 Fertilizer guidance (candidates + disclaimers — **no invented rates**)
- 💧 Water management
- 🦠 Disease management
- 🐛 Pest management
- 🌾 Soil improvement
- 📅 Farming schedule
- ⚠️ Warnings
- 📋 Next steps

Recommendations are saved with each scan and included in field report CSV exports.

### Fertilizer Guide
Dedicated page with organic and mineral options, nutrients, timing, methods, safety, and RWF cost notes.  
**Never applies quantities.** Always asks for soil tests and local advice (RAB, extension officers).

### Disease Centre
Expanded profiles for Beans, Cassava and starter Maize entries (healthy, major diseases, pests, nutrient symptoms).

### Design
- Premium green agricultural branding
- Dark / light mode (toggle in top bar)
- Responsive sidebar layout
- Recommendation cards and clearer statistics

### Backend
- Recommendations stored on scans and field reports
- Fertilizer API
- Safe SQLite column upgrades (your old history is kept)
- Model loading unchanged: never overwrites model files, never invents predictions

---

## Testing checklist

1. **Settings** — Beans/Cassava show Ready; Load and test models succeeds.
2. **AI Scanner** — analyze a known leaf for each available crop; check recommendation cards.
3. **Live Webcam** — Start → Allow → Capture → Stop (camera light off).
4. **Field Scanner** — name field, add several leaves, Analyze all, Save; export CSV.
5. **Disease Centre** — search and open profiles.
6. **Fertilizer Guide** — open entries; confirm disclaimer about quantities.
7. **Scan History** — search, filter, view, delete.
8. **Theme** — toggle dark/light; persists after refresh.
9. **Restart server** — history and reports still present.

**Accuracy:** Test with leaves not used in training. Models always pick a class — never treat a single result as a confirmed diagnosis.

---

## Safety and agronomy principles

- AI results are a **screening aid**, not a laboratory diagnosis.
- Field scanner results describe **sampled leaves only**, not the whole field.
- Fertilizer **quantities are never prescribed**. Soil test + crop stage + local RAB/extension advice are required.
- Infectious disease and pest damage are distinguished from possible nutrient issues when possible.
- Contact a qualified agricultural specialist before pesticides or major fertility changes.

Sources referenced in content include Rwanda Agriculture and Animal Resources Development Board (RAB), FAO, CGIAR centres (IITA, CIMMYT, CIAT) and standard extension literature.

---

## Adding a new crop model

1. Train an image model in Google Teachable Machine (or compatible export).
2. Export the TensorFlow.js model.
3. Place files in `models/<crop-key>/`:
   - `model.json`
   - `metadata.json`
   - `weights.bin` (or paths listed in the manifest)
4. Restart the server (or refresh crops). The crop appears automatically when the model is valid.
5. Optionally add disease profiles in `data/disease_profiles.json` and rules in `data/recommendation_rules.json`.

Never put model files inside a nested double folder (e.g. `models/beans/beans/`).

---

## Troubleshooting

| Problem | What to do |
|--------|------------|
| No module named fastapi | `py -m pip install -r requirements.txt` |
| Port 8000 in use | Close other terminal or use `--port 8001` |
| No trained model found | Check `models/beans/model.json` etc. |
| AI library could not be downloaded | Check internet / ad blocker (cdn.jsdelivr.net, unpkg.com) |
| Camera blocked | Address-bar camera icon → Allow; Windows Privacy → Camera |
| Old design still shows | Ctrl+F5 |
| Database error | Check terminal; previous DB may be in `backups/` |

---

## Disclaimer

LEAPHILE is a decision-support screening tool for farmers, students and extension workers. It does not replace professional diagnosis, soil laboratory analysis or official pesticide recommendations. Always confirm important decisions with qualified agricultural specialists in your area.

## Offline-first foundation (Next Generation branch)

The Next Generation branch adds a service worker that caches the application shell, same-origin static assets, trained model files after first use, and TensorFlow.js / Teachable Machine CDN responses after they have loaded successfully once.

### Important offline limits

- Open LEAPHILE at least once while online so the browser can install the service worker and cache assets.
- Each crop model must be loaded successfully online at least once on that browser/device before it can be expected to load offline.
- API operations require the FastAPI server and its local SQLite database. The later IndexedDB scan queue stores individual scan requests locally while offline; other API operations are not queued.
- Browser storage can be cleared or evicted. Keep independent backups of `scans.db` and trained model folders.
- Service workers require localhost or HTTPS. The existing `http://127.0.0.1:8000` development address is supported.

### Validation

After starting the server, open DevTools → Application → Service Workers and confirm `/sw.js` is active. Load each crop model once, then use the browser's offline toggle to confirm the cached app shell and model assets still load. Test API-dependent features separately; they should report that the server is unavailable rather than showing invented results.

### Engineering roadmap

1. Offline shell and model/CDN asset caching — implemented.
2. Automated backend, disease-data, model-manifest and JavaScript syntax validation — implemented in GitHub Actions.
3. IndexedDB-backed offline scan queue — implemented for individual leaf scans, with visible pending count and manual retry; queued items are removed only after the server confirms acceptance.
4. Row-Sweep AI workspace and optional detector API — implemented as an integration scaffold. It requires a separately trained YOLO detector at `models/row-sweep/best.pt`; no detector weights or field detections are fabricated. The current Teachable Machine classifiers cannot locate or count plants in a wide field image.
5. Agronomy content review, provenance, and expanded crop-specific disease profiles — ongoing work.


### Row-Sweep AI (Next Generation)\n\nThe Row-Sweep workspace accepts JPEG, PNG and WebP field images up to 12 MB. The API validates the upload, reports detector readiness, and—only when a separately trained model and optional Ultralytics runtime are installed—returns candidate object labels, confidence values, bounding boxes and per-label counts. The API does not infer diseases or claim that candidate detections are a complete plant count.\n\nPlace a trained Ultralytics YOLO detection model at `models/row-sweep/best.pt`. Install the optional runtime with `py -m pip install ultralytics`. The dataset must represent the intended crops, camera positions, growth stages, lighting and field conditions. Split training, validation and test data by plot/session to reduce near-duplicate leakage, and independently verify field performance before operational use. See `models/row-sweep/README.md`.\n\nThe detector is not included because LEAPHILE does not yet have a supplied, labelled field-image dataset or trained detector weights. Until those exist, the workspace explicitly reports that it is not ready.\n\n## Offline scan queue (Next Generation)

When the browser has already cached the LEAPHILE shell, AI libraries and a crop model, it can run the browser-side leaf classifier without a live connection. If the API cannot be reached after inference, the scan request is stored in browser IndexedDB and clearly labelled **pending synchronization**. A persistent status area shows the number of pending scans and provides a manual **Retry sync** action. LEAPHILE also retries when connectivity returns and removes each item only after the server confirms success. Pending scans are not shown as saved in server Scan History until that confirmation arrives.

The queue is local to that browser profile and device. Do not clear site data before pending scans synchronize. Server-side field reports, settings and other API operations remain online-only. A queued scan rejected by server validation remains in local storage and needs investigation rather than being silently discarded.

The service worker is exposed at `/sw.js` so it can control the full application scope, not only `/static/`.
