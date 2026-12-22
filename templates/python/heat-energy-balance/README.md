# One-zone heat balance and sensitivity

Entry point: `main.py` · Method: `heat-energy-balance`

This is a transparent quasi-steady heating/cooling balance for a single zone.
It compares a baseline, shading, and an envelope (UA) retrofit over a synthetic
summer month, then performs a one-at-a-time sensitivity check. Replace the
weather, internal gains, and HVAC assumptions before using it.

```bash
python src/heat-energy-balance/main.py
```

Dependencies: `numpy`, `matplotlib`.

Outputs:

- `results/heat-energy-balance/summary.json`
- `figures/heat-energy-balance/scenarios.png`
- `figures/heat-energy-balance/sensitivity.png`

The balance is hourly and quasi-steady:

```text
heating(+)/cooling(-) = UA*(T_set - T_out) - solar_gain - internal_gain
```

Positive values are heating demand; negative values are cooling demand. The
model intentionally omits thermal mass. Add an RC state when the question
turns on timing, peak load, or thermal storage.
