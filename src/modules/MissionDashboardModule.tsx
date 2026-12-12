import React from 'react';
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
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Cpu,
  MapPin,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {
  LAUNCH_RANGES,
  VEHICLE_PRESETS,
  formatMissionTime,
  getLaunchRange,
  getMetEventsForVehicle,
  getPhaseDefinition,
  getVehiclePreset,
} from '../data/atmosphereModel';
import {
  AnomalyMode,
  LaunchRangeId,
  ModuleId,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface MissionDashboardModuleProps {
  missionName: string;
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  anomalyMode: AnomalyMode;
  onSelectVehicle: (id: VehiclePresetId) => void;
  onSelectRange: (id: LaunchRangeId) => void;
  simState: SimulationState;
  missionTimeSec: number;
  simSpeed: number;
  onSetSimSpeed: (speed: number) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  onNavigate: (moduleId: ModuleId) => void;
}

export const MissionDashboardModule: React.FC<MissionDashboardModuleProps> = ({
  missionName,
  vehiclePresetId,
  launchRangeId,
  anomalyMode,
  onSelectVehicle,
  onSelectRange,
  simState,
  missionTimeSec,
  simSpeed,
  onSetSimSpeed,
  onStart,
  onPause,
  onResume,
  onReset,
  currentSample,
  telemetry,
  sensorConfigs,
  onNavigate,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);
  const phaseDef = getPhaseDefinition(currentSample.phase, vehiclePresetId);
  const activeSensorsCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;
  const progressPct = Math.min(100, (missionTimeSec / vehicle.missionDurationSec) * 100);

  const chartData = telemetry.length > 0 ? telemetry : [currentSample];

  return (
    <div className="space-y-6">
      {/* Top Rohini Vehicle & Range Selector + Mission Header */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="text-cyan-400">Module 01 · LPSC / Rohini Mission Control</span>
              <span aria-hidden="true">·</span>
              <span>{vehicle.agencyLineage}</span>
              <span aria-hidden="true">·</span>
              <span className="text-orange-400">Simulated Flight-Dynamics Telemetry</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
              {missionName}
            </h2>
            <p className="text-sm text-slate-400">
              Active Stage: <span className="text-cyan-300 font-medium">{currentSample.stageActive}</span> ·{' '}
              Layer: <span className="text-slate-100 font-medium">{currentSample.atmosphereLayer}</span> ·{' '}
              {phaseDef.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {simState === 'idle' || simState === 'completed' ? (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Launch Sequence
              </button>
            ) : simState === 'running' ? (
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-500 text-slate-950 font-semibold text-sm hover:bg-orange-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pause className="w-4 h-4 fill-current" />
                Pause Flight
              </button>
            ) : (
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Flight
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 text-sm font-medium hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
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

        {/* Indian Launch Vehicle & Range Presets Bar */}
        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-xs font-mono text-slate-400">ISRO Rohini Launch Vehicle Preset</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['rh-300-mk2', 'rh-560-mk3'] as VehiclePresetId[]).map((id) => {
                const p = VEHICLE_PRESETS[id];
                const active = id === vehiclePresetId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectVehicle(id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-500/60'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-slate-100">
                        {p.designation}
                      </span>
                      <span className="font-mono text-xs text-cyan-300 tabular-nums">
                        {p.apogeeTargetKm} km Apogee
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      Isp {p.specificImpulseSec}s · PMF {(p.propellantMassFraction * 100).toFixed(0)}% · Burn {p.boosterBurnSec}s/{p.sustainerBurnEndSec - p.sustainerIgnSec}s
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono text-slate-400">ISRO Launch Range & Telemetry Complex</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['terls-thumba', 'sdsc-shar'] as LaunchRangeId[]).map((id) => {
                const r = LAUNCH_RANGES[id];
                const active = id === launchRangeId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectRange(id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/15 border-orange-500/60'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-100 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        {r.code}
                      </span>
                      <span className="font-mono text-[11px] text-orange-300 tabular-nums">
                        Az {r.launchAzimuthDeg}°
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 mt-1 truncate">
                      {r.coordinates} · {r.location.split(',')[0]}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Primary LPSC Propulsion & Flight Dynamics Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Mission Elapsed Time (MET)</p>
          <p className="font-mono text-3xl font-bold text-cyan-300 tabular-nums mt-1">
            {formatMissionTime(missionTimeSec)}
          </p>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">{range.code} Range</span>
            <span className="text-slate-100 tabular-nums">
              {currentSample.altitudeKm.toFixed(1)} km / {vehicle.apogeeTargetKm} km
            </span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Chamber Pressure (Pc) · Kalman</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-mono text-3xl font-bold text-orange-300 tabular-nums">
              {currentSample.chamberPressureKalmanBar.toFixed(1)}
            </span>
            <span className="font-mono text-xs text-slate-400">bar</span>
            <span className="font-mono text-xs text-slate-400 ml-auto tabular-nums">
              Raw {currentSample.chamberPressureBar.toFixed(1)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">Nozzle Throat Tt</span>
            <span className="text-slate-100 tabular-nums">
              {currentSample.nozzleThroatTempKalmanK.toFixed(0)} K
            </span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Aerodynamics (Mach & Q_max)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
              M {currentSample.machNumber.toFixed(2)}
            </span>
            <span className="font-mono text-xs text-cyan-300 ml-auto tabular-nums">
              Q {currentSample.dynamicPressureKpa.toFixed(1)} kPa
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">Axial / Lateral Load</span>
            <span className="text-slate-100 tabular-nums">
              {(currentSample.accelerationG ?? 0).toFixed(2)} G / {currentSample.lateralG.toFixed(2)} G
            </span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Upper Atmosphere & Link</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
              {currentSample.atmosphereLayer}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400">Sensors {activeSensorsCount}/7</span>
            <span className="text-cyan-300 tabular-nums">
              {currentSample.rssiDbm.toFixed(0)} dBm · {anomalyMode === 'none' ? 'Nominal' : 'Anomaly'}
            </span>
          </div>
        </div>
      </div>

      {/* Real-Time MET Event Sequencer (7 Required Rohini Mission Events) */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Real-Time MET Flight Event Sequencer ({vehicle.designation})
            </h3>
            <p className="text-xs text-slate-400">
              Two-stage sounding rocket sequence from {range.name} ({range.recoveryZone})
            </p>
          </div>
          <div className="font-mono text-xs text-cyan-300 tabular-nums">
            Progress: {progressPct.toFixed(1)}% · Duration {vehicle.missionDurationSec}s
          </div>
        </div>

        {/* Animated Progress Track */}
        <div className="relative h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-orange-500 via-cyan-400 to-emerald-400 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {metEvents.map((evt, idx) => {
            const nextEvt = metEvents[idx + 1];
            const executed = missionTimeSec >= evt.timeSec;
            const isCurrent =
              executed && (!nextEvt || missionTimeSec < nextEvt.timeSec);
            return (
              <div
                key={evt.id}
                className={`rounded-lg p-3 border transition-colors ${
                  isCurrent
                    ? 'bg-cyan-500/15 border-cyan-500/60'
                    : executed
                      ? 'bg-slate-900/90 border-slate-700/80'
                      : 'bg-slate-950/60 border-slate-800/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={isCurrent ? 'text-cyan-300 font-semibold' : 'text-slate-400'}>
                    {evt.code}
                  </span>
                  {executed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </div>
                <p
                  className={`text-xs font-semibold mt-1.5 leading-snug ${
                    isCurrent ? 'text-white' : executed ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {evt.label}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                  {evt.nominalAltitudeKm} km · {evt.subsystem}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Charts Row: Altitude Envelope + LPSC Propulsion Transducers */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 aero-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Simulated Altitude vs. Nominal Trajectory Envelope (km)
              </h3>
              <p className="text-xs text-slate-400">
                {vehicle.designation} · Target Apogee {vehicle.apogeeTargetKm} km (Troposphere → Thermosphere)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulation')}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Flight Dynamics Console <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashAltGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(l) => `MET: T+${l}s`}
                />
                <Area
                  type="monotone"
                  dataKey="altitudeKm"
                  name="Actual Altitude (km)"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  fill="url(#dashAltGrad)"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="nominalAltitudeKm"
                  name="Nominal Envelope (km)"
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

        {/* Live LPSC Propulsion & Upper-Atmosphere Snapshot */}
        <div className="aero-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Live LPSC & Payload Readouts
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              Pkt #{currentSample.packetId} · Downrange {currentSample.downrangeKm} km
            </p>
          </div>

          <div className="divide-y divide-slate-800/80 text-sm">
            {[
              {
                label: 'Chamber Pressure (Pc)',
                value: `${currentSample.chamberPressureKalmanBar.toFixed(2)} bar`,
                tone: 'text-orange-300',
              },
              {
                label: 'Nozzle Throat Temp (Tt)',
                value: `${currentSample.nozzleThroatTempKalmanK.toFixed(0)} K`,
                tone: 'text-amber-300',
              },
              {
                label: 'Dynamic Pressure (Q)',
                value: `${currentSample.dynamicPressureKpa.toFixed(1)} kPa`,
                tone: 'text-cyan-300',
              },
              {
                label: 'Roll Rate / Lateral G',
                value: `${currentSample.rollRateKalmanDegS.toFixed(0)} °/s · ${currentSample.lateralG.toFixed(2)} G`,
                tone: 'text-sky-300',
              },
              {
                label: 'Neutral Mass Density',
                value: `${currentSample.neutralDensityKgM3.toExponential(2)} kg/m³`,
                tone: 'text-slate-100',
              },
              {
                label: 'Electron Density (Ne)',
                value: `${currentSample.electronDensityCm3.toLocaleString()} e⁻/cm³`,
                tone: 'text-emerald-300',
              },
            ].map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-400 text-xs">{row.label}</span>
                <span className={`font-mono text-xs font-semibold tabular-nums ${row.tone}`}>
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('sensors')}
            className="w-full py-2 px-3 rounded-lg border border-slate-700 bg-slate-900/90 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 transition-colors cursor-pointer"
          >
            Open LPSC Signal Conditioning & Sensors
          </button>
        </div>
      </div>

      {/* Secondary Row: Chamber Pressure & Throat Temp Burn Trace + Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 aero-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Stage 1 & Stage 2 Chamber Pressure (bar) & Throat Temperature (K)
              </h3>
              <p className="text-xs text-slate-400">
                Boost-sustainer propulsion telemetry across the initial powered flight window
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Gemini Flight Officer <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData.filter((d) => d.timeSec <= vehicle.sustainerBurnEndSec + 45)}
                margin={{ top: 6, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis
                  yAxisId="pc"
                  stroke="#fb923c"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} bar`}
                />
                <YAxis
                  yAxisId="tt"
                  orientation="right"
                  stroke="#22d3ee"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}K`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  yAxisId="pc"
                  type="monotone"
                  dataKey="chamberPressureKalmanBar"
                  name="Pc Kalman (bar)"
                  stroke="#fb923c"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="tt"
                  type="monotone"
                  dataKey="nozzleThroatTempKalmanK"
                  name="Throat Temp Kalman (K)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Direct Workbench Navigation */}
        <div className="aero-panel rounded-xl p-5 flex flex-col justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Workbench Subsystems
          </h3>
          <div className="space-y-2.5">
            {[
              {
                id: 'sensors' as ModuleId,
                title: 'LPSC Transducers & Kalman Filter',
                desc: 'Anomaly injection, raw vs Kalman & EMA conditioning',
                icon: Thermometer,
              },
              {
                id: 'analysis' as ModuleId,
                title: 'Upper-Atmosphere Vertical Profiles',
                desc: 'Neutral density, electron density & 4-layer thermal profile',
                icon: Cpu,
              },
              {
                id: 'ai' as ModuleId,
                title: 'Gemini Flight Dynamics Officer',
                desc: 'Q_max, Pc envelope review & post-flight anomaly report',
                icon: Sparkles,
              },
              {
                id: 'rocket3d' as ModuleId,
                title: '3D Rohini Structural Model',
                desc: '360° cutaway inspection & animated 3D trajectory',
                icon: Box,
              },
              {
                id: 'telemetry' as ModuleId,
                title: 'Range Telemetry Ground Station',
                desc: 'S-band downlink, packet log & CSV export',
                icon: Radio,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 hover:border-cyan-500/50 text-left transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 group-hover:text-cyan-200 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-300 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
