export type RiskTier = "Safe" | "Moderate" | "High Risk" | "Critical";
export type VenueId = "dawis" | "rizal" | "donmar";
export type AlertStatus = "Active" | "Acknowledged" | "Resolved";
export type CameraStatus = "Online" | "Offline" | "Degraded";
export type Role = "CDRRMO Coordinator" | "PNP Field Officer" | "Venue Manager";
export type MotionState = "Normal Flow" | "Elevated Motion" | "Abnormal Motion (Alert)";

export type Venue = {
  id: VenueId;
  name: string;
  shortName: string;
  area: string;
  density: number;
  crowdCount: number;
  risk: RiskTier;
  trend: "up" | "down" | "steady";
  uptime: string;
  activeCameras: number;
  activeAlerts: number;
  recommendation: string;
  recommendationDetail: string;
};

export type Camera = {
  id: string;
  venueId: VenueId;
  location: string;
  zone: string;
  density: number;
  risk: RiskTier;
  fps: number;
  status: CameraStatus;
  model: "YOLOv8" | "CSRNet";
  motionState: MotionState;
  motionScore: number;
  heartbeat: string;
  x: number;
  y: number;
};

export type Alert = {
  id: string;
  timestamp: string;
  age: string;
  venueId: VenueId;
  camera: string;
  zone: string;
  risk: RiskTier;
  density: number;
  recommendation: string;
  status: AlertStatus;
  assignedOfficer: string;
};

export type RoutePlan = {
  id: string;
  venueId: VenueId;
  name: string;
  origin: string;
  exit: string;
  capacityPerMinute: number;
  status: "Standby" | "Recommended" | "Activated";
  notes: string;
};

export type Report = {
  id: string;
  generatedAt: string;
  venue: string;
  type: "Peak Density Summary" | "Full Incident Log" | "Capacity Compliance";
  range: string;
  incidents: number;
  owner: string;
};

export const riskColorHex: Record<RiskTier, string> = {
  Safe: "#22c55e",
  Moderate: "#eab308",
  "High Risk": "#f97316",
  Critical: "#ef4444"
};

export const riskText: Record<RiskTier, string> = {
  Safe: "< 1.0 persons/m2",
  Moderate: "1.0-2.0 persons/m2",
  "High Risk": "2.0-3.5 persons/m2",
  Critical: "> 3.5 persons/m2"
};

export const motionStateText: Record<MotionState, string> = {
  "Normal Flow": "Within rolling baseline",
  "Elevated Motion": "Above baseline; review advised",
  "Abnormal Motion (Alert)": "Sudden local directional change"
};

export const venues: Venue[] = [
  {
    id: "dawis",
    name: "Dawis Transit Area",
    shortName: "Dawis",
    area: "Barangay Dawis transport terminal perimeter",
    density: 3.86,
    crowdCount: 2420,
    risk: "Critical",
    trend: "up",
    uptime: "99.98%",
    activeCameras: 8,
    activeAlerts: 4,
    recommendation: "Open Auxiliary Exit 2",
    recommendationDetail:
      "Dispatch Gate B security and route outbound pedestrians through Auxiliary Exit 2 until the north queue clears."
  },
  {
    id: "rizal",
    name: "Digos City Rizal Park",
    shortName: "Rizal Park",
    area: "Park promenade, stage frontage, and food-stall lane",
    density: 1.54,
    crowdCount: 860,
    risk: "Moderate",
    trend: "steady",
    uptime: "99.96%",
    activeCameras: 6,
    activeAlerts: 1,
    recommendation: "Keep marshals at promenade split",
    recommendationDetail:
      "Maintain current barriers and watch the stage-front camera for a possible rise during the next program segment."
  },
  {
    id: "donmar",
    name: "Don Mariano Marcos Avenue",
    shortName: "Don Mar",
    area: "Roadside market corridor and pedestrian crossing approaches",
    density: 2.82,
    crowdCount: 1340,
    risk: "High Risk",
    trend: "up",
    uptime: "99.93%",
    activeCameras: 7,
    activeAlerts: 2,
    recommendation: "Dispatch crossing control team",
    recommendationDetail:
      "Move PNP field officers to the eastbound crossing and pause vendor deliveries for ten minutes."
  }
];

export const cameras: Camera[] = [
  {
    id: "DW-CAM-01",
    venueId: "dawis",
    location: "Gate B Queue",
    zone: "North Gate",
    density: 3.91,
    risk: "Critical",
    fps: 28,
    status: "Online",
    model: "CSRNet",
    motionState: "Abnormal Motion (Alert)",
    motionScore: 91,
    heartbeat: "12 sec ago",
    x: 69,
    y: 30
  },
  {
    id: "DW-CAM-02",
    venueId: "dawis",
    location: "Auxiliary Exit 2",
    zone: "West Exit",
    density: 2.74,
    risk: "High Risk",
    fps: 24,
    status: "Online",
    model: "CSRNet",
    motionState: "Elevated Motion",
    motionScore: 63,
    heartbeat: "18 sec ago",
    x: 28,
    y: 55
  },
  {
    id: "DW-CAM-03",
    venueId: "dawis",
    location: "Ticketing Lane",
    zone: "Central Lane",
    density: 1.42,
    risk: "Moderate",
    fps: 30,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 24,
    heartbeat: "9 sec ago",
    x: 50,
    y: 47
  },
  {
    id: "DW-CAM-04",
    venueId: "dawis",
    location: "South Drop-off",
    zone: "Drop-off",
    density: 0.76,
    risk: "Safe",
    fps: 29,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 12,
    heartbeat: "21 sec ago",
    x: 60,
    y: 78
  },
  {
    id: "RZ-CAM-01",
    venueId: "rizal",
    location: "Stage Front",
    zone: "Event Stage",
    density: 2.14,
    risk: "High Risk",
    fps: 25,
    status: "Degraded",
    model: "CSRNet",
    motionState: "Elevated Motion",
    motionScore: 58,
    heartbeat: "46 sec ago",
    x: 49,
    y: 28
  },
  {
    id: "RZ-CAM-02",
    venueId: "rizal",
    location: "Promenade Split",
    zone: "Promenade",
    density: 1.36,
    risk: "Moderate",
    fps: 30,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 21,
    heartbeat: "14 sec ago",
    x: 65,
    y: 48
  },
  {
    id: "RZ-CAM-03",
    venueId: "rizal",
    location: "Food Stall Lane",
    zone: "Vendor Lane",
    density: 0.92,
    risk: "Safe",
    fps: 30,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 16,
    heartbeat: "12 sec ago",
    x: 31,
    y: 63
  },
  {
    id: "RZ-CAM-04",
    venueId: "rizal",
    location: "South Lawn",
    zone: "Open Lawn",
    density: 0.58,
    risk: "Safe",
    fps: 0,
    status: "Offline",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 0,
    heartbeat: "11 min ago",
    x: 54,
    y: 79
  },
  {
    id: "DM-CAM-01",
    venueId: "donmar",
    location: "Eastbound Crossing",
    zone: "Crossing A",
    density: 3.48,
    risk: "High Risk",
    fps: 27,
    status: "Online",
    model: "CSRNet",
    motionState: "Elevated Motion",
    motionScore: 66,
    heartbeat: "10 sec ago",
    x: 72,
    y: 52
  },
  {
    id: "DM-CAM-02",
    venueId: "donmar",
    location: "Market Corridor",
    zone: "Vendor Corridor",
    density: 3.74,
    risk: "Critical",
    fps: 23,
    status: "Online",
    model: "CSRNet",
    motionState: "Abnormal Motion (Alert)",
    motionScore: 88,
    heartbeat: "16 sec ago",
    x: 42,
    y: 37
  },
  {
    id: "DM-CAM-03",
    venueId: "donmar",
    location: "Barangay Hall Approach",
    zone: "Approach Road",
    density: 1.08,
    risk: "Moderate",
    fps: 29,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 30,
    heartbeat: "19 sec ago",
    x: 21,
    y: 54
  },
  {
    id: "DM-CAM-04",
    venueId: "donmar",
    location: "Westbound Shoulder",
    zone: "Shoulder",
    density: 0.67,
    risk: "Safe",
    fps: 30,
    status: "Online",
    model: "YOLOv8",
    motionState: "Normal Flow",
    motionScore: 18,
    heartbeat: "8 sec ago",
    x: 86,
    y: 69
  }
];

export const alerts: Alert[] = [
  {
    id: "AL-2026-0726-091",
    timestamp: "2026-07-26 19:42",
    age: "2 min ago",
    venueId: "dawis",
    camera: "DW-CAM-01",
    zone: "North Gate",
    risk: "Critical",
    density: 3.91,
    recommendation: "Open Auxiliary Exit 2 and dispatch Gate B security.",
    status: "Active",
    assignedOfficer: "CDRRMO Ops Desk"
  },
  {
    id: "AL-2026-0726-088",
    timestamp: "2026-07-26 19:39",
    age: "5 min ago",
    venueId: "donmar",
    camera: "DM-CAM-02",
    zone: "Vendor Corridor",
    risk: "Critical",
    density: 3.74,
    recommendation: "Hold vendor loading and redirect foot traffic to west shoulder.",
    status: "Active",
    assignedOfficer: "PNP Team Alpha"
  },
  {
    id: "AL-2026-0726-084",
    timestamp: "2026-07-26 19:31",
    age: "13 min ago",
    venueId: "donmar",
    camera: "DM-CAM-01",
    zone: "Crossing A",
    risk: "High Risk",
    density: 3.48,
    recommendation: "Deploy crossing control and extend pedestrian signal phase.",
    status: "Acknowledged",
    assignedOfficer: "Officer J. Lamera"
  },
  {
    id: "AL-2026-0726-079",
    timestamp: "2026-07-26 19:22",
    age: "22 min ago",
    venueId: "dawis",
    camera: "DW-CAM-02",
    zone: "West Exit",
    risk: "High Risk",
    density: 2.74,
    recommendation: "Keep Auxiliary Exit 2 unobstructed and separate inbound lane.",
    status: "Acknowledged",
    assignedOfficer: "Security Gate B"
  },
  {
    id: "AL-2026-0726-071",
    timestamp: "2026-07-26 19:07",
    age: "37 min ago",
    venueId: "rizal",
    camera: "RZ-CAM-01",
    zone: "Event Stage",
    risk: "High Risk",
    density: 2.14,
    recommendation: "Open left promenade lane and position two marshals near stage front.",
    status: "Resolved",
    assignedOfficer: "Venue Marshal 3"
  },
  {
    id: "AL-2026-0726-066",
    timestamp: "2026-07-26 18:51",
    age: "53 min ago",
    venueId: "rizal",
    camera: "RZ-CAM-02",
    zone: "Promenade",
    risk: "Moderate",
    density: 1.36,
    recommendation: "Monitor promenade split; no dispatch required.",
    status: "Resolved",
    assignedOfficer: "CDRRMO Ops Desk"
  },
  {
    id: "AL-2026-0726-059",
    timestamp: "2026-07-26 18:35",
    age: "69 min ago",
    venueId: "dawis",
    camera: "DW-CAM-04",
    zone: "Drop-off",
    risk: "Safe",
    density: 0.76,
    recommendation: "Keep drop-off route open; continue passive monitoring.",
    status: "Resolved",
    assignedOfficer: "Transit Supervisor"
  }
];

export const densityTrend = Array.from({ length: 13 }, (_, index) => {
  const minute = index * 5 - 60;
  const values = [0.82, 0.96, 1.18, 1.34, 1.62, 1.88, 2.15, 2.52, 2.83, 3.12, 3.34, 3.62, 3.86];
  return {
    time: `${minute === 0 ? "now" : `${Math.abs(minute)}m`}`,
    density: values[index],
    crowd: Math.round(values[index] * 625)
  };
});

export const forecastSeries: Record<VenueId, Array<{
  minute: number;
  label: string;
  historical: number | null;
  forecast: number | null;
  confidenceLow: number | null;
  confidenceHigh: number | null;
}>> = {
  dawis: [-30, -25, -20, -15, -10, -5, 0, 2, 4, 6, 8, 10].map((minute, index) => {
    const values = [2.45, 2.61, 2.79, 3.05, 3.31, 3.62, 3.86, 3.98, 4.12, 4.2, 4.25, 4.28];
    const projected = minute > 0;
    return {
      minute,
      label: minute < 0 ? `${Math.abs(minute)}m ago` : minute === 0 ? "now" : `+${minute}m`,
      historical: projected ? null : values[index],
      forecast: projected || minute === 0 ? values[index] : null,
      confidenceLow: projected ? values[index] - 0.18 : null,
      confidenceHigh: projected ? values[index] + 0.2 : null
    };
  }),
  rizal: [-30, -25, -20, -15, -10, -5, 0, 2, 4, 6, 8, 10].map((minute, index) => {
    const values = [1.08, 1.13, 1.2, 1.29, 1.34, 1.48, 1.54, 1.62, 1.7, 1.78, 1.88, 1.97];
    const projected = minute > 0;
    return {
      minute,
      label: minute < 0 ? `${Math.abs(minute)}m ago` : minute === 0 ? "now" : `+${minute}m`,
      historical: projected ? null : values[index],
      forecast: projected || minute === 0 ? values[index] : null,
      confidenceLow: projected ? values[index] - 0.12 : null,
      confidenceHigh: projected ? values[index] + 0.14 : null
    };
  }),
  donmar: [-30, -25, -20, -15, -10, -5, 0, 2, 4, 6, 8, 10].map((minute, index) => {
    const values = [1.94, 2.05, 2.18, 2.34, 2.49, 2.66, 2.82, 2.95, 3.08, 3.25, 3.39, 3.56];
    const projected = minute > 0;
    return {
      minute,
      label: minute < 0 ? `${Math.abs(minute)}m ago` : minute === 0 ? "now" : `+${minute}m`,
      historical: projected ? null : values[index],
      forecast: projected || minute === 0 ? values[index] : null,
      confidenceLow: projected ? values[index] - 0.16 : null,
      confidenceHigh: projected ? values[index] + 0.18 : null
    };
  })
};

export const routePlans: RoutePlan[] = [
  {
    id: "RT-DW-B",
    venueId: "dawis",
    name: "Gate B Relief Route",
    origin: "North Gate queue",
    exit: "Auxiliary Exit 2",
    capacityPerMinute: 280,
    status: "Recommended",
    notes: "Best route for current Dawis congestion; keeps inbound queue separated."
  },
  {
    id: "RT-DW-S",
    venueId: "dawis",
    name: "South Drop-off Bypass",
    origin: "Ticketing lane",
    exit: "South Drop-off",
    capacityPerMinute: 180,
    status: "Standby",
    notes: "Use if transport bays remain clear."
  },
  {
    id: "RT-RZ-P",
    venueId: "rizal",
    name: "Promenade Split",
    origin: "Stage front",
    exit: "East park gate",
    capacityPerMinute: 220,
    status: "Standby",
    notes: "Maintains access for ambulatory response near the stage."
  },
  {
    id: "RT-DM-W",
    venueId: "donmar",
    name: "West Shoulder Diversion",
    origin: "Vendor corridor",
    exit: "Westbound shoulder",
    capacityPerMinute: 240,
    status: "Activated",
    notes: "Temporarily separates market queue from roadway crossing."
  }
];

export const reports: Report[] = [
  {
    id: "RPT-0726-PEAK",
    generatedAt: "2026-07-26 18:30",
    venue: "Dawis Transit Area",
    type: "Peak Density Summary",
    range: "Jul 20-Jul 26, 2026",
    incidents: 12,
    owner: "CDRRMO Analytics"
  },
  {
    id: "RPT-0725-LOG",
    generatedAt: "2026-07-25 21:10",
    venue: "Don Mariano Marcos Avenue",
    type: "Full Incident Log",
    range: "Jul 25, 2026",
    incidents: 8,
    owner: "PNP Field Desk"
  },
  {
    id: "RPT-0724-CAP",
    generatedAt: "2026-07-24 08:45",
    venue: "Digos City Rizal Park",
    type: "Capacity Compliance",
    range: "Jul 1-Jul 24, 2026",
    incidents: 5,
    owner: "Venue Management"
  }
];

export const users = [
  { name: "M. Almeda", role: "CDRRMO Coordinator", scope: "All venues", status: "Active" },
  { name: "J. Lamera", role: "PNP Field Officer", scope: "Don Mariano Marcos Avenue", status: "Active" },
  { name: "R. Quirante", role: "Venue Manager", scope: "Rizal Park", status: "Active" },
  { name: "S. Avenido", role: "PNP Field Officer", scope: "Dawis Transit Area", status: "Standby" }
];

export function getVenue(id: VenueId) {
  return venues.find((venue) => venue.id === id) ?? venues[0];
}

export function getVenueName(id: VenueId) {
  return getVenue(id).name;
}

export function getRiskForDensity(density: number): RiskTier {
  if (density < 1) return "Safe";
  if (density < 2) return "Moderate";
  if (density <= 3.5) return "High Risk";
  return "Critical";
}
