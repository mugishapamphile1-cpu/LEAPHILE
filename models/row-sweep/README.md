# LEAPHILE Row-Sweep Detector

Place a trained Ultralytics YOLO object-detection model at `models/row-sweep/best.pt`.

This model is intentionally not included. LEAPHILE must not invent field detections or use a leaf classifier as a detector.

## Training data requirements

Collect representative images from the intended crops, growth stages, camera heights, row spacings, lighting, backgrounds and field conditions. Label visible target objects consistently (for example, `plant` for whole plants or `leaf` for visible leaves). Include occlusion, weeds, bare soil, overlapping plants and negative/background examples.

Split training, validation and test data by farm/plot and capture session so near-duplicate frames do not leak across splits. Record class definitions, dataset provenance, model version and independent test metrics. Do not treat training metrics as field accuracy.

Train and evaluate an Ultralytics YOLO object-detection model using its documented workflow. The API returns labels, confidence values and bounding boxes only. It does not diagnose disease, estimate severity or guarantee a complete plant count. Confirm counts in the field before decisions.

## Runtime

Install the optional runtime in the same Python environment as LEAPHILE: `py -m pip install ultralytics`. Restart the FastAPI server. The main LEAPHILE requirements remain lightweight when the detector is not used.