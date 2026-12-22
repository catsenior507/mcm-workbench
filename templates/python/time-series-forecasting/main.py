#!/usr/bin/env python3
"""Monthly series: seasonal naive vs Holt-Winters with rolling-origin validation."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from statsmodels.tsa.holtwinters import ExponentialSmoothing

TEMPLATE_ID = "time-series-forecasting"
SEASONAL_PERIOD = 12
HORIZON = 6


def metrics(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float]:
    error = actual - predicted
    return {
        "mae": float(np.mean(np.abs(error))),
        "rmse": float(np.sqrt(np.mean(error**2))),
    }


def seasonal_naive(train: np.ndarray, horizon: int) -> np.ndarray:
    last_cycle = train[-SEASONAL_PERIOD:]
    return np.array([last_cycle[index % SEASONAL_PERIOD] for index in range(horizon)], dtype=float)


def smoothing_forecast(train: np.ndarray, horizon: int) -> tuple[np.ndarray, dict]:
    model = ExponentialSmoothing(
        train,
        trend="add",
        seasonal="add",
        seasonal_periods=SEASONAL_PERIOD,
        initialization_method="estimated",
    )
    fitted = model.fit(optimized=True)
    forecast = np.asarray(fitted.forecast(horizon), dtype=float)
    scalar_params = {}
    for key in ("smoothing_level", "smoothing_trend", "smoothing_seasonal", "initial_level", "initial_trend"):
        if key in fitted.params:
            value = fitted.params[key]
            if np.asarray(value).size == 1:
                scalar_params[key] = float(np.asarray(value).reshape(-1)[0])
    return forecast, scalar_params


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    parser.add_argument("--years", type=int, default=8)
    args = parser.parse_args()
    rng = np.random.default_rng(args.seed)
    n = args.years * 12
    time = np.arange(n)
    season = 11.0 * np.sin(2.0 * np.pi * time / 12.0 - 0.8) + 4.0 * np.cos(4.0 * np.pi * time / 12.0)
    series = 90.0 + 1.1 * time + season + rng.normal(0.0, 2.2, n)

    initial_train = max(48, n - 36)
    origins = range(initial_train, n - HORIZON + 1)
    errors = {"seasonal_naive": [], "holt_winters": []}
    fitted_params = {}
    for origin in origins:
        train = series[:origin]
        actual = series[origin:origin + HORIZON]
        naive = seasonal_naive(train, HORIZON)
        smoothed, params = smoothing_forecast(train, HORIZON)
        errors["seasonal_naive"].append(actual - naive)
        errors["holt_winters"].append(actual - smoothed)
        fitted_params = params

    comparison = {}
    for name, chunks in errors.items():
        matrix = np.vstack(chunks)
        comparison[name] = {
            "mae": float(np.mean(np.abs(matrix))),
            "rmse": float(np.sqrt(np.mean(matrix**2))),
            "folds": int(matrix.shape[0]),
        }

    final_forecast, final_params = smoothing_forecast(series, 12)
    future_months = list(range(n + 1, n + 13))
    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "observations": n,
        "seasonal_period": SEASONAL_PERIOD,
        "validation_horizon": HORIZON,
        "validation_origins": len(list(origins)),
        "comparison": comparison,
        "final_holt_winters_params": final_params,
        "final_forecast": {"month_index": future_months, "value": final_forecast.round(4).tolist()},
        "note": "Synthetic monthly series; replace with the actual series and re-check frequency, missing values, and structural breaks.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    fig, axis = plt.subplots(figsize=(8.2, 4.4))
    axis.plot(np.arange(1, n + 1), series, label="observed")
    axis.plot(future_months, final_forecast, marker="o", color="tab:red", label="Holt-Winters forecast")
    axis.axvline(n + 0.5, color="grey", linestyle="--", linewidth=1)
    axis.set_xlabel("month")
    axis.set_ylabel("value")
    axis.set_title("Monthly series and 12-month forecast")
    axis.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "forecast.png", dpi=160)
    plt.close(fig)

    # Keep the warnings-free console output useful for a quick check.
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
