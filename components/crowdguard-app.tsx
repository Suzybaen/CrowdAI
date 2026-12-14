"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  Cpu,
  Database,
  Download,
  Eye,
  FileText,
  Filter,
  Gauge,
  Grid2X2,
  Grid3X3,
  LayoutDashboard,
  LockKeyhole,
  LogIn,
  MapPinned,
  Maximize2,
  Moon,
  Navigation,
  Plus,
  Radar,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Sun,
  Table2,
  TrendingDown,
  TrendingUp,
  UserRound,
  UsersRound,
  Video,
  Wifi,
  X,
  Zap
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { RizalParkMapSurface } from "@/components/rizal-park-map";
import {
  RIZAL_PARK_NODES,
  type MotionTier as PipelineMotionTier,
  type RiskTier as PipelineRiskTier
} from "@/lib/gis/rizal-park";
import {
  alerts,
  cameras,
  densityTrend,
  forecastSeries,
  getRiskForDensity,
  getVenue,
  getVenueName,
  reports,
  riskColorHex,
  riskText,
  routePlans,
  users,
  venues,
  type Alert,
  type AlertStatus,
  type Camera as CameraRecord,
  type CameraStatus,
  type MotionState,
  type RiskTier,
  type Role,
  type RoutePlan,
  type VenueId
} from "@/lib/mock-data";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Live Camera Feeds", icon: Video },
  { label: "Density & Risk Map", icon: MapPinned },
  { label: "Risk Triage Rules", icon: Radar },
  { label: "Alerts & Notifications", icon: Bell },
  { label: "Incident Reports", icon: FileText },
  { label: "Evacuation Routes", icon: Route },
  { label: "Camera Management", icon: Camera },
  { label: "Settings", icon: Settings }
] as const;

type ScreenId = (typeof navItems)[number]["label"];

const riskOrder: Record<RiskTier, number> = {
  Safe: 0,
  Moderate: 1,
  "High Risk": 2,
  Critical: 3
};

const fieldClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition focus:ring-2 focus:ring-ring";

const riskBadgeClasses: Record<RiskTier, string> = {
  Safe: "border-risk-safe/40 bg-risk-safe/15 text-risk-safe",
  Moderate: "border-risk-moderate/50 bg-risk-moderate/15 text-risk-moderate",
  "High Risk": "border-risk-high/50 bg-risk-high/15 text-risk-high",
  Critical: "border-risk-critical/60 bg-risk-critical/20 text-risk-critical animate-pulse-critical"
};

const riskSoftClasses: Record<RiskTier, string> = {
  Safe: "border-risk-safe/40 bg-risk-safe/10",
  Moderate: "border-risk-moderate/40 bg-risk-moderate/10",
  "High Risk": "border-risk-high/50 bg-risk-high/10",
  Critical: "border-risk-critical/50 bg-risk-critical/10"
};

const objectiveModules = [
  {
    title: "Hybrid Vision Engine",
    detail: "YOLOv8 for lower density scenes; CSRNet heatmaps above 2.0 persons/m2.",
    icon: Cpu
  },
  {
    title: "Spatial Risk Triage",
    detail: "Four-tier density matrix with accumulation-rate monitoring per venue zone.",
    icon: Gauge
  },
  {
    title: "Emergency Guidance",
    detail: "Action directives and GIS route overlays target response within 2.0 seconds.",
    icon: Route
  },
  {
    title: "Motion Anomaly",
    detail: "Optical flow and ByteTrack velocity signals run beside density tiers.",
    icon: Activity
  },
  {
    title: "Privacy Guard",
    detail: "Gaussian blur display and transient 30-second RAM buffer posture.",
    icon: LockKeyhole
  }
];

const zoneLayouts: Record<
  VenueId,
  Array<{ name: string; risk: RiskTier; x: number; y: number; w: number; h: number }>
> = {
  dawis: [
    { name: "North Gate", risk: "Critical", x: 58, y: 14, w: 30, h: 28 },
    { name: "Ticketing Lane", risk: "Moderate", x: 37, y: 39, w: 28, h: 22 },
    { name: "Auxiliary Exit 2", risk: "High Risk", x: 12, y: 45, w: 25, h: 28 },
    { name: "South Drop-off", risk: "Safe", x: 46, y: 70, w: 36, h: 18 }
  ],
  rizal: [
    { name: "Event Stage", risk: "High Risk", x: 34, y: 13, w: 30, h: 22 },
    { name: "Promenade", risk: "Moderate", x: 52, y: 39, w: 33, h: 24 },
    { name: "Vendor Lane", risk: "Safe", x: 13, y: 54, w: 28, h: 26 },
    { name: "South Lawn", risk: "Safe", x: 42, y: 71, w: 34, h: 17 }
  ],
  donmar: [
    { name: "Vendor Corridor", risk: "Critical", x: 30, y: 24, w: 34, h: 25 },
    { name: "Crossing A", risk: "High Risk", x: 61, y: 43, w: 29, h: 22 },
    { name: "Approach Road", risk: "Moderate", x: 10, y: 43, w: 25, h: 24 },
    { name: "Westbound Shoulder", risk: "Safe", x: 71, y: 67, w: 20, h: 17 }
  ]
};

/** Maps the dashboard's display risk tiers to the pipeline's own tier names (see spatial_risk.py). */
function toPipelineRiskTier(tier: RiskTier): PipelineRiskTier {
  if (tier === "Safe") return "Low";
  if (tier === "High Risk") return "High";
  return tier;
}

function formatDensity(value: number) {
  return `${value.toFixed(2)} persons/m2`;
}

function downloadText(filename: string, contents: string, type = "text/plain;charset=utf-8") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([contents], { type }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function getHighestRisk() {
  return venues.reduce<RiskTier>(
    (highest, venue) => (riskOrder[venue.risk] > riskOrder[highest] ? venue.risk : highest),
    "Safe"
  );
}

function RiskBadge({ risk, className }: { risk: RiskTier; className?: string }) {
  return (
    <Badge className={cn("gap-1.5", riskBadgeClasses[risk], className)}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: riskColorHex[risk] }}
      />
      {risk}
    </Badge>
  );
}

function StatusBadge({ status }: { status: AlertStatus | CameraStatus | string }) {
  const classes =
    status === "Active"
      ? "border-risk-critical/50 bg-risk-critical/15 text-risk-critical"
      : status === "Acknowledged" || status === "Degraded"
        ? "border-risk-moderate/50 bg-risk-moderate/15 text-risk-moderate"
        : status === "Resolved" || status === "Online" || status === "Active user"
          ? "border-risk-safe/40 bg-risk-safe/15 text-risk-safe"
          : "border-border bg-muted text-muted-foreground";

  return (
    <Badge variant="outline" className={classes}>
      {status}
    </Badge>
  );
}

function TrendIndicator({ trend }: { trend: "up" | "down" | "steady" }) {
  if (trend === "up") {
    return <TrendingUp className="h-4 w-4 text-risk-critical" aria-label="Trending up" />;
  }
  if (trend === "down") {
    return <TrendingDown className="h-4 w-4 text-risk-safe" aria-label="Trending down" />;
  }
  return <Activity className="h-4 w-4 text-risk-moderate" aria-label="Steady" />;
}

function MotionBadge({ state }: { state: MotionState }) {
  const classes =
    state === "Abnormal Motion (Alert)"
      ? "border-risk-critical/60 bg-risk-critical/15 text-risk-critical"
      : state === "Elevated Motion"
        ? "border-risk-moderate/60 bg-risk-moderate/15 text-risk-moderate"
        : "border-risk-safe/40 bg-risk-safe/15 text-risk-safe";

  return (
    <Badge variant="outline" className={cn("max-w-full gap-1.5 whitespace-normal text-left", classes)}>
      <Activity className="h-3.5 w-3.5 shrink-0" />
      {state}
    </Badge>
  );
}

function SectionTitle({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-normal text-foreground sm:text-2xl">
          {title}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

function SelectBox({
  value,
  onChange,
  children,
  className,
  label
}: {
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      {label ? <span className="text-xs font-medium text-muted-foreground">{label}</span> : null}
      <span className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn(fieldClass, "w-full appearance-none pr-8")}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </span>
    </label>
  );
}

export function CrowdGuardApp() {
  const [entered, setEntered] = React.useState(false);
  const [activeScreen, setActiveScreen] = React.useState<ScreenId>("Dashboard");
  const [selectedVenue, setSelectedVenue] = React.useState<VenueId>("dawis");
  const [role, setRole] = React.useState<Role>("CDRRMO Coordinator");
  const [theme, setTheme] = React.useState<"dark" | "light">("dark");
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const unreadAlerts = alerts.filter((alert) => alert.status === "Active").length;

  return (
    <div className={cn(theme === "dark" && "dark")}>
      {entered ? (
        <CommandCenterShell
          activeScreen={activeScreen}
          setActiveScreen={setActiveScreen}
          selectedVenue={selectedVenue}
          setSelectedVenue={setSelectedVenue}
          role={role}
          theme={theme}
          setTheme={setTheme}
          now={now}
          unreadAlerts={unreadAlerts}
          onLogout={() => setEntered(false)}
        />
      ) : (
        <LoginScreen
          role={role}
          setRole={setRole}
          theme={theme}
          setTheme={setTheme}
          onEnter={() => setEntered(true)}
        />
      )}
    </div>
  );
}

// Visual-preview credential check only: CrowdGuard AI has no live identity backend yet,
// so this gates the demo to a single CDRRMO account rather than performing real authentication.
const CDRRMO_DEMO_USERNAME = "operator@digos-cdrrmo.gov.ph";
const CDRRMO_DEMO_PASSWORD = "cdrrmo-2026";

function LoginScreen({
  setRole,
  theme,
  setTheme,
  onEnter
}: {
  role: Role;
  setRole: (role: Role) => void;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  onEnter: () => void;
}) {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const normalized = username.trim().toLowerCase();
    if (normalized !== CDRRMO_DEMO_USERNAME || password !== CDRRMO_DEMO_PASSWORD) {
      setError("Invalid CDRRMO credentials. This console is restricted to CDRRMO accounts only.");
      return;
    }
    setError(null);
    setRole("CDRRMO Coordinator");
    onEnter();
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="command-grid flex min-h-screen items-center justify-center p-4">
        <div className="absolute right-4 top-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
        <Card className="w-full max-w-md border-border/80 bg-card/95 shadow-command backdrop-blur">
          <CardHeader className="space-y-4 pb-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <div className="text-center">
              <h1 className="text-2xl font-semibold tracking-normal">CrowdGuard AI</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Municipal crowd-density command dashboard
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Username</span>
                <Input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="operator@digos-cdrrmo.gov.ph"
                  autoComplete="username"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Password</span>
                <Input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  placeholder="Visual preview only"
                  autoComplete="current-password"
                />
              </label>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
                <span className="text-xs font-medium text-muted-foreground">Access level</span>
                <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
                  CDRRMO Coordinator
                </Badge>
              </div>
              {error ? (
                <div className="flex items-start gap-2 rounded-lg border border-risk-critical/50 bg-risk-critical/10 p-3 text-xs text-risk-critical">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
              <Button type="submit" className="w-full">
                <LogIn className="h-4 w-4" />
                Sign in to command center
              </Button>
            </form>
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <LockKeyhole className="h-4 w-4 text-primary" />
                CDRRMO-only access, visual preview
              </div>
              <p className="mt-1">
                UM Digos College capstone interface for Digos City CDRRMO decision support. PNP
                Field Officer and Venue Manager roles have been removed from this console; this
                credential check is a client-side demo stand-in, not a real identity backend.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function CommandCenterShell({
  activeScreen,
  setActiveScreen,
  selectedVenue,
  setSelectedVenue,
  role,
  theme,
  setTheme,
  now,
  unreadAlerts,
  onLogout
}: {
  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  selectedVenue: VenueId;
  setSelectedVenue: (venue: VenueId) => void;
  role: Role;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  now: Date | null;
  unreadAlerts: number;
  onLogout: () => void;
}) {
  const selectedVenueRecord = getVenue(selectedVenue);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="command-grid min-h-screen">
        <aside className="fixed inset-y-0 left-0 z-30 flex w-[4.75rem] flex-col border-r border-border bg-card/95 shadow-command backdrop-blur xl:w-72">
          <div className="flex h-16 items-center gap-3 border-b border-border px-3 xl:px-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="hidden min-w-0 xl:block">
              <div className="truncate text-sm font-semibold">CrowdGuard AI</div>
              <div className="truncate text-xs text-muted-foreground">Digos City CDRRMO</div>
            </div>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto p-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeScreen === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  title={item.label}
                  onClick={() => setActiveScreen(item.label)}
                  className={cn(
                    "flex h-11 w-full items-center justify-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition hover:bg-accent hover:text-accent-foreground xl:justify-start",
                    active && "bg-primary/15 text-primary ring-1 ring-primary/40"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden truncate xl:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="border-t border-border p-2 xl:p-4">
            <div className="hidden rounded-lg border border-border bg-muted/30 p-3 xl:block">
              <div className="text-xs font-medium text-muted-foreground">Signed in as</div>
              <div className="mt-1 text-sm font-semibold">{role}</div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Macro venue-wide alerts and operational readiness.
              </p>
            </div>
            <Button variant="ghost" size="icon" className="mt-2 xl:hidden" onClick={onLogout}>
              <LockKeyhole className="h-4 w-4" />
            </Button>
          </div>
        </aside>

        <div className="ml-[4.75rem] flex min-h-screen flex-col xl:ml-72">
          <TopBar
            selectedVenue={selectedVenue}
            setSelectedVenue={setSelectedVenue}
            selectedVenueRecord={selectedVenueRecord}
            role={role}
            theme={theme}
            setTheme={setTheme}
            now={now}
            unreadAlerts={unreadAlerts}
            onLogout={onLogout}
          />
          <main className="flex-1 p-3 sm:p-4 2xl:p-5">
            {activeScreen === "Dashboard" ? (
              <DashboardScreen selectedVenue={selectedVenue} setActiveScreen={setActiveScreen} />
            ) : null}
            {activeScreen === "Live Camera Feeds" ? <CameraFeedsScreen /> : null}
            {activeScreen === "Density & Risk Map" ? (
              <RiskMapScreen selectedVenue={selectedVenue} setSelectedVenue={setSelectedVenue} />
            ) : null}
            {activeScreen === "Risk Triage Rules" ? (
              <ForecastScreen selectedVenue={selectedVenue} setSelectedVenue={setSelectedVenue} />
            ) : null}
            {activeScreen === "Alerts & Notifications" ? <AlertsScreen /> : null}
            {activeScreen === "Incident Reports" ? <IncidentReportsScreen /> : null}
            {activeScreen === "Evacuation Routes" ? (
              <EvacuationRoutesScreen
                selectedVenue={selectedVenue}
                setSelectedVenue={setSelectedVenue}
              />
            ) : null}
            {activeScreen === "Camera Management" ? <CameraManagementScreen /> : null}
            {activeScreen === "Settings" ? <SettingsScreen /> : null}
          </main>
        </div>
      </div>
    </div>
  );
}

function TopBar({
  selectedVenue,
  setSelectedVenue,
  selectedVenueRecord,
  role,
  theme,
  setTheme,
  now,
  unreadAlerts,
  onLogout
}: {
  selectedVenue: VenueId;
  setSelectedVenue: (venue: VenueId) => void;
  selectedVenueRecord: ReturnType<typeof getVenue>;
  role: Role;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  now: Date | null;
  unreadAlerts: number;
  onLogout: () => void;
}) {
  const timeText = now
    ? new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(now)
    : "--:--:--";

  const dateText = now
    ? new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        weekday: "short",
        month: "short",
        day: "2-digit",
        year: "numeric"
      }).format(now)
    : "Syncing clock";

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 px-3 py-3 shadow-sm backdrop-blur sm:px-4">
      <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center">
          <SelectBox
            value={selectedVenue}
            onChange={(value) => setSelectedVenue(value as VenueId)}
            className="min-w-0 md:w-[22rem]"
          >
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </SelectBox>
          <div className="flex flex-wrap items-center gap-2">
            <RiskBadge risk={selectedVenueRecord.risk} />
            <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground">
              <UsersRound className="mr-1.5 h-3.5 w-3.5" />
              {selectedVenueRecord.crowdCount.toLocaleString()} estimated
            </Badge>
            <Badge variant="outline" className="border-risk-safe/40 bg-risk-safe/10 text-risk-safe">
              <Wifi className="mr-1.5 h-3.5 w-3.5" />
              RTSP connected
            </Badge>
            <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground">
              <LockKeyhole className="mr-1.5 h-3.5 w-3.5" />
              RA 10173 privacy
            </Badge>
            <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground">
              <Clock3 className="mr-1.5 h-3.5 w-3.5" />
              &lt;= 2.0s dispatch
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm">
            <Clock3 className="h-4 w-4 text-primary" />
            <span className="font-mono" suppressHydrationWarning>
              {timeText}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">{dateText}</span>
          </div>
          <Badge
            variant="outline"
            className="h-9 gap-1.5 whitespace-nowrap border-primary/40 bg-primary/10 px-3 text-primary"
          >
            <UserRound className="h-3.5 w-3.5" />
            {role}
          </Badge>
          <Button variant="outline" size="icon" aria-label="Notifications" className="relative">
            <Bell className="h-4 w-4" />
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-risk-critical px-1 text-[10px] font-bold text-white">
              {unreadAlerts}
            </span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="sm" onClick={onLogout} className="hidden sm:inline-flex">
            <LockKeyhole className="h-4 w-4" />
            Login
          </Button>
        </div>
      </div>
    </header>
  );
}

function DashboardScreen({
  selectedVenue,
  setActiveScreen
}: {
  selectedVenue: VenueId;
  setActiveScreen: (screen: ScreenId) => void;
}) {
  const selected = getVenue(selectedVenue);
  const totalCrowd = venues.reduce((sum, venue) => sum + venue.crowdCount, 0);
  const activeCameraCount = cameras.filter((camera) => camera.status !== "Offline").length;
  const activeAlertCount = alerts.filter((alert) => alert.status === "Active").length;
  const abnormalMotionCount = cameras.filter(
    (camera) => camera.motionState === "Abnormal Motion (Alert)"
  ).length;
  const currentRisk = getHighestRisk();

  const kpis = [
    {
      label: "Total Estimated Crowd",
      value: totalCrowd.toLocaleString(),
      icon: UsersRound,
      helper: "Across all monitored venues"
    },
    {
      label: "Current Risk Tier",
      value: currentRisk,
      icon: Siren,
      helper: riskText[currentRisk],
      risk: currentRisk
    },
    {
      label: "Active Venue",
      value: selected.shortName,
      icon: MapPinned,
      helper: selected.area
    },
    {
      label: "Processing Target",
      value: "15+ FPS",
      icon: Activity,
      helper: "Alert dispatch within 2.0 seconds"
    },
    {
      label: "Active Cameras",
      value: `${activeCameraCount}/${cameras.length}`,
      icon: Camera,
      helper: "Online or degraded feeds"
    },
    {
      label: "Active Alerts",
      value: String(activeAlertCount),
      icon: Bell,
      helper: "Requires operator attention",
      risk: activeAlertCount > 0 ? "Critical" : "Safe"
    },
    {
      label: "Motion Alerts",
      value: String(abnormalMotionCount),
      icon: Activity,
      helper: "Independent of density tier",
      risk: abnormalMotionCount > 0 ? "Critical" : "Safe"
    }
  ];

  return (
    <section>
      <SectionTitle
        title="Main Dashboard"
        description="Macro risk status for CDRRMO coordinators monitoring Dawis, Rizal Park, and Don Mariano Marcos Avenue."
        action={
          <Button onClick={() => setActiveScreen("Alerts & Notifications")}>
            <Siren className="h-4 w-4" />
            Review active alerts
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              className={cn(kpi.risk && riskSoftClasses[kpi.risk as RiskTier])}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase text-muted-foreground">
                      {kpi.label}
                    </p>
                    <div className="mt-2 flex min-h-8 items-center gap-2">
                      {kpi.risk && kpi.label === "Current Risk Tier" ? (
                        <RiskBadge risk={kpi.risk as RiskTier} className="px-3 py-1 text-base" />
                      ) : (
                        <p className="truncate text-2xl font-semibold">{kpi.value}</p>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{kpi.helper}</p>
                  </div>
                  <div className="rounded-md border border-border bg-background p-2 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {objectiveModules.map((module) => {
          const Icon = module.icon;
          return (
            <Card key={module.title}>
              <CardContent className="p-4">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="text-sm font-semibold">{module.title}</div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{module.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Multi-Venue Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 lg:grid-cols-3">
              {venues.map((venue) => {
                const camera = cameras.find((item) => item.venueId === venue.id) ?? cameras[0];
                return (
                  <div
                    key={venue.id}
                    className={cn(
                      "rounded-lg border bg-background/60 p-3",
                      riskSoftClasses[venue.risk]
                    )}
                  >
                    <CameraFrame camera={camera} compact />
                    <div className="mt-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold">{venue.name}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {formatDensity(venue.density)}
                        </div>
                      </div>
                      <TrendIndicator trend={venue.trend} />
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <RiskBadge risk={venue.risk} />
                      <span className="text-xs text-muted-foreground">
                        {venue.activeAlerts} alert{venue.activeAlerts === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-2">
                      <MotionBadge state={camera.motionState} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className={riskSoftClasses[selected.risk]}>
          <CardHeader>
            <CardTitle>Dispatch Recommendation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-3">
              <div className="rounded-md bg-primary/15 p-2 text-primary">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <div className="text-lg font-semibold">{selected.recommendation}</div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {selected.recommendationDetail}
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button>
                <CheckCircle2 className="h-4 w-4" />
                Acknowledge
              </Button>
              <Button variant="outline" onClick={() => setActiveScreen("Evacuation Routes")}>
                <Route className="h-4 w-4" />
                View route
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <Card>
          <CardHeader>
            <CardTitle>Live Density Trend - Last 60 Minutes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={densityTrend} margin={{ left: 4, right: 20, top: 12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="time" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis
                    domain={[0, 4.5]}
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                    label={{
                      value: "persons/m2",
                      angle: -90,
                      position: "insideLeft",
                      fill: "hsl(var(--muted-foreground))"
                    }}
                  />
                  <ReferenceArea y1={0} y2={1} fill={riskColorHex.Safe} fillOpacity={0.08} />
                  <ReferenceArea
                    y1={1}
                    y2={2}
                    fill={riskColorHex.Moderate}
                    fillOpacity={0.09}
                  />
                  <ReferenceArea
                    y1={2}
                    y2={3.5}
                    fill={riskColorHex["High Risk"]}
                    fillOpacity={0.1}
                  />
                  <ReferenceArea
                    y1={3.5}
                    y2={4.5}
                    fill={riskColorHex.Critical}
                    fillOpacity={0.11}
                  />
                  <ReferenceLine y={3.5} stroke={riskColorHex.Critical} strokeDasharray="4 4" />
                  <Tooltip content={<ChartTooltip suffix=" persons/m2" />} />
                  <Line
                    type="monotone"
                    dataKey="density"
                    stroke="hsl(var(--primary))"
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <RiskLegend compact />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {alerts.slice(0, 7).map((alert) => (
                <div
                  key={alert.id}
                  className={cn("rounded-lg border p-3", riskSoftClasses[alert.risk])}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <RiskBadge risk={alert.risk} />
                        <span className="text-xs text-muted-foreground">{alert.age}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium">{getVenueName(alert.venueId)}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {alert.recommendation}
                      </p>
                    </div>
                    <StatusBadge status={alert.status} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Privacy and safety note: </span>
        Faces and identities are not processed or retained. Motion alerts flag crowd-level movement for
        manual verification and do not change the Tier 1-4 density classification.
      </div>
    </section>
  );
}

function CameraFeedsScreen() {
  const [gridSize, setGridSize] = React.useState<"2x2" | "3x3">("3x3");
  const [venueFilter, setVenueFilter] = React.useState<"all" | VenueId>("all");
  const [riskFilter, setRiskFilter] = React.useState<"all" | RiskTier>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | CameraStatus>("all");

  const filteredCameras = cameras.filter((camera) => {
    const venueMatch = venueFilter === "all" || camera.venueId === venueFilter;
    const riskMatch = riskFilter === "all" || camera.risk === riskFilter;
    const statusMatch = statusFilter === "all" || camera.status === statusFilter;
    return venueMatch && riskMatch && statusMatch;
  });

  return (
    <section>
      <SectionTitle
        title="Live Camera Feeds"
        description="1080p RTSP CCTV tiles with anonymous detection boxes, CSRNet heatmaps, and motion advisory overlays."
        action={
          <div className="flex rounded-md border border-border bg-card p-1">
            <Button
              variant={gridSize === "2x2" ? "default" : "ghost"}
              size="sm"
              onClick={() => setGridSize("2x2")}
              aria-label="Two by two grid"
            >
              <Grid2X2 className="h-4 w-4" />
              2x2
            </Button>
            <Button
              variant={gridSize === "3x3" ? "default" : "ghost"}
              size="sm"
              onClick={() => setGridSize("3x3")}
              aria-label="Three by three grid"
            >
              <Grid3X3 className="h-4 w-4" />
              3x3
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <InfoBlock label="Input" value="1080p RTSP CCTV" icon={Video} />
        <InfoBlock label="Model Switch" value="YOLOv8 < 2.0, CSRNet > 2.0" icon={Cpu} />
        <InfoBlock label="Minimum Rate" value="15 FPS processing" icon={Activity} />
        <InfoBlock label="Privacy" value="Face blur before display" icon={LockKeyhole} />
      </div>

      <Card className="mb-4">
        <CardContent className="grid gap-3 p-4 md:grid-cols-4">
          <SelectBox
            value={venueFilter}
            onChange={(value) => setVenueFilter(value as "all" | VenueId)}
            label="Venue"
          >
            <option value="all">All venues</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </SelectBox>
          <SelectBox
            value={riskFilter}
            onChange={(value) => setRiskFilter(value as "all" | RiskTier)}
            label="Risk tier"
          >
            <option value="all">All tiers</option>
            {(["Safe", "Moderate", "High Risk", "Critical"] as RiskTier[]).map((risk) => (
              <option key={risk} value={risk}>
                {risk}
              </option>
            ))}
          </SelectBox>
          <SelectBox
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as "all" | CameraStatus)}
            label="Camera status"
          >
            <option value="all">All statuses</option>
            {(["Online", "Degraded", "Offline"] as CameraStatus[]).map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </SelectBox>
          <div className="flex items-end">
            <div className="flex h-9 w-full items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground">
              <Filter className="h-4 w-4" />
              {filteredCameras.length} camera tiles visible
            </div>
          </div>
        </CardContent>
      </Card>

      <div
        className={cn(
          "grid gap-4",
          gridSize === "2x2" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1 md:grid-cols-2 2xl:grid-cols-3"
        )}
      >
        {filteredCameras.map((camera) => (
          <CameraTile key={camera.id} camera={camera} />
        ))}
      </div>
    </section>
  );
}

function CameraTile({ camera }: { camera: CameraRecord }) {
  return (
    <Card className={cn(riskSoftClasses[camera.risk], camera.status === "Offline" && "opacity-70")}>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div className="min-w-0">
          <CardTitle className="truncate">{camera.id}</CardTitle>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {getVenueName(camera.venueId)} - {camera.location}
          </p>
        </div>
        <StatusBadge status={camera.status} />
      </CardHeader>
      <CardContent>
        <CameraFrame camera={camera} />
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-md border border-border bg-background p-2">
            <div className="text-[11px] uppercase text-muted-foreground">Density</div>
            <div className="mt-1 text-sm font-semibold">{formatDensity(camera.density)}</div>
          </div>
          <div className="rounded-md border border-border bg-background p-2">
            <div className="text-[11px] uppercase text-muted-foreground">Motion</div>
            <div className="mt-1">
              <MotionBadge state={camera.motionState} />
            </div>
          </div>
          <div className="rounded-md border border-border bg-background p-2">
            <div className="text-[11px] uppercase text-muted-foreground">Risk</div>
            <div className="mt-1">
              <RiskBadge risk={camera.risk} />
            </div>
          </div>
          <div className="rounded-md border border-border bg-background p-2">
            <div className="text-[11px] uppercase text-muted-foreground">FPS</div>
            <div className="mt-1 text-sm font-semibold">{camera.fps}</div>
          </div>
          <Button variant="outline" className="h-full min-h-14">
            <Maximize2 className="h-4 w-4" />
            Full
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function CameraFrame({ camera, compact = false }: { camera: CameraRecord; compact?: boolean }) {
  const heatmap = camera.model === "CSRNet" || riskOrder[camera.risk] >= riskOrder["High Risk"];
  const peopleBoxes = [
    { left: "16%", top: "28%", width: "11%", height: "31%" },
    { left: "34%", top: "38%", width: "9%", height: "28%" },
    { left: "54%", top: "25%", width: "12%", height: "35%" },
    { left: "72%", top: "42%", width: "9%", height: "27%" },
    { left: "45%", top: "55%", width: "10%", height: "26%" }
  ];

  return (
    <div
      className={cn(
        "camera-noise relative overflow-hidden rounded-md border border-border",
        compact ? "h-32" : "h-56"
      )}
    >
      <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded bg-black/50 px-2 py-1 text-[11px] font-medium text-white">
        <CircleDot className="h-3 w-3 text-risk-safe" />
        Privacy mask active
      </div>
      <div className="absolute right-3 top-3 z-10 rounded bg-black/50 px-2 py-1 text-[11px] font-medium text-white">
        {camera.model}
      </div>
      <div className="absolute bottom-3 right-3 z-10 rounded bg-black/50 px-2 py-1 text-[11px] font-medium text-white">
        Motion {camera.motionScore}/100
      </div>

      {heatmap ? (
        <div className="absolute inset-0">
          <div className="absolute left-[18%] top-[20%] h-[52%] w-[42%] rounded-full bg-risk-moderate/40 blur-xl" />
          <div className="absolute left-[40%] top-[28%] h-[48%] w-[45%] rounded-full bg-risk-high/40 blur-xl" />
          <div className="absolute left-[56%] top-[36%] h-[34%] w-[28%] rounded-full bg-risk-critical/50 blur-lg" />
          <div className="absolute inset-x-8 bottom-8 h-1 rounded-full bg-white/20" />
        </div>
      ) : (
        peopleBoxes.slice(0, compact ? 3 : 5).map((box, index) => (
          <div
            key={index}
            className="absolute rounded border-2 border-primary/85 bg-primary/5"
            style={box}
          >
            <div className="absolute -top-2 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-primary/70" />
          </div>
        ))
      )}

      {camera.status === "Offline" ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 text-sm font-semibold text-muted-foreground">
          OFFLINE
        </div>
      ) : null}
    </div>
  );
}

function RiskMapScreen({
  selectedVenue,
  setSelectedVenue
}: {
  selectedVenue: VenueId;
  setSelectedVenue: (venue: VenueId) => void;
}) {
  const selected = getVenue(selectedVenue);

  return (
    <section>
      <SectionTitle
        title="Density & Risk Map"
        description="Top-down schematic map with tier-colored density zones, camera pins, and emergency exit routing overlays."
        action={
          <SelectBox
            value={selectedVenue}
            onChange={(value) => setSelectedVenue(value as VenueId)}
            className="w-full sm:w-80"
          >
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </SelectBox>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_21rem]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{selected.name}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{selected.area}</p>
            </div>
            <RiskBadge risk={selected.risk} className="px-3 py-1 text-sm" />
          </CardHeader>
          <CardContent>
            <MapSurface selectedVenue={selectedVenue} showRoutes />
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Legend</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <RiskLegend />
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-primary" />
                  Camera position pin
                </div>
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-risk-critical" />
                  Critical reroute arrow
                </div>
                <div className="flex items-center gap-2">
                  <Route className="h-4 w-4 text-risk-safe" />
                  Standard exit route
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className={riskSoftClasses[selected.risk]}>
            <CardHeader>
              <CardTitle>Current Directive</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-semibold">{selected.recommendation}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {selected.recommendationDetail}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function MapSurface({
  selectedVenue,
  showRoutes = false,
  activeRouteId,
  compact = false
}: {
  selectedVenue: VenueId;
  showRoutes?: boolean;
  activeRouteId?: string;
  compact?: boolean;
}) {
  const currentVenue = getVenue(selectedVenue);

  // Rizal Park is the only venue with a real GIS node graph so far (see
  // pipeline/venues_gis/rizal_park.json); Dawis and Don Mariano Marcos
  // Avenue still use the illustrative schematic below until the team
  // provides their real access points.
  if (selectedVenue === "rizal" && showRoutes) {
    return (
      <RizalParkMapSurface
        compact={compact}
        fromNodeId="plaza_center"
        blockedNodeIds={[]}
        riskTier={toPipelineRiskTier(currentVenue.risk)}
        motionTier="Normal Flow"
        zoneName="Rizal Park interior"
      />
    );
  }

  const venueCameras = cameras.filter((camera) => camera.venueId === selectedVenue);
  const criticalReroute =
    currentVenue.risk === "Critical"
      ? selectedVenue === "donmar"
        ? "West Shoulder"
        : "Aux Exit 2"
      : null;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-border bg-background",
        compact ? "h-56" : "h-[32rem]"
      )}
    >
      <div className="absolute inset-0 opacity-80">
        <div className="absolute left-[8%] top-[10%] h-[78%] w-[84%] rounded-lg border border-dashed border-border bg-muted/20" />
        <div className="absolute left-[8%] top-[49%] h-[2px] w-[84%] bg-border" />
        <div className="absolute left-[49%] top-[10%] h-[78%] w-[2px] bg-border" />
        <div className="absolute left-[14%] top-[16%] h-[10%] w-[70%] rounded border border-border/80 bg-card/60" />
        <div className="absolute bottom-[11%] left-[20%] h-[7%] w-[60%] rounded border border-border/80 bg-card/60" />
      </div>

      {zoneLayouts[selectedVenue].map((zone) => (
        <div
          key={zone.name}
          className="absolute rounded-lg border"
          style={{
            left: `${zone.x}%`,
            top: `${zone.y}%`,
            width: `${zone.w}%`,
            height: `${zone.h}%`,
            borderColor: riskColorHex[zone.risk],
            backgroundColor: `${riskColorHex[zone.risk]}24`
          }}
        >
          <div
            className="absolute left-2 top-2 rounded px-2 py-1 text-[11px] font-semibold text-white shadow"
            style={{ backgroundColor: `${riskColorHex[zone.risk]}cc` }}
          >
            {zone.name}
          </div>
        </div>
      ))}

      {showRoutes ? (
        <>
          <RouteArrow
            label={criticalReroute ?? "Main Exit"}
            left={selectedVenue === "donmar" ? 38 : 55}
            top={selectedVenue === "donmar" ? 38 : 28}
            width={selectedVenue === "donmar" ? 42 : 34}
            rotate={selectedVenue === "donmar" ? 24 : 145}
            critical={Boolean(criticalReroute)}
            active={!activeRouteId || activeRouteId.includes(selectedVenue === "donmar" ? "DM" : "DW")}
          />
          <RouteArrow
            label="Secondary Exit"
            left={17}
            top={62}
            width={32}
            rotate={-18}
            critical={false}
            active={!activeRouteId}
          />
        </>
      ) : null}

      {venueCameras.map((camera) => (
        <div
          key={camera.id}
          className="group absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${camera.x}%`, top: `${camera.y}%` }}
        >
          <button
            type="button"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border-2 bg-background shadow-lg",
              camera.risk === "Critical" && "animate-pulse-critical"
            )}
            style={{ borderColor: riskColorHex[camera.risk] }}
            aria-label={`${camera.id} ${camera.location}`}
          >
            <Camera className="h-4 w-4 text-primary" />
          </button>
          <div className="pointer-events-none absolute left-1/2 top-10 hidden w-56 -translate-x-1/2 rounded-lg border border-border bg-card p-3 text-xs shadow-command group-hover:block">
            <div className="font-semibold">{camera.id}</div>
            <div className="mt-1 text-muted-foreground">{camera.location}</div>
            <div className="mt-2 flex items-center justify-between">
              <span>{formatDensity(camera.density)}</span>
              <RiskBadge risk={camera.risk} />
            </div>
          </div>
        </div>
      ))}

      <div className="absolute bottom-3 left-3 rounded-md border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground backdrop-blur">
        Hover camera pins for live reading
      </div>
    </div>
  );
}

function RouteArrow({
  label,
  left,
  top,
  width,
  rotate,
  critical,
  active
}: {
  label: string;
  left: number;
  top: number;
  width: number;
  rotate: number;
  critical: boolean;
  active: boolean;
}) {
  return (
    <div
      className={cn("absolute z-[8] origin-left transition", active ? "opacity-100" : "opacity-35")}
      style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, transform: `rotate(${rotate}deg)` }}
    >
      <div
        className={cn(
          "relative h-1.5 rounded-full",
          critical ? "bg-risk-critical shadow-[0_0_18px_rgba(239,68,68,0.8)]" : "bg-risk-safe"
        )}
      >
        <div
          className={cn(
            "absolute -right-1 -top-1.5 h-0 w-0 border-y-[8px] border-l-[12px] border-y-transparent",
            critical ? "border-l-risk-critical" : "border-l-risk-safe"
          )}
        />
      </div>
      <span
        className={cn(
          "absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded px-2 py-1 text-[11px] font-semibold text-white",
          critical ? "bg-risk-critical" : "bg-risk-safe"
        )}
      >
        {label}
      </span>
    </div>
  );
}

function ForecastScreen({
  selectedVenue,
  setSelectedVenue
}: {
  selectedVenue: VenueId;
  setSelectedVenue: (venue: VenueId) => void;
}) {
  const series = forecastSeries[selectedVenue];
  const selected = getVenue(selectedVenue);
  const lastForecast = series[series.length - 1].forecast ?? selected.density;
  const projectedRisk = getRiskForDensity(lastForecast);
  const currentRisk = selected.risk;
  const flowRate = selectedVenue === "dawis" ? 42 : selectedVenue === "donmar" ? 31 : 14;
  const reachesAt =
    series.find((point) => point.forecast !== null && getRiskForDensity(point.forecast) === projectedRisk)
      ?.minute ?? 0;

  return (
    <section>
      <SectionTitle
        title="Risk Triage Rules"
        description="Quantitative density thresholds, accumulation-rate projection, and decision-support actions for each monitored venue."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {venues.map((venue) => (
          <Button
            key={venue.id}
            variant={selectedVenue === venue.id ? "default" : "outline"}
            onClick={() => setSelectedVenue(venue.id)}
          >
            {venue.shortName}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{selected.name}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Solid line is observed density; dashed line shows near-term accumulation risk.
              </p>
            </div>
            <RiskBadge risk={projectedRisk} />
          </CardHeader>
          <CardContent>
            <div className="h-[28rem]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 4, right: 20, top: 12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis
                    domain={[0, 4.6]}
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                    label={{
                      value: "persons/m2",
                      angle: -90,
                      position: "insideLeft",
                      fill: "hsl(var(--muted-foreground))"
                    }}
                  />
                  <ReferenceArea y1={0} y2={1} fill={riskColorHex.Safe} fillOpacity={0.07} />
                  <ReferenceArea y1={1} y2={2} fill={riskColorHex.Moderate} fillOpacity={0.08} />
                  <ReferenceArea
                    y1={2}
                    y2={3.5}
                    fill={riskColorHex["High Risk"]}
                    fillOpacity={0.08}
                  />
                  <ReferenceArea
                    y1={3.5}
                    y2={4.6}
                    fill={riskColorHex.Critical}
                    fillOpacity={0.09}
                  />
                  <ReferenceLine x="now" stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                  <Tooltip content={<ChartTooltip suffix=" persons/m2" />} />
                  <Area
                    type="monotone"
                    dataKey="confidenceHigh"
                    stroke="none"
                    fill={riskColorHex[projectedRisk]}
                    fillOpacity={0.16}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="historical"
                    stroke="hsl(var(--primary))"
                    strokeWidth={3}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="forecast"
                    stroke={riskColorHex[projectedRisk]}
                    strokeWidth={3}
                    strokeDasharray="7 5"
                    dot={false}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className={riskSoftClasses[projectedRisk]}>
            <CardHeader>
              <CardTitle>Escalation Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">
                Rule output: <span style={{ color: riskColorHex[projectedRisk] }}>{projectedRisk}</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Current tier is {currentRisk}; projected endpoint is {formatDensity(lastForecast)} if
                the current accumulation rate continues for {Math.max(reachesAt, 0)} minutes.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Accumulation Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-3xl font-semibold">{flowRate}</div>
                  <div className="text-sm text-muted-foreground">persons/minute</div>
                </div>
                <TrendingUp className="h-6 w-6 text-risk-high" />
              </div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-risk-safe via-risk-moderate to-risk-critical"
                  style={{ width: `${Math.min(100, flowRate * 1.8)}%` }}
                />
              </div>
              <div className="mt-3 flex justify-between text-xs text-muted-foreground">
                <span>stable</span>
                <span>surging</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Decision Rule Output</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <Siren className="h-4 w-4 text-risk-critical" />
                {selected.recommendation}
              </div>
              <div className="flex items-center gap-2">
                <UsersRound className="h-4 w-4 text-primary" />
                Notify venue marshals and PNP field lead
              </div>
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-primary" />
                Target dispatch latency: &lt;= 2.0 seconds
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function AlertsScreen() {
  const [venueFilter, setVenueFilter] = React.useState<"all" | VenueId>("all");
  const [tierFilter, setTierFilter] = React.useState<"all" | RiskTier>("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | AlertStatus>("all");
  const [selectedAlert, setSelectedAlert] = React.useState<Alert | null>(alerts[0]);
  const [alertList, setAlertList] = React.useState(alerts);

  const acknowledge = (id: string) => {
    setAlertList((current) => current.map((alert) =>
      alert.id === id && alert.status === "Active" ? { ...alert, status: "Acknowledged" } : alert
    ));
    setSelectedAlert((current) => current?.id === id ? { ...current, status: "Acknowledged" } : current);
  };

  const filteredAlerts = alertList.filter((alert) => {
    const venueMatch = venueFilter === "all" || alert.venueId === venueFilter;
    const tierMatch = tierFilter === "all" || alert.risk === tierFilter;
    const statusMatch = statusFilter === "all" || alert.status === statusFilter;
    return venueMatch && tierMatch && statusMatch;
  });

  return (
    <section>
      <SectionTitle
        title="Alerts & Notifications"
        description="Full alert history with status tracking, assigned officer, and AI-generated response recommendation."
      />

      <Card className="mb-4">
        <CardContent className="grid gap-3 p-4 lg:grid-cols-5">
          <SelectBox
            value={venueFilter}
            onChange={(value) => setVenueFilter(value as "all" | VenueId)}
            label="Venue"
          >
            <option value="all">All venues</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </SelectBox>
          <SelectBox
            value={tierFilter}
            onChange={(value) => setTierFilter(value as "all" | RiskTier)}
            label="Risk tier"
          >
            <option value="all">All tiers</option>
            {(["Safe", "Moderate", "High Risk", "Critical"] as RiskTier[]).map((risk) => (
              <option key={risk} value={risk}>
                {risk}
              </option>
            ))}
          </SelectBox>
          <label className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Date from</span>
            <Input type="date" defaultValue="2026-07-26" />
          </label>
          <label className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Date to</span>
            <Input type="date" defaultValue="2026-07-26" />
          </label>
          <SelectBox
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as "all" | AlertStatus)}
            label="Status"
          >
            <option value="all">All statuses</option>
            {(["Active", "Acknowledged", "Resolved"] as AlertStatus[]).map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </SelectBox>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Venue</TableHead>
                <TableHead>Camera / Zone</TableHead>
                <TableHead>Risk Tier</TableHead>
                <TableHead>Density</TableHead>
                <TableHead>Recommendation</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assigned Officer</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAlerts.map((alert) => (
                <TableRow
                  key={alert.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedAlert(alert)}
                >
                  <TableCell className="whitespace-nowrap font-mono text-xs">{alert.timestamp}</TableCell>
                  <TableCell className="min-w-48">{getVenueName(alert.venueId)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{alert.camera}</div>
                    <div className="text-xs text-muted-foreground">{alert.zone}</div>
                  </TableCell>
                  <TableCell>
                    <RiskBadge risk={alert.risk} />
                  </TableCell>
                  <TableCell className="font-mono">{alert.density.toFixed(2)}</TableCell>
                  <TableCell className="min-w-72 text-sm text-muted-foreground">
                    {alert.recommendation}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={alert.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{alert.assignedOfficer}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AlertDrawer alert={selectedAlert} onClose={() => setSelectedAlert(null)} onAcknowledge={acknowledge} />
    </section>
  );
}

function AlertDrawer({ alert, onClose, onAcknowledge }: { alert: Alert | null; onClose: () => void; onAcknowledge: (id: string) => void }) {
  if (!alert) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
      <aside className="h-full w-full max-w-xl overflow-y-auto border-l border-border bg-card p-4 shadow-command">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge risk={alert.risk} />
              <StatusBadge status={alert.status} />
            </div>
            <h2 className="mt-3 text-xl font-semibold">{alert.id}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {getVenueName(alert.venueId)} - {alert.zone}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close alert drawer">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <InfoBlock label="Timestamp" value={alert.timestamp} icon={Clock3} />
          <InfoBlock label="Density" value={formatDensity(alert.density)} icon={Gauge} />
          <InfoBlock label="Camera" value={alert.camera} icon={Camera} />
          <InfoBlock label="Officer" value={alert.assignedOfficer} icon={UserRound} />
        </div>

        <div className="mt-5 rounded-lg border border-border bg-background p-4">
          <div className="text-sm font-semibold">AI Recommendation</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{alert.recommendation}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" disabled={alert.status !== "Active"} onClick={() => onAcknowledge(alert.id)}>
              <CheckCircle2 className="h-4 w-4" />
              Acknowledge
            </Button>
            <Button variant="outline" size="sm">
              <Route className="h-4 w-4" />
              Open route view
            </Button>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 text-sm font-semibold">Mini Map Snapshot</div>
          <MapSurface selectedVenue={alert.venueId} showRoutes compact />
        </div>
      </aside>
    </div>
  );
}

function IncidentReportsScreen() {
  const exportReport = (format: "pdf" | "csv") => {
    const header = "CrowdGuard AI Incident Report\nGenerated from the non-PII demonstration dataset\n\n";
    const csv = ["Report ID,Venue,Type,Range,Incidents,Owner", ...reports.map((report) => [report.id, report.venue, report.type, report.range, report.incidents, report.owner].map((value) => `\"${value}\"`).join(","))].join("\n");
    downloadText(`crowdguard-incident-report.${format === "csv" ? "csv" : "txt"}`, format === "csv" ? csv : header + reports.map((report) => `${report.id} | ${report.venue} | ${report.type} | ${report.incidents} incidents`).join("\n"), format === "csv" ? "text/csv;charset=utf-8" : undefined);
  };
  return (
    <section>
      <SectionTitle
        title="Incident Reports"
        description="Generate compliance-ready summaries for peak density, incident history, and venue capacity review."
      />

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard
          label="Total incidents this month"
          value="42"
          icon={AlertTriangle}
          helper="Across monitored venues"
        />
        <StatCard
          label="Average peak density"
          value="3.18"
          icon={Gauge}
          helper="persons/m2 during event windows"
        />
        <StatCard
          label="Most triggered venue"
          value="Dawis"
          icon={MapPinned}
          helper="18 alerts in current month"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[24rem_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Generate Report</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Start date</span>
                <Input type="date" defaultValue="2026-07-01" />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">End date</span>
                <Input type="date" defaultValue="2026-07-26" />
              </label>
            </div>
            <SelectBox value="all" onChange={() => undefined} label="Venue">
              <option value="all">All venues</option>
              {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </SelectBox>
            <SelectBox value="Peak Density Summary" onChange={() => undefined} label="Report type">
              <option>Peak Density Summary</option>
              <option>Full Incident Log</option>
              <option>Capacity Compliance</option>
            </SelectBox>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button onClick={() => exportReport("pdf")}>
                <Download className="h-4 w-4" />
                Export PDF
              </Button>
              <Button variant="outline" onClick={() => exportReport("csv")}>
                <Database className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Past Generated Reports</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Report ID</TableHead>
                  <TableHead>Generated</TableHead>
                  <TableHead>Venue</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Range</TableHead>
                  <TableHead>Incidents</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Download</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-mono text-xs">{report.id}</TableCell>
                    <TableCell className="whitespace-nowrap">{report.generatedAt}</TableCell>
                    <TableCell>{report.venue}</TableCell>
                    <TableCell>{report.type}</TableCell>
                    <TableCell>{report.range}</TableCell>
                    <TableCell>{report.incidents}</TableCell>
                    <TableCell>{report.owner}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" aria-label={`Download ${report.id}`} onClick={() => downloadText(`${report.id}.txt`, JSON.stringify(report, null, 2))}>
                        <Download className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function EvacuationRoutesScreen({
  selectedVenue,
  setSelectedVenue
}: {
  selectedVenue: VenueId;
  setSelectedVenue: (venue: VenueId) => void;
}) {
  const venueRoutes = routePlans.filter((routePlan) => routePlan.venueId === selectedVenue);
  const [activeRouteId, setActiveRouteId] = React.useState<string>(venueRoutes[0]?.id ?? "");

  React.useEffect(() => {
    const nextRoutes = routePlans.filter((routePlan) => routePlan.venueId === selectedVenue);
    setActiveRouteId(nextRoutes[0]?.id ?? "");
  }, [selectedVenue]);

  const activeRoute = routePlans.find((routePlan) => routePlan.id === activeRouteId);

  const venueSelector = (
    <SelectBox
      value={selectedVenue}
      onChange={(value) => setSelectedVenue(value as VenueId)}
      className="w-full sm:w-80"
    >
      {venues.map((venue) => (
        <option key={venue.id} value={venue.id}>
          {venue.name}
        </option>
      ))}
    </SelectBox>
  );

  if (selectedVenue === "rizal") {
    return (
      <section>
        <SectionTitle
          title="Evacuation Routes"
          description="Live routing over Rizal Park's real access points -- the same Dijkstra routing and action-rule table as pipeline/evacuation.py, run in the browser."
          action={venueSelector}
        />
        <RizalEvacuationPanel />
      </section>
    );
  }

  return (
    <section>
      <SectionTitle
        title="Evacuation Routes"
        description="Management view for predefined exit plans, route capacity, and activation previews for field coordination. This venue doesn't have a real GIS map yet -- see Known limitations in the training-summary doc."
        action={venueSelector}
      />

      <div className="grid gap-4 xl:grid-cols-[25rem_1fr]">
        <div className="space-y-3">
          {venueRoutes.map((routePlan) => (
            <button
              key={routePlan.id}
              type="button"
              onClick={() => setActiveRouteId(routePlan.id)}
              className={cn(
                "w-full rounded-lg border bg-card p-4 text-left transition hover:bg-accent/60",
                activeRouteId === routePlan.id && "border-primary bg-primary/10"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{routePlan.name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {routePlan.origin} to {routePlan.exit}
                  </div>
                </div>
                <StatusBadge status={routePlan.status} />
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm">
                <UsersRound className="h-4 w-4 text-primary" />
                {routePlan.capacityPerMinute} persons/min capacity
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{routePlan.notes}</p>
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Route Activation Preview</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  {activeRoute ? `${activeRoute.name} selected` : "No route selected"}
                </p>
              </div>
              <Button variant="outline">
                <Eye className="h-4 w-4" />
                Simulate
              </Button>
            </CardHeader>
            <CardContent>
              <MapSurface selectedVenue={selectedVenue} showRoutes activeRouteId={activeRouteId} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Route Editor</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-4">
              <label className="grid gap-1.5 md:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">Route name</span>
                <Input value={activeRoute?.name ?? ""} readOnly />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Exit</span>
                <Input value={activeRoute?.exit ?? ""} readOnly />
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Capacity/min</span>
                <Input value={activeRoute?.capacityPerMinute ?? ""} readOnly />
              </label>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

const RIZAL_RISK_TIERS: PipelineRiskTier[] = ["Low", "Moderate", "High", "Critical"];
const RIZAL_MOTION_TIERS: PipelineMotionTier[] = [
  "Calibrating",
  "Normal Flow",
  "Elevated Motion",
  "Abnormal Motion"
];

function RizalEvacuationPanel() {
  const [fromNodeId, setFromNodeId] = React.useState(RIZAL_PARK_NODES[0].id);
  const [riskTier, setRiskTier] = React.useState<PipelineRiskTier>("Critical");
  const [motionTier, setMotionTier] = React.useState<PipelineMotionTier>("Abnormal Motion");
  const [blockedNodeIds, setBlockedNodeIds] = React.useState<string[]>([]);

  const fromNode = RIZAL_PARK_NODES.find((node) => node.id === fromNodeId)!;
  const otherExits = RIZAL_PARK_NODES.filter((node) => node.isExit && node.id !== fromNodeId);

  function toggleBlocked(nodeId: string) {
    setBlockedNodeIds((current) =>
      current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId]
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[22rem_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Simulate a scenario</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Pick what a camera/zone is currently reporting; the map and guideline recompute live.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <SelectBox value={fromNodeId} onChange={setFromNodeId} label="Zone (GIS node)">
            {RIZAL_PARK_NODES.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </SelectBox>
          <SelectBox
            value={riskTier}
            onChange={(value) => setRiskTier(value as PipelineRiskTier)}
            label="Risk tier (spatial_risk.py)"
          >
            {RIZAL_RISK_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {tier}
              </option>
            ))}
          </SelectBox>
          <SelectBox
            value={motionTier}
            onChange={(value) => setMotionTier(value as PipelineMotionTier)}
            label="Motion tier (motion_anomaly.py)"
          >
            {RIZAL_MOTION_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {tier}
              </option>
            ))}
          </SelectBox>
          <div className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Also blocked (simulate a second danger spot)
            </span>
            <div className="grid gap-1.5">
              {otherExits.map((node) => (
                <label key={node.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={blockedNodeIds.includes(node.id)}
                    onChange={() => toggleBlocked(node.id)}
                    className="h-4 w-4 rounded border-input"
                  />
                  {node.name}
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Route Activation Preview</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">{fromNode.name} selected</p>
        </CardHeader>
        <CardContent>
          <RizalParkMapSurface
            fromNodeId={fromNodeId}
            blockedNodeIds={blockedNodeIds}
            riskTier={riskTier}
            motionTier={motionTier}
            zoneName={fromNode.name}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function CameraManagementScreen() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [cameraList, setCameraList] = React.useState(cameras);

  return (
    <section>
      <SectionTitle
        title="Camera Management"
        description="Operational registry for CCTV analytics health, model assignment, and camera location labels."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Camera
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Venue</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assigned Model</TableHead>
                <TableHead>Density</TableHead>
                <TableHead>Motion advisory</TableHead>
                <TableHead>Last Heartbeat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cameraList.map((camera) => (
                <TableRow key={camera.id}>
                  <TableCell className="font-mono text-xs">{camera.id}</TableCell>
                  <TableCell>{getVenueName(camera.venueId)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{camera.location}</div>
                    <div className="text-xs text-muted-foreground">{camera.zone}</div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={camera.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-primary" />
                      {camera.model}
                    </div>
                    <div className="text-xs text-muted-foreground">auto-switches by density</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {camera.density.toFixed(2)}
                      <RiskBadge risk={camera.risk} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <MotionBadge state={camera.motionState} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{camera.heartbeat}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {modalOpen ? <AddCameraModal onClose={() => setModalOpen(false)} onAdd={(camera) => setCameraList((current) => [...current, camera])} /> : null}
    </section>
  );
}

function AddCameraModal({ onClose, onAdd }: { onClose: () => void; onAdd: (camera: CameraRecord) => void }) {
  const [id, setId] = React.useState("DW-CAM-05");
  const [venueId, setVenueId] = React.useState<VenueId>("dawis");
  const [location, setLocation] = React.useState("");
  const [status, setStatus] = React.useState<CameraStatus>("Online");
  const [model, setModel] = React.useState<CameraRecord["model"]>("YOLOv8");
  const submit = () => {
    if (!id.trim() || !location.trim()) return;
    onAdd({ id: id.trim().toUpperCase(), venueId, location: location.trim(), zone: "New monitoring zone", density: 0, risk: "Safe", fps: status === "Online" ? 30 : 0, status, model, motionState: "Normal Flow", motionScore: 0, heartbeat: "Just registered", x: 50, y: 50 });
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-xl shadow-command">
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle>Add Camera</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Register a CCTV source for the command-center demo.</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close add camera modal">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Camera ID</span>
              <Input value={id} onChange={(event) => setId(event.target.value)} placeholder="DW-CAM-05" />
            </label>
            <SelectBox value={venueId} onChange={(value) => setVenueId(value as VenueId)} label="Venue">
              {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </SelectBox>
          </div>
          <label className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Location label</span>
            <Input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Gate C queue entrance" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectBox value={status} onChange={(value) => setStatus(value as CameraStatus)} label="Initial status">
              <option>Online</option>
              <option>Degraded</option>
              <option>Offline</option>
            </SelectBox>
            <SelectBox value={model} onChange={(value) => setModel(value as CameraRecord["model"])} label="Assigned model">
              <option>YOLOv8</option>
              <option>CSRNet</option>
            </SelectBox>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={!id.trim() || !location.trim()}>
              <Plus className="h-4 w-4" />
              Add Camera
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsScreen() {
  const [thresholds, setThresholds] = React.useState({
    safeMax: 1,
    moderateMax: 2,
    highMax: 3.5,
    criticalMin: 3.5
  });
  const [saved, setSaved] = React.useState(false);
  const [preferences, setPreferences] = React.useState([true, true, true, false]);

  const updateThreshold = (key: keyof typeof thresholds, value: number) => {
    setThresholds((current) => ({ ...current, [key]: value }));
  };

  return (
    <section>
      <SectionTitle
        title="Settings"
        description="Configuration panels for risk thresholds, user roles, data privacy posture, and notification preferences."
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Risk Threshold Configuration</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <ThresholdControl
                label="Safe upper boundary"
                value={thresholds.safeMax}
                min={0.2}
                max={1.5}
                color="Safe"
                onChange={(value) => updateThreshold("safeMax", value)}
              />
              <ThresholdControl
                label="Moderate upper boundary"
                value={thresholds.moderateMax}
                min={1.1}
                max={2.8}
                color="Moderate"
                onChange={(value) => updateThreshold("moderateMax", value)}
              />
              <ThresholdControl
                label="High Risk upper boundary"
                value={thresholds.highMax}
                min={2.1}
                max={4.2}
                color="High Risk"
                onChange={(value) => updateThreshold("highMax", value)}
              />
              <ThresholdControl
                label="Critical lower boundary"
                value={thresholds.criticalMin}
                min={2.8}
                max={4.5}
                color="Critical"
                onChange={(value) => updateThreshold("criticalMin", value)}
              />
            </CardContent>
            <CardContent className="pt-0">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Thresholds apply to new analytics events in this browser session.</span>
                <Button size="sm" onClick={() => setSaved(true)}>{saved ? "Saved" : "Save thresholds"}</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>User & Role Management</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.name}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>{user.role}</TableCell>
                      <TableCell>{user.scope}</TableCell>
                      <TableCell>
                        <StatusBadge status={user.status === "Active" ? "Active user" : user.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Data Privacy Notice</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm leading-6">
                CrowdGuard AI is configured for RA 10173-aligned non-PII logging. The UI records
                anonymous density estimates, zone-level counts, camera health, and alert actions
                only. It does not show facial recognition, identity tracking, or demographic
                profiling controls.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "Siren on Critical", checked: true, risk: "Critical" as RiskTier },
                { label: "Push alert to PNP field officers", checked: true, risk: "High Risk" as RiskTier },
                { label: "Dashboard-only on Moderate", checked: true, risk: "Moderate" as RiskTier },
                { label: "Daily compliance digest", checked: false, risk: "Safe" as RiskTier }
              ].map((item, index) => (
                <label
                  key={item.label}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: riskColorHex[item.risk] }}
                    />
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={preferences[index]}
                    onChange={(event) => setPreferences((current) => current.map((value, preferenceIndex) => preferenceIndex === index ? event.target.checked : value))}
                    className="h-4 w-4 accent-[hsl(var(--primary))]"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function ThresholdControl({
  label,
  value,
  min,
  max,
  color,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  color: RiskTier;
  onChange: (value: number) => void;
}) {
  return (
    <div className={cn("rounded-lg border p-4", riskSoftClasses[color])}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">{label}</div>
          <div className="mt-1 text-xs text-muted-foreground">persons/m2</div>
        </div>
        <RiskBadge risk={color} />
      </div>
      <div className="mt-4 grid grid-cols-[1fr_5rem] gap-3">
        <input
          type="range"
          min={min}
          max={max}
          step={0.1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="accent-[hsl(var(--primary))]"
        />
        <Input
          type="number"
          step={0.1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </div>
    </div>
  );
}

function InfoBlock({
  label,
  value,
  icon: Icon
}: {
  label: string;
  value: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <div className="flex items-center gap-2 text-xs uppercase text-muted-foreground">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div className="mt-2 font-semibold">{value}</div>
    </div>
  );
}

function StatCard({
  label,
  value,
  helper,
  icon: Icon
}: {
  label: string;
  value: string;
  helper: string;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{helper}</p>
          </div>
          <div className="rounded-md border border-border bg-background p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RiskLegend({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("grid gap-2", compact ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1")}>
      {(["Safe", "Moderate", "High Risk", "Critical"] as RiskTier[]).map((risk) => (
        <div key={risk} className="flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-3 w-3 rounded-sm",
                risk === "Critical" && "animate-pulse-critical"
              )}
              style={{ backgroundColor: riskColorHex[risk] }}
            />
            <span className="font-medium">{risk}</span>
          </div>
          <span className="text-xs text-muted-foreground">{riskText[risk]}</span>
        </div>
      ))}
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
  suffix = ""
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number | null; color?: string }>;
  label?: string;
  suffix?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-command">
      <div className="mb-2 font-semibold">{label}</div>
      <div className="space-y-1">
        {payload
          .filter((item) => item.value !== null && item.value !== undefined)
          .map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-6">
              <span className="capitalize text-muted-foreground">{item.name}</span>
              <span className="font-mono font-semibold">
                {Number(item.value).toFixed(2)}
                {suffix}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
