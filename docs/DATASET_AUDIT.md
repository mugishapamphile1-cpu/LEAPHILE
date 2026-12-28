# Field dataset quality audit

Before training, prepare a YOLO detection dataset with images/train, images/val and optionally images/test, plus matching labels folders. Each image needs a same-name .txt label file (empty only for a verified negative). Each line contains class ID, center x, center y, width and height, normalized to 0–1.

From the repository root, for example:

```bash
python scripts/audit_row_sweep_dataset.py data/row-sweep-dataset --classes healthy_plant suspected_problem --output audit.json
```

Use the actual class names in exactly the same order as dataset.yaml. The example classes are illustrative, not a trained model. The command reports missing labels, invalid boxes, exact duplicate images across splits and class counts. A nonzero exit code indicates errors. Missing test data and absent classes are warnings.

Split by field and collection session before training to reduce leakage. Exact duplicate checks do not detect near-duplicates or guarantee independent evaluation. Review annotations manually; this audit does not verify image contents or disease diagnoses.

No photographs or trained detector weights are included by this upgrade.
