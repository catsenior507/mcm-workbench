#!/usr/bin/env python3
"""One-zone hourly heating/cooling balance with scenario and OAT sensitivity."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

TEMPLATE_ID = "heat-energy-balance"


def build_weather(rng: np.random.Generator, days: int = 30):
    hours = np.arange(days * 24, dtype=float)
    hour_of_day = hours % 24
    outdoor = 24.0 + 5.0 * np.sin(2.0 * np.pi * (hour_of_day - 9.0) / 24.0)
    outdoor += rng.normal(0.0, 0.7, size=len(hours))
    solar = np.where(
        (hour_of_day >= 6.0) & (hour_of_day <= 18.0),
        850.0 * np.sin(np.pi * (hour_of_day - 6.0) / 12.0),
        0.0,
    )
    solar = np.clip(solar, 0.0, None)
    shade_mask = ((hour_of_day >= 9.0) & (hour_of_day <= 16.0)).astype(float)
    return hours, outdoor, solar, shade_mask


def energy_balance(
    outdoor: np.ndarray,
    solar: np.ndarray,
    shade_mask: np.ndarray,
    *,
    ua: float = 150.0,
    aperture: float = 4.0,
    internal_gain: float = 300.0,
    setpoint: float = 23.0,
    shade_fraction: float = 0.0,
) -> dict[str, float]:
    gains = aperture * solar * (1.0 - shade_fraction * shade_mask) + internal_gain
    heat_balance = ua * (setpoint - outdoor) - gains
    heating_kwh = float(np.sum(np.maximum(heat_balance, 0.0)) / 1000.0)
    cooling_kwh = float(np.sum(np.maximum(-heat_balance, 0.0)) / 1000.0)
    return {
        "heating_kwh": heating_kwh,
        "cooling_kwh": cooling_kwh,
        "total_kwh": heating_kwh + cooling_kwh,
        "net_balance_kwh": float(np.sum(heat_balance) / 1000.0),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()
    rng = np.random.default_rng(args.seed)
    _hours, outdoor, solar, shade_mask = build_weather(rng)

    baseline = energy_balance(outdoor, solar, shade_mask)
    shading = energy_balance(outdoor, solar, shade_mask, shade_fraction=0.55)
    insulation = energy_balance(outdoor, solar, shade_mask, ua=150.0 * 0.75)
    combined = energy_balance(outdoor, solar, shade_mask, ua=150.0 * 0.75, shade_fraction=0.55)
    scenarios = {
        "baseline": baseline,
        "shading": shading,
        "insulation": insulation,
        "insulation_and_shading": combined,
    }

    base_total = baseline["total_kwh"]
    sensitivity = {}
    for name, variants in {
        "ua": [("low", -0.2), ("base", 0.0), ("high", 0.2)],
        "aperture": [("low", -0.2), ("base", 0.0), ("high", 0.2)],
        "internal_gain": [("low", -0.2), ("base", 0.0), ("high", 0.2)],
    }.items():
        entries = {}
        for label, change in variants:
            kwargs = {}
            if name == "ua":
                kwargs["ua"] = 150.0 * (1.0 + change)
            elif name == "aperture":
                kwargs["aperture"] = 4.0 * (1.0 + change)
            else:
                kwargs["internal_gain"] = 300.0 * (1.0 + change)
            value = energy_balance(outdoor, solar, shade_mask, **kwargs)
            value["relative_change_total"] = value["total_kwh"] / base_total - 1.0
            entries[label] = value
        sensitivity[name] = entries

    setpoint_entries = {}
    for label, delta in [("minus_1c", -1.0), ("base", 0.0), ("plus_1c", 1.0)]:
        value = energy_balance(outdoor, solar, shade_mask, setpoint=23.0 + delta)
        value["relative_change_total"] = value["total_kwh"] / base_total - 1.0
        setpoint_entries[label] = value
    sensitivity["setpoint"] = setpoint_entries

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "days": 30,
        "assumptions": {
            "ua_w_per_k": 150.0,
            "solar_aperture_m2": 4.0,
            "internal_gain_w": 300.0,
            "setpoint_c": 23.0,
            "shade_fraction_9_to_16": 0.55,
            "quasi_steady": True,
        },
        "scenarios": scenarios,
        "sensitivity_oat": sensitivity,
        "note": "Synthetic summer month; hour is treated as quasi-steady. Add thermal mass for peak/timing questions.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    names = list(scenarios)
    x = np.arange(len(names))
    width = 0.36
    heating = [scenarios[name]["heating_kwh"] for name in names]
    cooling = [scenarios[name]["cooling_kwh"] for name in names]
    fig, axis = plt.subplots(figsize=(7.4, 4.3))
    axis.bar(x - width / 2, heating, width, label="heating demand")
    axis.bar(x + width / 2, cooling, width, label="cooling demand")
    axis.set_xticks(x)
    axis.set_xticklabels(["baseline", "shading", "insulation", "both"], rotation=15)
    axis.set_ylabel("energy (kWh over 30 days)")
    axis.set_title("Scenario comparison: one-zone energy balance")
    axis.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "scenarios.png", dpi=160)
    plt.close(fig)

    rows = []
    labels = []
    for name in ["ua", "aperture", "internal_gain"]:
        labels.append(name)
        high = sensitivity[name]["high"]["relative_change_total"]
        low = sensitivity[name]["low"]["relative_change_total"]
        rows.append((low, high))
    fig, axis = plt.subplots(figsize=(7.4, 4.0))
    center = np.arange(len(labels))
    lows = [row[0] for row in rows]
    highs = [row[1] for row in rows]
    axis.barh(center - 0.18, lows, height=0.34, label="-20% parameter")
    axis.barh(center + 0.18, highs, height=0.34, label="+20% parameter")
    axis.axvline(0.0, color="black", linewidth=0.8)
    axis.set_yticks(center)
    axis.set_yticklabels(labels)
    axis.set_xlabel("fractional change in total heating+cooling demand")
    axis.set_title("One-at-a-time sensitivity around the baseline")
    axis.legend()
    fig.tight_layout()
    fig.savefig(fig_dir / "sensitivity.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
