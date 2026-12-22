# MILP production/setup planning

Entry point: `main.py` · Method: `milp-cpsat`

This is a small multi-period, multi-product production plan with binary setup
decisions, continuous production, and inventory. It uses SciPy's bundled
HiGHS MILP solver, so it runs without OR-Tools. Port the same model to CP-SAT
if your problem is scheduling-heavy or needs logical constraints.

```bash
python src/milp-cpsat/main.py
```

Dependencies: `numpy`, `scipy`, `matplotlib`.

Outputs:

- `results/milp-cpsat/summary.json`
- `figures/milp-cpsat/plan.png`

Model skeleton:

```text
min  setup_cost*y + production_cost*q + holding_cost*s
s.t. inventory balance for every product and period
     shared period capacity
     q[t,p] <= capacity[t] * y[t,p]
     y binary, q and s >= 0
```

The second solve reduces capacity by 15% to show a scenario comparison. A
time-limited feasible solution is not an optimality proof: inspect the solver
status and the reported gap.
