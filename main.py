"""LEAPHILE Ultimate - Plant Intelligence Platform. Run with: py -m uvicorn main:app --reload"""
import csv
import io
import json
from collections import Counter
from datetime import date
from typing import Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import database as db
import recommendations as rec_engine

STATIC_DIR = db.BASE_DIR / "static"
MODELS_DIR = db.BASE_DIR / "models"

CROPS = {
    "beans": "Beans",
    "cassava": "Cassava",
    "maize": "Maize",
    "tomatoes": "Tomatoes",
    "irish-potatoes": "Irish Potatoes",
    "rice": "Rice",
    "bananas": "Bananas",
    "soybeans": "Soybeans",
}

CHECKLIST = {
    "spread": "Sampled plants from different parts of the field (edges and middle)",
    "undersides": "Checked leaf undersides for mites, mealybugs, pustules or mould",
    "young_old": "Looked at both young top leaves and older lower leaves",
    "stems": "Checked stems and shoot tips for cankers, streaks, ooze or die-back",
    "insects": "Looked for aphids, whiteflies and other insects",
    "soil": "Noted waterlogging, drought stress or poor soil",
    "tools": "Cleaned hands, tools and boots between affected areas",
    "records": "Marked affected plants or areas for a follow-up visit",
}

MODELS_DIR.mkdir(exist_ok=True)
db.init_db()
app = FastAPI(title="LEAPHILE Ultimate", version="3.0")


@app.middleware("http")
async def no_stale_files(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    return response


# ---------- request models ----------
class Prediction(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    probability: float = Field(ge=0, le=1)


class EvaluateIn(BaseModel):
    crop: str
    predictions: List[Prediction] = Field(min_length=1, max_length=200)


class ScanIn(EvaluateIn):
    source: str = Field(default="upload", pattern="^(upload|webcam)$")
    thumbnail: Optional[str] = Field(default=None, max_length=200_000, pattern="^data:image/jpeg;base64,")


class SampleIn(BaseModel):
    plant_label: str = Field(min_length=1, max_length=80)
    predictions: List[Prediction] = Field(min_length=1, max_length=200)
    thumbnail: Optional[str] = Field(default=None, max_length=200_000, pattern="^data:image/jpeg;base64,")
    source: str = Field(default="upload", pattern="^(upload|webcam)$")


class PreviewIn(BaseModel):
    crop: str
    samples: List[SampleIn] = Field(min_length=1, max_length=100)


class ReportIn(PreviewIn):
    field_name: str = Field(min_length=1, max_length=100)
    inspection_date: date
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    gps_accuracy: Optional[float] = Field(default=None, ge=0)
    checklist: Dict[str, bool] = {}
    notes: str = Field(default="", max_length=2000)


class SettingsIn(BaseModel):
    uncertainty_threshold: int = Field(ge=40, le=95)
    save_thumbnails: bool
    default_crop: str
    theme: Optional[str] = Field(default="light", pattern="^(light|dark)$")


# ---------- models and evaluation ----------
def model_info(key):
    """Reads the class names straight from the trained model's metadata.json."""
    folder = MODELS_DIR / key
    missing, labels, error = [], [], None
    for name in ("model.json", "metadata.json"):
        if not (folder / name).is_file():
            missing.append(name)
    try:
        if "model.json" not in missing:
            manifest = json.loads((folder / "model.json").read_text(encoding="utf-8-sig"))
            for group in manifest.get("weightsManifest", []):
                missing += [p for p in group["paths"] if not (folder / p).is_file()]
        if "metadata.json" not in missing:
            labels = json.loads((folder / "metadata.json").read_text(encoding="utf-8-sig"))["labels"]
    except (ValueError, KeyError, OSError) as exc:
        error = f"A model file could not be read: {exc}"
    return {
        "missing_files": missing,
        "labels": labels,
        "error": error,
        "available": not missing and not error and bool(labels),
    }


def evaluate(conn, crop, predictions, threshold):
    if crop not in CROPS:
        raise HTTPException(422, f"Unknown crop '{crop}'.")
    info = model_info(crop)
    if not info["available"]:
        raise HTTPException(409, f"There is no working trained model for {CROPS[crop]}.")
    labels = [p.label for p in predictions]
    if sorted(labels) != sorted(info["labels"]):
        raise HTTPException(422, "The predictions do not match this crop's model classes. Reload the page.")
    if not 0.97 <= sum(p.probability for p in predictions) <= 1.03:
        raise HTTPException(422, "Class probabilities must add up to 100%.")
    ranked = sorted(predictions, key=lambda p: p.probability, reverse=True)
    top = ranked[0]
    profile = db.match_profile(conn, crop, top.label)
    confidence = round(top.probability * 100, 2)
    if confidence < threshold:
        status = "uncertain"
    elif (profile and profile["category"] == "healthy") or "healthy" in top.label.lower():
        status = "healthy"
    else:
        status = "problem"

    recommendations = rec_engine.build_recommendations(
        crop=crop,
        prediction=top.label,
        confidence=confidence,
        status=status,
        profile=profile,
        threshold=threshold,
    )

    return {
        "crop": crop,
        "prediction": top.label,
        "confidence": confidence,
        "status": status,
        "threshold": threshold,
        "profile": profile,
        "probabilities": [{"label": p.label, "probability": p.probability} for p in ranked],
        "recommendations": recommendations,
    }


def summarise(crop, results):
    """Field summary for SAMPLED plants only."""
    total = len(results)
    statuses = Counter(r["status"] for r in results)
    conditions = Counter(r["prediction"] for r in results if r["status"] != "uncertain")
    distribution = [
        {"condition": name, "count": n, "percent": round(n * 100 / total, 1)}
        for name, n in conditions.most_common()
    ]
    if statuses["uncertain"]:
        distribution.append({
            "condition": "Uncertain",
            "count": statuses["uncertain"],
            "percent": round(statuses["uncertain"] * 100 / total, 1),
        })
    top = max(conditions.values(), default=0)
    most_frequent = [name for name, n in conditions.items() if n == top]

    percent = lambda key: round(statuses[key] * 100 / total, 1)
    text = (
        f"Of {total} sampled {CROPS[crop].lower()} plant(s): {percent('healthy')}% predicted healthy, "
        f"{percent('problem')}% with a potential disease, pest or nutrient problem and "
        f"{percent('uncertain')}% uncertain. This describes the sampled leaves only, not the whole field."
    )

    steps = []
    seen = set()
    for r in results:
        if r["status"] == "problem" and r["prediction"] not in seen:
            seen.add(r["prediction"])
            actions = (r.get("profile") or {}).get("management", [])[:2] or ["Ask an extension officer to identify it"]
            steps.append(
                f"{r['prediction']} ({conditions[r['prediction']]} of {total} plants): "
                f"first confirm in the field. Then: {'; '.join(actions)}."
            )
    if statuses["problem"]:
        steps.append("Get an agricultural extension officer to confirm before spending money on treatment.")
    if statuses["uncertain"]:
        steps.append(f"Re-photograph the {statuses['uncertain']} uncertain plant(s): one leaf, plain background, good light.")
    if total < 10:
        steps.append("This is a small sample. Scan more plants from different parts of the field.")
    if not statuses["problem"]:
        steps.append("Keep scouting regularly. Healthy predictions do not rule out problems elsewhere.")

    field_recs = rec_engine.field_level_recommendations(crop, results)

    return {
        "total": total,
        "healthy": statuses["healthy"],
        "problem": statuses["problem"],
        "uncertain": statuses["uncertain"],
        "distribution": distribution,
        "most_frequent": most_frequent,
        "text": text,
        "next_steps": steps,
        "recommendations": field_recs,
    }


def evaluate_samples(conn, crop, samples, threshold):
    results = []
    for s in samples:
        r = evaluate(conn, crop, s.predictions, threshold)
        r.update(plant_label=s.plant_label, thumbnail=s.thumbnail, source=s.source)
        results.append(r)
    return results


def scan_dict(conn, row, detail=False):
    scan = dict(row)
    scan["crop_name"] = CROPS.get(scan["crop"], scan["crop"].title())
    scan["probabilities"] = json.loads(scan["probabilities"]) if scan.get("probabilities") else []
    if scan.get("recommendations"):
        try:
            scan["recommendations"] = json.loads(scan["recommendations"])
        except (TypeError, ValueError):
            scan["recommendations"] = None
    else:
        scan["recommendations"] = None
    if detail:
        scan["profile"] = db.match_profile(conn, scan["crop"], scan["prediction"])
        if not scan["recommendations"]:
            scan["recommendations"] = rec_engine.build_recommendations(
                crop=scan["crop"],
                prediction=scan["prediction"],
                confidence=scan["confidence"],
                status=scan["status"],
                profile=scan["profile"],
                threshold=db.get_settings(conn)["uncertainty_threshold"],
            )
    return scan


# ---------- API ----------
@app.get("/api/crops")
def crops():
    with db.connect() as conn:
        result = []
        for key, name in CROPS.items():
            info = model_info(key)
            info["unmatched_labels"] = [l for l in info["labels"] if not db.match_profile(conn, key, l)]
            result.append({
                "key": key,
                "name": name,
                "planned": not info["available"] and not (MODELS_DIR / key).exists(),
                **info,
            })
        return result


@app.get("/api/checklist")
def checklist():
    return CHECKLIST


@app.get("/api/dashboard")
def dashboard():
    with db.connect() as conn:
        counts = dict(conn.execute("SELECT status, COUNT(*) FROM scans GROUP BY status").fetchall())
        recent = [scan_dict(conn, r) for r in conn.execute("SELECT * FROM scans ORDER BY id DESC LIMIT 8")]
        reports = conn.execute("SELECT COUNT(*) FROM field_reports").fetchone()[0]
        samples = conn.execute("SELECT COUNT(*) FROM field_samples").fetchone()[0]
        by_crop = [
            {"crop": r[0], "name": CROPS.get(r[0], r[0]), "count": r[1]}
            for r in conn.execute("SELECT crop, COUNT(*) AS cnt FROM scans GROUP BY crop ORDER BY cnt DESC")
        ]
    return {
        "total": sum(counts.values()),
        "healthy": counts.get("healthy", 0),
        "problem": counts.get("problem", 0),
        "uncertain": counts.get("uncertain", 0),
        "supported_crops": sum(1 for k in CROPS if model_info(k)["available"]),
        "field_reports": reports,
        "field_samples": samples,
        "recent": recent,
        "by_crop": by_crop,
    }


@app.get("/api/settings")
def read_settings():
    with db.connect() as conn:
        return db.get_settings(conn)


@app.put("/api/settings")
def write_settings(body: SettingsIn):
    if body.default_crop not in CROPS:
        raise HTTPException(422, "Unknown crop.")
    data = body.model_dump()
    with db.connect() as conn:
        db.save_settings(conn, data)
        return db.get_settings(conn)


@app.post("/api/scans", status_code=201)
def create_scan(body: ScanIn):
    with db.connect() as conn:
        settings = db.get_settings(conn)
        result = evaluate(conn, body.crop, body.predictions, settings["uncertainty_threshold"])
        cursor = conn.execute(
            "INSERT INTO scans (crop,prediction,confidence,status,source,probabilities,thumbnail,recommendations,created_at)"
            " VALUES (?,?,?,?,?,?,?,?,?)",
            (
                body.crop,
                result["prediction"],
                result["confidence"],
                result["status"],
                body.source,
                json.dumps(result["probabilities"]),
                body.thumbnail if settings["save_thumbnails"] else None,
                json.dumps(result["recommendations"]),
                db.now_utc(),
            ),
        )
        return {**result, "id": cursor.lastrowid}


@app.get("/api/scans")
def list_scans(
    search: str = "",
    crop: str = "",
    status: str = "",
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
):
    where, args = [], []
    if search.strip():
        where.append("(prediction LIKE ? OR crop LIKE ? OR created_at LIKE ?)")
        args += [f"%{search.strip()}%"] * 3
    if crop:
        where.append("crop = ?")
        args.append(crop)
    if status:
        where.append("status = ?")
        args.append(status)
    clause = f" WHERE {' AND '.join(where)}" if where else ""
    with db.connect() as conn:
        total = conn.execute(f"SELECT COUNT(*) FROM scans{clause}", args).fetchone()[0]
        rows = conn.execute(
            f"SELECT * FROM scans{clause} ORDER BY id DESC LIMIT ? OFFSET ?",
            args + [limit, offset],
        )
        return {"total": total, "items": [scan_dict(conn, r) for r in rows]}


@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: int):
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM scans WHERE id=?", (scan_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Scan not found.")
        return scan_dict(conn, row, detail=True)


@app.delete("/api/scans/{scan_id}")
def delete_scan(scan_id: int):
    with db.connect() as conn:
        if not conn.execute("DELETE FROM scans WHERE id=?", (scan_id,)).rowcount:
            raise HTTPException(404, "Scan not found.")
    return {"deleted": scan_id}


@app.get("/api/profiles")
def list_profiles(crop: str = "", search: str = ""):
    with db.connect() as conn:
        items = [db.profile_dict(r) for r in conn.execute("SELECT * FROM profiles ORDER BY crop, name")]
    words = search.lower().split()
    return [
        p
        for p in items
        if (not crop or p["crop"] == crop)
        and all(
            w in json.dumps({k: v for k, v in p.items() if k != "sources"}).lower()
            for w in words
        )
    ]


@app.get("/api/fertilizers")
def list_fertilizers(crop: str = "", search: str = ""):
    with db.connect() as conn:
        items = db.get_all_fertilizers(conn)
    if crop:
        items = [f for f in items if crop in f.get("suitable_crops", []) or "all" in f.get("suitable_crops", [])]
    if search.strip():
        q = search.lower()
        items = [
            f
            for f in items
            if q in f.get("name", "").lower()
            or q in f.get("type", "").lower()
            or q in " ".join(f.get("nutrients", [])).lower()
            or q in f.get("benefits", "").lower()
        ]
    return items


@app.get("/api/fertilizers/{slug}")
def get_fertilizer(slug: str):
    with db.connect() as conn:
        item = db.get_fertilizer(conn, slug)
    if not item:
        raise HTTPException(404, "Fertilizer not found.")
    return item


@app.post("/api/evaluate")
def evaluate_one(body: EvaluateIn):
    """Judges one result without saving it (used by the Field Scanner)."""
    with db.connect() as conn:
        return evaluate(conn, body.crop, body.predictions, db.get_settings(conn)["uncertainty_threshold"])


@app.post("/api/field-summary")
def field_summary(body: PreviewIn):
    with db.connect() as conn:
        threshold = db.get_settings(conn)["uncertainty_threshold"]
        return summarise(body.crop, evaluate_samples(conn, body.crop, body.samples, threshold))


@app.post("/api/field-reports", status_code=201)
def create_report(body: ReportIn):
    if not body.field_name.strip():
        raise HTTPException(422, "Enter a field name.")
    with db.connect() as conn:
        settings = db.get_settings(conn)
        threshold = settings["uncertainty_threshold"]
        results = evaluate_samples(conn, body.crop, body.samples, threshold)
        summary = summarise(body.crop, results)
        cursor = conn.execute(
            "INSERT INTO field_reports (field_name,crop,inspection_date,latitude,longitude,gps_accuracy,"
            "checklist,notes,threshold,summary,recommendations,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                body.field_name.strip(),
                body.crop,
                body.inspection_date.isoformat(),
                body.latitude,
                body.longitude,
                body.gps_accuracy,
                json.dumps({k: bool(body.checklist.get(k)) for k in CHECKLIST}),
                body.notes.strip(),
                threshold,
                json.dumps(summary),
                json.dumps(summary.get("recommendations")),
                db.now_utc(),
            ),
        )
        for r in results:
            conn.execute(
                "INSERT INTO field_samples (report_id,plant_label,prediction,confidence,status,probabilities,"
                "thumbnail,source,recommendations) VALUES (?,?,?,?,?,?,?,?,?)",
                (
                    cursor.lastrowid,
                    r["plant_label"],
                    r["prediction"],
                    r["confidence"],
                    r["status"],
                    json.dumps(r["probabilities"]),
                    r["thumbnail"] if settings["save_thumbnails"] else None,
                    r["source"],
                    json.dumps(r.get("recommendations")),
                ),
            )
        return {"id": cursor.lastrowid}


def load_report(conn, report_id):
    row = conn.execute("SELECT * FROM field_reports WHERE id=?", (report_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Field report not found.")
    report = dict(row)
    report["crop_name"] = CROPS.get(report["crop"], report["crop"])
    report["summary"] = json.loads(report["summary"])
    report["checklist"] = json.loads(report["checklist"])
    if report.get("recommendations"):
        try:
            report["recommendations"] = json.loads(report["recommendations"])
        except (TypeError, ValueError):
            report["recommendations"] = report["summary"].get("recommendations")
    else:
        report["recommendations"] = report["summary"].get("recommendations")
    report["samples"] = [
        {
            **dict(s),
            "probabilities": json.loads(s["probabilities"]),
            "recommendations": json.loads(s["recommendations"]) if s["recommendations"] else None,
        }
        for s in conn.execute("SELECT * FROM field_samples WHERE report_id=? ORDER BY id", (report_id,))
    ]
    return report


@app.get("/api/field-reports")
def list_reports():
    with db.connect() as conn:
        items = []
        for row in conn.execute("SELECT * FROM field_reports ORDER BY id DESC"):
            item = dict(row)
            item["crop_name"] = CROPS.get(item["crop"], item["crop"])
            item["summary"] = json.loads(item["summary"])
            item.pop("checklist", None)
            items.append(item)
        return items


@app.get("/api/field-reports/{report_id}")
def get_report(report_id: int):
    with db.connect() as conn:
        return load_report(conn, report_id)


@app.delete("/api/field-reports/{report_id}")
def delete_report(report_id: int):
    with db.connect() as conn:
        if not conn.execute("DELETE FROM field_reports WHERE id=?", (report_id,)).rowcount:
            raise HTTPException(404, "Field report not found.")
    return {"deleted": report_id}


def csv_safe(value):
    text = "" if value is None else str(value)
    return "'" + text if isinstance(value, str) and text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@app.get("/api/field-reports/{report_id}/export.csv")
def export_report(report_id: int):
    with db.connect() as conn:
        r = load_report(conn, report_id)
    s = r["summary"]
    recs = r.get("recommendations") or {}
    rows = [
        ["LEAPHILE field report"],
        ["Field name", r["field_name"]],
        ["Crop", r["crop_name"]],
        ["Inspection date", r["inspection_date"]],
        ["Latitude", r["latitude"]],
        ["Longitude", r["longitude"]],
        ["GPS accuracy (m)", r["gps_accuracy"]],
        ["Uncertainty threshold (%)", r["threshold"]],
        ["Notes", r["notes"]],
        ["Important", "Results describe sampled leaves only, not the whole field."],
        [],
        ["Plants sampled", s["total"]],
        ["Healthy predictions", s["healthy"]],
        ["Potential problem predictions", s["problem"]],
        ["Uncertain predictions", s["uncertain"]],
        [],
        ["Condition", "Plants", "Percent of sample"],
    ]
    rows += [[d["condition"], d["count"], d["percent"]] for d in s["distribution"]]
    rows += [[], ["Plant", "Top prediction", "Confidence (%)", "Result"]]
    rows += [[x["plant_label"], x["prediction"], x["confidence"], x["status"]] for x in r["samples"]]
    rows += [[], ["Checklist item", "Done"]]
    rows += [[text, "Yes" if r["checklist"].get(key) else "No"] for key, text in CHECKLIST.items()]
    rows += [[], ["Recommended next steps"]] + [[step] for step in s.get("next_steps", [])]
    if recs:
        rows += [[], ["Field-level recommendations summary", recs.get("summary", "")]]
        for section, label in [
            ("disease", "Disease management"),
            ("pest", "Pest management"),
            ("warnings", "Warnings"),
            ("next_steps", "Next steps"),
        ]:
            if recs.get(section):
                rows += [[], [label]] + [[item] for item in recs[section]]
        rows += [[], ["Fertilizer note", recs.get("fertilizer_disclaimer", "")]]
    out = io.StringIO()
    csv.writer(out).writerows([[csv_safe(v) for v in row] for row in rows])
    return Response(
        content=("\ufeff" + out.getvalue()).encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="leaphile-field-report-{report_id}.csv"'},
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "3.0", "name": "LEAPHILE Ultimate"}



# Optional row-sweep detector. A separately trained detector is required.
ROW_SWEEP_MODEL = MODELS_DIR / 'row-sweep' / 'best.pt'
ROW_SWEEP_MAX_BYTES = 12 * 1024 * 1024
_row_sweep_model = None
_row_sweep_model_mtime = None

def row_sweep_status():
    if not ROW_SWEEP_MODEL.is_file():
        return {'ready': False, 'reason': 'No trained row-sweep detector found.', 'model_path': 'models/row-sweep/best.pt'}
    try:
        import importlib.util
        if importlib.util.find_spec('ultralytics') is None:
            return {'ready': False, 'reason': 'The optional Ultralytics runtime is not installed.', 'model_path': 'models/row-sweep/best.pt'}
    except (ImportError, ValueError):
        return {'ready': False, 'reason': 'The optional detector runtime could not be checked.', 'model_path': 'models/row-sweep/best.pt'}
    return {'ready': True, 'reason': 'Detector weights and runtime are present.', 'model_path': 'models/row-sweep/best.pt'}

@app.get('/api/row-sweep/status')
def get_row_sweep_status():
    return row_sweep_status()

@app.post('/api/row-sweep/analyze')
async def analyze_row_sweep(image: UploadFile = File(...), confidence: float = Query(default=0.35, ge=0.15, le=0.95)):
    global _row_sweep_model, _row_sweep_model_mtime
    status = row_sweep_status()
    if not status['ready']:
        raise HTTPException(503, status['reason'] + ' Install a trained detector at models/row-sweep/best.pt before analysis.')
    if image.content_type not in ('image/jpeg', 'image/png', 'image/webp'):
        raise HTTPException(415, 'Upload a JPEG, PNG or WebP field image.')
    raw = await image.read(ROW_SWEEP_MAX_BYTES + 1)
    if len(raw) > ROW_SWEEP_MAX_BYTES:
        raise HTTPException(413, 'Image is too large. Maximum upload size is 12 MB.')
    try:
        from PIL import Image, ImageOps
        picture = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB')
        picture.load()
    except Exception as exc:
        raise HTTPException(422, 'The uploaded file is not a valid supported image.') from exc
    if picture.width < 320 or picture.height < 240:
        raise HTTPException(422, 'Use a field image at least 320 x 240 pixels.')
    try:
        from ultralytics import YOLO
        modified = ROW_SWEEP_MODEL.stat().st_mtime
        if _row_sweep_model is None or _row_sweep_model_mtime != modified:
            _row_sweep_model = YOLO(str(ROW_SWEEP_MODEL))
            _row_sweep_model_mtime = modified
        prediction = _row_sweep_model.predict(source=picture, conf=confidence, verbose=False, max_det=1000)[0]
        names = prediction.names
        detections = []
        for box in prediction.boxes:
            xyxy = [round(float(v), 2) for v in box.xyxy[0].tolist()]
            class_id = int(box.cls[0].item())
            label = names.get(class_id, str(class_id)) if isinstance(names, dict) else names[class_id]
            detections.append({'class_id': class_id, 'label': str(label), 'confidence': round(float(box.conf[0].item()), 4), 'box': xyxy})
    except Exception as exc:
        raise HTTPException(500, 'The row-sweep detector could not process this image. Check the model and server log.') from exc
    counts = Counter(item['label'] for item in detections)
    return {'width': picture.width, 'height': picture.height, 'total_detections': len(detections),
            'counts': [{'label': label, 'count': count} for label, count in counts.most_common()],
            'detections': detections,
            'warning': 'Object detections are estimates, not confirmed plant counts or disease diagnoses. Verify in the field.'}

# ---------- files ----------
@app.get("/sw.js", include_in_schema=False)
def service_worker():
    return FileResponse(STATIC_DIR / "sw.js", media_type="application/javascript", headers={"Service-Worker-Allowed": "/"})


@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/models", StaticFiles(directory=MODELS_DIR), name="models")
