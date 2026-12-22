#!/usr/bin/env python3
"""Fit a logistic ODE to noisy observations and validate on held-out times."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import least_squares

TEMPLATE_ID = "ode-parameter-estimation"
TRAIN_RANGE = (0.0, 22.0)


def simulate(times: np.ndarray, x0: float, r: float, k: float) -> np.ndarray:
    """Solve dx/dt = r*x*(1 - x/k), returning values at the requested times."""
    result = solve_ivp(
        lambda _t, y: [r * y[0] * (1.0 - y[0] / k)],
        (float(times[0]), float(times[-1])),
        [x0],
        t_eval=np.asarray(times, dtype=float),
        rtol=1e-8,
        atol=1e-10,
    )
    if not result.success or result.y.shape[1] != len(times):
        return np.full(len(times), np.nan)
    return result.y[0]


def fit(times: np.ndarray, observed: np.ndarray) -> np.ndarray:
    """Fit [x0, r, k] with bounded least squares."""
    def residual(parameters: np.ndarray) -> np.ndarray:
        prediction = simulate(times, *parameters)
        if not np.all(np.isfinite(prediction)):
            return np.full_like(observed, 1e6)
        return observed - prediction

    return least_squares(
        residual,
        x0=np.array([max(observed[0], 0.1), 0.35, max(observed.max() * 1.2, 1.0)]),
        bounds=([0.05, 0.01, 1.0], [50.0, 2.5, 600.0]),
        max_nfev=400,
    ).x


def bootstrap(
    times: np.ndarray,
    observed: np.ndarray,
    fitted: np.ndarray,
    parameters: np.ndarray,
    rng: np.random.Generator,
    draws: int = 60,
) -> np.ndarray:
    """Residual bootstrap; returns an array of parameter draws."""
    residuals = observed - fitted
    residual_scale = float(np.sqrt(np.mean(residuals**2)))
    samples = []
    for _ in range(draws):
        synthetic = fitted + rng.normal(0.0, max(residual_scale, 1e-6), size=len(observed))
        samples.append(fit(times, np.clip(synthetic, 1e-6, None)))
    return np.asarray(samples)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()
    rng = np.random.default_rng(args.seed)

    truth = {"x0": 5.0, "r": 0.55, "k": 120.0}
    times = np.linspace(0.0, 30.0, 46)
    clean = simulate(times, truth["x0"], truth["r"], truth["k"])
    observed = clean + rng.normal(0.0, 1.8, size=len(times))
    train_mask = times <= TRAIN_RANGE[1]
    train_times, train_observed = times[train_mask], observed[train_mask]
    test_times, test_observed = times[~train_mask], observed[~train_mask]

    fitted_parameters = fit(train_times, train_observed)
    full_prediction = simulate(times, *fitted_parameters)
    train_prediction = full_prediction[train_mask]
    test_prediction = full_prediction[~train_mask]
    draws = bootstrap(train_times, train_observed, train_prediction, fitted_parameters, rng)

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)

    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "truth": truth,
        "fitted": {
            "x0": float(fitted_parameters[0]),
            "r": float(fitted_parameters[1]),
            "k": float(fitted_parameters[2]),
        },
        "bootstrap_95_interval": {
            name: [float(np.quantile(draws[:, index], 0.025)), float(np.quantile(draws[:, index], 0.975))]
            for index, name in enumerate(["x0", "r", "k"])
        },
        "train_rmse": float(np.sqrt(np.mean((train_observed - train_prediction) ** 2))),
        "holdout_rmse": float(np.sqrt(np.mean((test_observed - test_prediction) ** 2))),
        "train_points": int(train_mask.sum()),
        "holdout_points": int((~train_mask).sum()),
        "bootstrap_draws": len(draws),
        "note": "Synthetic logistic data; replace the ODE and data loader with the contest problem.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    fig, axis = plt.subplots(figsize=(7.2, 4.4))
    axis.scatter(train_times, train_observed, s=24, label="training data")
    axis.scatter(test_times, test_observed, s=28, marker="s", label="held-out data")
    axis.plot(times, simulate(times, *fitted_parameters), color="tab:red", label="fitted trajectory")
    axis.axvspan(TRAIN_RANGE[1], times[-1], color="grey", alpha=0.12, label="holdout window")
    axis.set_xlabel("time")
    axis.set_ylabel("state")
    axis.set_title("Logistic ODE fit with chronological holdout")
    axis.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "fit.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
