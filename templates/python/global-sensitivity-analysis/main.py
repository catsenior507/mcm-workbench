#!/usr/bin/env python3
"""Monte Carlo uncertainty and Sobol first/total indices for a small NPV model."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.stats import qmc, spearmanr

TEMPLATE_ID = "global-sensitivity-analysis"
PARAMETERS = [
    ("capacity_factor", 0.18, 0.32),
    ("electricity_price_usd_per_kwh", 0.05, 0.12),
    ("unit_capex_musd_per_mw", 0.8, 1.6),
    ("discount_rate", 0.04, 0.10),
    ("lifetime_years", 15.0, 30.0),
]


def npv(parameters: np.ndarray) -> np.ndarray:
    """Vectorized NPV in million USD; parameters shape is (n, 5)."""
    capacity_factor = parameters[:, 0]
    price = parameters[:, 1]
    unit_capex = parameters[:, 2]
    discount = parameters[:, 3]
    lifetime = parameters[:, 4]
    capacity_mw = 10.0
    annual_energy_mwh = capacity_mw * capacity_factor * 8760.0
    annual_revenue = annual_energy_mwh * 1000.0 * price / 1e6
    capex = capacity_mw * unit_capex
    annual_opex = 0.02 * capex
    annual_cashflow = annual_revenue - annual_opex
    annuity_factor = (1.0 - (1.0 + discount) ** (-lifetime)) / discount
    return -capex + annual_cashflow * annuity_factor


def sobol_indices(seed: int, n: int = 2048) -> dict:
    dimension = len(PARAMETERS)
    lower = np.array([item[1] for item in PARAMETERS])
    upper = np.array([item[2] for item in PARAMETERS])
    sampler = qmc.Sobol(d=2 * dimension, scramble=True, seed=seed)
    base = sampler.random(n)
    a = lower + base[:, :dimension] * (upper - lower)
    b = lower + base[:, dimension:] * (upper - lower)
    y_a = npv(a)
    y_b = npv(b)
    variance = float(np.var(np.concatenate([y_a, y_b]), ddof=1))
    first = []
    total = []
    for index in range(dimension):
        ab = a.copy()
        ab[:, index] = b[:, index]
        y_ab = npv(ab)
        first.append(float(np.mean(y_b * (y_ab - y_a)) / variance))
        total.append(float(0.5 * np.mean((y_a - y_ab) ** 2) / variance))
    spearman = [
        float(spearmanr(a[:, index], y_a).statistic)
        for index in range(dimension)
    ]
    return {
        "n_base": n,
        "model_runs": n * (dimension + 2),
        "variance": variance,
        "first_order": first,
        "total_order": total,
        "spearman_with_output": spearman,
        "y_a": y_a,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    parser.add_argument("--samples", type=int, default=2048)
    args = parser.parse_args()
    analysis = sobol_indices(args.seed, args.samples)
    output = analysis.pop("y_a")
    names = [item[0] for item in PARAMETERS]

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "parameters": [
            {"name": name, "low": low, "high": high}
            for name, low, high in PARAMETERS
        ],
        "output_summary": {
            "mean_musd": float(np.mean(output)),
            "std_musd": float(np.std(output, ddof=1)),
            "p05_musd": float(np.quantile(output, 0.05)),
            "median_musd": float(np.quantile(output, 0.50)),
            "p95_musd": float(np.quantile(output, 0.95)),
            "probability_positive": float(np.mean(output > 0.0)),
        },
        "sensitivity": {
            "method": "Saltelli/Sobol Monte Carlo design (Sobol 2D sampling)",
            "first_order": dict(zip(names, analysis["first_order"])),
            "total_order": dict(zip(names, analysis["total_order"])),
            "spearman_with_output": dict(zip(names, analysis["spearman_with_output"])),
            "variance_of_output": analysis["variance"],
            "base_samples": analysis["n_base"],
            "model_runs": analysis["model_runs"],
        },
        "note": "Illustrative NPV model; replace it, the parameter ranges, and the sampling budget with the contest model. Small or negative first-order estimates can be sampling noise.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    fig, axis = plt.subplots(figsize=(7.2, 4.3))
    axis.hist(output, bins=45, color="#6fa8dc", edgecolor="white")
    axis.axvline(0.0, color="black", linestyle="--", linewidth=1)
    axis.set_xlabel("NPV (million USD)")
    axis.set_ylabel("samples")
    axis.set_title("Monte Carlo distribution of NPV")
    fig.tight_layout()
    fig.savefig(fig_dir / "npv.png", dpi=160)
    plt.close(fig)

    x = np.arange(len(names))
    width = 0.36
    fig, axis = plt.subplots(figsize=(8.4, 4.2))
    axis.bar(x - width / 2, analysis["first_order"], width, label="first-order Sobol")
    axis.bar(x + width / 2, analysis["total_order"], width, label="total-order Sobol")
    axis.set_xticks(x)
    axis.set_xticklabels(["capacity\nfactor", "price", "unit\nCAPEX", "discount\nrate", "lifetime"], fontsize=9)
    axis.set_ylabel("share of output variance")
    axis.set_title("Global sensitivity of NPV")
    axis.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "sobol.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
