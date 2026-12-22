# Python algorithm templates

Eight runnable starters for the workbench method cards. They use synthetic
data so each can be checked immediately; they are **starting points**, not
answers to any contest problem.

Install/enable them with:

```text
mcm_knowledge action=scaffold id=<method-or-template-id>
```

Then, from the project root:

```bash
python src/<id>/main.py
```

Each script writes a `summary.json` under `results/<id>/` and figures under
`figures/<id>/`. All seeds default to 2027 and can be changed with `--seed`.

## Dependencies

The templates use only common scientific Python packages:

```text
numpy scipy pandas matplotlib scikit-learn statsmodels networkx
```

The MILP starter uses `scipy.optimize.milp` (HiGHS) rather than OR-Tools
CP-SAT. Port the same model to CP-SAT if the real problem needs scheduling
logic or logical constraints.

## Rules of thumb

- Keep raw data immutable; put scripts in `src/`, outputs in `results/`, and
  figures in `figures/`.
- Replace the `ADAPT` parts and the synthetic data before drawing any
  conclusion.
- Report the random seed, package versions, validation split, and model
  runtime in the paper or appendix.
- For contest figures and key numbers, trace every number to a JSON/CSV file
  rather than copying output from a terminal.
