# Classification, calibration, and clustering

Entry point: `main.py` · Method: `classification-clustering`

This starter runs a stratified train/test split for a classification pipeline
and reports accuracy, precision, recall, F1, ROC-AUC, Brier score, a confusion
matrix, and calibration. It also runs KMeans over several cluster counts and
uses the silhouette score to choose a descriptive clustering.

```bash
python src/classification-clustering/main.py
```

Dependencies: `numpy`, `scikit-learn`, `matplotlib`.

Outputs:

- `results/classification-clustering/summary.json`
- `figures/classification-clustering/classification.png`
- `figures/classification-clustering/clustering.png`

Replace the data loaders and label definitions. Keep all preprocessing inside
the pipeline. Do not use the test set for feature selection or tuning.
