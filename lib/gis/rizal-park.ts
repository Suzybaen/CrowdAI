/**
 * TypeScript port of pipeline/evacuation.py's Rizal Park logic, so the
 * dashboard can draw the SAME node graph and compute the SAME routing
 * decision the Python pipeline does -- not a separate, prettier fiction.
 *
 * Source of truth for the graph itself is pipeline/venues_gis/rizal_park.json
 * (team-provided real access points; edge distances are estimated, not
 * surveyed -- see its _source_note). If that file changes, mirror the
 * change here too.
 */

export type GisNode = {
  id: string;
  name: string;
  isExit: boolean;
  x: number;
  y: number;
};

export type GisEdge = {
  from: string;
  to: string;
  distanceM: number;
};

export const RIZAL_PARK_SOURCE_NOTE =
  "Node layout based on team-provided description of real access points (Rizal Avenue frontage near City Hall, Jose Abad Santos Street, General Lim Street Extension, and the paved corner walkways). Distances between nodes are ESTIMATED (not surveyed) -- replace with measured/GPS distances before relying on this for a real evacuation decision.";

export const RIZAL_PARK_NODES: GisNode[] = [
  { id: "plaza_center", name: "Central fountain / Abante Digos landmark", isExit: false, x: 0, y: 0 },
  { id: "rizal_ave_entrance", name: "Rizal Avenue main entrance (near City Hall)", isExit: true, x: 0, y: -60 },
  { id: "jose_abad_santos_entrance", name: "Jose Abad Santos Street access", isExit: true, x: 60, y: 0 },
  { id: "gen_lim_ext_entrance", name: "General Lim Street Extension access (near Paulino Hospital/STI)", isExit: true, x: -60, y: 0 },
  { id: "corner_walkway_ne", name: "NE corner walkway (step-free)", isExit: true, x: 45, y: -45 },
  { id: "corner_walkway_nw", name: "NW corner walkway (step-free)", isExit: true, x: -45, y: -45 },
  { id: "corner_walkway_se", name: "SE corner walkway (step-free)", isExit: true, x: 45, y: 45 },
  { id: "corner_walkway_sw", name: "SW corner walkway (step-free)", isExit: true, x: -45, y: 45 }
];

export const RIZAL_PARK_EDGES: GisEdge[] = [
  { from: "plaza_center", to: "rizal_ave_entrance", distanceM: 60 },
  { from: "plaza_center", to: "jose_abad_santos_entrance", distanceM: 60 },
  { from: "plaza_center", to: "gen_lim_ext_entrance", distanceM: 60 },
  { from: "plaza_center", to: "corner_walkway_ne", distanceM: 55 },
  { from: "plaza_center", to: "corner_walkway_nw", distanceM: 55 },
  { from: "plaza_center", to: "corner_walkway_se", distanceM: 55 },
  { from: "plaza_center", to: "corner_walkway_sw", distanceM: 55 },
  { from: "rizal_ave_entrance", to: "corner_walkway_ne", distanceM: 40 },
  { from: "rizal_ave_entrance", to: "corner_walkway_nw", distanceM: 40 },
  { from: "jose_abad_santos_entrance", to: "corner_walkway_ne", distanceM: 40 },
  { from: "jose_abad_santos_entrance", to: "corner_walkway_se", distanceM: 40 },
  { from: "gen_lim_ext_entrance", to: "corner_walkway_nw", distanceM: 40 },
  { from: "gen_lim_ext_entrance", to: "corner_walkway_sw", distanceM: 40 }
];

const nodesById = new Map(RIZAL_PARK_NODES.map((n) => [n.id, n]));

function buildAdjacency(): Map<string, Array<{ to: string; weight: number }>> {
  const adj = new Map<string, Array<{ to: string; weight: number }>>();
  for (const node of RIZAL_PARK_NODES) adj.set(node.id, []);
  for (const edge of RIZAL_PARK_EDGES) {
    adj.get(edge.from)!.push({ to: edge.to, weight: edge.distanceM });
    adj.get(edge.to)!.push({ to: edge.from, weight: edge.distanceM });
  }
  return adj;
}

export type ShortestPath = { distanceM: number; path: string[] };

/** Dijkstra from one node to every other node -- same algorithm as evacuation.py's shortest_paths_from(). */
export function shortestPathsFrom(startNodeId: string): Map<string, ShortestPath> {
  const adj = buildAdjacency();
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  for (const id of adj.keys()) {
    dist.set(id, Infinity);
    prev.set(id, null);
  }
  dist.set(startNodeId, 0);

  const visited = new Set<string>();
  // Small graph (<=8 nodes) -- a plain array used as a priority queue is plenty fast.
  const queue: Array<{ d: number; u: string }> = [{ d: 0, u: startNodeId }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.d - b.d);
    const { d, u } = queue.shift()!;
    if (visited.has(u)) continue;
    visited.add(u);
    for (const { to, weight } of adj.get(u) ?? []) {
      const nd = d + weight;
      if (nd < (dist.get(to) ?? Infinity)) {
        dist.set(to, nd);
        prev.set(to, u);
        queue.push({ d: nd, u: to });
      }
    }
  }

  const result = new Map<string, ShortestPath>();
  for (const id of adj.keys()) {
    const d = dist.get(id)!;
    if (d === Infinity) continue;
    const path: string[] = [];
    let cur: string | null = id;
    while (cur !== null) {
      path.push(cur);
      cur = prev.get(cur) ?? null;
    }
    path.reverse();
    result.set(id, { distanceM: d, path });
  }
  return result;
}

export type RoutedExit = { nodeId: string; name: string; distanceM: number; path: string[] };

/** Nearest open exit reachable from fromNodeId, excluding it and any blockedNodeIds -- mirrors find_nearest_open_exit(). */
export function findNearestOpenExit(
  fromNodeId: string,
  blockedNodeIds: string[] = []
): RoutedExit | null {
  const blocked = new Set(blockedNodeIds);
  blocked.add(fromNodeId);
  const paths = shortestPathsFrom(fromNodeId);

  let best: RoutedExit | null = null;
  for (const [nodeId, { distanceM, path }] of paths) {
    const node = nodesById.get(nodeId);
    if (!node?.isExit || blocked.has(nodeId)) continue;
    if (best === null || distanceM < best.distanceM) {
      best = { nodeId, name: node.name, distanceM, path };
    }
  }
  return best;
}

export type RiskTier = "Low" | "Moderate" | "High" | "Critical";
export type MotionTier = "Calibrating" | "Normal Flow" | "Elevated Motion" | "Abnormal Motion";
export type Severity = "NONE" | "MONITOR" | "ALERT" | "EVACUATE";

/** Same (risk, motion) -> (severity, action template) table as evacuation.py's ACTION_RULES. */
const ACTION_RULES: Record<string, [Severity, string]> = {
  "Low|Calibrating": ["NONE", "No action needed."],
  "Low|Normal Flow": ["NONE", "No action needed."],
  "Low|Elevated Motion": ["NONE", "No action needed; density low despite elevated motion."],
  "Low|Abnormal Motion": ["MONITOR", "Increase monitoring of {zone}; unusual motion at low density."],

  "Moderate|Calibrating": ["NONE", "No action needed."],
  "Moderate|Normal Flow": ["NONE", "No action needed; {zone} within normal range."],
  "Moderate|Elevated Motion": ["MONITOR", "Increase monitoring of {zone}; motion pattern elevated."],
  "Moderate|Abnormal Motion": ["ALERT", "Alert on-site security at {zone}; verify cause of abnormal motion."],

  "High|Calibrating": ["MONITOR", "Deploy additional crowd control staff to {zone}."],
  "High|Normal Flow": ["MONITOR", "Deploy additional crowd control staff to {zone}."],
  "High|Elevated Motion": ["ALERT", "Dispatch security to {zone}; prepare contingency routes."],
  "High|Abnormal Motion": ["ALERT", "Dispatch security immediately to {zone}; monitor closely for escalation."],

  "Critical|Calibrating": ["ALERT", "Dispatch security to {zone}; control entry, no new admissions."],
  "Critical|Normal Flow": ["ALERT", "Dispatch security to {zone}; control entry, no new admissions."],
  "Critical|Elevated Motion": ["EVACUATE", "Begin controlled evacuation of {zone}."],
  "Critical|Abnormal Motion": [
    "EVACUATE",
    "URGENT: Evacuate {zone} immediately. Dispatch security and emergency responders."
  ]
};

export type Guideline = {
  severity: Severity;
  action: string;
  routedExit: RoutedExit | null;
  latencyMs: number;
};

/** TS port of evacuation.py's generate_guideline(). */
export function generateGuideline(
  zoneName: string,
  nodeId: string,
  riskTier: RiskTier,
  motionTier: MotionTier,
  blockedNodeIds: string[] = []
): Guideline {
  const t0 = performance.now();
  const [severity, template] = ACTION_RULES[`${riskTier}|${motionTier}`] ?? [
    "ALERT",
    "Unrecognized tier combination for {zone} -- escalate to a human operator."
  ];
  let action = template.replace("{zone}", zoneName);
  let routedExit: RoutedExit | null = null;

  if (severity === "EVACUATE") {
    routedExit = findNearestOpenExit(nodeId, blockedNodeIds);
    action += routedExit
      ? ` Direct evacuees to ${routedExit.name} (${Math.round(routedExit.distanceM)}m).`
      : " WARNING: no open exit route found -- all known exits blocked or unreachable.";
  }

  return { severity, action, routedExit, latencyMs: performance.now() - t0 };
}

export function getNode(id: string): GisNode | undefined {
  return nodesById.get(id);
}
