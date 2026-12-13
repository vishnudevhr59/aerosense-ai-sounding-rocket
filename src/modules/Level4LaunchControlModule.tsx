import React, { useMemo, useState } from 'react';
import {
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
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cpu,
  Flame,
  Layers,
  MapPin,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import {
  LAUNCH_RANGES,
  VEHICLE_PRESETS,
  computeAtmosphericProfile,
  getIonosphereLayerLabel,
  getLaunchRange,
  getVehiclePreset,
} from '../data/atmosphereModel';
import { LaunchRangeId, TelemetryPoint, VehiclePresetId } from '../types/mission';
import { AscentGroundTrack3D } from '../components/AscentGroundTrack3D';
import { TelemetryOscilloscope } from '../components/TelemetryOscilloscope';

interface Level4LaunchControlModuleProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  missionTimeSec: number;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  onSelectVehicle: (id: VehiclePresetId) => void;
  onSelectRange: (id: LaunchRangeId) => void;
  onScrubTime: (timeSec: number) => void;
}

type PidFaultTarget = 'none' | 'PT-A' | 'PT-B' | 'PT-C';
type ResourceTab = 'range' | 'lpsc' | 'inspace';

export const Level4LaunchControlModule: React.FC<Level4LaunchControlModuleProps> = ({
  vehiclePresetId,
  launchRangeId,
  missionTimeSec,
  currentSample,
  telemetry,
  onSelectVehicle,
  onSelectRange,
  onScrubTime,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);

  // Interactive P&ID Propellant Feedline Valves & TMR Pressure Bus State
  const [movOpen, setMovOpen] = useState<boolean>(true);
  const [mfvOpen, setMfvOpen] = useState<boolean>(true);
  const [ggvOpen, setGgvOpen] = useState<boolean>(true);
  const [purgeOpen, setPurgeOpen] = useState<boolean>(false);
  const [throttlePct, setThrottlePct] = useState<number>(92);
  const [pidFaultChannel, setPidFaultChannel] = useState<PidFaultTarget>('none');

  // Collapsible ISRO Launch & Propulsion Reference Hub
  const [hubOpen, setHubOpen] = useState<boolean>(true);
  const [resourceTab, setResourceTab] = useState<ResourceTab>('range');

  // Live P&ID Fluid Mechanics Calculations
  const pidMetrics = useMemo(() => {
    const combustionActive = movOpen && mfvOpen && !purgeOpen;
    const ggFactor = ggvOpen ? 1.0 : 0.35;
    const scale = (throttlePct / 100) * ggFactor;

    const turbopumpRpm = combustionActive ? Math.round(35800 * scale) : ggvOpen && !purgeOpen ? 6200 : 0;
    const targetPc =
      vehiclePresetId === 'lpsc-methalox-demo'
        ? 82.0
        : vehiclePresetId === 'rh-560-mk3'
          ? 68.0
          : 58.5;
    const nominalPc = combustionActive ? Number((targetPc * scale).toFixed(1)) : 0;
    const injectorDeltaP = combustionActive ? Number((nominalPc * 0.178).toFixed(2)) : 0;
    const ofRatio =
      !movOpen && !mfvOpen
        ? 0
        : !movOpen
          ? 0.4
          : !mfvOpen
            ? 8.5
            : vehiclePresetId === 'lpsc-methalox-demo'
              ? 3.45
              : 2.65;

    const ptA = pidFaultChannel === 'PT-A' ? Number((nominalPc + 29.4).toFixed(1)) : Number((nominalPc + 0.2).toFixed(1));
    const ptB = pidFaultChannel === 'PT-B' ? 0.0 : Number((nominalPc - 0.1).toFixed(1));
    const ptC = pidFaultChannel === 'PT-C' ? Number((nominalPc + 24.8).toFixed(1)) : Number((nominalPc + 0.1).toFixed(1));

    const sorted = [ptA, ptB, ptC].sort((a, b) => a - b);
    const votedPc = sorted[1];

    return {
      combustionActive,
      turbopumpRpm,
      nominalPc,
      injectorDeltaP,
      ofRatio,
      ptA,
      ptB,
      ptC,
      votedPc,
      isolated: pidFaultChannel !== 'none' ? pidFaultChannel : null,
    };
  }, [movOpen, mfvOpen, ggvOpen, purgeOpen, throttlePct, vehiclePresetId, pidFaultChannel]);

  // MOSDAC / VSSC Tropical Equatorial Vertical Reference Sounding Profile (0 -> 620 km)
  const mosdacProfile = useMemo(() => {
    const heights = [
      0, 4, 8, 12, 16.8, 22, 32, 48.5, 65, 76, 86, 108, 130, 165, 185, 230, 320, 420, 520, 620,
    ];
    return heights.map((altKm) => {
      const p = computeAtmosphericProfile(altKm * 1000, 10, launchRangeId);
      return {
        altKm,
        tempC: p.temperatureC,
        electronLog10: p.electronDensityLog10,
        neutralLog10: p.neutralDensityLog10,
      };
    });
  }, [launchRangeId]);

  const currentIonosphereLabel = getIonosphereLayerLabel(currentSample.altitudeKm);

  return (
    <div className="space-y-6">
      {/* LEVEL 4 HEADER & 3-VEHICLE INDIAN PROPULSION PRESET SELECTOR */}
      <section className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="text-cyan-400 font-semibold">
                Level 4 · Next-Gen Indian Launch Control &amp; Space Resources Workbench
              </span>
              <span aria-hidden="true">·</span>
              <span>VSSC Rohini · LPSC Semi-Cryo/Methalox · SDSC SHAR · MOSDAC</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
              3D Trajectory Control, Strip-Chart Oscilloscope &amp; LPSC P&amp;ID Console
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
            {(['terls-thumba', 'sdsc-shar'] as LaunchRangeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectRange(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  launchRangeId === id
                    ? 'bg-orange-500/20 text-orange-200 border border-orange-500/55'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-orange-400" />
                {LAUNCH_RANGES[id].code} ({LAUNCH_RANGES[id].coordinates.split(',')[0]})
              </button>
            ))}
          </div>
        </div>

        {/* 3-Vehicle Indian Launch Preset Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-800/80">
          {(['rh-300-mk2', 'rh-560-mk3', 'lpsc-methalox-demo'] as VehiclePresetId[]).map((id) => {
            const v = VEHICLE_PRESETS[id];
            const active = id === vehiclePresetId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectVehicle(id)}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400/70'
                    : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-slate-50">
                    {v.designation}
                  </span>
                  <span className="font-mono text-xs text-cyan-300 font-semibold tabular-nums">
                    {v.apogeeTargetKm} km
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-400 mt-1 tabular-nums">
                  Isp {v.specificImpulseSec}s · Pc {v.nominalPeakPcBar} bar · PMF{' '}
                  {(v.propellantMassFraction * 100).toFixed(0)}% · M {v.nominalMaxMach}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 truncate">
                  {id === 'lpsc-methalox-demo'
                    ? 'Pump-Fed Semi-Cryo / LOX-CH4 Upper Stage'
                    : 'Two-Stage Solid Composite Sounding Rocket'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1A: INTERACTIVE 2.5D / 3D ASCENT TRAJECTORY & DOWNRANGE GROUND-TRACK ARC */}
      <AscentGroundTrack3D
        vehiclePresetId={vehiclePresetId}
        launchRangeId={launchRangeId}
        missionTimeSec={missionTimeSec}
        currentSample={currentSample}
        telemetry={telemetry}
        onScrubTime={onScrubTime}
      />

      {/* 1B: MULTI-STREAM OSCILLOSCOPE & STRIP-CHART RECORDER */}
      <TelemetryOscilloscope telemetry={telemetry} vehicleDesignation={vehicle.designation} />

      {/* 2A: INTERACTIVE LPSC P&ID PROPELLANT FEEDLINE SCHEMATIC + 2B: MOSDAC TROPICAL ATMOSPHERE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Interactive P&ID Propellant Feedline Schematic (LOX-Methane / Semi-Cryo) */}
        <section className="xl:col-span-7 aero-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-orange-500/25">
            <div className="flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-orange-400 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-50">
                  LPSC LOX-Methane / Semi-Cryo P&amp;ID Feedline &amp; TMR Schematic
                </h3>
                <p className="text-xs text-slate-400">
                  Click pneumatic valves, adjust throttle, or fault PT-A/B/C transducers to inspect live turbopump &amp; injector ΔP response
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">Throttle</span>
              <input
                type="range"
                min={45}
                max={105}
                step={1}
                value={throttlePct}
                onChange={(e) => setThrottlePct(Number(e.target.value))}
                aria-label="Engine throttle percentage"
                className="w-24 accent-orange-400 cursor-pointer"
              />
              <span className="text-orange-300 font-bold tabular-nums w-10 text-right">
                {throttlePct}%
              </span>
            </div>
          </div>

          {/* Interactive Valve & TMR Fault Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'MOV (LOX)', open: movOpen, toggle: () => setMovOpen((v) => !v) },
                { label: 'MFV (LCH4)', open: mfvOpen, toggle: () => setMfvOpen((v) => !v) },
                { label: 'GGV (Turbine)', open: ggvOpen, toggle: () => setGgvOpen((v) => !v) },
                { label: 'N2 Purge', open: purgeOpen, toggle: () => setPurgeOpen((v) => !v) },
              ].map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={v.toggle}
                  className={`px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                    v.open
                      ? v.label === 'N2 Purge'
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200 font-semibold'
                        : 'border-emerald-500/55 bg-emerald-500/15 text-emerald-200 font-semibold'
                      : 'border-rose-500/50 bg-rose-950/30 text-rose-300'
                  }`}
                >
                  {v.label}: {v.open ? 'OPEN' : 'SHUT'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 px-1.5">TMR Fault:</span>
              {(['none', 'PT-A', 'PT-B', 'PT-C'] as PidFaultTarget[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPidFaultChannel(f)}
                  className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                    pidFaultChannel === f
                      ? f === 'none'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-rose-500/25 text-rose-200 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f === 'none' ? 'Clean' : f}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Engineering P&ID SVG Schematic */}
          <div className="rounded-xl bg-[#050812] border border-slate-800/90 p-3 overflow-x-auto">
            <svg
              viewBox="0 0 680 285"
              className="w-full min-w-[540px] h-auto block"
              role="img"
              aria-label="LPSC LOX-Methane and Semi-Cryogenic P&ID propellant feedline schematic"
            >
              {/* LOX Tank (-183°C) */}
              <rect x="24" y="24" width="110" height="82" rx="14" fill="#0c1b2e" stroke="#38bdf8" strokeWidth="1.8" />
              <text x="79" y="54" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                LOX TANK
              </text>
              <text x="79" y="70" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                -183°C · 4.2 bar
              </text>
              <text x="79" y="86" textAnchor="middle" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                He Pressurant
              </text>

              {/* LCH4 / RP-1 Fuel Tank */}
              <rect x="24" y="158" width="110" height="82" rx="14" fill="#1e1510" stroke="#fb923c" strokeWidth="1.8" />
              <text x="79" y="188" textAnchor="middle" fill="#fdba74" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                LCH₄ / RP-1
              </text>
              <text x="79" y="204" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                -161°C · 3.8 bar
              </text>
              <text x="79" y="220" textAnchor="middle" fill="#fb923c" fontSize="9" fontFamily="JetBrains Mono, monospace">
                O/F {pidMetrics.ofRatio.toFixed(2)}:1
              </text>

              {/* Oxidizer Feedline -> MOV -> Turbopump -> Injector */}
              <path
                d="M 134 65 L 258 65 L 258 112 L 320 112"
                fill="none"
                stroke={movOpen && !purgeOpen ? '#38bdf8' : '#334155'}
                strokeWidth={movOpen && !purgeOpen ? 3.2 : 2}
                strokeDasharray={movOpen && !purgeOpen ? '8 4' : undefined}
                className={movOpen && !purgeOpen ? 'animate-telemetry-arc' : undefined}
              />

              {/* Fuel Feedline -> MFV -> Turbopump -> Injector */}
              <path
                d="M 134 199 L 258 199 L 258 152 L 320 152"
                fill="none"
                stroke={mfvOpen && !purgeOpen ? '#fb923c' : '#334155'}
                strokeWidth={mfvOpen && !purgeOpen ? 3.2 : 2}
                strokeDasharray={mfvOpen && !purgeOpen ? '8 4' : undefined}
                className={mfvOpen && !purgeOpen ? 'animate-telemetry-arc' : undefined}
              />

              {/* Clickable MOV Valve Symbol */}
              <g onClick={() => setMovOpen((v) => !v)} className="cursor-pointer">
                <polygon points="184,54 206,65 184,76" fill={movOpen ? '#10b981' : '#f43f5e'} />
                <polygon points="228,54 206,65 228,76" fill={movOpen ? '#10b981' : '#f43f5e'} />
                <text x="206" y="45" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  MOV [{movOpen ? 'OPEN' : 'SHUT'}]
                </text>
              </g>

              {/* Clickable MFV Valve Symbol */}
              <g onClick={() => setMfvOpen((v) => !v)} className="cursor-pointer">
                <polygon points="184,188 206,199 184,210" fill={mfvOpen ? '#10b981' : '#f43f5e'} />
                <polygon points="228,188 206,199 228,210" fill={mfvOpen ? '#10b981' : '#f43f5e'} />
                <text x="206" y="226" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  MFV [{mfvOpen ? 'OPEN' : 'SHUT'}]
                </text>
              </g>

              {/* Turbopump Assembly */}
              <rect x="320" y="92" width="112" height="80" rx="10" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.8" />
              <text x="376" y="116" textAnchor="middle" fill="#67e8f9" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                TURBOPUMP
              </text>
              <text x="376" y="135" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {pidMetrics.turbopumpRpm.toLocaleString()} RPM
              </text>
              <text x="376" y="154" textAnchor="middle" fill={ggvOpen ? '#34d399' : '#fbbf24'} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                GGV: {ggvOpen ? 'ACTIVE' : 'BYPASS'}
              </text>

              {/* High-Pressure Injector Manifold Line */}
              <line
                x1="432"
                y1="132"
                x2="492"
                y2="132"
                stroke={pidMetrics.combustionActive ? '#22d3ee' : '#334155'}
                strokeWidth="4"
              />
              <text x="462" y="122" textAnchor="middle" fill="#67e8f9" fontSize="9" fontFamily="JetBrains Mono, monospace">
                ΔP {pidMetrics.injectorDeltaP} bar
              </text>

              {/* Thrust Chamber & Regenerative Nozzle */}
              <path
                d="M 492 98 L 570 98 L 594 114 L 642 88 L 642 176 L 594 150 L 570 166 L 492 166 Z"
                fill={pidMetrics.combustionActive ? '#2a120a' : '#0f172a'}
                stroke={pidMetrics.combustionActive ? '#fb923c' : '#475569'}
                strokeWidth="2"
              />
              <text x="536" y="128" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                Pc {pidMetrics.votedPc}
              </text>
              <text x="536" y="143" textAnchor="middle" fill="#fdba74" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                bar (MVS)
              </text>

              {/* Exhaust Plume when active */}
              {pidMetrics.combustionActive && (
                <polygon
                  points="644,96 678,132 644,168"
                  fill="#fb923c"
                  opacity="0.72"
                  className="animate-nozzle-glow"
                />
              )}

              {/* Triple Modular Redundancy (TMR) PT-A / PT-B / PT-C Sensor Tap Bus */}
              <line x1="532" y1="166" x2="532" y2="208" stroke="#22d3ee" strokeWidth="1.4" strokeDasharray="3 3" />
              <rect x="372" y="208" width="286" height="62" rx="8" fill="#090f1d" stroke="#1e293b" strokeWidth="1.4" />
              <text x="384" y="224" fill="#67e8f9" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                TMR CHAMBER PRESSURE BUS · MVS VOTER ({pidMetrics.isolated ? `ISOLATED ${pidMetrics.isolated}` : '3/3 NOMINAL'})
              </text>

              {[
                { id: 'PT-A', val: pidMetrics.ptA, x: 384 },
                { id: 'PT-B', val: pidMetrics.ptB, x: 478 },
                { id: 'PT-C', val: pidMetrics.ptC, x: 572 },
              ].map((s) => {
                const isFaulted = pidMetrics.isolated === s.id;
                return (
                  <g key={s.id}>
                    <rect
                      x={s.x}
                      y="233"
                      width="80"
                      height="28"
                      rx="4"
                      fill={isFaulted ? 'rgba(244,63,94,0.2)' : '#0f172a'}
                      stroke={isFaulted ? '#f43f5e' : '#334155'}
                      strokeWidth="1.2"
                    />
                    <text
                      x={s.x + 40}
                      y="245"
                      textAnchor="middle"
                      fill={isFaulted ? '#fda4af' : '#94a3b8'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {s.id} {isFaulted ? '✖' : '●'}
                    </text>
                    <text
                      x={s.x + 40}
                      y="256"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {s.val.toFixed(1)} bar
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* 2B: ISRO MOSDAC / VSSC Tropical Reference Atmosphere Panel */}
        <section className="xl:col-span-5 aero-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 pb-3 border-b border-cyan-500/25">
              <Wind className="w-5 h-5 text-cyan-400 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-50">
                  MOSDAC / VSSC Tropical Reference Atmosphere
                </h3>
                <p className="text-xs text-slate-400">
                  Indian Equatorial Tropopause (−78.5°C @ 16.8 km) &amp; Ionosphere D / E / F1 / F2
                </p>
              </div>
            </div>

            {/* Live Payload Sampling Status */}
            <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5">
                <span className="text-[10px] text-slate-400 block">ACTIVE IONOSPHERE LAYER</span>
                <span className="text-cyan-300 font-semibold">{currentIonosphereLabel}</span>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5">
                <span className="text-[10px] text-slate-400 block">SAMPLED Ne / TEMP</span>
                <span className="text-emerald-300 font-semibold">
                  {currentSample.electronDensityCm3.toLocaleString()} e⁻/cm³ ·{' '}
                  {currentSample.temperatureC !== null ? `${currentSample.temperatureC.toFixed(1)}°C` : 'OFF'}
                </span>
              </div>
            </div>

            {/* Vertical Profile Chart: Temperature (°C) & Electron Density (log10) vs Altitude */}
            <div className="rounded-xl bg-[#050812] border border-slate-800/90 p-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                <span>Equatorial Sounding ({range.code})</span>
                <span>Orange = Temp (°C) · Cyan = log₁₀ Ne</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mosdacProfile} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="altKm"
                      stroke="#64748b"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickFormatter={(v) => `${v}km`}
                    />
                    <YAxis
                      yAxisId="temp"
                      stroke="#fb923c"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <YAxis
                      yAxisId="ne"
                      orientation="right"
                      stroke="#22d3ee"
                      domain={[0, 6.5]}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090d1a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                      labelFormatter={(l) => `Altitude: ${l} km`}
                    />
                    <ReferenceLine
                      yAxisId="temp"
                      x={16.8}
                      stroke="#38bdf8"
                      strokeDasharray="3 3"
                    />
                    <ReferenceLine
                      yAxisId="temp"
                      x={108}
                      stroke="#34d399"
                      strokeDasharray="3 3"
                    />
                    <ReferenceLine
                      yAxisId="temp"
                      x={320}
                      stroke="#22d3ee"
                      strokeDasharray="3 3"
                    />
                    <Line
                      yAxisId="temp"
                      type="monotone"
                      dataKey="tempC"
                      name="MOSDAC Temp (°C)"
                      stroke="#fb923c"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="ne"
                      type="monotone"
                      dataKey="electronLog10"
                      name="Ionosphere log10 Ne"
                      stroke="#22d3ee"
                      strokeWidth={2.2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
            {[
              { l: 'D-Layer', h: '76 km', v: '620 e⁻' },
              { l: 'E-Electrojet', h: '108 km', v: '1.7×10⁵' },
              { l: 'F1-Layer', h: '185 km', v: '2.7×10⁵' },
              { l: 'F2-Peak', h: '320 km', v: '1.1×10⁶' },
            ].map((b) => (
              <div key={b.l} className="rounded bg-slate-950/80 border border-slate-800 py-1.5 px-1">
                <span className="text-cyan-300 font-bold block">{b.l}</span>
                <span className="text-slate-400 block">{b.h}</span>
                <span className="text-slate-200">{b.v}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 2C: COLLAPSIBLE INDIAN ROCKETRY & RANGE RESOURCE HUB */}
      <section className="aero-panel rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setHubOpen((o) => !o)}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-900/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-50">
                ISRO Launch &amp; Propulsion Reference Panel (Indian Rocketry Resource Hub)
              </h3>
              <p className="text-xs text-slate-400">
                SDSC SHAR / TERLS range safety protocols, LPSC transducer calibration standards &amp; IN-SPACe private vehicle benchmarks
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300 shrink-0">
            {hubOpen ? 'Collapse' : 'Expand Reference'}
            {hubOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {hubOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'range' as ResourceTab, label: 'SDSC SHAR / TERLS Range Safety', icon: ShieldCheck },
                  { id: 'lpsc' as ResourceTab, label: 'LPSC Transducer Standards', icon: Cpu },
                  { id: 'inspace' as ResourceTab, label: 'IN-SPACe Vehicle Benchmarks', icon: Layers },
                ]
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setResourceTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      resourceTab === tab.id
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                        : 'bg-slate-950/75 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-cyan-400" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {resourceTab === 'range' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-orange-300 font-bold">TERLS · Thumba (8.53° N, 76.86° E)</p>
                  <p className="text-slate-300 leading-relaxed">
                    Located directly on the geomagnetic equator; launches westward over the Arabian
                    Sea safety corridor (Azimuth ~252°) for equatorial electrojet, neutral wind, and
                    RH-200 / RH-300 Mk-II atmospheric sounding campaigns.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-cyan-300 font-bold">SDSC SHAR · Sriharikota (13.72° N, 80.23° E)</p>
                  <p className="text-slate-300 leading-relaxed">
                    India&apos;s primary east-coast spaceport launching over the Bay of Bengal (Azimuth
                    ~102°–140°). Supports heavy RH-560 Mk-III sounding rockets, orbital vehicles,
                    and IN-SPACe private sub-orbital/orbital demonstrators with multi-station S-band
                    radar and dual-redundant Flight Termination Systems (FTS).
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-emerald-300 font-bold">Range Safety &amp; Sea-Zone Clearance</p>
                  <p className="text-slate-300 leading-relaxed">
                    Pre-launch wind-weighting radiosondes (MOSDAC/VSSC) verify 3σ splashdown
                    ellipses remain 100% inside NOTAM &amp; maritime exclusion polygons prior to
                    Range Green authorization; telemetry loss or pitch corridor violation arms FTS
                    thrust cutoff.
                  </p>
                </div>
              </div>
            )}

            {resourceTab === 'lpsc' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-orange-300 font-bold">Chamber Pressure (Pc) TMR Voting</p>
                  <p className="text-slate-300 leading-relaxed">
                    Flush-diaphragm piezo-resistive transducers (0–120 bar, ±0.25% FS) sampled at
                    ≥500 Hz in Triple Modular Redundancy (PT-A/B/C). Mid-Value Selection isolates
                    hard-over or drift faults in &lt;20 ms without triggering false engine shutdowns.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-cyan-300 font-bold">Nozzle Throat &amp; Cryogenic Sensors</p>
                  <p className="text-slate-300 leading-relaxed">
                    Type-C (W-5%Re / W-26%Re) thermocouples monitor carbon-phenolic throat thermal
                    margins up to 3,200 K, while silicon-diode / Pt-1000 RTDs track LOX (-183°C) and
                    LCH₄ (-161°C) sub-cooling ahead of turbopump cavitation limits.
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-2">
                  <p className="font-mono text-emerald-300 font-bold">Signal Conditioning &amp; Kalman Spec</p>
                  <p className="text-slate-300 leading-relaxed">
                    Zero-offset tare calibration executed at T-120s; 1D Kalman + anti-aliasing
                    filters suppress high-frequency acoustic combustion ripple while preserving
                    ignition transient rise times and burnout tail-off fidelity.
                  </p>
                </div>
              </div>
            )}

            {resourceTab === 'inspace' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="text-left py-2 pr-3">Vehicle / Program</th>
                      <th className="text-left py-2 px-2">Organization</th>
                      <th className="text-left py-2 px-2">Propulsion Architecture</th>
                      <th className="text-left py-2 px-2">Mission Envelope</th>
                      <th className="text-left py-2 pl-2">Launch Complex</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-slate-200">
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-cyan-300">Rohini RH-300 Mk-II</td>
                      <td className="py-2.5 px-2">ISRO / VSSC</td>
                      <td className="py-2.5 px-2">2-Stage Solid HTPB/AP (Isp 248s)</td>
                      <td className="py-2.5 px-2">116 km Apogee · 70 kg Payload</td>
                      <td className="py-2.5 pl-2">TERLS / SDSC SHAR</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-cyan-300">Rohini RH-560 Mk-III</td>
                      <td className="py-2.5 px-2">ISRO / VSSC</td>
                      <td className="py-2.5 px-2">2-Stage Solid Heavy Sounding (Isp 266s)</td>
                      <td className="py-2.5 px-2">470 km Apogee · 100 kg Payload</td>
                      <td className="py-2.5 pl-2">SDSC SHAR</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-orange-300">LPSC Semi-Cryo / Methalox</td>
                      <td className="py-2.5 px-2">ISRO / LPSC</td>
                      <td className="py-2.5 px-2">Pump-Fed LOX/RP-1 &amp; LOX/LCH₄ (Isp 348s)</td>
                      <td className="py-2.5 px-2">620 km Demo · Restartable Upper Stage</td>
                      <td className="py-2.5 pl-2">SDSC SHAR / IPRC</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-emerald-300">Vikram-S / Vikram-I</td>
                      <td className="py-2.5 px-2">Skyroot (IN-SPACe)</td>
                      <td className="py-2.5 px-2">Carbon-Composite Solid + Hypergolic RAMAN</td>
                      <td className="py-2.5 px-2">89.5 km Sub-orbital / 480 kg LEO</td>
                      <td className="py-2.5 pl-2">SDSC SHAR Sounding Pad</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-emerald-300">Agnibaan SOrTeD</td>
                      <td className="py-2.5 px-2">Agnikul (IN-SPACe)</td>
                      <td className="py-2.5 px-2">3D-Printed Semi-Cryo LOX / ATF (Agnilet)</td>
                      <td className="py-2.5 px-2">Sub-orbital Demo / 100 kg–300 kg LEO</td>
                      <td className="py-2.5 pl-2">ALP-01 SDSC SHAR</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
