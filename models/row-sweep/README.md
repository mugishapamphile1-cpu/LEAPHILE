# LEAPHILE Row-Sweep Detector

Place a trained Ultralytics YOLO object-detection model at `models/row-sweep/best.pt`.

This model is intentionally not included. LEAPHILE must not invent field detections or use a leaf classifier as a detector.

## Training data requirements

Collect representative images from the intended crops, growth stages, camera heights, row spacings, lighting, backgrounds and field conditions. Label visible target objects consistently (for example, `plant` for whole plants or `leaf` for visible leaves). Include occlusion, weeds, bare soil, overlapping plants and negative/background examples.

Split training, validation and test data by farm/plot and capture session so near-duplicate frames do not leak across splits. Record class definitions, dataset provenance, model version and independent test metrics. Do not treat training metrics as field accuracy.

Train and evaluate an Ultralytics YOLO object-detection model using its documented workflow. The API returns labels, confidence values and bounding boxes only. It does not diagnose disease, estimate severity or guarantee a complete plant count. Confirm counts in the field before decisions.

## Runtime

Install the optional runtime in the same Python environment as LEAPHILE: `py -m pip install ultralytics`. Restart the FastAPI server. The main LEAPHILE requirements remain lightweight when the detector is not used.

## Training with your own labelled images

1. Create `data/row-sweep-dataset/images/train`, `images/val`, `images/test` and matching `labels/train`, `labels/val`, `labels/test` folders. Use YOLO detection label files: one normalized `class_id x_center y_center width height` row per object in each image.
2. Copy `data/row-sweep-dataset/dataset.yaml.example` to `data/row-sweep-dataset/dataset.yaml` and set class names and dataset paths. Do not mix images from the same burst/session across splits; separate by field/plot and capture session.
3. Use a Python version supported by PyTorch and Ultralytics (Python 3.12 is a practical baseline), install `py -m pip install ultralytics pyyaml`, then run `py scripts/train_row_sweep.py --epochs 100 --imgsz 960 --batch 8`.
4. The script trains a small YOLO starter model, copies its best checkpoint to `models/row-sweep/best.pt`, and evaluates a configured held-out `test` split. Keep the test results and dataset provenance with your project records.
5. Restart LEAPHILE and open **Row-Sweep AI**. The readiness indicator should report that the detector is available.

Start with a small labelled pilot dataset, inspect false positives and missed plants, then expand and retrain. A successful training run does not establish field accuracy; evaluate on new farms/plots and different lighting before relying on counts.
