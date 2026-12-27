"""SQLite storage for LEAPHILE Ultimate: schema, safe upgrade of old data, disease profiles, recommendations."""
import json
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "scans.db"
PROFILES_PATH = BASE_DIR / "data" / "disease_profiles.json"
FERTILIZER_PATH = BASE_DIR / "data" / "fertilizer_guide.json"
RECOMMENDATIONS_PATH = BASE_DIR / "data" / "recommendation_rules.json"
BACKUP_DIR = BASE_DIR / "backups"

DEFAULT_SETTINGS = {
    "uncertainty_threshold": 70,
    "save_thumbnails": True,
    "default_crop": "beans",
    "theme": "light",
}

SCAN_COLUMNS = {
    "id", "crop", "prediction", "confidence", "status", "source",
    "probabilities", "thumbnail", "created_at", "recommendations"
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    crop TEXT NOT NULL,
    prediction TEXT NOT NULL,
    confidence REAL NOT NULL,
    status TEXT NOT NULL,
    source TEXT NOT NULL,
    probabilities TEXT NOT NULL,
    thumbnail TEXT,
    recommendations TEXT,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS field_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    field_name TEXT NOT NULL,
    crop TEXT NOT NULL,
    inspection_date TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    gps_accuracy REAL,
    checklist TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    threshold REAL NOT NULL,
    summary TEXT NOT NULL,
    recommendations TEXT,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS field_samples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL REFERENCES field_reports(id) ON DELETE CASCADE,
    plant_label TEXT NOT NULL,
    prediction TEXT NOT NULL,
    confidence REAL NOT NULL,
    status TEXT NOT NULL,
    probabilities TEXT NOT NULL,
    thumbnail TEXT,
    source TEXT NOT NULL DEFAULT 'upload',
    recommendations TEXT
);
CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    crop TEXT NOT NULL,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    data TEXT NOT NULL,
    UNIQUE (crop, slug)
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS fertilizers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL
);
"""


def now_utc():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@contextmanager
def connect():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def normalise(label):
    """'Healthy Beans' -> 'healthy', 'Cassava Green Mite Damage' -> 'greenmitedamage'."""
    words = re.findall(r"[a-z0-9]+", label.lower())
    return "".join(w for w in words if w not in {"bean", "beans", "cassava", "maize", "corn"})


def _columns(conn, table):
    return {row[1] for row in conn.execute(f'PRAGMA table_info("{table}")')}


def _find_old_tables(conn):
    names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    old = []
    for table in ("scans", "scan_history", "history", "predictions"):
        if table in names and not (table == "scans" and SCAN_COLUMNS <= _columns(conn, table)):
            old.append(table)
    return old


def _backup():
    BACKUP_DIR.mkdir(exist_ok=True)
    target = BACKUP_DIR / f"scans-{datetime.now():%Y%m%d-%H%M%S}.db"
    source, copy = sqlite3.connect(DB_PATH), sqlite3.connect(target)
    with copy:
        source.backup(copy)
    source.close()
    copy.close()
    print(f"[LEAPHILE] Existing database backed up to {target}")


def _pick(row, *names):
    for name in names:
        if name in row.keys() and row[name] not in (None, ""):
            return row[name]
    return None


def _import_rows(conn, table):
    rows = conn.execute(f'SELECT * FROM "{table}"').fetchall()
    values = []
    for row in rows:
        try:
            values.append(float(str(_pick(row, "confidence", "confidence_score", "probability")).rstrip("%")))
        except ValueError:
            values.append(0.0)
    scale = 100 if values and max(values) <= 1 else 1
    imported = skipped = 0
    for row, value in zip(rows, values):
        crop = _pick(row, "crop", "crop_name", "crop_type")
        label = _pick(row, "prediction", "condition", "predicted_condition", "disease", "label", "result", "class_name")
        if not crop or not label:
            skipped += 1
            continue
        confidence = max(0.0, min(100.0, value * scale))
        if confidence < DEFAULT_SETTINGS["uncertainty_threshold"]:
            status = "uncertain"
        else:
            status = "healthy" if "healthy" in str(label).lower() else "problem"
        conn.execute(
            "INSERT INTO scans (crop,prediction,confidence,status,source,probabilities,thumbnail,recommendations,created_at)"
            " VALUES (?,?,?,?,?,?,?,?,?)",
            (str(crop).lower(), str(label), confidence, status, "imported",
             json.dumps([{"label": str(label), "probability": confidence / 100}]), None, None,
             str(_pick(row, "created_at", "timestamp", "date", "scanned_at", "datetime") or now_utc())))
        imported += 1
    print(f"[LEAPHILE] Imported {imported} old scans from '{table}' ({skipped} unreadable rows left in the old table)")


def _ensure_columns(conn):
    """Add missing columns to existing tables without destroying data."""
    if "scans" in {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}:
        cols = _columns(conn, "scans")
        if "recommendations" not in cols:
            conn.execute("ALTER TABLE scans ADD COLUMN recommendations TEXT")
    if "field_reports" in {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}:
        cols = _columns(conn, "field_reports")
        if "recommendations" not in cols:
            conn.execute("ALTER TABLE field_reports ADD COLUMN recommendations TEXT")
    if "field_samples" in {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}:
        cols = _columns(conn, "field_samples")
        if "recommendations" not in cols:
            conn.execute("ALTER TABLE field_samples ADD COLUMN recommendations TEXT")


def load_profiles(conn):
    """data/disease_profiles.json is the source of truth. Add entries there and restart."""
    if not PROFILES_PATH.exists():
        return
    for p in json.loads(PROFILES_PATH.read_text(encoding="utf-8"))["profiles"]:
        conn.execute(
            "INSERT INTO profiles (crop,slug,name,category,data) VALUES (?,?,?,?,?) "
            "ON CONFLICT(crop,slug) DO UPDATE SET name=excluded.name, category=excluded.category, data=excluded.data",
            (p["crop"], p["slug"], p["name"], p["category"], json.dumps(p)))


def load_fertilizers(conn):
    if not FERTILIZER_PATH.exists():
        return
    for f in json.loads(FERTILIZER_PATH.read_text(encoding="utf-8")).get("fertilizers", []):
        conn.execute(
            "INSERT INTO fertilizers (slug, data) VALUES (?,?) "
            "ON CONFLICT(slug) DO UPDATE SET data=excluded.data",
            (f["slug"], json.dumps(f)))


def init_db():
    old_tables = []
    if DB_PATH.exists():
        with connect() as conn:
            names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master")}
            done = set()
            if "settings" in names:
                done = {r[0] for r in conn.execute("SELECT key FROM settings")}
            old_tables = [t for t in _find_old_tables(conn) if f"_imported_{t}" not in done]
    if old_tables:
        _backup()
    with connect() as conn:
        conn.execute("BEGIN")
        to_import = []
        for table in old_tables:
            name = table
            if table == "scans":
                name = f"scans_old_{datetime.now():%Y%m%d%H%M%S}"
                conn.execute(f'ALTER TABLE scans RENAME TO "{name}"')
            to_import.append((table, name))
        for statement in SCHEMA.split(";"):
            if statement.strip():
                conn.execute(statement)
        _ensure_columns(conn)
        for table, name in to_import:
            _import_rows(conn, name)
            if table != "scans":
                conn.execute("INSERT OR REPLACE INTO settings VALUES (?, 'true')", (f"_imported_{table}",))
        load_profiles(conn)
        load_fertilizers(conn)


def get_settings(conn):
    settings = dict(DEFAULT_SETTINGS)
    for row in conn.execute("SELECT key, value FROM settings"):
        if row["key"] in settings:
            try:
                settings[row["key"]] = json.loads(row["value"])
            except (TypeError, ValueError):
                pass
    return settings


def save_settings(conn, values):
    for key, value in values.items():
        conn.execute("INSERT OR REPLACE INTO settings VALUES (?, ?)", (key, json.dumps(value)))


def profile_dict(row):
    return {**json.loads(row["data"]), "id": row["id"]}


def match_profile(conn, crop, label):
    wanted = normalise(label)
    for row in conn.execute("SELECT * FROM profiles WHERE crop=?", (crop,)):
        profile = profile_dict(row)
        if wanted and wanted in {normalise(n) for n in profile.get("match_names", []) + [profile["name"]]}:
            return profile
    return None


def get_all_fertilizers(conn):
    return [json.loads(r["data"]) for r in conn.execute("SELECT data FROM fertilizers ORDER BY slug")]


def get_fertilizer(conn, slug):
    row = conn.execute("SELECT data FROM fertilizers WHERE slug=?", (slug,)).fetchone()
    return json.loads(row["data"]) if row else None
