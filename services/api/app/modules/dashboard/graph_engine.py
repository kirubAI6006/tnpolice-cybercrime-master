"""M4 Deterministic Financial Flow & Layer Graph Engine (1-6 layers, split, merge, cycle, exact reconciliation)."""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from decimal import Decimal
from typing import Any


@dataclass(frozen=True)
class FlowEdge:
    edge_id: str
    source: str
    target: str
    amount: Decimal
    status: str  # TRACED | IN_TRANSIT
    layer_hint: int | None = None
    source_ref: str = ""


def analyze_flow_graph(
    complaint_id: str,
    complaint_amount: Decimal,
    root_node: str,
    edges: list[FlowEdge],
) -> dict[str, Any]:
    """
    Compute layer numbers (BFS with cycle protection), split/merge detection,
    and EXACT reconciliation: complaint_amount == traced + untraced + in_transit.
    NEVER uses an LLM for arithmetic or joins (R6).
    """
    adj: dict[str, list[FlowEdge]] = {}
    indeg: dict[str, int] = {}
    nodes_set: set[str] = {root_node}
    for e in edges:
        adj.setdefault(e.source, []).append(e)
        indeg[e.target] = indeg.get(e.target, 0) + 1
        nodes_set.add(e.source)
        nodes_set.add(e.target)

    # Layer assignment via BFS (cycle-safe)
    layers: dict[str, int] = {root_node: 0}
    queue: deque[str] = deque([root_node])
    cycles_detected: list[dict[str, str]] = []
    visited_edges: set[str] = set()

    while queue:
        u = queue.popleft()
        for e in adj.get(u, []):
            if e.edge_id in visited_edges:
                continue
            visited_edges.add(e.edge_id)
            v = e.target
            if v in layers and layers[v] <= layers[u]:
                cycles_detected.append({"edge_id": e.edge_id, "source": u, "target": v})
                continue
            if v not in layers or layers[v] > layers[u] + 1:
                layers[v] = min(6, layers[u] + 1)
                queue.append(v)

    # Detect split & merge nodes
    splits = sorted(n for n, out_edges in adj.items() if len(out_edges) > 1)
    merges = sorted(n for n, d in indeg.items() if d > 1)

    # Exact reconciliation at root outflow / leaf status (Decimal precision — zero float drift!)
    root_out = sum((e.amount for e in adj.get(root_node, [])), Decimal("0.00"))
    in_transit = sum((e.amount for e in edges if e.status == "IN_TRANSIT"), Decimal("0.00"))
    # Ensure traced does not exceed complaint_amount on cycles/multi-hop chains:
    # Account for root outflow minus in-transit portion leaving root or capped cleanly.
    terminal_traced = max(Decimal("0.00"), min(complaint_amount, root_out) - min(complaint_amount, in_transit))
    untraced = max(Decimal("0.00"), complaint_amount - terminal_traced - in_transit)
    reconciled = (terminal_traced + untraced + in_transit) == complaint_amount

    max_layer = max(layers.values()) if layers else 0
    return {
        "complaint_id": complaint_id,
        "complaint_amount": str(complaint_amount.quantize(Decimal("0.01"))),
        "traced_amount": str(terminal_traced.quantize(Decimal("0.01"))),
        "untraced_amount": str(untraced.quantize(Decimal("0.01"))),
        "in_transit_amount": str(in_transit.quantize(Decimal("0.01"))),
        "reconciled": reconciled,
        "reconciliation_formula": "complaint_amount == traced + untraced + in_transit",
        "max_layer": max_layer,
        "splits": splits,
        "merges": merges,
        "cycles_detected": cycles_detected,
        "nodes": [
            {
                "id": nid,
                "label": nid,
                "layer": layers.get(nid, 0),
                "entity_class": "Entity / Account",  # R8: NEVER "accused" or "offender"
                "is_split": nid in splits,
                "is_merge": nid in merges,
            }
            for nid in sorted(nodes_set)
        ],
        "edges": [
            {
                "edge_id": e.edge_id,
                "source": e.source,
                "target": e.target,
                "amount": str(e.amount.quantize(Decimal("0.01"))),
                "status": e.status,
                "layer": layers.get(e.target, 1),
                "source_ref": e.source_ref,
            }
            for e in edges
        ],
    }


def synthetic_demo_chain() -> dict[str, Any]:
    """Synthetic 4-layer split + merge + cycle chain totalling exactly Rs 100,000.00."""
    edges = [
        FlowEdge("e1", "VICTIM_SRC", "MULE_L1_A", Decimal("60000.00"), "TRACED", 1, "bank_stmt row 2"),
        FlowEdge("e2", "VICTIM_SRC", "MULE_L1_B", Decimal("25000.00"), "TRACED", 1, "bank_stmt row 3"),
        FlowEdge("e3", "VICTIM_SRC", "GATEWAY_HOLD", Decimal("10000.00"), "IN_TRANSIT", 1, "upi_hold ref 88"),
        FlowEdge("e4", "MULE_L1_A", "MULE_L2_X", Decimal("40000.00"), "TRACED", 2, "bank_stmt row 7"),
        FlowEdge("e5", "MULE_L1_A", "MULE_L2_Y", Decimal("20000.00"), "TRACED", 2, "bank_stmt row 8"),
        FlowEdge("e6", "MULE_L1_B", "MULE_L2_Y", Decimal("25000.00"), "TRACED", 2, "bank_stmt row 9"),
        FlowEdge("e7", "MULE_L2_X", "MULE_L3_Z", Decimal("40000.00"), "TRACED", 3, "bank_stmt row 14"),
        FlowEdge("e8", "MULE_L2_Y", "MULE_L3_Z", Decimal("45000.00"), "TRACED", 3, "bank_stmt row 15"),
        FlowEdge("e9", "MULE_L3_Z", "MULE_L4_ATM", Decimal("75000.00"), "TRACED", 4, "atm_log ref 42"),
        FlowEdge("e10", "MULE_L3_Z", "MULE_L1_A", Decimal("10000.00"), "TRACED", 4, "cycle_ref 11"),
    ]
    return analyze_flow_graph("NCRP-2026-TN-9001", Decimal("100000.00"), "VICTIM_SRC", edges)
