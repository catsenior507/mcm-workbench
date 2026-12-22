#!/usr/bin/env python3
"""Directed network example: max flow, min cut, shortest path, and centrality."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx

TEMPLATE_ID = "network-flow"


def build_graph() -> nx.DiGraph:
    graph = nx.DiGraph()
    edges = [
        ("S", "A", 18, 2.0),
        ("S", "B", 12, 3.0),
        ("A", "C", 10, 1.0),
        ("A", "D", 8, 2.0),
        ("B", "C", 8, 2.0),
        ("B", "D", 6, 1.0),
        ("C", "D", 5, 1.0),
        ("C", "T", 12, 2.0),
        ("D", "T", 10, 1.0),
    ]
    for source, target, capacity, cost in edges:
        graph.add_edge(source, target, capacity=float(capacity), cost=float(cost))
    return graph


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()
    graph = build_graph()
    source, sink = "S", "T"

    max_flow_value, flow_dict = nx.maximum_flow(graph, source, sink)
    min_cut_value, (reachable, non_reachable) = nx.minimum_cut(graph, source, sink)
    cut_edges = [
        {"source": u, "target": v, "capacity": graph[u][v]["capacity"]}
        for u in reachable
        for v in graph.successors(u)
        if v in non_reachable
    ]
    shortest_path = nx.shortest_path(graph, source, sink, weight="cost")
    shortest_cost = nx.shortest_path_length(graph, source, sink, weight="cost")
    betweenness = nx.betweenness_centrality(graph, normalized=True, weight="cost")
    top_betweenness = sorted(betweenness.items(), key=lambda item: item[1], reverse=True)[:5]
    flow_edges = [
        {
            "source": u,
            "target": v,
            "flow": float(flow_dict[u][v]),
            "capacity": float(graph[u][v]["capacity"]),
            "cost": float(graph[u][v]["cost"]),
        }
        for u, v in graph.edges()
    ]

    out_dir = Path.cwd() / "results" / TEMPLATE_ID
    fig_dir = Path.cwd() / "figures" / TEMPLATE_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    fig_dir.mkdir(parents=True, exist_ok=True)
    summary = {
        "template": TEMPLATE_ID,
        "seed": args.seed,
        "nodes": graph.number_of_nodes(),
        "edges": graph.number_of_edges(),
        "source": source,
        "sink": sink,
        "max_flow": float(max_flow_value),
        "min_cut_value": float(min_cut_value),
        "min_cut_edges": cut_edges,
        "shortest_path": shortest_path,
        "shortest_path_cost": float(shortest_cost),
        "top_betweenness": [{"node": node, "betweenness": float(value)} for node, value in top_betweenness],
        "flow_on_edges": flow_edges,
        "note": "Synthetic network; replace edge capacities/costs and the source/sink definition.",
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    position = nx.spring_layout(graph, seed=args.seed, weight="cost")
    fig, axis = plt.subplots(figsize=(7.2, 5.2))
    nx.draw_networkx_nodes(graph, position, node_size=650, node_color="#dbe8f5", ax=axis)
    nx.draw_networkx_labels(graph, position, ax=axis)
    widths = []
    edge_colors = []
    for u, v in graph.edges():
        flow = flow_dict[u][v]
        widths.append(1.2 + 4.5 * (flow / max(flow_dict[u][v], 1.0)))
        edge_colors.append("#2f75b5" if flow > 0 else "#b8b8b8")
    nx.draw_networkx_edges(graph, position, arrows=True, arrowstyle="-|>", width=widths, edge_color=edge_colors, ax=axis)
    labels = {(u, v): f"{flow_dict[u][v]:.0f}/{graph[u][v]['capacity']:.0f}" for u, v in graph.edges()}
    nx.draw_networkx_edge_labels(graph, position, edge_labels=labels, font_size=8, ax=axis)
    axis.set_title("Max-flow allocation (flow/capacity)")
    axis.axis("off")
    fig.tight_layout()
    fig.savefig(fig_dir / "network.png", dpi=160)
    plt.close(fig)

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
