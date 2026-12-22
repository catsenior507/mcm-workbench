# Monte Carlo uncertainty and global sensitivity

Entry point: `main.py` · Method: `global-sensitivity-analysis`

This starter propagates five uncertain project-finance inputs through a
simple renewable-energy NPV model, then estimates first-order and total-order
Sobol indices from a Saltelli/Sobol design. The model is illustrative: replace
it with the actual quantity the paper needs to predict or decide.

```bash
python src/global-sensitivity-analysis/main.py
```

Dependencies: `numpy`, `scipy`, `matplotlib`.

Outputs:

- `results/global-sensitivity-analysis/summary.json`
- `figures/global-sensitivity-analysis/npv.png`
- `figures/global-sensitivity-analysis/sobol.png`

Use global sensitivity rather than only varying one parameter at a time. With
limited simulation budgets, also report the sample size and treat small or
negative first-order estimates as sampling noise.
