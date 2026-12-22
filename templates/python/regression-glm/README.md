# Regression / GLM with grouped cross-validation

Entry point: `main.py` · Method: `regression-glm`

This starter fits a binomial GLM with cluster-robust standard errors on
simulated grouped data, then compares random K-fold with GroupKFold. The
grouped split is the honest protocol when observations within a group share a
latent shock or repeated measurements.

```bash
python src/regression-glm/main.py
```

Dependencies: `numpy`, `pandas`, `statsmodels`, `scikit-learn`, `matplotlib`.

Outputs:

- `results/regression-glm/summary.json`
- `figures/regression-glm/validation.png`

Treat coefficients as associations unless the data and identification strategy
support a causal claim. A regression coefficient is not automatically a
causal effect.
