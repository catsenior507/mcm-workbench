#!/usr/bin/env python3
"""Multi-period production with setup and inventory decisions (MILP via SciPy)."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

TEMPLATE_ID = "milp-cpsat"
PRODUCTS = 3
PERIODS = 6
DEMAND = np.array([
    [18, 14, 10],
    [22, 18, 12],
    [25, 20, 14],
    [20, 16, 13],
    [28, 22, 15],
    [26, 24, 16],
], dtype=float)
SETUP_COST = np.array([420.0, 520.0, 350.0])
UNIT_COST = np.array([4.0, 5.0, 6.0])
HOLD_COST = np.array([1.2, 1.5, 1.1])
INITIAL = np.array([5.0, 0.0, 4.0])
BASE_CAPACITY = np.array([75.0, 80.0, 82.0, 80.0, 88.0, 90.0])


def solve(capacity_scale: float = 1.0) -> dict:
    capacity = BASE_CAPACITY * capacity_scale
    # Variables: y[t,p] (binary), q[t,p] (production), s[t,p] (inventory).
    def idx(kind: str, t: int, p: int) -> int:
        offset = {"y": 0, "q": PERIODS * PRODUCTS, "s": 2 * PERIODS * PRODUCTS}[kind]
        return offset + t * PRODUCTS + p

    n_vars = 3 * PERIODS * PRODUCTS
    objective = np.zeros(n_vars)
    lower = np.zeros(n_vars)
    upper = np.full(n_vars, np.inf)
    for t in range(PERIODS):
        for p in range(PRODUCTS):
            objective[idx("y", t, p)] = SETUP_COST[p]
            objective[idx("q", t, p)] = UNIT_COST[p]
            objective[idx("s", t, p)] = HOLD_COST[p]
            upper[idx("y", t, p)] = 1.0
            upper[idx("q", t, p)] = capacity[t]
            upper[idx("s", t, p)] = float(DEMAND[:, p].sum() + INITIAL[p])

    rows = []
    rhs_low = []
    rhs_high = []
    # Inventory balance.
    for t in range(PERIODS):
        for p in range(PRODUCTS):
            row = np.zeros(n_vars)
            if t > 0:
                row[idx("s", t - 1, p)] = 1.0
            row[idx("q", t, p)] = 1.0
            row[idx("s", t, p)] = -1.0
            rows.append(row)
            rhs = DEMAND[t, p] - (INITIAL[p] if t == 0 else 0.0)
            rhs_low.append(rhs)
            rhs_high.append(rhs)
    # Shared period capacity.
    for t in range(PERIODS):
        row = np.zeros(n_vars)
        for p in range(PRODUCTS):
            row[idx("q", t, p)] = 1.0
        rows.append(row)
        rhs_low.append(-np.inf)
        rhs_high.append(capacity[t])
    # Production may be positive only when the setup variable is on.
    for t in range(PERIODS):
        for p in range(PRODUCTS):
            row = np.zeros(n_vars)
            row[idx("q", t, p)] = 1.0
            row[idx("y", t, p)] = -capacity[t]
            rows.append(row)
            rhs_low.append(-np.inf)
            rhs_high.append(0.0)

    matrix = np.vstack(rows)
    integrality = np.zeros(n_vars, dtype=int)
    for t in range(PERIODS):
        for p in range(PRODUCTS):
            integrality[idx("y", t, p)] = 1
    result = milp(
        objective,
        integrality=integrality,
        bounds=Bounds(lower, upper),
        constraints=LinearConstraint(matrix, np.array(rhs_low), np.array(rhs_high)),
        options={"time_limit": 20.0, "mip_rel_gap": 1e-6},
    )
    if result.x is None:
        return {
            "success": False,
            "status": int(result.status),
            "message": str(result.message),
            "objective": None,
            "setups": [],
            "production": [],
            "inventory": [],
        }
    x = result.x
    production = np.array([[x[idx("q", t, p)] for p in range(PRODUCTS)] for t in range(PERIODS)])
    inventory = np.array([[x[idx("s", t, p)] for p in range(PRODUCTS)] for t in range(PERIODS)])
    setups = [
        {"period": t + 1, "product": p + 1}
        for t in range(PERIODS)
        for p in range(PRODUCTS)
        if x[idx("y", t, p)] > 0.5
    ]
    return {
        "success": bool(result.success),
        "status": int(result.status),
        "message": str(result.message),
        "objective": float(result.fun),
        "mip_gap": None if result.mip_gap is None else float(result.mip_gap),
        "setups": setups,
        "production": production,
        "inventory": inventory,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()
    baseline = solve(1.0)
    reduced = solve(0.85)

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)

    def compact(result: dict) -> dict:
        return {
            "success": result["success"],
            "status": result["status"],
            "message": result["message"],
            "objective": result["objective"],
            "mip_gap": result.get("mip_gap"),
            "setups": result["setups"],
            "production": np.asarray(result["production"]).round(3).tolist(),
            "inventory": np.asarray(result["inventory"]).round(3).tolist(),
        }

    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "solver": "scipy.optimize.milp (HiGHS)",
        "baseline": compact(baseline),
        "reduced_capacity_85pct": compact(reduced),
        "note": "Synthetic planning problem; replace demand, costs, capacities, and constraints with the contest data.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    if baseline["success"] and baseline.get("objective") is not None:
        production = np.asarray(baseline["production"])
        inventory = np.asarray(baseline["inventory"])
        periods = np.arange(1, PERIODS + 1)
        fig, axes = plt.subplots(1, 2, figsize=(10.0, 4.0))
        bottom = np.zeros(PERIODS)
        for p in range(PRODUCTS):
            axes[0].bar(periods, production[:, p], bottom=bottom, label=f"product {p + 1}")
            bottom += production[:, p]
        axes[0].set_title("baseline production plan")
        axes[0].set_xlabel("period")
        axes[0].set_ylabel("units")
        axes[0].legend(fontsize=8)
        for p in range(PRODUCTS):
            axes[1].plot(periods, inventory[:, p], marker="o", label=f"product {p + 1}")
        axes[1].set_title("end-of-period inventory")
        axes[1].set_xlabel("period")
        axes[1].set_ylabel("units")
        axes[1].legend(fontsize=8)
        fig.tight_layout()
        fig.savefig(fig_dir / "plan.png", dpi=160)
        plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
