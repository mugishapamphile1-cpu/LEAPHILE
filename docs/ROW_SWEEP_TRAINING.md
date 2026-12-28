# Row-Sweep field detector training

1. Collect field photos with permission. Include varied lighting, farms, plant sizes and healthy/diseased plants. Start with beans.
2. Annotate each visible target plant with a bounding box and a consistent class. Use expert-confirmed labels where possible; do not guess disease from symptoms alone. Include negative images with empty label files.
3. Split by field session (not individual photo): roughly 70% train, 20% validation, 10% test. Avoid near-duplicate images across splits.
4. Export a YOLO object-detection dataset ZIP from your annotation tool. It should contain data.yaml and images/labels folders for each split. Use the exact class names intended for the app.
5. Open notebooks/row-sweep-training.ipynb in Google Colab. Select Runtime > Change runtime type > GPU if available. Run cells in order, upload the ZIP, validate, train and evaluate. Colab may require an account and has usage limits.
6. Download best.pt after training. Install the optional Ultralytics runtime in the LEAPHILE environment and place the weights at models/row-sweep/best.pt. Use Git LFS or suitable private storage if the file exceeds repository limits. Do not commit private photos or credentials.
7. Restart the app and check /api/row-sweep/status. Test with unseen field photos and inspect bounding boxes, false positives, missed plants, per-class precision and recall. Treat predictions as preliminary, not confirmed diagnoses.

The notebook is a training workflow, not a trained detector. No field dataset or trained weights are included. The class names and response mapping must be checked against the app before deployment.
