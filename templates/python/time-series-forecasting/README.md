# Time-series baselines with rolling-origin validation

Entry point: `main.py` · Method: `time-series-forecasting`

This starter compares a seasonal-naive baseline with Holt-Winters
(exponential smoothing) on synthetic monthly data. Every validation origin
trains on the past and forecasts the next six months; rows are never shuffled.

```bash
python src/time-series-forecasting/main.py
```

Dependencies: `numpy`, `statsmodels`, `matplotlib`.

Outputs:

- `results/time-series-forecasting/summary.json`
- `figures/time-series-forecasting/forecast.png`

Replace the synthetic series, frequency, and horizon with the real data.
Inspect residual autocorrelation, structural breaks, and forecast errors by
horizon. A single aggregate MAPE is not enough.
