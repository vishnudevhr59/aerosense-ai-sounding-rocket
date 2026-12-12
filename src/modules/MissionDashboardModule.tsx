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
  Cpu,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {
  FLIGHT_PHASES,
  MISSION_DURATION_SEC,
  formatMissionTime,
  getPhaseDefinition,
} from '../data/atmosphereModel';
import {
  FlightPhaseId,
  ModuleId,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryPoint,
} from '../types/mission';

interface MissionDashboardModuleProps {
  missionName: string;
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
  const phaseDef = getPhaseDefinition(currentSample.phase);
  const activeSensorsCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;
  const progressPct = Math.min(100, (missionTimeSec / MISSION_DURATION_SEC) * 100);

  const missionStatusLabel =
    simState === 'running'
      ? 'Active Simulation'
      : simState === 'paused'
        ? 'Simulation Paused'
        : simState === 'completed'
          ? 'Mission Completed'
          : 'Ready on Pad';

  const rocketStatusLabel =
    currentSample.phase === 'pre-launch'
      ? 'Standby · Pad Checks'
      : currentSample.phase === 'completed'
        ? 'Touchdown · Safe'
        : currentSample.phase === 'recovery'
          ? 'Canopy Deployed'
          : 'In Simulated Flight';

  const payloadStatusLabel =
    activeSensorsCount === 7
      ? 'All Channels Nominal'
      : activeSensorsCount > 0
        ? `Partial (${activeSensorsCount}/7 Active)`
        : 'Payload Offline';

  const telemetryLinkLabel =
    simState === 'running'
      ? `Receiving · ${currentSample.rssiDbm} dBm`
      : simState === 'completed'
        ? `Archived · ${telemetry.length} Frames`
        : 'Standby Link Ready';

  const chartData = telemetry.length > 0 ? telemetry : [currentSample];

  return (
    <div className="space-y-6">
      {/* Top Mission Header & Primary Flight Control Bar */}
      <div className="aero-panel rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-cyan-400">Module 01 · Mission Control</span>
            <span aria-hidden="true">·</span>
            <span>Simulated Educational Sounding Mission</span>
            <span aria-hidden="true">·</span>
            <span className="text-orange-400">All Flight Data Simulated</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            {missionName}
          </h2>
          <p className="text-sm text-slate-400">
            Current Phase: <span className="text-slate-100 font-medium">{phaseDef.label}</span> —{' '}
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
              Start Simulation
            </button>
          ) : simState === 'running' ? (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-500 text-slate-950 font-semibold text-sm hover:bg-orange-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-4 h-4 fill-current" />
              Pause Simulation
            </button>
          ) : (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume Simulation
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

      {/* Primary Telemetry KPI Grid (All Required Module 1 Status Indicators) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Mission Elapsed Time</p>
          <p className="font-mono text-3xl font-bold text-cyan-300 tabular-nums mt-1">
            {formatMissionTime(missionTimeSec)}
          </p>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">Mission Status</span>
            <span className="font-medium text-slate-100">{missionStatusLabel}</span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Current Simulated Altitude</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
              {currentSample.altitudeKm.toFixed(2)}
            </span>
            <span className="font-mono text-xs text-slate-400">km</span>
            <span className="font-mono text-xs text-cyan-400 ml-auto tabular-nums">
              {currentSample.altitudeM.toLocaleString()} m
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">Rocket Status</span>
            <span className="font-medium text-orange-300">{rocketStatusLabel}</span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Environmental Sensor Status</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-mono text-3xl font-bold text-emerald-300 tabular-nums">
              {activeSensorsCount} / 7
            </span>
            <span className="text-xs text-slate-400">channels active</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">Payload Status</span>
            <span className="font-medium text-slate-100">{payloadStatusLabel}</span>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Telemetry Connection Status</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {simState === 'running' ? '● Live Link' : '● Ready'}
            </span>
            <span className="font-mono text-xs text-cyan-400 ml-auto tabular-nums">
              SNR {currentSample.snrDb.toFixed(1)} dB
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">S-Band 2.24 GHz</span>
            <span className="font-mono text-slate-200 tabular-nums">{telemetryLinkLabel}</span>
          </div>
        </div>
      </div>

      {/* Animated 7-Phase Mission Timeline */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Animated Conceptual Flight Timeline
            </h3>
            <p className="text-xs text-slate-400">
              7-stage sub-orbital atmospheric profiling sequence (0 – 300 s simulated mission window)
            </p>
          </div>
          <div className="font-mono text-xs text-cyan-300 tabular-nums">
            Progress: {progressPct.toFixed(1)}% · Phase {phaseDef.index} of 7 ({phaseDef.shortLabel})
          </div>
        </div>

        {/* Animated Progress Track */}
        <div className="relative h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 via-sky-400 to-orange-400 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {FLIGHT_PHASES.map((phase) => {
            const isCurrent = phase.id === currentSample.phase;
            const isCompleted = missionTimeSec >= phase.endSec;
            return (
              <div
                key={phase.id}
                className={`rounded-lg p-3 border transition-colors ${
                  isCurrent
                    ? 'bg-cyan-500/15 border-cyan-500/60'
                    : isCompleted
                      ? 'bg-slate-900/90 border-slate-700/80'
                      : 'bg-slate-950/60 border-slate-800/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={isCurrent ? 'text-cyan-300 font-semibold' : 'text-slate-400'}>
                    0{phase.index}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {phase.startSec}s–{phase.endSec}s
                  </span>
                </div>
                <p
                  className={`text-xs font-semibold mt-1 truncate ${
                    isCurrent ? 'text-white' : isCompleted ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {phase.shortLabel}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                  {phase.altitudeRange}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Environmental Snapshot + Telemetry Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Altitude vs Time Chart */}
        <div className="xl:col-span-2 aero-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Simulated Altitude Trajectory (km)
              </h3>
              <p className="text-xs text-slate-400">
                Real-time vertical profile across Troposphere, Tropopause, and Stratosphere
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulation')}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Open Full Simulator <ArrowRight className="w-3.5 h-3.5" />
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
                  domain={[0, 55]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${Number(value).toFixed(2)} km`, 'Simulated Altitude']}
                  labelFormatter={(l) => `Mission Time: T+${l}s`}
                />
                <Area
                  type="monotone"
                  dataKey="altitudeKm"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#dashAltGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Atmospheric Readout Stack */}
        <div className="aero-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Live Simulated Payload Readings
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Latest packet #{currentSample.packetId} · Downrange {currentSample.downrangeKm} km
            </p>
          </div>

          <div className="divide-y divide-slate-800/80">
            {[
              {
                label: 'Temperature',
                value:
                  currentSample.temperatureC !== null
                    ? `${currentSample.temperatureC.toFixed(1)} °C`
                    : 'Disabled',
                tone: 'text-cyan-300',
              },
              {
                label: 'Atmospheric Pressure',
                value:
                  currentSample.pressureHpa !== null
                    ? `${currentSample.pressureHpa.toFixed(1)} hPa`
                    : 'Disabled',
                tone: 'text-sky-300',
              },
              {
                label: 'Relative Humidity',
                value:
                  currentSample.humidityPct !== null
                    ? `${currentSample.humidityPct.toFixed(1)} % RH`
                    : 'Disabled',
                tone: 'text-emerald-300',
              },
              {
                label: 'Air Quality Index',
                value:
                  currentSample.airQualityAqi !== null
                    ? `${currentSample.airQualityAqi} AQI (${currentSample.pm25UgM3?.toFixed(1)} µg/m³)`
                    : 'Disabled',
                tone: 'text-orange-300',
              },
              {
                label: 'UV Solar Intensity',
                value:
                  currentSample.uvIndex !== null
                    ? `${currentSample.uvIndex.toFixed(1)} UV (${currentSample.uvWm2?.toFixed(1)} W/m²)`
                    : 'Disabled',
                tone: 'text-amber-300',
              },
              {
                label: 'Axial Acceleration',
                value:
                  currentSample.accelerationG !== null
                    ? `${currentSample.accelerationG.toFixed(2)} G`
                    : 'Disabled',
                tone: 'text-slate-100',
              },
            ].map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-400">{row.label}</span>
                <span className={`font-mono font-semibold tabular-nums ${row.tone}`}>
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
            Inspect & Toggle Payload Sensors
          </button>
        </div>
      </div>

      {/* Secondary Row: Temperature & Pressure Curve + Quick Module Launchers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 aero-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Temperature (°C) & UV Index Stream
              </h3>
              <p className="text-xs text-slate-400">
                Synchronized thermal cooling and stratospheric UV radiance evolution
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Atmospheric Analysis <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis
                  yAxisId="temp"
                  stroke="#22d3ee"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}°C`}
                />
                <YAxis
                  yAxisId="uv"
                  orientation="right"
                  stroke="#f59e0b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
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
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temperatureC"
                  name="Temperature (°C)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="uv"
                  type="monotone"
                  dataKey="uvIndex"
                  name="UV Index"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Direct Workspace Jumps */}
        <div className="aero-panel rounded-xl p-5 flex flex-col justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Mission Control Subsystems
          </h3>
          <div className="space-y-2.5">
            {[
              {
                id: 'rocket3d' as ModuleId,
                title: '3D Sounding Rocket Model',
                desc: '360° structural inspection & payload cutaway',
                icon: Box,
              },
              {
                id: 'ai' as ModuleId,
                title: 'AI Atmospheric Interpretation',
                desc: 'Trend summaries, anomaly checks & confidence',
                icon: Sparkles,
              },
              {
                id: 'telemetry' as ModuleId,
                title: 'Telemetry Ground Station',
                desc: 'Live packet counter, RSSI link & log stream',
                icon: Radio,
              },
              {
                id: 'payload' as ModuleId,
                title: 'Payload Configuration',
                desc: 'Mass budget, power draw & sampling intervals',
                icon: Cpu,
              },
              {
                id: 'sensors' as ModuleId,
                title: 'Environmental Sensor Array',
                desc: 'Individual sensor toggles & historical plots',
                icon: Thermometer,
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
