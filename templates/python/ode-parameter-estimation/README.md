# ODE parameter estimation with holdout validation

Entry point: `main.py` · Method: `ode-parameter-estimation`

This starter fits a logistic ODE to synthetic noisy observations, reports
parameter uncertainty from a residual bootstrap, and evaluates the fitted
trajectory on a held-out time window. It is a pattern, not a contest answer:
replace the ODE, data loader, and parameter bounds with the actual problem.

```bash
python src/ode-parameter-estimation/main.py
```

Dependencies: `numpy`, `scipy`, `matplotlib`.

Outputs:

- `results/ode-parameter-estimation/summary.json`
- `figures/ode-parameter-estimation/fit.png`

Validation: the split is chronological (train early, hold out the last
portion). Compare train and holdout RMSE; a close fit on training data alone is
not evidence of predictive skill.
