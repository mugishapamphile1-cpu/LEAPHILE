"""Audit a local YOLO detection dataset before training (no model required)."""
import argparse
import hashlib
import json
from pathlib import Path

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

def audit(root, classes):
    root = Path(root)
    errors, warnings, splits = [], [], {}
    seen = {}
    for split in ("train", "val", "test"):
        images = root / "images" / split
        labels = root / "labels" / split
        if not images.is_dir():
            (warnings if split == "test" else errors).append(f"Missing {images}")
            continue
        files = sorted(p for p in images.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS)
        counts = [0] * len(classes)
        if not files:
            errors.append(f"No images in {images}")
        for image in files:
            rel = image.relative_to(images).with_suffix(".txt")
            label = labels / rel
            digest = hashlib.sha256(image.read_bytes()).hexdigest()
            if digest in seen and seen[digest][0] != split:
                errors.append(f"Duplicate across splits: {image} and {seen[digest][1]}")
            else:
                seen[digest] = (split, str(image))
            if not label.is_file():
                errors.append(f"Missing label: {label} (use an empty file for a verified negative)")
                continue
            for line_no, line in enumerate(label.read_text(encoding="utf-8").splitlines(), 1):
                if not line.strip():
                    continue
                try:
                    parts = line.split()
                    if len(parts) != 5:
                        raise ValueError()
                    cls = int(parts[0])
                    x, y, w, h = map(float, parts[1:])
                    if not (0 <= cls < len(classes) and 0 < w <= 1 and 0 < h <= 1 and
                            0 <= x-w/2 and x+w/2 <= 1 and 0 <= y-h/2 and y+h/2 <= 1):
                        raise ValueError()
                    counts[cls] += 1
                except (ValueError, OverflowError):
                    errors.append(f"Invalid box: {label}:{line_no}")
        splits[split] = {"images": len(files), "objects": sum(counts),
                         "class_counts": dict(zip(classes, counts))}
        for name, count in zip(classes, counts):
            if not count:
                warnings.append(f"No {name} objects in {split}")
    return {"ok": not errors, "splits": splits, "errors": errors, "warnings": warnings}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Dataset directory containing images/ and labels/")
    parser.add_argument("--classes", nargs="+", required=True, help="Class names in exact YOLO ID order")
    parser.add_argument("--output", type=Path, help="Optional JSON report path")
    args = parser.parse_args()
    if len(set(args.classes)) != len(args.classes):
        parser.error("Class names must be unique")
    result = audit(args.root, args.classes)
    report = json.dumps(result, indent=2)
    print(report)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf-8")
    raise SystemExit(0 if result["ok"] else 1)

if __name__ == "__main__":
    main()
