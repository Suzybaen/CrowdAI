"""
evacuation.py -- Emergency decision support + evacuation routing (1.5.4).

Scope note: building this out for Rizal Park first (the only one of the
three named locations with real team-provided access-point info so far
-- see venues_gis/rizal_park.json). Dawis Transit Area and Don Mariano
Marcos Avenue have placeholder maps in venues_gis/ that must be replaced
with real data before this module is trusted for them.

Pipeline: a zone's (camera's) current risk tier (spatial_risk.py) and
motion tier (motion_anomaly.py) are combined into an action-oriented
guideline, with severity escalating through NONE -> MONITOR -> ALERT ->
EVACUATE. For EVACUATE-level severity, this module also computes the
nearest OPEN exit via Dijkstra's shortest path on the venue's node
graph, routing away from the zone's own node (assumed compromised) and
away from any other zones also currently flagged (so evacuees aren't
routed toward another danger spot).

Latency: finding a shortest path on a graph this small (a handful of
nodes) is sub-millisecond -- nowhere near the 2.0s budget in the
capstone document. The real latency cost in the full system is the
per-frame vision pipeline (YOLO+CSRNet+optical flow), not this decision
step; see the timing self-check at the bottom of this file.
"""

import heapq
import json
import time


SEVERITY_ORDER = ["NONE", "MONITOR", "ALERT", "EVACUATE"]

# (risk_tier, motion_tier) -> (severity, action template). {zone} is the
# zone/node name; for EVACUATE rows, the routed exit info is appended
# separately by generate_guideline(), not baked into the template.
ACTION_RULES = {
    ("Low", "Calibrating"): ("NONE", "No action needed."),
    ("Low", "Normal Flow"): ("NONE", "No action needed."),
    ("Low", "Elevated Motion"): ("NONE", "No action needed; density low despite elevated motion."),
    ("Low", "Abnormal Motion"): ("MONITOR", "Increase monitoring of {zone}; unusual motion at low density."),

    ("Moderate", "Calibrating"): ("NONE", "No action needed."),
    ("Moderate", "Normal Flow"): ("NONE", "No action needed; {zone} within normal range."),
    ("Moderate", "Elevated Motion"): ("MONITOR", "Increase monitoring of {zone}; motion pattern elevated."),
    ("Moderate", "Abnormal Motion"): ("ALERT", "Alert on-site security at {zone}; verify cause of abnormal motion."),

    ("High", "Calibrating"): ("MONITOR", "Deploy additional crowd control staff to {zone}."),
    ("High", "Normal Flow"): ("MONITOR", "Deploy additional crowd control staff to {zone}."),
    ("High", "Elevated Motion"): ("ALERT", "Dispatch security to {zone}; prepare contingency routes."),
    ("High", "Abnormal Motion"): ("ALERT", "Dispatch security immediately to {zone}; monitor closely for escalation."),

    ("Critical", "Calibrating"): ("ALERT", "Dispatch security to {zone}; control entry, no new admissions."),
    ("Critical", "Normal Flow"): ("ALERT", "Dispatch security to {zone}; control entry, no new admissions."),
    ("Critical", "Elevated Motion"): ("EVACUATE", "Begin controlled evacuation of {zone}."),
    ("Critical", "Abnormal Motion"): ("EVACUATE", "URGENT: Evacuate {zone} immediately. Dispatch security and emergency responders."),
}


def load_venue_map(path):
    with open(path, "r") as f:
        venue_map = json.load(f)
    venue_map["_nodes_by_id"] = {n["id"]: n for n in venue_map["nodes"]}
    return venue_map


def _build_adjacency(venue_map):
    adj = {n["id"]: [] for n in venue_map["nodes"]}
    for e in venue_map["edges"]:
        adj[e["from"]].append((e["to"], e["distance_m"]))
        adj[e["to"]].append((e["from"], e["distance_m"]))
    return adj


def shortest_paths_from(venue_map, start_node_id):
    """
    Dijkstra's algorithm from start_node_id to every other node.
    Returns {node_id: (distance_m, path_list)}.
    """
    adj = _build_adjacency(venue_map)
    dist = {n: float("inf") for n in adj}
    prev = {n: None for n in adj}
    dist[start_node_id] = 0.0
    pq = [(0.0, start_node_id)]
    visited = set()

    while pq:
        d, u = heapq.heappop(pq)
        if u in visited:
            continue
        visited.add(u)
        for v, w in adj[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))

    paths = {}
    for node_id in adj:
        if dist[node_id] == float("inf"):
            continue
        path = []
        cur = node_id
        while cur is not None:
            path.append(cur)
            cur = prev[cur]
        path.reverse()
        paths[node_id] = (dist[node_id], path)
    return paths


def find_nearest_open_exit(venue_map, from_node_id, blocked_node_ids=None):
    """
    Nearest exit node reachable from from_node_id, excluding any node in
    blocked_node_ids (the zone's own node, plus any other currently
    flagged zones -- don't route evacuees toward another danger spot).
    Returns {"node_id", "name", "distance_m", "path"} or None if no
    open exit is reachable.
    """
    blocked = set(blocked_node_ids or [])
    blocked.add(from_node_id)  # never route back to the compromised zone itself
    paths = shortest_paths_from(venue_map, from_node_id)

    best = None
    for node_id, (dist, path) in paths.items():
        node = venue_map["_nodes_by_id"][node_id]
        if not node.get("is_exit"):
            continue
        if node_id in blocked:
            continue
        if best is None or dist < best["distance_m"]:
            best = {"node_id": node_id, "name": node["name"], "distance_m": dist, "path": path}
    return best


def generate_guideline(zone_name, node_id, risk_tier, motion_tier, venue_map,
                        blocked_node_ids=None):
    """
    The main entry point: combine this zone's current risk + motion
    tier into an action-oriented guideline. For EVACUATE severity,
    routes to the nearest open (non-blocked) exit and appends that to
    the action text.

    Returns {"severity", "action", "routed_exit" (or None), "latency_s"}.
    """
    t0 = time.perf_counter()

    severity, template = ACTION_RULES.get(
        (risk_tier, motion_tier), ("ALERT", "Unrecognized tier combination for {zone} -- escalate to a human operator.")
    )
    action = template.format(zone=zone_name)
    routed_exit = None

    if severity == "EVACUATE":
        routed_exit = find_nearest_open_exit(venue_map, node_id, blocked_node_ids)
        if routed_exit:
            action += (f" Direct evacuees to {routed_exit['name']} "
                       f"({routed_exit['distance_m']:.0f}m).")
        else:
            action += " WARNING: no open exit route found -- all known exits blocked or unreachable."

    latency_s = time.perf_counter() - t0
    return {"severity": severity, "action": action, "routed_exit": routed_exit, "latency_s": latency_s}


if __name__ == "__main__":
    venue_map = load_venue_map("venues_gis/rizal_park.json")

    print("=== Scenario: Rizal Avenue entrance zone goes Critical + Abnormal Motion ===")
    result = generate_guideline(
        "Rizal Avenue main entrance", "rizal_ave_entrance",
        "Critical", "Abnormal Motion", venue_map,
    )
    print(f"Severity: {result['severity']}")
    print(f"Action: {result['action']}")
    print(f"Decision latency: {result['latency_s']*1000:.3f} ms (budget: 2000 ms)")

    print("\n=== Scenario: Jose Abad Santos access ALSO flagged -- should route around both ===")
    result2 = generate_guideline(
        "Rizal Avenue main entrance", "rizal_ave_entrance",
        "Critical", "Abnormal Motion", venue_map,
        blocked_node_ids=["jose_abad_santos_entrance"],
    )
    print(f"Severity: {result2['severity']}")
    print(f"Action: {result2['action']}")

    print("\n=== Scenario: same zone, High density but Normal Flow (no evacuation yet) ===")
    result3 = generate_guideline(
        "Rizal Avenue main entrance", "rizal_ave_entrance",
        "High", "Normal Flow", venue_map,
    )
    print(f"Severity: {result3['severity']}")
    print(f"Action: {result3['action']}")