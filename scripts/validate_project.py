"""Read-only integrity checks for LEAPHILE source data and trained model bundles."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"{path.relative_to(ROOT)}: {exc}") from exc


def validate_profiles(errors: list[str]) -> None:
    path = ROOT / "data" / "disease_profiles.json"
    if not path.exists():
        errors.append("Missing data/disease_profiles.json")
        return
    payload = load_json(path)
    profiles = payload.get("profiles")
    if not isinstance(profiles, list) or not profiles:
        errors.append("data/disease_profiles.json must contain a non-empty profiles array")
        return
    seen: set[tuple[str, str]] = set()
    for index, profile in enumerate(profiles):
        if not isinstance(profile, dict):
            errors.append(f"profile #{index + 1} must be an object")
            continue
        crop, slug, name = profile.get("crop"), profile.get("slug"), profile.get("name")
        if not all(isinstance(value, str) and value.strip() for value in (crop, slug, name)):
            errors.append(f"profile #{index + 1} needs non-empty crop, slug and name")
            continue
        key = (crop, slug)
        if key in seen:
            errors.append(f"duplicate disease profile: {crop}/{slug}")
        seen.add(key)


def validate_models(errors: list[str]) -> None:
    models = ROOT / "models"
    if not models.exists():
        errors.append("Missing models directory")
        return
    for folder in sorted(path for path in models.iterdir() if path.is_dir()):
        model_path = folder / "model.json"
        metadata_path = folder / "metadata.json"
        if not model_path.exists() and not metadata_path.exists():
            continue
        if not model_path.is_file() or not metadata_path.is_file():
            errors.append(f"{folder.name}: model.json and metadata.json must both exist")
            continue
        try:
            manifest = load_json(model_path)
            metadata = load_json(metadata_path)
            labels = metadata.get("labels")
            if not isinstance(labels, list) or not labels or not all(isinstance(x, str) and x for x in labels):
                errors.append(f"{folder.name}: metadata.json labels must be a non-empty string array")
            paths = [
                item
                for group in manifest.get("weightsManifest", [])
                for item in group.get("paths", [])
            ]
            if not paths:
                errors.append(f"{folder.name}: model.json has no weight paths")
            for relative in paths:
                candidate = (folder / relative).resolve()
                if folder.resolve() not in candidate.parents:
                    errors.append(f"{folder.name}: unsafe weight path {relative!r}")
                elif not candidate.is_file():
                    errors.append(f"{folder.name}: missing weight file {relative}")
        except (AttributeError, TypeError, ValueError) as exc:
            errors.append(f"{folder.name}: invalid model bundle ({exc})")


def main() -> int:
    errors: list[str] = []
    for relative in ("data/fertilizer_guide.json", "data/recommendation_rules.json"):
        path = ROOT / relative
        if path.exists():
            try:
                load_json(path)
            except ValueError as exc:
                errors.append(str(exc))
    try:
        validate_profiles(errors)
        validate_models(errors)
    except ValueError as exc:
        errors.append(str(exc))

    if errors:
        print("LEAPHILE validation failed:")
        for error in errors:
            print(f" - {error}")
        return 1
    print("LEAPHILE data and model bundle validation passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
