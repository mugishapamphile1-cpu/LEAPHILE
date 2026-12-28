"""
Smart Agricultural Recommendation Engine for LEAPHILE.

Rules are evidence-oriented and deliberately conservative.
- Never invent specific fertilizer quantities or pesticide doses.
- Distinguish infectious disease / pest damage from possible nutrient issues.
- Always recommend confirmation by a qualified extension officer when treatment is considered.
- Sources referenced: RAB (Rwanda), FAO, CGIAR / IITA / CIAT, national extension materials.
"""
from __future__ import annotations

import json
from rab_agronomy import enrich as enrich_rab
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent
RULES_PATH = BASE_DIR / "data" / "recommendation_rules.json"

# Fallback rules if the JSON file is missing or incomplete
FALLBACK_GENERAL = {
    "healthy": {
        "severity": [
            "Maintain regular soil organic matter with compost or well-rotted manure when available.",
            "Follow recommended spacing and crop rotation for the crop.",
            "Scout fields weekly, including leaf undersides.",
        ],
        "water": [
            "Water according to crop stage and soil moisture; avoid both waterlogging and prolonged drought stress.",
        ],
        "warnings": [
            "A healthy prediction on one leaf does not guarantee the whole plant or field is free of problems.",
        ],
        "next_steps": [
            "Continue routine monitoring.",
            "Scan additional leaves from different plants if anything looks unusual.",
        ],
    },
    "uncertain": {
        "warnings": [
            "Model confidence is below the uncertainty threshold. Do not treat based on this result alone.",
        ],
        "next_steps": [
            "Retake the photo: one fully expanded leaf, plain background, even daylight, in focus.",
            "Scan several more leaves from the same plant and neighbouring plants.",
            "If symptoms persist, contact a local agricultural extension officer or plant clinic.",
        ],
    },
    "generic_problem": {
        "disease": [
            "Confirm the identity of the problem in the field before spending money on treatment.",
            "Remove and destroy heavily affected plant material when recommended for the specific disease (do not compost active fungal or bacterial material if advised against).",
            "Clean tools and hands between plants when moving from symptomatic to healthy areas.",
        ],
        "pest": [
            "Identify the pest before applying any control measure.",
            "Consider cultural controls (sanitation, resistant varieties, beneficial insects) first.",
        ],
        "soil": [
            "If leaves show yellowing, purpling or interveinal chlorosis without clear disease signs, consider a soil or tissue test before applying fertilizer.",
            "Do not assume every unhealthy-looking plant needs fertilizer; over-application can worsen some problems.",
        ],
        "warnings": [
            "AI screening is not a laboratory diagnosis.",
            "Contact a qualified agricultural specialist before using pesticides or changing fertilizer rates significantly.",
        ],
        "next_steps": [
            "Record the location and severity of symptoms.",
            "Schedule a follow-up inspection in 5–7 days.",
            "Consult RAB or local extension services for confirmed management options suitable for your area.",
        ],
    },
}


def _load_rules() -> Dict[str, Any]:
    if RULES_PATH.exists():
        try:
            return json.loads(RULES_PATH.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
    return {}


def _category_of(profile: Optional[Dict]) -> str:
    if not profile:
        return "unknown"
    return (profile.get("category") or "unknown").lower()


def build_recommendations(
    crop: str,
    prediction: str,
    confidence: float,
    status: str,
    profile: Optional[Dict] = None,
    threshold: float = 70.0,
) -> Dict[str, Any]:
    """
    Return a structured recommendation object suitable for storage and UI cards.

    Structure:
    {
      "crop": str,
      "prediction": str,
      "confidence": float,
      "status": str,
      "severity": [...],
      "water": [...],
      "disease": [...],
      "pest": [...],
      "soil": [...],
      "schedule": [...],
      "warnings": [...],
      "next_steps": [...],
      "severity_candidates": [slug, ...],   # links to fertilizer guide; no quantities
      "severity_note": str,
      "severity_required": bool,
      "severity_disclaimer": str,
      "severity_needed": "no" | "possible" | "unlikely" | "unknown",
      "contact_specialist": bool,
      "follow_up_days": int | null,
      "severity": str (short human summary)
    }
    """
    rules = _load_rules()
    crop_rules = rules.get("crops", {}).get(crop, {})
    disease_key = _normalise_key(prediction)
    specific = crop_rules.get("diseases", {}).get(disease_key) or crop_rules.get("diseases", {}).get(prediction.lower())
    general = rules.get("general", FALLBACK_GENERAL)

    rec: Dict[str, Any] = {
        "crop": crop,
        "prediction": prediction,
        "confidence": confidence,
        "status": status,
        "fertilizer": [],
        "water": [],
        "disease": [],
        "pest": [],
        "soil": [],
        "schedule": [],
        "warnings": [],
        "next_steps": [],
        "fertilizer_candidates": [],
        "fertilizer_note": "",
        "fertilizer_required": False,
        "fertilizer_disclaimer": (
            "Never apply fertilizer rates without knowing soil status, crop stage and local recommendations. "
            "Ask for a soil test result, crop age, field size and growing conditions before deciding quantities. "
            "LEAPHILE does not prescribe doses."
        ),
        "fertilizer_needed": "unknown",
        "contact_specialist": False,
        "follow_up_days": None,
        "severity": "",
    }

    cat = _category_of(profile)

    if status == "uncertain":
        base = general.get("uncertain", FALLBACK_GENERAL["uncertain"])
        rec["warnings"] = list(base.get("warnings", []))
        rec["next_steps"] = list(base.get("next_steps", []))
        rec["fertilizer_needed"] = "unlikely"
        rec["contact_specialist"] = True
        rec["follow_up_days"] = 3
        rec["severity"] = (
            f"Confidence ({confidence:.0f}%) is below the {threshold:.0f}% threshold. "
            "Do not treat on this result alone. Retake photos and/or seek field confirmation."
        )
        return enrich_rab(crop, prediction, status, rec)

    if status == "healthy" or cat == "healthy":
        base = general.get("healthy", FALLBACK_GENERAL["healthy"])
        rec["fertilizer"] = list(base.get("fertilizer", []))
        rec["water"] = list(base.get("water", []))
        rec["schedule"] = list(base.get("schedule", []))
        rec["warnings"] = list(base.get("warnings", []))
        rec["next_steps"] = list(base.get("next_steps", []))
        rec["fertilizer_needed"] = "no"
        rec["follow_up_days"] = 14
        # crop-specific healthy tips
        if crop_rules.get("healthy"):
            h = crop_rules["healthy"]
            for key in ("fertilizer", "water", "schedule", "next_steps"):
                if h.get(key):
                    rec[key] = list(dict.fromkeys(rec[key] + h[key]))
        rec["summary"] = (
            f"Leaf appears closest to healthy examples for {crop} (confidence {confidence:.0f}%). "
            "Continue good agronomic practices and regular scouting."
        )
        return rec

    # Problem path
    generic = general.get("generic_problem", FALLBACK_GENERAL["generic_problem"])
    rec["disease"] = list(generic.get("disease", []))
    rec["pest"] = list(generic.get("pest", []))
    rec["soil"] = list(generic.get("soil", []))
    rec["warnings"] = list(generic.get("warnings", []))
    rec["next_steps"] = list(generic.get("next_steps", []))
    rec["contact_specialist"] = True
    rec["follow_up_days"] = 7

    if profile:
        # Prefer profile management & prevention as disease/pest guidance
        if profile.get("management"):
            rec["disease"] = list(profile["management"]) + rec["disease"]
        if profile.get("prevention"):
            rec["schedule"] = list(profile["prevention"]) + rec.get("schedule", [])

    if specific:
        for key in ("fertilizer", "water", "disease", "pest", "soil", "schedule", "warnings", "next_steps"):
            if specific.get(key):
                rec[key] = list(dict.fromkeys(specific[key] + rec.get(key, [])))
        if specific.get("fertilizer_candidates"):
            rec["fertilizer_candidates"] = list(specific["fertilizer_candidates"])
        if specific.get("fertilizer_note"):
            rec["fertilizer_note"] = specific["fertilizer_note"]
        if specific.get("fertilizer_needed"):
            rec["fertilizer_needed"] = specific["fertilizer_needed"]
        if "contact_specialist" in specific:
            rec["contact_specialist"] = bool(specific["contact_specialist"])
        if specific.get("follow_up_days"):
            rec["follow_up_days"] = specific["follow_up_days"]

    # Heuristic: nutrient-looking names
    nutrient_keywords = ("nitrogen", "phosphorus", "potassium", "deficiency", "nutrient", "chlorosis", "yellowing")
    pred_lower = prediction.lower()
    if any(k in pred_lower for k in nutrient_keywords) or cat in ("nutrient", "deficiency"):
        rec["fertilizer_needed"] = "possible"
        rec["soil"].insert(0, "Symptoms may indicate a nutrient imbalance. Confirm with soil or tissue testing before applying fertilizer.")
        if not rec["fertilizer_candidates"]:
            rec["fertilizer_candidates"] = ["compost", "farmyard-manure", "npk-general"]
        rec["fertilizer_note"] = (
            "Possible nutrient-related symptoms. A soil test is the reliable way to decide fertilizer type and rate. "
            "Do not apply high rates of mineral fertilizer based on leaf appearance alone."
        )
    elif cat in ("disease", "virus", "fungal", "bacterial"):
        rec["fertilizer_needed"] = "unlikely"
        rec["fertilizer_note"] = (
            "Infectious disease is more likely than pure nutrient deficiency. "
            "Fertilizer will not cure a pathogen; focus on confirmed disease management and sanitation."
        )
    elif cat in ("pest", "insect", "mite"):
        rec["fertilizer_needed"] = "unlikely"
        rec["fertilizer_note"] = "Pest damage is indicated. Address the pest; fertilizer is not the primary response."
    else:
        rec["fertilizer_needed"] = "unknown"

    # Deduplicate lists while preserving order
    for key in ("fertilizer", "water", "disease", "pest", "soil", "schedule", "warnings", "next_steps"):
        rec[key] = list(dict.fromkeys(rec[key]))

    rec["summary"] = (
        f"Potential problem predicted: {prediction} ({confidence:.0f}% confidence). "
        "Confirm in the field before treatment. See detailed cards below."
    )
    return enrich_rab(crop, prediction, status, rec)


def _normalise_key(label: str) -> str:
    words = [w for w in __import__("re").findall(r"[a-z0-9]+", label.lower())
             if w not in {"bean", "beans", "cassava", "maize", "corn", "the", "of", "and"}]
    return "".join(words)


def field_level_recommendations(crop: str, sample_results: List[Dict]) -> Dict[str, Any]:
    """Aggregate recommendations for a field report from multiple plant samples."""
    problem_preds = [r for r in sample_results if r.get("status") == "problem"]
    uncertain = sum(1 for r in sample_results if r.get("status") == "uncertain")
    healthy = sum(1 for r in sample_results if r.get("status") == "healthy")
    total = len(sample_results) or 1

    # Collect unique problem recommendations
    disease_tips: List[str] = []
    pest_tips: List[str] = []
    warnings: List[str] = []
    next_steps: List[str] = []
    for r in problem_preds:
        rec = r.get("recommendations") or {}
        disease_tips.extend(rec.get("disease", [])[:2])
        pest_tips.extend(rec.get("pest", [])[:1])
        warnings.extend(rec.get("warnings", [])[:1])
        next_steps.extend(rec.get("next_steps", [])[:1])

    warnings = list(dict.fromkeys(warnings))
    next_steps = list(dict.fromkeys(next_steps))
    disease_tips = list(dict.fromkeys(disease_tips))
    pest_tips = list(dict.fromkeys(pest_tips))

    warnings.insert(0, "Results describe sampled leaves only — not a guaranteed whole-field diagnosis.")
    if total < 10:
        next_steps.append("Sample size is small. Scan more plants from different parts of the field for a better picture.")
    if problem_preds:
        next_steps.append("Ask an agricultural extension officer to confirm the main problem before large-scale treatment.")
    if uncertain:
        next_steps.append(f"Re-photograph the {uncertain} uncertain sample(s) under better conditions.")

    return {
        "crop": crop,
        "total_samples": total,
        "healthy": healthy,
        "problem": len(problem_preds),
        "uncertain": uncertain,
        "disease": disease_tips[:6],
        "pest": pest_tips[:4],
        "warnings": warnings[:6],
        "next_steps": next_steps[:8],
        "fertilizer_needed": "unlikely" if problem_preds else "no",
        "fertilizer_disclaimer": (
            "Field-level fertilizer decisions require soil information and local agronomic advice. "
            "LEAPHILE does not prescribe rates."
        ),
        "contact_specialist": bool(problem_preds) or uncertain > total * 0.3,
        "summary": (
            f"Of {total} sampled plant(s): {healthy} healthy, {len(problem_preds)} potential problem, "
            f"{uncertain} uncertain. Treat this as a screening sample, not a census of the whole field."
        ),
    }
