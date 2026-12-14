import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Compass, Cpu, Flame, ShieldCheck, Zap } from 'lucide-react';
import {
  LiveTelemetryFrame,
  SimulationParams,
  TmrChannelId,
  TmrFaultMode,
  ValveStates,
  WORKBENCH_VEHICLES,
} from '../engine/flightPhysicsEngine';

interface StabilityPropulsionLabProps {
  params: SimulationParams;
  currentFrame: LiveTelemetryFrame;
  history: LiveTelemetryFrame[];
  onUpdateParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  onToggleValve: (key: keyof ValveStates) => void;
  onInjectFault: (channel: TmrChannelId, mode: TmrFaultMode) => void;
}

export const StabilityPropulsionLab: React.FC<StabilityPropulsionLabProps> = ({
  params,
  currentFrame,
  history,
  onUpdateParam,
  onToggleValve,
  onInjectFault,
}) => {
  const vehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const stab = currentFrame.stability;
  const tmr = currentFrame.tmr;

  // 2D OpenRocket-Style Cross-Section Coordinate Mapping
  const svgW = 780;
  const svgH = 240;
  const rStartX = 68;
  const rLenPx = 630;
  const centerY = 114;
  const bodyHalfH =
    params.vehicleId === 'lpsc-methalox'
      ? 28
      : params.vehicleId === 'hlvm3-gaganyaan'
        ? 26
        : params.vehicleId === 'rh-560-mk3'
          ? 24
          : 18;

  const mapX = (mm: number) => rStartX + (mm / vehicle.lengthMm) * rLenPx;
  const noseTipX = rStartX;
  const noseBaseX = mapX(vehicle.noseLengthMm);
  const aftEndX = rStartX + rLenPx;

  const finRootPx = (vehicle.finRootChordMm / vehicle.lengthMm) * rLenPx;
  const finTipPx = (vehicle.finTipChordMm / vehicle.lengthMm) * rLenPx;
  const finSpanPx = Math.min(68, Math.max(20, (params.finSpanMm / vehicle.diameterMm) * bodyHalfH * 1.48));
  const finSweepPx = Math.min(finRootPx * 1.2, Math.tan((vehicle.finSweepDeg * Math.PI) / 180) * finSpanPx);
  const finLeX = aftEndX - finRootPx - 8;

  const cgPx = mapX(stab.xCgMm);
  const cpPx = mapX(stab.xCpMm);

  // Live propellant grain depletion graphic (shrinks forward as propellant burns in 60 FPS flight!)
  const grainStartX = mapX(vehicle.lengthMm * 0.4);
  const grainFullW = aftEndX - 18 - grainStartX;
  const grainRemW = Math.max(0, grainFullW * stab.propellantFractionRemaining);

  // Recent 90 frames for responsive 60 FPS TMR oscilloscope
  const oscWindow = history.slice(-90).map((f) => ({
    t: Number(f.timeSec.toFixed(1)),
    frame: f.frameIndex,
    ptA: f.tmr.ptA,
    ptB: f.tmr.ptB,
    ptC: f.tmr.ptC,
    voted: f.tmr.votedPcBar,
    kalman: f.tmr.kalmanPcBar,
    ema: f.tmr.emaPcBar,
  }));

  const smTone =
    stab.status === 'NOMINAL'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : stab.status === 'OVER_STABLE'
        ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
        : 'text-rose-400 border-rose-500/50 bg-rose-500/15';

  return (
    <div className="space-y-6">
      {/* SECTION 1: INTERACTIVE OPENROCKET-STYLE CG / CP STATIC STABILITY ANALYZER */}
      <section className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-50">
                Interactive CG / CP Static Stability Analyzer ({vehicle.designation})
              </h2>
              <p className="text-xs text-slate-400">
                Live Barrowman aerodynamic center of pressure (X_CP) and real-time depleting center
                of gravity (X_CG) coupled directly to the 60 FPS trajectory solver.
              </p>
            </div>
          </div>

          <div className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold tabular-nums ${smTone}`}>
            {stab.status === 'NOMINAL'
              ? `● NOMINAL STATIC MARGIN · ${stab.staticMarginCal.toFixed(2)} cal`
              : stab.status === 'OVER_STABLE'
                ? `▲ OVER-STABLE (WEATHERCOCKING) · ${stab.staticMarginCal.toFixed(2)} cal`
                : `✖ UNSTABLE AIRFRAME (<1.0 cal) · ${stab.staticMarginCal.toFixed(2)} cal`}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Left 8 Cols: 2D Rocket Cross-Section Schematic */}
          <div className="xl:col-span-8 rounded-lg bg-[#060913] border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-400">
              <span>
                Airframe: {(vehicle.lengthMm / 1000).toFixed(2)} m × {vehicle.diameterMm} mm Ø
              </span>
              <span>
                Propellant Remaining:{' '}
                <strong className="text-orange-300">
                  {(stab.propellantFractionRemaining * 100).toFixed(1)}%
                </strong>
              </span>
              <span>
                Liftoff T/W:{' '}
                <strong className={stab.liftoffTwRatio >= 5 ? 'text-emerald-400' : 'text-amber-300'}>
                  {stab.liftoffTwRatio.toFixed(2)} : 1
                </strong>
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block"
              role="img"
              aria-label="2D Rocket Cross-Section Schematic with live CG and CP markers"
            >
              {/* Centerline */}
              <line
                x1={26}
                y1={centerY}
                x2={svgW - 18}
                y2={centerY}
                stroke="#334155"
                strokeDasharray="6 4"
                strokeWidth="1"
              />

              {/* Top & Bottom Trapezoidal Fins (resizing dynamically with Fin Span slider!) */}
              <polygon
                points={`${finLeX},${centerY - bodyHalfH} ${finLeX + finSweepPx},${centerY - bodyHalfH - finSpanPx} ${finLeX + finSweepPx + finTipPx},${centerY - bodyHalfH - finSpanPx} ${finLeX + finRootPx},${centerY - bodyHalfH}`}
                fill="rgba(34, 211, 238, 0.22)"
                stroke="#22d3ee"
                strokeWidth="1.6"
              />
              <polygon
                points={`${finLeX},${centerY + bodyHalfH} ${finLeX + finSweepPx},${centerY + bodyHalfH + finSpanPx} ${finLeX + finSweepPx + finTipPx},${centerY + bodyHalfH + finSpanPx} ${finLeX + finRootPx},${centerY + bodyHalfH}`}
                fill="rgba(34, 211, 238, 0.22)"
                stroke="#22d3ee"
                strokeWidth="1.6"
              />

              {/* Ogive Nosecone */}
              <path
                d={`M ${noseTipX} ${centerY} Q ${noseTipX + (noseBaseX - noseTipX) * 0.45} ${centerY - bodyHalfH * 0.92}, ${noseBaseX} ${centerY - bodyHalfH} L ${noseBaseX} ${centerY + bodyHalfH} Q ${noseTipX + (noseBaseX - noseTipX) * 0.45} ${centerY + bodyHalfH * 0.92}, ${noseTipX} ${centerY} Z`}
                fill="#1e293b"
                stroke="#94a3b8"
                strokeWidth="1.6"
              />

              {/* Main Fuselage Tube */}
              <rect
                x={noseBaseX}
                y={centerY - bodyHalfH}
                width={aftEndX - noseBaseX}
                height={bodyHalfH * 2}
                fill="#0f172a"
                stroke="#94a3b8"
                strokeWidth="1.6"
              />

              {/* Payload & Avionics Bay Highlight */}
              <rect
                x={noseBaseX + 6}
                y={centerY - bodyHalfH + 4}
                width={grainStartX - noseBaseX - 18}
                height={bodyHalfH * 2 - 8}
                rx="3"
                fill="rgba(34, 211, 238, 0.14)"
                stroke="rgba(34, 211, 238, 0.4)"
                strokeWidth="1"
              />
              <text
                x={noseBaseX + 14}
                y={centerY + 4}
                fill="#67e8f9"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                PAYLOAD + AVIONICS ({params.payloadMassKg} kg)
              </text>

              {/* Depleting Propellant Grain / Tankage */}
              <rect
                x={grainStartX}
                y={centerY - bodyHalfH + 4}
                width={grainFullW}
                height={bodyHalfH * 2 - 8}
                rx="2"
                fill="rgba(15, 23, 42, 0.8)"
                stroke="#475569"
                strokeDasharray="3 3"
              />
              {grainRemW > 1 && (
                <rect
                  x={grainStartX}
                  y={centerY - bodyHalfH + 5}
                  width={grainRemW}
                  height={bodyHalfH * 2 - 10}
                  rx="2"
                  fill={vehicle.isLiquid ? 'rgba(56, 189, 248, 0.45)' : 'rgba(249, 115, 22, 0.45)'}
                  stroke={vehicle.isLiquid ? '#38bdf8' : '#fb923c'}
                  strokeWidth="1.2"
                />
              )}
              <text
                x={grainStartX + 10}
                y={centerY + 4}
                fill="#fed7aa"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {vehicle.isLiquid ? 'LOX + LCH4 TANKS' : 'HTPB COMPOSITE GRAIN'} (
                {Math.round(currentFrame.propellantRemainingKg)} kg)
              </text>

              {/* Exhaust Nozzle Bell */}
              <polygon
                points={`${aftEndX},${centerY - bodyHalfH * 0.55} ${aftEndX + 24},${centerY - bodyHalfH * 0.85} ${aftEndX + 24},${centerY + bodyHalfH * 0.85} ${aftEndX},${centerY + bodyHalfH * 0.55}`}
                fill="#1e293b"
                stroke="#f97316"
                strokeWidth="1.5"
              />

              {/* Static Margin Distance Bracket between X_CG and X_CP */}
              <line
                x1={cgPx}
                y1={centerY - bodyHalfH - 22}
                x2={cpPx}
                y2={centerY - bodyHalfH - 22}
                stroke={stab.status === 'UNSTABLE' ? '#fb7185' : '#34d399'}
                strokeWidth="2"
              />
              <text
                x={(cgPx + cpPx) / 2}
                y={centerY - bodyHalfH - 28}
                textAnchor="middle"
                fill={stab.status === 'UNSTABLE' ? '#fb7185' : '#34d399'}
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                SM = {stab.staticMarginCal.toFixed(2)} cal
              </text>

              {/* X_CG Marker (Blue/White Quadrant Circle) */}
              <g transform={`translate(${cgPx}, ${centerY})`}>
                <line x1="0" y1={-bodyHalfH - 24} x2="0" y2={bodyHalfH + 34} stroke="#38bdf8" strokeDasharray="3 3" strokeWidth="1.2" />
                <circle r="9" fill="#070910" stroke="#38bdf8" strokeWidth="2.2" />
                <path d="M 0 -9 A 9 9 0 0 1 9 0 L 0 0 Z" fill="#38bdf8" />
                <path d="M 0 9 A 9 9 0 0 1 -9 0 L 0 0 Z" fill="#38bdf8" />
                <text
                  x="0"
                  y={bodyHalfH + 50}
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  X_CG {(stab.xCgMm / 1000).toFixed(2)} m
                </text>
              </g>

              {/* X_CP Marker (Red/Orange Target Reticle) */}
              <g transform={`translate(${cpPx}, ${centerY})`}>
                <line x1="0" y1={-bodyHalfH - 24} x2="0" y2={bodyHalfH + 34} stroke="#f97316" strokeDasharray="3 3" strokeWidth="1.2" />
                <circle r="9" fill="#070910" stroke="#f97316" strokeWidth="2.2" />
                <circle r="3.5" fill="#f97316" />
                <text
                  x="0"
                  y={bodyHalfH + 50}
                  textAnchor="middle"
                  fill="#fb923c"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  X_CP {(stab.xCpMm / 1000).toFixed(2)} m
                </text>
              </g>
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <span>SM = (X_CP − X_CG) / D_body · Safe Range: 1.0–3.0 cal</span>
              <span className="tabular-nums">
                C_Nα: {stab.cnAlpha} /rad · Live Mass: {stab.totalMassKg} kg
              </span>
            </div>
          </div>

          {/* Right 4 Cols: Interactive Sliders (Fin Span, Payload Mass, Launch Elevation) */}
          <div className="xl:col-span-4 rounded-lg bg-[#090e1a] border border-slate-800 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <p className="text-xs font-mono text-cyan-300 font-semibold">
                Live Airframe &amp; Launch Rail Controls
              </p>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-300">Aerodynamic Fin Span</span>
                  <span className="text-cyan-300 font-bold">{params.finSpanMm} mm</span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={740}
                  step={10}
                  value={params.finSpanMm}
                  onChange={(e) => onUpdateParam('finSpanMm', Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500">
                  Larger fin span shifts X_CP aft and increases Static Margin &amp; drag.
                </p>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-300">Nose Payload Mass</span>
                  <span className="text-orange-300 font-bold">{params.payloadMassKg} kg</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={480}
                  step={5}
                  value={params.payloadMassKg}
                  onChange={(e) => onUpdateParam('payloadMassKg', Number(e.target.value))}
                  className="w-full accent-orange-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500">
                  Heavier nose payload pulls X_CG forward, raising stability while lowering apogee.
                </p>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-300">Launch Rail Elevation (80°–88°)</span>
                  <span className="text-emerald-300 font-bold">{params.launchElevationDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={88}
                  step={0.5}
                  value={params.launchElevationDeg}
                  onChange={(e) => onUpdateParam('launchElevationDeg', Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500">
                  Lower elevation increases downrange splashdown; steeper maximizes apogee.
                </p>
              </label>
            </div>

            {stab.status !== 'NOMINAL' && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  {stab.status === 'UNSTABLE'
                    ? 'Static Margin below 1.0 cal! Increase Fin Span or add Nose Payload Mass before ignition.'
                    : 'Static Margin exceeds 3.0 cal! High weathercocking sensitivity in upper-atmosphere wind shear.'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: INTERACTIVE LPSC P&ID PROPULSION & TMR TRANSDUCER LAB */}
      <section className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Flame className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-50">
                LPSC P&amp;ID Feedline &amp; Triple Modular Redundancy (TMR) Transducer Lab
              </h2>
              <p className="text-xs text-slate-400">
                Live PT-A / PT-B / PT-C chamber pressure transducers, Mid-Value Selection (MVS)
                voter, 1D Kalman &amp; EMA filters, and interactive feedline valves.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <ShieldCheck
              className={`w-4 h-4 ${tmr.isolatedChannel ? 'text-amber-400' : 'text-emerald-400'}`}
            />
            <span className={tmr.isolatedChannel ? 'text-amber-300 font-semibold' : 'text-emerald-400 font-semibold'}>
              {tmr.isolatedChannel
                ? `FAULT ISOLATED: ${tmr.isolatedChannel} IN ${tmr.isolationLatencyMs} ms (<20 ms SPEC)`
                : 'ALL 3 TMR CHANNELS NOMINAL'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 5 Cols: Interactive LPSC P&ID Valve Schematic & Fault Injection Switchboard */}
          <div className="xl:col-span-5 space-y-4">
            {/* Interactive Valve Matrix */}
            <div className="rounded-lg bg-[#060913] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                  LPSC Propellant Feedline P&amp;ID Valves
                </span>
                <span className="text-slate-400">Click valves to actuate live</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      key: 'movOpen' as keyof ValveStates,
                      code: 'MOV-01',
                      label: vehicle.isLiquid ? 'Main LOX Valve' : 'Stage-1 Igniter Arm',
                    },
                    {
                      key: 'mfvOpen' as keyof ValveStates,
                      code: 'MFV-02',
                      label: vehicle.isLiquid ? 'Main LCH4 Valve' : 'Stage-2 Pyro Arm',
                    },
                    {
                      key: 'ggvOpen' as keyof ValveStates,
                      code: 'GGV-03',
                      label: vehicle.isLiquid ? 'Turbopump GG Valve' : 'Pressurant Regulator',
                    },
                    {
                      key: 'n2Purge' as keyof ValveStates,
                      code: 'N2P-04',
                      label: 'GN2 Manifold Purge',
                    },
                  ] as const
                ).map((v) => {
                  const open = params.valves[v.key];
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => onToggleValve(v.key)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        open
                          ? 'bg-emerald-500/12 border-emerald-500/50 text-emerald-100'
                          : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="font-bold">{v.code}</span>
                        <span className={open ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {open ? '● OPEN' : '✖ CLOSED'}
                        </span>
                      </div>
                      <p className="text-xs font-medium mt-1 truncate">{v.label}</p>
                    </button>
                  );
                })}
              </div>

              {/* Live Turbopump / Injector Metrics */}
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs tabular-nums">
                <div className="rounded bg-slate-900/80 border border-slate-800 p-2">
                  <p className="text-[10px] text-slate-400">TURBOPUMP</p>
                  <p className="text-sm font-bold text-cyan-300 mt-0.5">
                    {tmr.turbopumpRpm.toLocaleString()} <span className="text-[10px] text-slate-500">RPM</span>
                  </p>
                </div>
                <div className="rounded bg-slate-900/80 border border-slate-800 p-2">
                  <p className="text-[10px] text-slate-400">INJECTOR ΔP</p>
                  <p className="text-sm font-bold text-orange-300 mt-0.5">
                    {tmr.injectorDeltaPBar.toFixed(1)} <span className="text-[10px] text-slate-500">bar</span>
                  </p>
                </div>
                <div className="rounded bg-slate-900/80 border border-slate-800 p-2">
                  <p className="text-[10px] text-slate-400">O/F RATIO</p>
                  <p className="text-sm font-bold text-slate-100 mt-0.5">{tmr.mixtureRatioOF.toFixed(2)}</p>
                </div>
              </div>
            </div>

            {/* One-Click Transducer Fault Injection Panel */}
            <div className="rounded-lg bg-[#060913] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-300 font-semibold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-orange-400" />
                  TMR Transducer Fault Injection
                </span>
                <span className="text-slate-400">Target Channel</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800">
                {(['PT-A', 'PT-B', 'PT-C'] as TmrChannelId[]).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => onInjectFault(ch, params.faultMode === 'none' ? 'hard_spike' : params.faultMode)}
                    className={`py-1.5 rounded text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      params.faultChannel === ch && params.faultMode !== 'none'
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-500/60'
                        : params.faultChannel === ch
                          ? 'bg-slate-800 text-cyan-200 border border-slate-700'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { mode: 'hard_spike' as TmrFaultMode, label: 'Inject +28 bar Spike' },
                    { mode: 'thermal_drift' as TmrFaultMode, label: 'Inject Thermal Drift' },
                    { mode: 'drop_zero' as TmrFaultMode, label: 'Sensor Drop-Zero' },
                    { mode: 'none' as TmrFaultMode, label: 'Clear Fault (Nominal)' },
                  ] as const
                ).map((item) => {
                  const active = params.faultMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => onInjectFault(params.faultChannel, item.mode)}
                      className={`px-3 py-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        item.mode === 'none'
                          ? active
                            ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-200'
                            : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-emerald-500/50'
                          : active
                            ? 'bg-rose-500 text-slate-950 font-bold'
                            : 'bg-slate-900 border border-slate-700 text-rose-200 hover:border-rose-500/60'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Live 60 FPS TMR + Kalman + EMA Oscilloscope & Channel Cards */}
          <div className="xl:col-span-7 rounded-lg bg-[#060913] border border-slate-800 p-4 flex flex-col justify-between gap-4">
            {/* Live Channel Value Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono tabular-nums">
              {[
                { id: 'PT-A', val: tmr.ptA, iso: tmr.isolatedChannel === 'PT-A', color: 'text-sky-300' },
                { id: 'PT-B', val: tmr.ptB, iso: tmr.isolatedChannel === 'PT-B', color: 'text-amber-300' },
                { id: 'PT-C', val: tmr.ptC, iso: tmr.isolatedChannel === 'PT-C', color: 'text-violet-300' },
                { id: 'KALMAN', val: tmr.kalmanPcBar, iso: false, color: 'text-emerald-300' },
                { id: 'EMA', val: tmr.emaPcBar, iso: false, color: 'text-cyan-300' },
              ].map((ch) => (
                <div
                  key={ch.id}
                  className={`rounded-lg p-2.5 border ${
                    ch.iso
                      ? 'bg-rose-500/15 border-rose-500/60'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400 font-semibold">{ch.id}</span>
                    {ch.iso && <span className="text-rose-400 font-bold">ISOLATED</span>}
                  </div>
                  <p className={`text-lg font-bold mt-0.5 ${ch.iso ? 'text-rose-300 line-through' : ch.color}`}>
                    {ch.val.toFixed(1)} <span className="text-[10px] text-slate-500">bar</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Live Oscilloscope Chart */}
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={oscWindow} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="t"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    tickFormatter={(v) => `${v}s`}
                  />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 10 }} unit=" bar" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070910',
                      borderColor: '#334155',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Line type="monotone" dataKey="ptA" name="PT-A (bar)" stroke="#38bdf8" strokeWidth={1.2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="ptB" name="PT-B (bar)" stroke="#fbbf24" strokeWidth={1.2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="ptC" name="PT-C (bar)" stroke="#a78bfa" strokeWidth={1.2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="kalman" name="TMR Kalman Voted (bar)" stroke="#34d399" strokeWidth={2.6} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="ema" name="EMA Smoothed (bar)" stroke="#22d3ee" strokeWidth={1.4} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
              <span>
                Kalman Residual: <strong className="text-emerald-300">{tmr.residualBar.toFixed(2)} bar</strong>
              </span>
              <span>
                Nozzle Throat T_t: <strong className="text-orange-300">{currentFrame.nozzleThroatTempK} K</strong>
              </span>
              <span>
                Voter Latency: <strong className="text-cyan-300">{tmr.isolationLatencyMs > 0 ? `${tmr.isolationLatencyMs} ms` : '0.0 ms (Clean)'}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
