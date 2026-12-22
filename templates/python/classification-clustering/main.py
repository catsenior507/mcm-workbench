#!/usr/bin/env python3
"""Classification diagnostics with calibration, plus KMeans/silhouette clustering."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.calibration import calibration_curve
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs, make_classification
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

TEMPLATE_ID = "classification-clustering"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()

    features, labels = make_classification(
        n_samples=650,
        n_features=8,
        n_informative=4,
        n_redundant=1,
        class_sep=1.05,
        flip_y=0.04,
        random_state=args.seed,
    )
    x_train, x_test, y_train, y_test = train_test_split(
        features, labels, test_size=0.3, random_state=args.seed, stratify=labels
    )
    classifier = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    classifier.fit(x_train, y_train)
    probability = classifier.predict_proba(x_test)[:, 1]
    prediction = (probability >= 0.5).astype(int)
    class_metrics = {
        "accuracy": float(accuracy_score(y_test, prediction)),
        "precision": float(precision_score(y_test, prediction, zero_division=0)),
        "recall": float(recall_score(y_test, prediction, zero_division=0)),
        "f1": float(f1_score(y_test, prediction, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, probability)),
        "brier": float(brier_score_loss(y_test, probability)),
        "confusion_matrix": confusion_matrix(y_test, prediction).tolist(),
        "train_size": int(len(y_train)),
        "test_size": int(len(y_test)),
        "class_counts": {str(label): int((labels == label).sum()) for label in [0, 1]},
    }
    fraction_positive, mean_predicted = calibration_curve(y_test, probability, n_bins=8, strategy="quantile")

    cluster_features, _cluster_truth = make_blobs(
        n_samples=450, n_features=5, centers=4, cluster_std=0.9, random_state=args.seed
    )
    cluster_features = StandardScaler().fit_transform(cluster_features)
    cluster_scores = {}
    models = {}
    for k in range(2, 7):
        model = KMeans(n_clusters=k, n_init=10, random_state=args.seed)
        cluster_labels = model.fit_predict(cluster_features)
        models[k] = (model, cluster_labels)
        cluster_scores[str(k)] = float(silhouette_score(cluster_features, cluster_labels))
    best_k = int(max(cluster_scores, key=cluster_scores.get))
    best_model, best_labels = models[best_k]

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "classification": class_metrics,
        "clustering": {
            "silhouette_by_k": cluster_scores,
            "best_k": best_k,
            "note": "KMeans is unsupervised; silhouette is descriptive, not a ground-truth score.",
        },
        "note": "Synthetic data; replace the data loaders, label definitions, and deployment threshold.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    fig, axes = plt.subplots(1, 2, figsize=(10.0, 4.2))
    matrix = np.asarray(class_metrics["confusion_matrix"])
    axes[0].imshow(matrix, cmap="Blues")
    axes[0].set_title("test confusion matrix")
    axes[0].set_xlabel("predicted label")
    axes[0].set_ylabel("observed label")
    axes[0].set_xticks([0, 1])
    axes[0].set_yticks([0, 1])
    for row in range(matrix.shape[0]):
        for col in range(matrix.shape[1]):
            axes[0].text(col, row, str(matrix[row, col]), ha="center", va="center", color="black")
    axes[1].plot(mean_predicted, fraction_positive, marker="o", label="logistic pipeline")
    axes[1].plot([0, 1], [0, 1], linestyle="--", color="grey", label="perfect calibration")
    axes[1].set_xlabel("mean predicted probability")
    axes[1].set_ylabel("fraction positive")
    axes[1].set_title("calibration on the test set")
    axes[1].legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(fig_dir / "classification.png", dpi=160)
    plt.close(fig)

    pca = PCA(n_components=2, random_state=args.seed)
    projected = pca.fit_transform(cluster_features)
    centers = pca.transform(best_model.cluster_centers_)
    fig, axis = plt.subplots(figsize=(6.2, 4.8))
    axis.scatter(projected[:, 0], projected[:, 1], c=best_labels, s=18, cmap="tab10", alpha=0.75)
    axis.scatter(centers[:, 0], centers[:, 1], marker="x", s=140, color="black", label="cluster centers")
    axis.set_title(f"KMeans (k={best_k}) after PCA to 2 dimensions")
    axis.set_xlabel("PC1")
    axis.set_ylabel("PC2")
    axis.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(fig_dir / "clustering.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
