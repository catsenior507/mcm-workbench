# Network flow, shortest path, and centrality

Entry point: `main.py` · Method: `network-flow`

This starter builds a small directed transport network, then computes a
maximum flow/minimum cut, a minimum-cost path, and betweenness centrality. It
is intentionally a single-commodity network; add commodities, time expansion,
or integer design variables only when the problem needs them.

```bash
python src/network-flow/main.py
```

Dependencies: `networkx`, `matplotlib`.

Outputs:

- `results/network-flow/summary.json`
- `figures/network-flow/network.png`

Check that flow conservation, capacities, and the source/sink definitions are
all explicit. Compare the maximum-flow value with a cut to certify it, and
compare the shortest path with a baseline route.
