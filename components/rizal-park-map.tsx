"use client";

import * as React from "react";
import { AlertTriangle, Flag, MapPin, Siren } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  RIZAL_PARK_EDGES,
  RIZAL_PARK_NODES,
  generateGuideline,
  type MotionTier,
  type RiskTier
} from "@/lib/gis/rizal-park";

// Real node coordinates run roughly -60..60 meters on each axis (see
// pipeline/venues_gis/rizal_park.json). Project to a 10%-90% box so pins
// never sit flush against the frame edge.
const SCALE = 60;
function toPercent(meters: number) {
  return 50 + (meters / SCALE) * 40;
}

const severityColors: Record<string, string> = {
  NONE: "#22c55e",
  MONITOR: "#eab308",
  ALERT: "#f97316",
  EVACUATE: "#ef4444"
};

export function RizalParkMapSurface({
  compact = false,
  fromNodeId,
  blockedNodeIds,
  riskTier,
  motionTier,
  zoneName
}: {
  compact?: boolean;
  fromNodeId: string;
  blockedNodeIds: string[];
  riskTier: RiskTier;
  motionTier: MotionTier;
  zoneName: string;
}) {
  const guideline = React.useMemo(
    () => generateGuideline(zoneName, fromNodeId, riskTier, motionTier, blockedNodeIds),
    [zoneName, fromNodeId, riskTier, motionTier, blockedNodeIds]
  );

  const routedPath = guideline.routedExit?.path ?? null;
  const pathEdgeKeys = React.useMemo(() => {
    if (!routedPath) return new Set<string>();
    const keys = new Set<string>();
    for (let i = 0; i < routedPath.length - 1; i++) {
      keys.add(`${routedPath[i]}|${routedPath[i + 1]}`);
      keys.add(`${routedPath[i + 1]}|${routedPath[i]}`);
    }
    return keys;
  }, [routedPath]);

  const color = severityColors[guideline.severity];

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "relative overflow-hidden rounded-lg border border-border bg-background",
          compact ? "h-56" : "h-[32rem]"
        )}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {RIZAL_PARK_EDGES.map((edge) => {
            const a = RIZAL_PARK_NODES.find((n) => n.id === edge.from)!;
            const b = RIZAL_PARK_NODES.find((n) => n.id === edge.to)!;
            const onRoute = pathEdgeKeys.has(`${edge.from}|${edge.to}`);
            return (
              <line
                key={`${edge.from}-${edge.to}`}
                x1={toPercent(a.x)}
                y1={toPercent(a.y)}
                x2={toPercent(b.x)}
                y2={toPercent(b.y)}
                stroke={onRoute ? color : "hsl(var(--border))"}
                strokeWidth={onRoute ? 1.6 : 0.6}
                strokeDasharray={onRoute ? undefined : "2 2"}
              />
            );
          })}
        </svg>

        {RIZAL_PARK_NODES.map((node) => {
          const isFrom = node.id === fromNodeId;
          const isBlocked = blockedNodeIds.includes(node.id) && node.id !== fromNodeId;
          const isRoutedExit = guideline.routedExit?.nodeId === node.id;
          const pinColor = isFrom ? color : isRoutedExit ? "#22c55e" : isBlocked ? "#ef4444" : "hsl(var(--primary))";

          return (
            <div
              key={node.id}
              className="group absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${toPercent(node.x)}%`, top: `${toPercent(node.y)}%` }}
            >
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border-2 bg-background shadow-lg",
                  (isFrom || isRoutedExit) && "animate-pulse-critical"
                )}
                style={{ borderColor: pinColor }}
                aria-label={node.name}
              >
                {node.isExit ? (
                  <Flag className="h-3.5 w-3.5" style={{ color: pinColor }} />
                ) : (
                  <MapPin className="h-3.5 w-3.5" style={{ color: pinColor }} />
                )}
              </div>
              <div className="pointer-events-none absolute left-1/2 top-9 hidden w-52 -translate-x-1/2 rounded-lg border border-border bg-card p-2.5 text-xs shadow-command group-hover:block">
                <div className="font-semibold">{node.name}</div>
                <div className="mt-1 text-muted-foreground">
                  {node.isExit ? "Exit / access point" : "Interior landmark"}
                  {isFrom ? " — simulated zone" : ""}
                  {isBlocked ? " — also blocked" : ""}
                  {isRoutedExit ? " — routed exit" : ""}
                </div>
              </div>
            </div>
          );
        })}

        <div className="absolute bottom-3 left-3 rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
          Real Rizal Park access points — hover a pin for details
        </div>
        <div className="absolute right-3 top-3">
          <Badge
            variant="outline"
            className="gap-1.5 border-border bg-card/90 px-2 py-1 text-[11px] backdrop-blur"
            style={{ borderColor: color, color }}
          >
            <Siren className="h-3 w-3" />
            {guideline.severity}
          </Badge>
        </div>
      </div>

      <div
        className="flex items-start gap-3 rounded-lg border p-3 text-sm"
        style={{ borderColor: `${color}80`, backgroundColor: `${color}14` }}
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} />
        <div>
          <div className="font-semibold" style={{ color }}>
            {guideline.severity === "NONE" ? "No action needed" : guideline.severity}
          </div>
          <p className="mt-1 leading-6 text-foreground/90">{guideline.action}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Decision latency: {guideline.latencyMs.toFixed(2)}ms (budget: 2,000ms) — computed with the
            same Dijkstra routing and action rules as pipeline/evacuation.py.
          </p>
        </div>
      </div>
    </div>
  );
}
