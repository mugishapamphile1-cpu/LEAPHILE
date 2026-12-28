# Field photo collection guide

Start with beans. Collect photographs only with the farmer's permission. Avoid faces, identifying details and location metadata. Keep original photos privately.

## Capture
- Photograph several plants in each frame, in different fields, light and growth stages.
- Include healthy plants, visible symptoms, mixed conditions and difficult backgrounds.
- Avoid near-duplicates. Record a non-identifying field/session code for each photo.
- Do not handle diseased plants unnecessarily. Ask an agricultural specialist to confirm disease labels; symptoms alone are not a diagnosis.

## Label
Use a bounding box around each visible target plant, consistently including its visible extent. Agree on a class list before labeling. Possible classes: Healthy Beans, Bean Rust, Mosaic Symptoms, Angular Leaf Spot. Do not force uncertain plants into a disease class: review them with an expert or exclude the image. Label all target plants in each included image. Keep ambiguous mixed symptoms for review.

## Split and export
Keep all photos from one session in the same split. Aim for 70% train, 20% validation, 10% test, with representative classes in each. Export YOLO object detection format, including images, matching labels and data.yaml. A label row is class_id x_center y_center width height, normalized to 0–1. Use empty label files only for verified negative images. Keep the test set untouched until final evaluation.

## Train
Open notebooks/row-sweep-training.ipynb in Colab and follow its cells. Training needs a labelled dataset; the repository does not contain a trained field detector. Check per-class precision, recall and mAP on unseen fields before using predictions. Treat results as preliminary.
