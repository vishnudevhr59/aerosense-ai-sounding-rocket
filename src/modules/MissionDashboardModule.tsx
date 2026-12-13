import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Flame,
  FlaskConical,
  MapPin,
  OctagonAlert,
  Orbit,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  ANOMALY_MODE_META,
  LAUNCH_RANGES,
  VEHICLE_PRESETS,
  formatMissionTime,
  getLaunchRange,
  getMetEventsForVehicle,
  getPhaseDefinition,
  getVehiclePreset,
} from '../data/atmosphereModel';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  ModuleId,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';
import { FlightOfficerSidePanel } from '../components/FlightOfficerSidePanel';

interface MissionDashboardModuleProps {
  missionName: string;
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  anomalyMode: AnomalyMode;
  onSelectVehicle: (id: VehiclePresetId) => void;
  onSelectRange: (id: LaunchRangeId) => void;
  onSelectAnomalyMode: (mode: AnomalyMode) => void;
  simState: SimulationState;
  missionTimeSec: number;
  simSpeed: number;
  onSetSimSpeed: (speed: number) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onAbort: () => void;
  onReset: () => void;
  onScrubTime: (timeSec: number) => void;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  aiResult: AIAnalysisResult | null;
  onAiResultChange: (result: AIAnalysisResult) => void;
  onNavigate: (moduleId: ModuleId) => void;
}

export const MissionDashboardModule: React.FC<MissionDashboardModuleProps> = ({
  missionName,
  vehiclePresetId,
  launchRangeId,
  anomalyMode,
  onSelectVehicle,
  onSelectRange,
  onSelectAnomalyMode,
  simState,
  missionTimeSec,
  simSpeed,
  onSetSimSpeed,
  onStart,
  onPause,
  onResume,
  onAbort,
  onReset,
  onScrubTime,
  currentSample,
  telemetry,
  sensorConfigs,
  aiResult,
  onAiResultChange,
  onNavigate,
}) => {
  const [kalmanChannel, setKalmanChannel] = useState<'pc' | 'tt'>('pc');

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);
  const phaseDef = getPhaseDefinition(currentSample.phase, vehiclePresetId);
  const activeSensorsCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;
  const progressPct = Math.min(100, (missionTimeSec / vehicle.missionDurationSec) * 100);

  const chartData = telemetry.length > 0 ? telemetry : [currentSample];
  const poweredWindow = useMemo(() => {
    const cutoff = Math.max(vehicle.sustainerBurnEndSec + 45, 75);
    const filtered = chartData.filter((d) => d.timeSec <= cutoff);
    return filtered.length > 0 ? filtered : chartData.slice(-30);
  }, [chartData, vehicle.sustainerBurnEndSec]);

  // Scrubbable Flight Milestones (Ignition -> Max-Q -> Stage Sep -> Apogee -> Splashdown)
  const maxQSec = Math.round(vehicle.boosterBurnSec * 0.85);
  const timelineMilestones = useMemo(
    () => [
      { id: 'ignition', label: 'Ignition', sub: 'T+00:00', timeSec: 0 },
      { id: 'maxq', label: 'Max-Q', sub: `${vehicle.nominalQMaxKpa} kPa`, timeSec: maxQSec },
      { id: 'sep', label: 'Stage Sep', sub: `T+${vehicle.stageSepSec}s`, timeSec: vehicle.stageSepSec },
      {
        id: 'apogee',
        label: `Apogee ${vehicle.apogeeTargetKm} km`,
        sub: `T+${vehicle.apogeeTimeSec}s`,
        timeSec: vehicle.apogeeTimeSec,
      },
      {
        id: 'splashdown',
        label: 'Splashdown',
        sub: `T+${vehicle.splashdownSec}s`,
        timeSec: vehicle.splashdownSec,
      },
    ],
    [vehicle, maxQSec]
  );

  const simStatusText =
    simState === 'running'
      ? 'LIVE TELEMETRY ACTIVE'
      : simState === 'paused'
        ? 'HOLD — SEQUENCE PAUSED'
        : simState === 'aborted'
          ? 'ABORTED — RANGE SAFETY FTS'
          : simState === 'completed'
            ? 'MISSION COMPLETED'
            : 'PAD STANDBY — ARMED';

  const simStatusTone =
    simState === 'running'
      ? 'text-emerald-300'
      : simState === 'aborted'
        ? 'text-rose-400'
        : simState === 'paused'
          ? 'text-amber-300'
          : 'text-cyan-300';

  return (
    <div className="space-y-5">
      {/* FLIGHT DIRECTOR MASTER COMMAND BAR */}
      <section className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          {/* Large High-Visibility Digital MET Timer & Vehicle Callsign */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
            <div className="rounded-xl bg-[#070a14] border border-cyan-500/35 px-5 py-3.5 shrink-0">
              <div className="flex items-center justify-between gap-4 text-[11px] font-mono text-slate-400">
                <span>MISSION ELAPSED TIME</span>
                <span className={`font-semibold ${simStatusTone}`}>{simStatusText}</span>
              </div>
              <p className="font-mono text-4xl sm:text-5xl font-bold text-cyan-300 tabular-nums tracking-tight mt-1 leading-none">
                {formatMissionTime(missionTimeSec)}
              </p>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 mt-2">
                <span className="text-orange-300 font-semibold">{currentSample.stageActive}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200">{currentSample.atmosphereLayer}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">ALT {currentSample.altitudeKm.toFixed(1)} km</span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                <span className="text-cyan-400 font-semibold">{vehicle.designation}</span>
                <span aria-hidden="true">·</span>
                <span className="text-orange-300">{range.code}</span>
                <span aria-hidden="true">·</span>
                <span>{range.coordinates}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50 truncate">
                {missionName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-2xl">
                {phaseDef.description}
              </p>
            </div>
          </div>

          {/* Interactive IGNITE / HOLD / ABORT / RESET Sequence Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={simState === 'paused' ? onResume : onStart}
              disabled={simState === 'running'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-display font-bold text-sm hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              {simState === 'paused' ? 'RESUME' : 'IGNITE'}
            </button>

            <button
              type="button"
              onClick={onPause}
              disabled={simState !== 'running'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-display font-bold text-sm hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-4 h-4 fill-current" />
              HOLD
            </button>

            <button
              type="button"
              onClick={onAbort}
              disabled={simState === 'aborted' || simState === 'idle'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-rose-500/70 bg-rose-600/20 text-rose-200 font-display font-bold text-sm hover:bg-rose-600/35 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <OctagonAlert className="w-4 h-4" />
              ABORT
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-mono font-semibold hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
              title="Reset to T+00:00.0 Pad Standby"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              RESET
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
              {[1, 2, 5, 10].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onSetSimSpeed(sp)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                    simSpeed === sp
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* SCRUBBABLE FLIGHT-TIMELINE BAR (Ignition -> Max-Q -> Stage Sep -> Apogee -> Splashdown) */}
        <div className="pt-4 border-t border-slate-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-slate-300 font-semibold">
              Scrubbable Flight-Timeline Corridor ({vehicle.designation})
            </span>
            <span className="text-cyan-300 tabular-nums">
              Drag timeline or click any milestone · {progressPct.toFixed(1)}% of{' '}
              {vehicle.missionDurationSec}s
            </span>
          </div>

          {/* Interactive Range Track */}
          <div className="relative pt-1 pb-2">
            <div className="relative h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  simState === 'aborted'
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-orange-500 via-amber-400 to-cyan-400'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={vehicle.missionDurationSec}
              step={1}
              value={Math.min(vehicle.missionDurationSec, Math.round(missionTimeSec))}
              onChange={(e) => onScrubTime(Number(e.target.value))}
              aria-label="Scrub mission flight timeline in seconds"
              className="flight-scrubber absolute inset-x-0 top-0 w-full h-5"
            />
          </div>

          {/* Clickable Milestone Quick-Jump Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {timelineMilestones.map((ms) => {
              const reached = missionTimeSec >= ms.timeSec;
              const isNear = Math.abs(missionTimeSec - ms.timeSec) <= 6;
              return (
                <button
                  key={ms.id}
                  type="button"
                  onClick={() => onScrubTime(ms.timeSec)}
                  className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    isNear
                      ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                      : reached
                        ? 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-cyan-500/50'
                        : 'bg-slate-950/70 border-slate-800/80 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold truncate">{ms.label}</span>
                    {reached ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {ms.sub}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* VEHICLE & LAUNCH RANGE SELECTOR STRIP */}
        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-400 mr-1">Vehicle:</span>
            {(['rh-300-mk2', 'rh-560-mk3', 'lpsc-methalox-demo'] as VehiclePresetId[]).map((id) => {
              const p = VEHICLE_PRESETS[id];
              const active = id === vehiclePresetId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectVehicle(id)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100 font-semibold'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {p.designation} · {p.apogeeTargetKm} km (Isp {p.specificImpulseSec}s)
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center lg:justify-end gap-2">
            <span className="text-xs font-mono text-slate-400 mr-1">Launch Range:</span>
            {(['terls-thumba', 'sdsc-shar'] as LaunchRangeId[]).map((id) => {
              const r = LAUNCH_RANGES[id];
              const active = id === launchRangeId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectRange(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-orange-500/20 border-orange-400/70 text-orange-100 font-semibold'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  {r.code} ({r.location.split(',')[0]})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* MAIN ASYMMETRIC FLIGHT-DIRECTOR WORKSPACE: TELEMETRY LEFT (8 cols) + GEMINI OFFICER RIGHT (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT/MAIN 8 COLUMNS: CLEARLY SEPARATED PROPULSION HEALTH & ATMOSPHERIC PROFILING */}
        <div className="xl:col-span-8 space-y-5">
          {/* ZONE A: PROPULSION HEALTH (LPSC TRANSDUCERS & LIVE KALMAN FILTER SMOOTHING) */}
          <section className="aero-panel rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-orange-500/25">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/40 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4 text-orange-400" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-50 leading-tight">
                    Propulsion Health · LPSC Transducers &amp; Kalman Conditioning
                  </h3>
                  <p className="text-xs text-slate-400">
                    One-click transducer fault injection with live 1D Kalman filter noise &amp; oscillation smoothing
                  </p>
                </div>
              </div>

              {/* One-Click LPSC Transducer Fault Injection Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Nominal' },
                    { id: 'chamber_oscillation', label: 'Pc Oscillation' },
                    { id: 'thermocouple_drift', label: 'Sensor Drift' },
                    { id: 'fin_roll_coupling', label: 'Roll Coupling' },
                  ] as { id: AnomalyMode; label: string }[]
                ).map((item) => {
                  const active = anomalyMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectAnomalyMode(item.id);
                        if (item.id === 'thermocouple_drift') setKalmanChannel('tt');
                        if (item.id === 'chamber_oscillation') setKalmanChannel('pc');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? item.id === 'none'
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 font-semibold'
                            : 'bg-orange-500/20 border-orange-400/70 text-orange-200 font-semibold'
                          : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.id !== 'none' && active ? '▲ ' : ''}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Fault Diagnostic Banner */}
            {anomalyMode !== 'none' && (
              <div className="rounded-lg border border-orange-500/40 bg-orange-950/25 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-orange-200">
                  <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>
                    <strong className="font-mono">{ANOMALY_MODE_META[anomalyMode].shortLabel}:</strong>{' '}
                    {ANOMALY_MODE_META[anomalyMode].description}
                  </span>
                </div>
              </div>
            )}

            {/* 4 High-Visibility Propulsion KPI Readouts */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">CHAMBER PRESSURE (Pc)</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="font-mono text-2xl font-bold text-orange-300 tabular-nums">
                    {currentSample.chamberPressureKalmanBar.toFixed(1)}
                  </span>
                  <span className="font-mono text-xs text-slate-400">bar</span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Raw {currentSample.chamberPressureBar.toFixed(1)} · Nom{' '}
                  {currentSample.nominalChamberPressureBar.toFixed(1)}
                </p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">NOZZLE THROAT (Tt)</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                    {currentSample.nozzleThroatTempKalmanK.toFixed(0)}
                  </span>
                  <span className="font-mono text-xs text-slate-400">K</span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Raw {currentSample.nozzleThroatTempK.toFixed(0)} K · Kalman
                </p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">DYNAMIC PRESSURE (Q)</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                    {currentSample.dynamicPressureKpa.toFixed(1)}
                  </span>
                  <span className="font-mono text-xs text-slate-400">kPa</span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Limit {vehicle.nominalQMaxKpa} kPa Q_max
                </p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">MACH &amp; G-LOAD</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
                    M {currentSample.machNumber.toFixed(2)}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Ax {(currentSample.accelerationG ?? 0).toFixed(1)}G · Lat{' '}
                  {currentSample.lateralG.toFixed(2)}G
                </p>
              </div>
            </div>

            {/* Live Luminous Waveform: Raw Transducer vs 1D Kalman Filter Smoothing */}
            <div className="rounded-lg bg-[#070a14] border border-slate-800/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-100">
                    {kalmanChannel === 'pc'
                      ? 'Chamber Pressure (Pc) · Raw Transducer vs. 1D Kalman Filter (bar)'
                      : 'Nozzle Throat Temperature (Tt) · Raw vs. 1D Kalman Filter (K)'}
                  </h4>
                  <p className="text-[11px] font-mono text-slate-400">
                    Orange solid = Kalman Filtered · Slate dashed = Raw Transducer · Cyan dotted = EMA
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setKalmanChannel('pc')}
                    className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                      kalmanChannel === 'pc'
                        ? 'bg-orange-500/25 text-orange-200 border border-orange-500/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Pc (bar)
                  </button>
                  <button
                    type="button"
                    onClick={() => setKalmanChannel('tt')}
                    className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                      kalmanChannel === 'tt'
                        ? 'bg-orange-500/25 text-orange-200 border border-orange-500/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Throat Tt (K)
                  </button>
                </div>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={poweredWindow} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="timeSec"
                      stroke="#64748b"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(v) => `T+${v}s`}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(v) => (kalmanChannel === 'pc' ? `${v} bar` : `${v}K`)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090d1a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      labelFormatter={(l) => `MET: T+${l}s`}
                    />
                    <Line
                      type="monotone"
                      dataKey={kalmanChannel === 'pc' ? 'chamberPressureBar' : 'nozzleThroatTempK'}
                      name={kalmanChannel === 'pc' ? 'Raw Pc (bar)' : 'Raw Tt (K)'}
                      stroke="#94a3b8"
                      strokeWidth={1.3}
                      strokeDasharray="3 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey={
                        kalmanChannel === 'pc' ? 'chamberPressureEmaBar' : 'nozzleThroatTempEmaK'
                      }
                      name={kalmanChannel === 'pc' ? 'EMA Filtered (bar)' : 'EMA Filtered (K)'}
                      stroke="#22d3ee"
                      strokeWidth={1.6}
                      strokeDasharray="2 2"
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey={
                        kalmanChannel === 'pc'
                          ? 'chamberPressureKalmanBar'
                          : 'nozzleThroatTempKalmanK'
                      }
                      name={kalmanChannel === 'pc' ? 'Kalman Pc (bar)' : 'Kalman Tt (K)'}
                      stroke="#fb923c"
                      strokeWidth={2.6}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* ZONE B: ATMOSPHERIC PROFILING & TRAJECTORY CORRIDOR (DISTINCT CYAN ZONE) */}
          <section className="aero-panel rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-cyan-500/25">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
                  <Wind className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-50 leading-tight">
                    Atmospheric Profiling · Upper-Atmosphere &amp; Ionospheric Telemetry
                  </h3>
                  <p className="text-xs text-slate-400">
                    Troposphere → Stratosphere → Mesosphere → Thermosphere vertical sounding ({activeSensorsCount}/7 payload channels active)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('analysis')}
                className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
              >
                Vertical Profile Charts <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 4 High-Visibility Atmospheric KPI Readouts */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">ALTITUDE / APOGEE</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                    {currentSample.altitudeKm.toFixed(1)}
                  </span>
                  <span className="font-mono text-xs text-slate-400">km</span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Target {vehicle.apogeeTargetKm} km · DR {currentSample.downrangeKm} km
                </p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">ATMOSPHERIC LAYER</p>
                <p className="font-display text-xl font-bold text-slate-50 mt-1.5 truncate">
                  {currentSample.atmosphereLayer}
                </p>
                <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                  Temp {currentSample.temperatureC !== null ? `${currentSample.temperatureC.toFixed(1)} °C` : 'OFF'}
                </p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">NEUTRAL DENSITY</p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="font-mono text-xl font-bold text-sky-300 tabular-nums">
                    {currentSample.neutralDensityKgM3.toExponential(2)}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1">kg/m³ (MSIS model)</p>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800/90 p-3.5">
                <p className="text-[11px] font-mono text-slate-400">ELECTRON DENSITY (Ne)</p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="font-mono text-xl font-bold text-emerald-300 tabular-nums">
                    {currentSample.electronDensityCm3.toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-1">e⁻/cm³ (Langmuir probe)</p>
              </div>
            </div>

            {/* Dual Luminous Atmospheric Waveforms */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Waveform 1: Altitude vs Nominal Trajectory Envelope */}
              <div className="rounded-lg bg-[#070a14] border border-slate-800/80 p-4 space-y-2">
                <h4 className="font-display text-sm font-semibold text-slate-100">
                  Altitude vs. Nominal Envelope (km)
                </h4>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 6, right: 10, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="fdAltGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis
                        dataKey="timeSec"
                        stroke="#64748b"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${v}s`}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${v}`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#090d1a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        labelFormatter={(l) => `MET: T+${l}s`}
                      />
                      <Area
                        type="monotone"
                        dataKey="altitudeKm"
                        name="Actual Alt (km)"
                        stroke="#22d3ee"
                        strokeWidth={2.4}
                        fill="url(#fdAltGrad)"
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="nominalAltitudeKm"
                        name="Nominal Alt (km)"
                        stroke="#fb923c"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Waveform 2: Electron Density (log10) & Ambient Temp */}
              <div className="rounded-lg bg-[#070a14] border border-slate-800/80 p-4 space-y-2">
                <h4 className="font-display text-sm font-semibold text-slate-100">
                  Ionospheric Ne (log₁₀) &amp; Ambient Temp (°C)
                </h4>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 6, right: 6, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis
                        dataKey="timeSec"
                        stroke="#64748b"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${v}s`}
                      />
                      <YAxis
                        yAxisId="ne"
                        stroke="#22d3ee"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                      />
                      <YAxis
                        yAxisId="temp"
                        orientation="right"
                        stroke="#fb923c"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#090d1a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        labelFormatter={(l) => `MET: T+${l}s`}
                      />
                      <Line
                        yAxisId="ne"
                        type="monotone"
                        dataKey="electronDensityLog10"
                        name="log10 Ne (e⁻/cm³)"
                        stroke="#22d3ee"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        yAxisId="temp"
                        type="monotone"
                        dataKey="temperatureC"
                        name="Ambient Temp (°C)"
                        stroke="#fb923c"
                        strokeWidth={1.8}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLUMNS: GEMINI AI FLIGHT READINESS OFFICER SIDE PANEL */}
        <div className="xl:col-span-4">
          <FlightOfficerSidePanel
            vehiclePresetId={vehiclePresetId}
            launchRangeId={launchRangeId}
            anomalyMode={anomalyMode}
            simState={simState}
            missionName={missionName}
            currentSample={currentSample}
            telemetry={telemetry}
            aiResult={aiResult}
            onAiResultChange={onAiResultChange}
            onOpenFullReport={() => onNavigate('ai')}
          />
        </div>
      </div>

      {/* BOTTOM STRIP: FULL 7-EVENT MET SEQUENCER & WORKBENCH SUBSYSTEM JUMP LINKS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Rohini 7-Event Mission Sequencer ({vehicle.designation})
            </h3>
            <span className="font-mono text-xs text-slate-400">{range.recoveryZone}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {metEvents.map((evt, idx) => {
              const nextEvt = metEvents[idx + 1];
              const executed = missionTimeSec >= evt.timeSec;
              const isCurrent = executed && (!nextEvt || missionTimeSec < nextEvt.timeSec);
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onScrubTime(evt.timeSec)}
                  className={`rounded-lg p-2.5 border text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-cyan-500/15 border-cyan-500/60'
                      : executed
                        ? 'bg-slate-900/90 border-slate-700/80 hover:border-cyan-500/50'
                        : 'bg-slate-950/60 border-slate-800/70 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className={isCurrent ? 'text-cyan-300 font-semibold' : 'text-slate-400'}>
                      {evt.code}
                    </span>
                    {executed ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-100 mt-1 leading-tight">
                    {evt.label}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    {evt.nominalAltitudeKm} km
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-4 aero-panel rounded-xl p-5 space-y-2.5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Engineering Subsystems
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'level4' as ModuleId, label: 'L4 Launch Control', icon: Orbit },
              { id: 'vvlab' as ModuleId, label: 'V&V Propulsion Lab', icon: FlaskConical },
              { id: 'sensors' as ModuleId, label: 'LPSC Transducers', icon: Thermometer },
              { id: 'rocket3d' as ModuleId, label: '3D Rohini Model', icon: Box },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-900/85 border border-slate-800 hover:border-cyan-500/55 text-left transition-colors cursor-pointer group"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="text-xs font-medium text-slate-200 group-hover:text-cyan-200 truncate">
                      {item.label}
                    </span>
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-cyan-300 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
