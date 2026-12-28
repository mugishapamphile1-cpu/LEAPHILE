"""RAB-informed agronomy guidance. Local rules, not a diagnostic model."""
SOURCES = {
 "soil": {"name": "RAB soil and plant laboratory", "url": "https://www.rab.gov.rw/1-1/news/banana-program-1"},
 "rwasis": {"name": "RAB Rwanda Soil Information System", "url": "https://rwasis.rab.gov.rw/"},
 "cassava": {"name": "RAB cassava research", "url": "https://www.rab.gov.rw/fileadmin/user_upload/RAB/Publications/Reports/RAB_annual_2019-2020.pdf#page=48"},
 "bio": {"name": "RAB biofertilizer research", "url": "https://www.rab.gov.rw/1-1/news/plant-microbial-biotechnology"},
}
def enrich(crop, prediction, status, rec):
    """Add source-linked guidance without changing model predictions."""
    rec["sources"] = [SOURCES["soil"], SOURCES["rwasis"]]
    rec["diagnosis_label"] = {"healthy": "Closest to healthy training examples",
        "uncertain": "Inconclusive — more evidence needed"}.get(status, "Suspected " + prediction)
    rec["diagnostic_basis"] = "Image classifier prediction; confidence is not a measured probability of disease."
    rec["soil_test_fields"] = ["soil pH", "available phosphorus", "potassium", "organic matter", "field area", "crop stage"]
    rec["fertilizer"] = list(rec.get("fertilizer") or [])
    rec["fertilizer"].append("Use a soil test and crop-specific local advice to select fertilizer type and rate. RwaSIS provides location-specific soil information.")
    rec["fertilizer_note"] = rec.get("fertilizer_note") or "Check soil fertility and crop stage before choosing fertilizer."
    if crop.lower() in ("beans", "bean", "soybean"):
        rec["sources"].append(SOURCES["bio"])
        rec["fertilizer"].append("For legumes, ask an agronomist about appropriate Rhizobium inoculants and soil fertility needs.")
    if crop.lower() == "cassava":
        rec["sources"].append(SOURCES["cassava"])
        if status == "problem" and any(x in prediction.lower() for x in ("mosaic", "brown streak")):
            rec.setdefault("disease", []).insert(0, "RAB identifies infected cuttings and whiteflies as routes of spread. Use clean, appropriate planting material and seek local confirmation.")
    rec["fertilizer"] = list(dict.fromkeys(rec["fertilizer"]))
    return rec
