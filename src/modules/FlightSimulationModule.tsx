import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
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
  ANOMALY_MODE_META,
  LAUNCH_RANGES,
  VEHICLE_PRESETS,
  formatMissionTime,
  getLaunchRange,
  getMetEventsForVehicle,
  getVehiclePreset,
} from '../data/atmosphereModel';
import {
  AnomalyMode,
  LaunchRangeId,
  SimulationState,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface FlightSimulationModuleProps {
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
  onReset: () => void;
  onLoadFullInstant: () => void;
  onSaveMission: () => void;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  lastSavedMessage: string | null;
}

export const FlightSimulationModule: React.FC<FlightSimulationModuleProps> = ({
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
  onReset,
  onLoadFullInstant,
  onSaveMission,
  currentSample,
  telemetry,
  lastSavedMessage,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);
  const chartData = telemetry.length > 0 ? telemetry : [currentSample];

  const maxAltScale =
    vehiclePresetId === 'lpsc-methalox-demo' ? 660 : vehiclePresetId === 'rh-560-mk3' ? 500 : 130;
  const maxRangeScale =
    vehiclePresetId === 'lpsc-methalox-demo' ? 440 : vehiclePresetId === 'rh-560-mk3' ? 225 : 75;

  const mapX = (downrangeKm: number) => 54 + (Math.min(maxRangeScale, downrangeKm) / maxRangeScale) * 596;
  const mapY = (altKm: number) => 248 - (Math.min(maxAltScale, altKm) / maxAltScale) * 214;

  // Nominal reference parabola
  const refPathPoints: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const u = i / 50;
    const xKm = (maxRangeScale * 0.95) * u;
    const altKm = vehicle.apogeeTargetKm * Math.sin(u * Math.PI);
    refPathPoints.push(`${i === 0 ? 'M' : 'L'} ${mapX(xKm).toFixed(1)} ${mapY(altKm).toFixed(1)}`);
  }

  const livePathPoints = chartData.map(
    (p, idx) =>
      `${idx === 0 ? 'M' : 'L'} ${mapX(p.downrangeKm).toFixed(1)} ${mapY(p.altitudeKm).toFixed(1)}`
  );

  const rocketX = mapX(currentSample.downrangeKm);
  const rocketY = mapY(currentSample.altitudeKm);

  const yTicks =
    vehiclePresetId === 'lpsc-methalox-demo'
      ? [0, 85, 220, 420, 620]
      : vehiclePresetId === 'rh-560-mk3'
        ? [0, 85, 200, 350, 470]
        : [0, 11, 50, 85, 116];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 04 · Two-Stage Flight Dynamics & MET Event Sequencer
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Rohini Flight Dynamics Simulation
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Configure ISRO Rohini sounding rocket parameters, select TERLS or SDSC SHAR range
            geometry, inject LPSC transducer anomalies, and trace live sub-orbital dynamics from T-0
            Ignition to Splashdown.
          </p>
        </div>
        <div className="text-xs font-mono text-orange-300 tabular-nums">
          {vehicle.designation} · Isp {vehicle.specificImpulseSec}s · PMF {(vehicle.propellantMassFraction * 100).toFixed(0)}% · Target {vehicle.apogeeTargetKm} km
        </div>
      </div>

      {/* Vehicle, Range, Anomaly & Playback Controls */}
      <div className="aero-panel rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Launch Vehicle Preset</span>
            <select
              value={vehiclePresetId}
              onChange={(e) => onSelectVehicle(e.target.value as VehiclePresetId)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {Object.values(VEHICLE_PRESETS).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.apogeeTargetKm} km Apogee)
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-mono">ISRO Launch Range</span>
            <select
              value={launchRangeId}
              onChange={(e) => onSelectRange(e.target.value as LaunchRangeId)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {Object.values(LAUNCH_RANGES).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-mono flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
              Transducer Anomaly Injection
            </span>
            <select
              value={anomalyMode}
              onChange={(e) => onSelectAnomalyMode(e.target.value as AnomalyMode)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-orange-500"
            >
              {(Object.keys(ANOMALY_MODE_META) as AnomalyMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {ANOMALY_MODE_META[mode].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {simState === 'idle' || simState === 'completed' ? (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Launch Sequence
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
              Reset
            </button>

            <button
              type="button"
              onClick={onLoadFullInstant}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-4 h-4" />
              Run Full Profile Instant
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400">Playback</span>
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

            <button
              type="button"
              onClick={onSaveMission}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Archive Flight
            </button>
          </div>
        </div>
      </div>

      {lastSavedMessage && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-200 font-mono">
          {lastSavedMessage}
        </div>
      )}

      {/* Explicit Four-Regime Flight & Dual-Event Parachute Recovery Tracker */}
      <div className="aero-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-display text-sm font-bold text-slate-100">
            Four-Regime Flight &amp; Dual-Event Parachute Recovery Sequencer
          </span>
          <span className="font-mono text-cyan-300 tabular-nums">
            Live Alt: {currentSample.altitudeM.toLocaleString()} m AGL · V_z:{' '}
            {currentSample.verticalVelocityMs >= 0 ? '+' : ''}
            {currentSample.verticalVelocityMs.toFixed(1)} m/s
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(() => {
            const isBoost = missionTimeSec <= vehicle.sustainerBurnEndSec;
            const isCoast =
              missionTimeSec > vehicle.sustainerBurnEndSec &&
              missionTimeSec < vehicle.apogeeTimeSec;
            const isMain =
              missionTimeSec >= vehicle.apogeeTimeSec && currentSample.altitudeM <= 450;
            const isDrogue =
              missionTimeSec >= vehicle.apogeeTimeSec && currentSample.altitudeM > 450;

            const regimes = [
              {
                id: 'boost',
                label: '1. Boost Phase',
                sub: `T+0s → T+${vehicle.sustainerBurnEndSec}s Powered`,
                metric: 'Stage 1 & 2 Burn',
                active: isBoost,
                done: missionTimeSec > vehicle.sustainerBurnEndSec,
                tone: 'border-orange-500/60 bg-orange-500/15 text-orange-200',
              },
              {
                id: 'coast',
                label: '2. Unpowered Coast Phase',
                sub: `T+${vehicle.sustainerBurnEndSec}s → T+${vehicle.apogeeTimeSec}s`,
                metric: `Ballistic → ${vehicle.apogeeTargetKm} km`,
                active: isCoast,
                done: missionTimeSec >= vehicle.apogeeTimeSec,
                tone: 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200',
              },
              {
                id: 'drogue',
                label: '3. Apogee Drogue Chute',
                sub: 'High-Altitude Stabilization',
                metric: 'Target Descent −18.0 m/s',
                active: isDrogue,
                done: isMain || missionTimeSec >= vehicle.splashdownSec,
                tone: 'border-amber-500/60 bg-amber-500/15 text-amber-200',
              },
              {
                id: 'main',
                label: '4. Main Parachute @ 450 m AGL',
                sub: 'Barometric Trigger ≤ 450 m',
                metric: 'Touchdown Rate −5.2 m/s',
                active: isMain,
                done: missionTimeSec >= vehicle.splashdownSec,
                tone: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200',
              },
            ];

            return regimes.map((reg) => (
              <div
                key={reg.id}
                className={`rounded-lg p-3 border text-xs transition-colors ${
                  reg.active
                    ? reg.tone
                    : reg.done
                      ? 'bg-slate-900/90 border-slate-700/80 text-slate-200'
                      : 'bg-slate-950/60 border-slate-800/70 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="font-semibold">
                    {reg.active ? '● ACTIVE REGIME' : reg.done ? '✓ COMPLETE' : 'ARMED'}
                  </span>
                  <span>{reg.sub}</span>
                </div>
                <p className="font-display text-sm font-bold mt-1">{reg.label}</p>
                <p className="font-mono text-[11px] opacity-85 mt-0.5 tabular-nums">{reg.metric}</p>
              </div>
            ));
          })()}
        </div>
      </div>

      {/* Animated Sub-Orbital Flight Trajectory + MET Sequencer */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 aero-panel rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Sub-Orbital Trajectory Corridor ({range.code} → {range.recoveryZone})
              </h3>
              <p className="text-xs text-slate-400">
                Simulated altitude vs. downrange across Troposphere, Stratosphere, Mesosphere & Thermosphere
              </p>
            </div>
            <div className="font-mono text-xs text-cyan-300 tabular-nums">
              {formatMissionTime(missionTimeSec)} · {currentSample.altitudeKm.toFixed(1)} km Alt · M {currentSample.machNumber.toFixed(2)}
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-lg bg-[#050914] border border-slate-800/90">
            <svg viewBox="0 0 700 284" className="w-full h-auto block">
              {/* Atmospheric Layer Bands */}
              <rect x="54" y={mapY(maxAltScale)} width="596" height={Math.max(0, mapY(85) - mapY(maxAltScale))} fill="rgba(6, 182, 212, 0.06)" />
              <rect x="54" y={mapY(85)} width="596" height={Math.max(0, mapY(50) - mapY(85))} fill="rgba(56, 189, 248, 0.07)" />
              <rect x="54" y={mapY(50)} width="596" height={Math.max(0, mapY(0) - mapY(50))} fill="rgba(249, 115, 22, 0.06)" />

              {/* Altitude Grid Lines */}
              {yTicks.map((alt) => (
                <g key={alt}>
                  <line
                    x1="54"
                    y1={mapY(alt)}
                    x2="650"
                    y2={mapY(alt)}
                    stroke="#1e293b"
                    strokeDasharray={alt === 0 ? undefined : '4 4'}
                  />
                  <text
                    x="48"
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
              <text x="644" y={mapY(maxAltScale * 0.82)} textAnchor="end" fill="#67e8f9" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                THERMOSPHERE (&gt;85 km)
              </text>
              <text x="644" y={mapY(67)} textAnchor="end" fill="#7dd3fc" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                MESOSPHERE (50–85 km)
              </text>
              <text x="644" y={mapY(22)} textAnchor="end" fill="#fdba74" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                TROPO / STRATOSPHERE (0–50 km)
              </text>

              {/* Dashed Nominal Trajectory Envelope */}
              <path
                d={refPathPoints.join(' ')}
                fill="none"
                stroke="#475569"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />

              {/* Live Traced Trajectory */}
              {livePathPoints.length > 1 && (
                <path
                  d={livePathPoints.join(' ')}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Apogee Target Marker */}
              <circle cx={mapX(maxRangeScale * 0.475)} cy={mapY(vehicle.apogeeTargetKm)} r="3.5" fill="#fb923c" />
              <text
                x={mapX(maxRangeScale * 0.475)}
                y={mapY(vehicle.apogeeTargetKm) - 9}
                textAnchor="middle"
                fill="#fdba74"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                Nominal Apogee {vehicle.apogeeTargetKm} km
              </text>

              {/* Live Vehicle Marker */}
              <g transform={`translate(${rocketX}, ${rocketY})`}>
                <circle r="10" fill="#06b6d4" fillOpacity="0.2" />
                <circle r="4.5" fill="#22d3ee" stroke="#ffffff" strokeWidth="1.5" />
              </g>

              {/* Range Axis Footer */}
              <text x="54" y="270" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {range.code} Pad (0 km)
              </text>
              <text x="352" y="270" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono, monospace">
                Downrange Ground Track (km · Azimuth {range.launchAzimuthDeg}°)
              </text>
              <text x="650" y="270" textAnchor="end" fill="#fb923c" fontSize="10" fontFamily="JetBrains Mono, monospace">
                Splashdown (~{Math.round(maxRangeScale * 0.95)} km)
              </text>
            </svg>
          </div>
        </div>

        {/* MET Event Sequencer Panel */}
        <div className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="font-display text-base font-semibold text-slate-100">
              MET Event Sequencer
            </h3>
            <span className="font-mono text-xs text-cyan-400 tabular-nums">
              {missionTimeSec.toFixed(0)}s / {vehicle.missionDurationSec}s
            </span>
          </div>
          <div className="space-y-2">
            {metEvents.map((evt, idx) => {
              const nextEvt = metEvents[idx + 1];
              const reached = missionTimeSec >= evt.timeSec;
              const active = reached && (!nextEvt || missionTimeSec < nextEvt.timeSec);
              return (
                <div
                  key={evt.id}
                  className={`p-2.5 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-500/60'
                      : reached
                        ? 'bg-slate-900/80 border-slate-800 text-slate-200'
                        : 'bg-slate-950/50 border-slate-800/60 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className={active ? 'text-cyan-300 font-semibold' : ''}>
                      {evt.code} · {evt.label}
                    </span>
                    <span className="tabular-nums text-[11px]">{evt.nominalAltitudeKm} km</span>
                  </div>
                  {active && (
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{evt.detail}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* LPSC Propulsion & Flight Dynamics Multi-Channel Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aero-panel rounded-xl p-5">
          <div className="mb-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Chamber Pressure Pc (bar) & Dynamic Pressure Q_max (kPa)
            </h3>
            <p className="text-xs text-slate-400">
              Two-stage burn pressure envelope paired with max aerodynamic load passage
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData.filter((d) => d.timeSec <= vehicle.sustainerBurnEndSec + 55)}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="pcGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#fb923c" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#fb923c" stopOpacity={0.02} />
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
                  yAxisId="pc"
                  stroke="#fb923c"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}`}
                />
                <YAxis
                  yAxisId="q"
                  orientation="right"
                  stroke="#22d3ee"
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
                <ReferenceLine yAxisId="pc" x={vehicle.stageSepSec} stroke="#94a3b8" strokeDasharray="3 3" />
                <Area
                  yAxisId="pc"
                  type="monotone"
                  dataKey="chamberPressureBar"
                  name="Pc Raw (bar)"
                  stroke="#fb923c"
                  strokeWidth={2}
                  fill="url(#pcGrad)"
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="q"
                  type="monotone"
                  dataKey="dynamicPressureKpa"
                  name="Dynamic Pressure Q (kPa)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="aero-panel rounded-xl p-5">
          <div className="mb-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Mach Number, Axial G-Load & Lateral G-Load
            </h3>
            <p className="text-xs text-slate-400">
              Supersonic/hypersonic staging profile and structural vibration tracking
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
                  yAxisId="g"
                  stroke="#38bdf8"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  yAxisId="mach"
                  orientation="right"
                  stroke="#34d399"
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
                  yAxisId="mach"
                  type="monotone"
                  dataKey="machNumber"
                  name="Mach Number"
                  stroke="#34d399"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="g"
                  type="monotone"
                  dataKey="accelerationG"
                  name="Axial Load (G)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="g"
                  type="monotone"
                  dataKey="lateralG"
                  name="Lateral Vibration (G)"
                  stroke="#f97316"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Synchronized Barometric Altitude h(t) & Vertical Velocity V_z(t) Plot */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Simultaneous Barometric Altitude h(t) (km) &amp; Vertical Velocity V_z(t) (m/s)
            </h3>
            <p className="text-xs text-slate-400">
              Tracks powered Boost, Unpowered Coast, Apogee Drogue stabilization (−18 m/s), and 450 m AGL Main Chute touchdown (−5.2 m/s)
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400">
            Cyan = h(t) (km) · Orange = V_z(t) (m/s)
          </span>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="simAltDualGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="timeSec"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `T+${v}s`}
              />
              <YAxis
                yAxisId="alt"
                stroke="#22d3ee"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v} km`}
              />
              <YAxis
                yAxisId="vz"
                orientation="right"
                stroke="#fb923c"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v} m/s`}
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
              <ReferenceLine
                yAxisId="alt"
                x={vehicle.sustainerBurnEndSec}
                stroke="#fb923c"
                strokeDasharray="3 3"
              />
              <ReferenceLine
                yAxisId="alt"
                x={vehicle.apogeeTimeSec}
                stroke="#fbbf24"
                strokeDasharray="3 3"
              />
              <Area
                yAxisId="alt"
                type="monotone"
                dataKey="altitudeKm"
                name="Barometric Altitude h(t) (km)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                fill="url(#simAltDualGrad)"
                isAnimationActive={false}
              />
              <Line
                yAxisId="vz"
                type="monotone"
                dataKey="verticalVelocityMs"
                name="Vertical Velocity V_z(t) (m/s)"
                stroke="#fb923c"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
