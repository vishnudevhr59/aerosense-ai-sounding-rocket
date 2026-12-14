import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Columns2,
  Flame,
  Gauge,
  Grid2x2,
  LayoutDashboard,
  OctagonAlert,
  Pause,
  RotateCcw,
  ShieldCheck,
  Timer,
  Zap,
} from 'lucide-react';
import {
  LaunchPadState,
  LiveTelemetryFrame,
  MetCalloutEvent,
  MonteCarloDispersionResult,
  SimulationParams,
  TmrChannelId,
  TmrFaultMode,
  ValveStates,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
  WorkbenchRangeId,
  WorkbenchVehicleId,
  formatMetClock,
} from '../engine/flightPhysicsEngine';
import { TrajectoryCanvasView } from './TrajectoryCanvasView';
import { LiveOscilloscopePanel } from './LiveOscilloscopePanel';
import { IndianRangesGoogleMap } from './IndianRangesGoogleMap';
import { StabilityPropulsionLab } from './StabilityPropulsionLab';

export type ConsoleLayoutId = 'director' | 'split-map' | 'propulsion' | 'command-wall';

export const CONSOLE_LAYOUTS: Array<{
  id: ConsoleLayoutId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'director',
    label: 'Flight Director',
    shortLabel: 'Director',
    description: 'Full command stack with MET sequencer, trajectory, annunciator & oscilloscope',
  },
  {
    id: 'split-map',
    label: 'Split Dual-Screen',
    shortLabel: 'Split Map',
    description: 'Side-by-side 2.5D Ascent Canvas & Google Maps Range Ground-Track',
  },
  {
    id: 'propulsion',
    label: 'Propulsion & Stability',
    shortLabel: 'Propulsion',
    description: 'Oscilloscope + OpenRocket CG/CP & LPSC P&ID TMR Voter side-by-side',
  },
  {
    id: 'command-wall',
    label: '4-Quadrant Wall',
    shortLabel: '4-Quad Wall',
    description: 'High-density 2×2 operations wall for simultaneous range & vehicle monitoring',
  },
];

interface LiveFlightConsoleProps {
  params: SimulationParams;
  padState: LaunchPadState;
  timeWarp: number;
  layoutMode: ConsoleLayoutId;
  currentFrame: LiveTelemetryFrame;
  history: LiveTelemetryFrame[];
  trail: Array<{ downrangeKm: number; altitudeKm: number; regime: string }>;
  nominalPath: Array<{ downrangeKm: number; altitudeKm: number; timeSec: number }>;
  callouts: MetCalloutEvent[];
  dispersion: MonteCarloDispersionResult;
  onSelectLayout: (layout: ConsoleLayoutId) => void;
  onArm: () => void;
  onStartCountdown: () => void;
  onIgnite: () => void;
  onHold: () => void;
  onAbort: () => void;
  onReset: () => void;
  onSetTimeWarp: (w: number) => void;
  onSelectVehicle: (id: WorkbenchVehicleId) => void;
  onSelectRange: (id: WorkbenchRangeId) => void;
  onUpdateParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  onToggleValve: (key: keyof ValveStates) => void;
  onInjectFault: (channel: TmrChannelId, mode: TmrFaultMode) => void;
  onReseedMonteCarlo: () => void;
}

const VEHICLE_IDS: WorkbenchVehicleId[] = [
  'rh-300-mk2',
  'rh-560-mk3',
  'lpsc-methalox',
  'hlvm3-gaganyaan',
];

const RANGE_IDS: WorkbenchRangeId[] = ['sdsc-shar', 'terls-thumba', 'kulasekarapattinam'];

export const LiveFlightConsole: React.FC<LiveFlightConsoleProps> = ({
  params,
  padState,
  timeWarp,
  layoutMode,
  currentFrame,
  history,
  trail,
  nominalPath,
  callouts,
  dispersion,
  onSelectLayout,
  onArm,
  onStartCountdown,
  onIgnite,
  onHold,
  onAbort,
  onReset,
  onSetTimeWarp,
  onSelectVehicle,
  onSelectRange,
  onUpdateParam,
  onToggleValve,
  onInjectFault,
  onReseedMonteCarlo,
}) => {
  const vehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const range = WORKBENCH_RANGES[params.rangeId];

  const chartSeries = history.length > 140 ? history.filter((_, idx) => idx % 2 === 0) : history;

  const statusTone =
    padState === 'IN_FLIGHT'
      ? 'text-emerald-400'
      : padState === 'COUNTDOWN'
        ? 'text-orange-300'
        : padState === 'ARMED'
          ? 'text-amber-300'
          : padState === 'ABORTED'
            ? 'text-rose-400'
            : padState === 'HOLD'
              ? 'text-orange-300'
              : 'text-cyan-300';

  const statusText =
    padState === 'IN_FLIGHT'
      ? `● ${currentFrame.regimeLabel}`
      : padState === 'COUNTDOWN'
        ? '● TERMINAL COUNTDOWN · TURBOPUMP SPIN-UP'
        : padState === 'ARMED'
          ? '● PAD ARMED · READY FOR TERMINAL COUNTDOWN'
          : padState === 'ABORTED'
            ? '✖ FTS RANGE SAFETY ABORT'
            : padState === 'HOLD'
              ? '▲ LAUNCH HOLD'
              : padState === 'SPLASHDOWN'
                ? `● ${currentFrame.regimeLabel}`
                : '● STANDBY · ARM TO PRESSURIZE';

  const kpiCards = [
    {
      label: 'ALTITUDE (AGL)',
      val: currentFrame.altitudeKm.toFixed(2),
      unit: 'km',
      sub: `${Math.round(currentFrame.altitudeM).toLocaleString()} m · ${currentFrame.atmosphere.layer}`,
      tone: 'text-cyan-300',
    },
    {
      label: 'VERTICAL VELOCITY V_z',
      val: `${currentFrame.vyMs >= 0 ? '+' : ''}${currentFrame.vyMs.toFixed(1)}`,
      unit: 'm/s',
      sub: `Mach ${currentFrame.mach.toFixed(2)} · FPA ${currentFrame.flightPathAngleDeg}°`,
      tone: currentFrame.vyMs < 0 ? 'text-emerald-300' : 'text-slate-100',
    },
    {
      label: 'DYNAMIC PRESSURE Q',
      val: currentFrame.dynamicPressureKpa.toFixed(1),
      unit: 'kPa',
      sub: `Limit ${vehicle.structuralQMaxKpa} kPa · ${currentFrame.axialG.toFixed(1)} G`,
      tone:
        currentFrame.dynamicPressureKpa > vehicle.structuralQMaxKpa * 0.85
          ? 'text-orange-400'
          : 'text-slate-100',
    },
    {
      label: 'TMR VOTED P_c (KALMAN)',
      val: currentFrame.tmr.kalmanPcBar.toFixed(1),
      unit: 'bar',
      sub: currentFrame.tmr.isolatedChannel
        ? `Iso ${currentFrame.tmr.isolatedChannel} (${currentFrame.tmr.isolationLatencyMs} ms)`
        : `Thrust ${currentFrame.thrustKn.toFixed(1)} kN`,
      tone: currentFrame.tmr.isolatedChannel ? 'text-amber-300' : 'text-orange-300',
    },
    {
      label: 'STATIC MARGIN (SM)',
      val: currentFrame.stability.staticMarginCal.toFixed(2),
      unit: 'cal',
      sub: `${currentFrame.stability.status} · Mass ${Math.round(currentFrame.massKg)} kg`,
      tone:
        currentFrame.stability.status === 'NOMINAL'
          ? 'text-emerald-300'
          : currentFrame.stability.status === 'OVER_STABLE'
            ? 'text-amber-300'
            : 'text-rose-400',
    },
    {
      label: 'MOSDAC IONOSPHERE',
      val:
        currentFrame.atmosphere.electronDensityCm3 > 0
          ? currentFrame.atmosphere.electronDensityCm3.toExponential(1)
          : '0.0',
      unit: 'e⁻/cm³',
      sub: `${currentFrame.atmosphere.temperatureC}°C · ${currentFrame.atmosphere.ionosphereRegion}`,
      tone: 'text-cyan-200',
    },
  ];

  const renderAnnunciator = (compactGrid = false) => (
    <section className="aero-panel rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-slate-100">
          Automated Range Event Annunciator
        </h3>
        <span className="text-xs font-mono text-slate-400 tabular-nums">
          {callouts.filter((c) => c.triggered).length} / {callouts.length} Milestones Triggered
        </span>
      </div>

      <div
        className={`grid gap-2 ${
          compactGrid ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-8'
        }`}
      >
        {callouts.map((evt) => (
          <div
            key={evt.id}
            className={`rounded-lg p-2.5 border transition-colors ${
              evt.triggered
                ? 'bg-cyan-500/12 border-cyan-500/50 text-slate-100'
                : 'bg-slate-950/70 border-slate-800/80 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className={evt.triggered ? 'text-cyan-300 font-semibold' : 'text-slate-500'}>
                {evt.code}
              </span>
              {evt.triggered ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              )}
            </div>
            <p className="text-[11px] font-semibold mt-1 leading-snug">{evt.label}</p>
            <p className="text-[10px] font-mono text-slate-400 mt-1 tabular-nums">
              {evt.triggered && evt.triggerTimeSec !== null
                ? `${formatMetClock(evt.triggerTimeSec)} · ${evt.altitudeKm} km`
                : 'Pending'}
            </p>
          </div>
        ))}
      </div>
    </section>
  );

  const layoutIcon = (id: ConsoleLayoutId) => {
    if (id === 'director') return <LayoutDashboard className="w-3.5 h-3.5" />;
    if (id === 'split-map') return <Columns2 className="w-3.5 h-3.5" />;
    if (id === 'propulsion') return <Gauge className="w-3.5 h-3.5" />;
    return <Grid2x2 className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-5">
      {/* WORKSPACE LAYOUT PRESET BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#090e1a]/90 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <span className="text-cyan-300 font-semibold">CONSOLE LAYOUT:</span>
          <span className="hidden sm:inline">
            {CONSOLE_LAYOUTS.find((l) => l.id === layoutMode)?.description}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CONSOLE_LAYOUTS.map((l) => {
            const active = layoutMode === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLayout(l.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                    : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:text-slate-100'
                }`}
              >
                {layoutIcon(l.id)}
                <span>{l.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MASTER FLIGHT-DIRECTOR SEQUENCER & CONTROL CONSOLE */}
      <section className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Digital MET Clock & Active State */}
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <div>
              <p className="text-[11px] font-mono text-slate-400">
                MISSION ELAPSED TIME (T-10s → T+04:30+ · 60 FPS ODE)
              </p>
              <p
                className={`font-mono text-4xl sm:text-5xl font-bold tabular-nums tracking-tight leading-none mt-1 ${
                  currentFrame.timeSec < 0 ? 'text-orange-300' : 'text-cyan-300'
                }`}
              >
                {formatMetClock(currentFrame.timeSec)}
              </p>
            </div>
            <div className="space-y-1">
              <p className={`text-xs font-mono font-semibold ${statusTone}`}>{statusText}</p>
              <p className="text-xs font-mono text-slate-400 tabular-nums">
                {vehicle.fullName} · {range.code} ({range.coordLabel})
              </p>
            </div>
          </div>

          {/* Real Working Launchpad Sequencer Controls: ARM / T-10s / IGNITE / HOLD / ABORT / RESET */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onArm}
              disabled={padState === 'IN_FLIGHT' || padState === 'COUNTDOWN'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                padState === 'ARMED'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900 border border-amber-500/60 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              ARM
            </button>

            <button
              type="button"
              onClick={onStartCountdown}
              disabled={padState === 'IN_FLIGHT' || padState === 'COUNTDOWN'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/50 text-cyan-200 hover:bg-cyan-500/25 text-xs font-mono font-bold cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Timer className="w-3.5 h-3.5" />
              T-10s AUTO
            </button>

            <button
              type="button"
              onClick={onIgnite}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                padState === 'IN_FLIGHT'
                  ? 'bg-orange-500/25 border border-orange-400 text-orange-200'
                  : 'bg-orange-500 text-slate-950 hover:bg-orange-400 shadow-[0_0_18px_rgba(249,115,22,0.4)]'
              }`}
            >
              {padState === 'COUNTDOWN' ? (
                <>
                  <Zap className="w-3.5 h-3.5" />
                  IGNITE T-0
                </>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5" />
                  {padState === 'HOLD' ? 'RESUME' : 'IGNITE'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onHold}
              disabled={padState !== 'IN_FLIGHT' && padState !== 'COUNTDOWN'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Pause className="w-3.5 h-3.5" />
              HOLD
            </button>

            <button
              type="button"
              onClick={onAbort}
              disabled={padState === 'STANDBY' || padState === 'SPLASHDOWN' || padState === 'ABORTED'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/60 text-rose-200 hover:bg-rose-500 hover:text-slate-950 text-xs font-mono font-bold cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              ABORT
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              RESET
            </button>

            {/* Time Warp Selector */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800 ml-1">
              {[1, 2, 5, 10].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onSetTimeWarp(w)}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-semibold cursor-pointer transition-colors ${
                    timeWarp === w
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {w}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Vehicle (4), Range (3) & Ballistic Parameters Bar */}
        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
          <div className="xl:col-span-5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">VEHICLE:</span>
            {VEHICLE_IDS.map((id) => {
              const v = WORKBENCH_VEHICLES[id];
              const active = params.vehicleId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectVehicle(id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                      : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {v.designation}
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">RANGE:</span>
            {RANGE_IDS.map((id) => {
              const r = WORKBENCH_RANGES[id];
              const active = params.rangeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectRange(id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                      : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {r.code}
                </button>
              );
            })}
          </div>

          {/* Live Rail Elevation & Wind Shear Sliders feeding 60 FPS ODE & 3-Sigma Dispersion */}
          <div className="xl:col-span-3 grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono tabular-nums">
                <span className="text-slate-400">Elev</span>
                <span className="text-cyan-300 font-semibold">{params.launchElevationDeg.toFixed(1)}°</span>
              </div>
              <input
                type="range"
                min={80}
                max={88}
                step={0.5}
                value={params.launchElevationDeg}
                onChange={(e) => onUpdateParam('launchElevationDeg', Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono tabular-nums">
                <span className="text-slate-400">Wind</span>
                <span className="text-orange-300 font-semibold">{params.windShearMs} m/s</span>
              </div>
              <input
                type="range"
                min={5}
                max={50}
                step={1}
                value={params.windShearMs}
                onChange={(e) => onUpdateParam('windShearMs', Number(e.target.value))}
                className="w-full accent-orange-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </section>

      {/* LIVE 6-METRIC HIGH-CONTRAST TELEMETRY KPI ROW */}
      {layoutMode !== 'command-wall' && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {kpiCards.map((kpi) => (
            <div key={kpi.label} className="aero-panel rounded-xl p-3.5 space-y-1">
              <p className="text-[10px] font-mono text-slate-400 tracking-wide truncate">{kpi.label}</p>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className={`text-2xl font-bold ${kpi.tone}`}>{kpi.val}</span>
                <span className="text-xs text-slate-400">{kpi.unit}</span>
              </div>
              <p className="text-[11px] font-mono text-slate-400 truncate tabular-nums">{kpi.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* LAYOUT 1: CLASSIC FLIGHT DIRECTOR STACK */}
      {layoutMode === 'director' && (
        <>
          <TrajectoryCanvasView
            vehicleId={params.vehicleId}
            rangeId={params.rangeId}
            currentFrame={currentFrame}
            trail={trail}
            nominalPath={nominalPath}
            dispersion={dispersion}
            onReseedMonteCarlo={onReseedMonteCarlo}
          />

          {renderAnnunciator(false)}

          {/* LIVE MULTI-CHANNEL TELEMETRY OSCILLOSCOPE */}
          <LiveOscilloscopePanel history={history} vehicleDesignation={vehicle.designation} />

          {/* LIVE ALTITUDE & VELOCITY DUAL STREAM */}
          <section className="aero-panel rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Live Altitude h(t) &amp; Vertical Velocity V_z(t) — Dual-Event Recovery Profile
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Drogue 18 m/s · Main @ 450 m (5.2 m/s) · IADT-01 Splashdown
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="timeSec"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    tickFormatter={(v) => `${v}s`}
                  />
                  <YAxis
                    yAxisId="alt"
                    stroke="#22d3ee"
                    tick={{ fill: '#22d3ee', fontSize: 10 }}
                    unit=" km"
                  />
                  <YAxis
                    yAxisId="vel"
                    orientation="right"
                    stroke="#34d399"
                    tick={{ fill: '#34d399', fontSize: 10 }}
                    unit=" m/s"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070910',
                      borderColor: '#334155',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Area
                    yAxisId="alt"
                    type="monotone"
                    dataKey="altitudeKm"
                    name="Altitude (km)"
                    stroke="#22d3ee"
                    fill="#22d3ee"
                    fillOpacity={0.14}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="vel"
                    type="monotone"
                    dataKey="vyMs"
                    name="Vertical Velocity (m/s)"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    dot={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}

      {/* LAYOUT 2: SPLIT DUAL-SCREEN (TRAJECTORY + GOOGLE MAPS RANGE TRACK) */}
      {layoutMode === 'split-map' && (
        <>
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5 items-stretch">
            <TrajectoryCanvasView
              vehicleId={params.vehicleId}
              rangeId={params.rangeId}
              currentFrame={currentFrame}
              trail={trail}
              nominalPath={nominalPath}
              dispersion={dispersion}
              onReseedMonteCarlo={onReseedMonteCarlo}
            />

            <IndianRangesGoogleMap
              rangeId={params.rangeId}
              vehicleId={params.vehicleId}
              currentFrame={currentFrame}
              nominalPath={nominalPath}
              dispersion={dispersion}
              onSelectRange={onSelectRange}
              compact
            />
          </div>

          <LiveOscilloscopePanel history={history} vehicleDesignation={vehicle.designation} />
          {renderAnnunciator(false)}
        </>
      )}

      {/* LAYOUT 3: PROPULSION & STABILITY FOCUS */}
      {layoutMode === 'propulsion' && (
        <>
          <LiveOscilloscopePanel history={history} vehicleDesignation={vehicle.designation} />
          <StabilityPropulsionLab
            params={params}
            currentFrame={currentFrame}
            history={history}
            onUpdateParam={onUpdateParam}
            onToggleValve={onToggleValve}
            onInjectFault={onInjectFault}
          />
          {renderAnnunciator(false)}
        </>
      )}

      {/* LAYOUT 4: 4-QUADRANT COMMAND WALL */}
      {layoutMode === 'command-wall' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Quadrant 1: 2.5D Trajectory & 3-Sigma Dispersion */}
          <TrajectoryCanvasView
            vehicleId={params.vehicleId}
            rangeId={params.rangeId}
            currentFrame={currentFrame}
            trail={trail}
            nominalPath={nominalPath}
            dispersion={dispersion}
            onReseedMonteCarlo={onReseedMonteCarlo}
          />

          {/* Quadrant 2: Live Google Maps Range Ground-Track */}
          <IndianRangesGoogleMap
            rangeId={params.rangeId}
            vehicleId={params.vehicleId}
            currentFrame={currentFrame}
            nominalPath={nominalPath}
            dispersion={dispersion}
            onSelectRange={onSelectRange}
            compact
          />

          {/* Quadrant 3: Live Multi-Channel Strip-Chart Oscilloscope */}
          <LiveOscilloscopePanel history={history} vehicleDesignation={vehicle.designation} compact />

          {/* Quadrant 4: Dense KPI Matrix + 8-Event Range Annunciator */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {kpiCards.map((kpi) => (
                <div key={kpi.label} className="aero-panel rounded-xl p-3 space-y-0.5">
                  <p className="text-[10px] font-mono text-slate-400 truncate">{kpi.label}</p>
                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                    <span className={`text-xl font-bold ${kpi.tone}`}>{kpi.val}</span>
                    <span className="text-[10px] text-slate-400">{kpi.unit}</span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-500 truncate tabular-nums">{kpi.sub}</p>
                </div>
              ))}
            </div>
            {renderAnnunciator(true)}
          </div>
        </div>
      )}
    </div>
  );
};
