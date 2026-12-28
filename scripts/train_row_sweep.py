"""Train the optional LEAPHILE row-sweep YOLO detector from a labelled dataset."""
import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = ROOT / "data" / "row-sweep-dataset" / "dataset.yaml"
OUTPUT = ROOT / "models" / "row-sweep"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA, help="YOLO dataset YAML file")
    parser.add_argument("--base-model", default="yolo11n.pt", help="Ultralytics starting model")
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--imgsz", type=int, default=960)
    parser.add_argument("--batch", type=int, default=8)
    args = parser.parse_args()
    if args.epochs < 1 or args.imgsz < 320 or args.batch < 1:
        parser.error("epochs and batch must be positive; imgsz must be at least 320")
    data = args.data.resolve()
    if not data.is_file():
        parser.error(f"Dataset YAML not found: {data}")
    try:
        import yaml
        config = yaml.safe_load(data.read_text(encoding="utf-8"))
    except ImportError:
        parser.error("Install PyYAML and Ultralytics in a supported Python environment.")
    except (OSError, yaml.YAMLError) as exc:
        parser.error(f"Could not read dataset YAML: {exc}")
    if not isinstance(config, dict) or not config.get("train") or not config.get("val") or not config.get("names"):
        parser.error("Dataset YAML must define train, val and names.")
    if isinstance(config["names"], (list, dict)) is False or not config["names"]:
        parser.error("Dataset YAML names must be a non-empty list or mapping.")
    try:
        from ultralytics import YOLO
    except ImportError:
        parser.error("Install the optional runtime first: python -m pip install ultralytics")
    model = YOLO(args.base_model)
    result = model.train(data=str(data), epochs=args.epochs, imgsz=args.imgsz, batch=args.batch,
                         project=str(OUTPUT / "training-runs"), name="row-sweep", exist_ok=True)
    best = Path(result.save_dir) / "weights" / "best.pt"
    if not best.is_file():
        raise SystemExit(f"Training finished but best.pt was not found at {best}")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    destination = OUTPUT / "best.pt"
    shutil.copy2(best, destination)
    print(f"Saved detector weights: {destination}")
    if config.get("test"):
        print("Evaluating held-out test split…")
        metrics = YOLO(str(destination)).val(data=str(data), split="test", imgsz=args.imgsz)
        print(f"Test metrics: {metrics.results_dict}")
    else:
        print("WARNING: no test split configured; independent held-out evaluation is still required.")

if __name__ == "__main__":
    main()
