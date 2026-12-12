import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  FLIGHT_PHASES,
  MISSION_DURATION_SEC,
  PEAK_SIMULATED_ALTITUDE_M,
  formatMissionTime,
  getPhaseDefinition,
} from '../data/atmosphereModel';
import { SimulationState, TelemetryPoint } from '../types/mission';

interface FlightSimulationModuleProps {
  simState: SimulationState;
  missionTimeSec: number;
  simSpeed: number;
  anomalyInjected: boolean;
  onToggleAnomaly: () => void;
  onSetSimSpeed: (speed: number) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onLoadFullInstant: () => void;
  onSaveMission: () => void;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  lastSavedMessage: string | null;
}

export const FlightSimulationModule: React.FC<FlightSimulationModuleProps> = ({
  simState,
  missionTimeSec,
  simSpeed,
  anomalyInjected,
  onToggleAnomaly,
  onSetSimSpeed,
  onStart,
  onPause,
  onResume,
  onReset,
  onLoadFullInstant,
  onSaveMission,
  currentSample,
  telemetry,
  lastSavedMessage,
}) => {
  const phaseDef = getPhaseDefinition(currentSample.phase);
  const chartData = telemetry.length > 0 ? telemetry : [currentSample];

  // Build SVG path for conceptual parabolic trajectory (x: 40..660, y: 240..30)
  const mapX = (downrangeKm: number) => 48 + (downrangeKm / 25) * 604;
  const mapY = (altKm: number) => 242 - (altKm / 55) * 204;

  // Theoretical reference arc
  const refPathPoints: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const u = i / 50;
    const xKm = 24.6 * u;
    const altKm = 50.2 * Math.sin(u * Math.PI);
    refPathPoints.push(`${i === 0 ? 'M' : 'L'} ${mapX(xKm).toFixed(1)} ${mapY(altKm).toFixed(1)}`);
  }

  // Traced live simulated path
  const livePathPoints = chartData.map(
    (p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.downrangeKm).toFixed(1)} ${mapY(p.altitudeKm).toFixed(1)}`
  );

  const rocketX = mapX(currentSample.downrangeKm);
  const rocketY = mapY(currentSample.altitudeKm);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 04 · Educational Sub-Orbital Flight Profile Simulator
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Rocket Flight Simulation
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Step through all seven conceptual sounding rocket flight phases from pre-launch pad
            checks through 50.2 km simulated apogee and parachute recovery. All flight values are
            mathematically simulated for educational study.
          </p>
        </div>
        <div className="text-xs font-mono text-orange-300">
          Simulated Educational Telemetry · Peak Model Altitude {(PEAK_SIMULATED_ALTITUDE_M / 1000).toFixed(1)} km
        </div>
      </div>

      {/* Simulation Controls Bar */}
      <div className="aero-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {simState === 'idle' || simState === 'completed' ? (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Simulation
            </button>
          ) : simState === 'running' ? (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 text-slate-950 font-semibold text-sm hover:bg-orange-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-4 h-4 fill-current" />
              Pause Simulation
            </button>
          ) : (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume Simulation
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Simulation
          </button>

          <button
            type="button"
            onClick={onLoadFullInstant}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
          >
            <FastForward className="w-4 h-4" />
            Complete Instant Run
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Speed selector */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400">Speed</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
              {[1, 2, 5, 10].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onSetSimSpeed(sp)}
                  className={`px-2 py-1 rounded font-mono tabular-nums cursor-pointer ${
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

          {/* Anomaly Injection Toggle for AI Testing */}
          <button
            type="button"
            onClick={onToggleAnomaly}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              anomalyInjected
                ? 'border-orange-500/60 bg-orange-500/15 text-orange-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {anomalyInjected ? 'Simulated Anomaly: Armed' : 'Inject Sensor Anomaly'}
          </button>

          <button
            type="button"
            onClick={onSaveMission}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Save Mission
          </button>
        </div>
      </div>

      {lastSavedMessage && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-200 font-mono">
          {lastSavedMessage}
        </div>
      )}

      {/* Animated 2D Flight Trajectory Visualizer + Live Kinematics Readout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 aero-panel rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Animated Simulated Flight Trajectory
              </h3>
              <p className="text-xs text-slate-400">
                Simulated altitude vs. downrange distance across atmospheric layers
              </p>
            </div>
            <div className="font-mono text-xs text-cyan-300 tabular-nums">
              {formatMissionTime(missionTimeSec)} · {currentSample.altitudeKm.toFixed(2)} km Alt ·{' '}
              {currentSample.downrangeKm.toFixed(1)} km Range
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-lg bg-[#050914] border border-slate-800/90">
            <svg viewBox="0 0 700 280" className="w-full h-auto block">
              {/* Atmospheric Strata Bands */}
              <rect x="48" y={mapY(55)} width="604" height={mapY(20) - mapY(55)} fill="rgba(6, 182, 212, 0.05)" />
              <rect x="48" y={mapY(20)} width="604" height={mapY(11) - mapY(20)} fill="rgba(56, 189, 248, 0.06)" />
              <rect x="48" y={mapY(11)} width="604" height={mapY(0) - mapY(11)} fill="rgba(249, 115, 22, 0.05)" />

              {/* Altitude Grid Lines */}
              {[0, 11, 20, 35, 50].map((alt) => (
                <g key={alt}>
                  <line
                    x1="48"
                    y1={mapY(alt)}
                    x2="652"
                    y2={mapY(alt)}
                    stroke="#1e293b"
                    strokeDasharray={alt === 0 ? undefined : '4 4'}
                  />
                  <text
                    x="42"
                    y={mapY(alt) + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {alt} km
                  </text>
                </g>
              ))}

              {/* Atmospheric Layer Labels */}
              <text x="646" y={mapY(44)} textAnchor="end" fill="#67e8f9" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                STRATOSPHERE (20–50 km)
              </text>
              <text x="646" y={mapY(15)} textAnchor="end" fill="#7dd3fc" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                TROPOPAUSE (11–20 km)
              </text>
              <text x="646" y={mapY(5)} textAnchor="end" fill="#fdba74" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                TROPOSPHERE (0–11 km)
              </text>

              {/* Dashed Conceptual Reference Corridor */}
              <path
                d={refPathPoints.join(' ')}
                fill="none"
                stroke="#334155"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />

              {/* Live Simulated Path */}
              {livePathPoints.length > 1 && (
                <path
                  d={livePathPoints.join(' ')}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Apogee Marker */}
              <circle cx={mapX(12.3)} cy={mapY(50.2)} r="3.5" fill="#fb923c" />
              <text
                x={mapX(12.3)}
                y={mapY(50.2) - 9}
                textAnchor="middle"
                fill="#fdba74"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                Simulated Apogee 50.2 km
              </text>

              {/* Parachute Icon during Recovery Phase */}
              {currentSample.phase === 'recovery' && (
                <g transform={`translate(${rocketX}, ${rocketY - 14})`}>
                  <path
                    d="M -11 0 A 11 10 0 0 1 11 0 Z"
                    fill="#f97316"
                    fillOpacity="0.85"
                    stroke="#fed7aa"
                    strokeWidth="1"
                  />
                  <line x1="-8" y1="0" x2="0" y2="12" stroke="#cbd5e1" strokeWidth="0.9" />
                  <line x1="8" y1="0" x2="0" y2="12" stroke="#cbd5e1" strokeWidth="0.9" />
                </g>
              )}

              {/* Live Rocket Marker */}
              <g transform={`translate(${rocketX}, ${rocketY})`}>
                <circle r="10" fill="#06b6d4" fillOpacity="0.18" />
                <circle r="4.5" fill="#22d3ee" stroke="#ffffff" strokeWidth="1.5" />
              </g>

              {/* Launch & Recovery X Axis Labels */}
              <text x="48" y="264" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                Launch Pad (0 km)
              </text>
              <text x="350" y="264" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
                Simulated Downrange Distance (km)
              </text>
              <text x="652" y="264" textAnchor="end" fill="#fb923c" fontSize="10" fontFamily="JetBrains Mono, monospace">
                Recovery Zone (~24.6 km)
              </text>
            </svg>
          </div>
        </div>

        {/* 7 Flight Phases Live Status List */}
        <div className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Conceptual Flight Phases
            </h3>
            <span className="font-mono text-xs text-cyan-400 tabular-nums">
              {missionTimeSec.toFixed(0)}s / {MISSION_DURATION_SEC}s
            </span>
          </div>
          <div className="space-y-2">
            {FLIGHT_PHASES.map((p) => {
              const isActive = p.id === currentSample.phase;
              const isDone = missionTimeSec >= p.endSec;
              return (
                <div
                  key={p.id}
                  className={`p-2.5 rounded-lg border text-xs transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 border-cyan-500/60'
                      : isDone
                        ? 'bg-slate-900/80 border-slate-800 text-slate-300'
                        : 'bg-slate-950/50 border-slate-800/60 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className={isActive ? 'text-cyan-300 font-semibold' : ''}>
                      {p.index}. {p.label}
                    </span>
                    <span className="tabular-nums">
                      {p.startSec}–{p.endSec}s
                    </span>
                  </div>
                  {isActive && (
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{p.description}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Altitude vs Time + Velocity & Acceleration Dynamic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aero-panel rounded-xl p-5">
          <div className="mb-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Simulated Altitude vs. Time
            </h3>
            <p className="text-xs text-slate-400">
              Current Phase: {phaseDef.label} · Simulated values clearly demarcated
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="simAltGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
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
                  domain={[0, 55]}
                  tickFormatter={(v) => `${v} km`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine x={125} stroke="#fb923c" strokeDasharray="3 3" />
                <Area
                  type="monotone"
                  dataKey="altitudeKm"
                  name="Simulated Altitude (km)"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  fill="url(#simAltGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-5">
          <div className="mb-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Simulated Vertical Velocity (m/s) & Acceleration (G)
            </h3>
            <p className="text-xs text-slate-400">
              Conceptual kinematic profile including apogee micro-G window and canopy deceleration
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis
                  yAxisId="vel"
                  stroke="#38bdf8"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  yAxisId="acc"
                  orientation="right"
                  stroke="#fb923c"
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
                <ReferenceLine yAxisId="vel" y={0} stroke="#475569" strokeDasharray="3 3" />
                <Line
                  yAxisId="vel"
                  type="monotone"
                  dataKey="verticalVelocityMs"
                  name="Vertical Velocity (m/s)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="acc"
                  type="monotone"
                  dataKey="accelerationG"
                  name="Acceleration (G)"
                  stroke="#fb923c"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
