#!/usr/bin/env python3
"""Binomial GLM with cluster-robust inference and grouped cross-validation."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import statsmodels.api as sm
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold, KFold

TEMPLATE_ID = "regression-glm"


def build_data(seed: int, groups: int = 24, per_group: int = 25):
    rng = np.random.default_rng(seed)
    group_ids = np.repeat(np.arange(groups), per_group)
    x1 = rng.normal(0.0, 1.0, groups * per_group)
    x2 = rng.normal(0.0, 1.0, groups * per_group)
    group_feature = np.repeat(rng.normal(0.0, 1.0, groups), per_group)
    group_shock = np.repeat(rng.normal(0.0, 0.65, groups), per_group)
    linear = -0.3 + 0.75 * x1 - 0.45 * x2 + 0.9 * group_feature + group_shock
    probability = 1.0 / (1.0 + np.exp(-linear))
    outcome = rng.binomial(1, probability)
    frame = pd.DataFrame({
        "group": group_ids,
        "x1": x1,
        "x2": x2,
        "group_feature": group_feature,
        "outcome": outcome,
    })
    return frame


def fit_glm(frame: pd.DataFrame):
    design = sm.add_constant(frame[["x1", "x2", "group_feature"]])
    model = sm.GLM(frame["outcome"], design, family=sm.families.Binomial())
    return model.fit(cov_type="cluster", cov_kwds={"groups": frame["group"]})


def cv_auc(frame: pd.DataFrame, splitter, groups=None) -> float:
    designs = frame[["x1", "x2", "group_feature"]].to_numpy()
    outcome = frame["outcome"].to_numpy()
    if groups is None:
        splits = splitter.split(designs, outcome)
    else:
        splits = splitter.split(designs, outcome, groups)
    scores = []
    for train_index, test_index in splits:
        train = frame.iloc[train_index]
        test = frame.iloc[test_index]
        result = fit_glm(train)
        predicted = result.predict(sm.add_constant(test[["x1", "x2", "group_feature"]], has_constant="add"))
        scores.append(roc_auc_score(test["outcome"], predicted))
    return float(np.mean(scores))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()
    frame = build_data(args.seed)
    result = fit_glm(frame)

    random_cv = cv_auc(frame, KFold(n_splits=5, shuffle=True, random_state=args.seed))
    grouped_cv = cv_auc(frame, GroupKFold(n_splits=5), groups=frame["group"].to_numpy())
    coefficients = []
    confidence = result.conf_int()
    for name in result.params.index:
        coefficients.append({
            "name": name,
            "estimate": float(result.params[name]),
            "cluster_robust_se": float(result.bse[name]),
            "p_value": float(result.pvalues[name]),
            "ci_low": float(confidence.loc[name, 0]),
            "ci_high": float(confidence.loc[name, 1]),
        })

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "observations": int(len(frame)),
        "groups": int(frame["group"].nunique()),
        "family": "binomial (logit)",
        "covariance": "cluster-robust by group",
        "coefficients": coefficients,
        "cv_auc": {
            "random_kfold": random_cv,
            "group_kfold": grouped_cv,
            "difference_random_minus_grouped": random_cv - grouped_cv,
        },
        "note": "Synthetic grouped data; use GroupKFold when rows share a group, subject, site, or repeated-measure structure.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    fig, axis = plt.subplots(figsize=(6.2, 4.0))
    names = ["random K-fold", "GroupKFold"]
    values = [random_cv, grouped_cv]
    axis.bar(names, values, color=["#9dc3e6", "#2f75b5"])
    axis.set_ylim(0.5, 1.0)
    axis.set_ylabel("mean AUC")
    axis.set_title("Validation protocol changes the estimated performance")
    for index, value in enumerate(values):
        axis.text(index, value + 0.01, f"{value:.3f}", ha="center")
    fig.tight_layout()
    fig.savefig(fig_dir / "validation.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
