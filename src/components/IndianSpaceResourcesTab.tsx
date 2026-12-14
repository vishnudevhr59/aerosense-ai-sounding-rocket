import React, { useMemo } from 'react';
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
import { BookOpen, Layers, MapPin, Rocket, ShieldCheck } from 'lucide-react';
import {
  LiveTelemetryFrame,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
  WorkbenchRangeId,
  WorkbenchVehicleId,
  generateMosdacProfileSeries,
} from '../engine/flightPhysicsEngine';

interface IndianSpaceResourcesTabProps {
  vehicleId: WorkbenchVehicleId;
  rangeId: WorkbenchRangeId;
  currentFrame: LiveTelemetryFrame;
  onSelectVehicle: (id: WorkbenchVehicleId) => void;
  onSelectRange: (id: WorkbenchRangeId) => void;
}

export const IndianSpaceResourcesTab: React.FC<IndianSpaceResourcesTabProps> = ({
  vehicleId,
  rangeId,
  currentFrame,
  onSelectVehicle,
  onSelectRange,
}) => {
  const activeRange = WORKBENCH_RANGES[rangeId];

  const mosdacProfile = useMemo(() => {
    return generateMosdacProfileSeries(rangeId).map((pt) => ({
      ...pt,
      electronLog10: pt.electronDensityCm3 > 0 ? Number(Math.log10(pt.electronDensityCm3).toFixed(2)) : 0,
    }));
  }, [rangeId]);

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <section className="aero-panel rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-cyan-400">
            ISRO VSSC · LPSC Bengaluru · SDSC SHAR · MOSDAC Atmospheric Sounding
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Indian Launch Vehicles, MOSDAC Reference Atmosphere &amp; Range Safety Hub
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Live equatorial sounding curves from ISRO MOSDAC (with active rocket altitude overlay),
            Rohini vs. LPSC LOX-Methane propulsion benchmarks, and SDSC SHAR / TERLS range criteria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
          {(['sdsc-shar', 'terls-thumba', 'kulasekarapattinam'] as WorkbenchRangeId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectRange(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                rangeId === id
                  ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {WORKBENCH_RANGES[id].code}
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 1: LIVE MOSDAC TROPICAL ATMOSPHERIC SOUNDING PROFILES */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Temperature vs Altitude */}
        <section className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="font-display text-base font-bold text-slate-100">
                MOSDAC Tropical Temperature Profile ({activeRange.code})
              </h3>
            </div>
            <span className="text-xs font-mono text-cyan-300 tabular-nums">
              Live Alt: {currentFrame.altitudeKm.toFixed(1)} km ({currentFrame.atmosphere.temperatureC}°C)
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Captures the Indian equatorial cold-point tropopause (−78.5°C at 16.8 km), stratopause
            (48.5 km), mesopause (86 km), and thermospheric warming.
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mosdacProfile} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  unit=" km"
                />
                <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 10 }} unit="°C" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070910',
                    borderColor: '#334155',
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <ReferenceLine
                  x={Math.min(500, Math.round(currentFrame.altitudeKm))}
                  stroke="#fb923c"
                  strokeDasharray="4 4"
                  label={{ value: 'LIVE', fill: '#fb923c', fontSize: 10, position: 'insideTopRight' }}
                />
                <Line
                  type="monotone"
                  dataKey="temperatureC"
                  name="Temperature (°C)"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  dot={{ r: 2.2, fill: '#22d3ee' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Ionosphere D / E / F1 / F2 Electron Density */}
        <section className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-orange-400 shrink-0" />
              <h3 className="font-display text-base font-bold text-slate-100">
                Ionosphere D / E-Electrojet / F1 / F2 Electron Density
              </h3>
            </div>
            <span className="text-xs font-mono text-orange-300 tabular-nums">
              {currentFrame.atmosphere.ionosphereRegion}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Log10 electron concentration (e⁻/cm³) showing TERLS Equatorial Electrojet enhancement at
            108 km and F2-layer peak near 320 km.
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mosdacProfile} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  unit=" km"
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  domain={[0, 6.5]}
                  label={{ value: 'log10(e⁻/cm³)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070910',
                    borderColor: '#334155',
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <ReferenceLine
                  x={Math.min(500, Math.round(currentFrame.altitudeKm))}
                  stroke="#22d3ee"
                  strokeDasharray="4 4"
                />
                <Area
                  type="monotone"
                  dataKey="electronLog10"
                  name="log10 Electron Density (cm⁻³)"
                  stroke="#f97316"
                  fill="#f97316"
                  fillOpacity={0.2}
                  strokeWidth={2.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* SECTION 2: 4-VEHICLE ISRO LAUNCH COMPARISON TABLE */}
      <section className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Rocket className="w-4 h-4 text-cyan-400" />
          <h3 className="font-display text-lg font-bold text-slate-100">
            ISRO Rohini, LPSC Semi-Cryo PHTA &amp; HLVM3 Gaganyaan Presets
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4">Vehicle</th>
                <th className="py-2.5 px-3">Propulsion System</th>
                <th className="py-2.5 px-3">Target Apogee</th>
                <th className="py-2.5 px-3">Stage-1 / Stage-2 Thrust</th>
                <th className="py-2.5 px-3">Isp (Sea / Vac)</th>
                <th className="py-2.5 px-3">Nominal Pc</th>
                <th className="py-2.5 px-3">Max-Q Limit</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(['rh-300-mk2', 'rh-560-mk3', 'lpsc-methalox', 'hlvm3-gaganyaan'] as WorkbenchVehicleId[]).map((id) => {
                const v = WORKBENCH_VEHICLES[id];
                const isSelected = vehicleId === id;
                return (
                  <tr
                    key={id}
                    className={isSelected ? 'bg-cyan-500/8 text-slate-100' : 'text-slate-300'}
                  >
                    <td className="py-3 pr-4 font-semibold">
                      <span className={isSelected ? 'text-cyan-300' : 'text-slate-100'}>
                        {v.designation}
                      </span>
                      <p className="text-[10px] text-slate-400 font-normal">{v.agency}</p>
                    </td>
                    <td className="py-3 px-3">{v.propulsionType}</td>
                    <td className="py-3 px-3 text-cyan-300 font-semibold">{v.apogeeTargetKm} km</td>
                    <td className="py-3 px-3">
                      {v.stage1ThrustKn} kN / {v.stage2ThrustKn > 0 ? `${v.stage2ThrustKn} kN` : 'Single Stage'}
                    </td>
                    <td className="py-3 px-3">
                      {v.ispSeaSec}s / {v.ispVacSec}s
                    </td>
                    <td className="py-3 px-3 text-orange-300">{v.nominalPcBar} bar</td>
                    <td className="py-3 px-3">{v.structuralQMaxKpa} kPa</td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(id)}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                            : 'bg-slate-900 text-slate-200 border border-slate-700 hover:border-cyan-500/60'
                        }`}
                      >
                        {isSelected ? 'Active in Sim' : 'Load Vehicle'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: SDSC SHAR, TERLS & KULASEKARAPATTINAM RANGE SAFETY + IN-SPACE NGEP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-orange-400" />
            <h3 className="font-display text-base font-bold text-slate-100">
              SDSC SHAR, TERLS &amp; Kulasekarapattinam Range Safety Criteria
            </h3>
          </div>
          <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong className="text-slate-100">SDSC SHAR Sriharikota (13.72°N, 80.23°E):</strong>{' '}
              Eastward Bay of Bengal firing corridor (98°–118° azimuth). Mandatory maritime NOTAM
              clearance zone extends 85–640 km downrange for RH-560 Mk-III, LPSC semi-cryo, and
              HLVM3 Gaganyaan IADT-01 sea-recovery profiles.
            </p>
            <p>
              <strong className="text-slate-100">TERLS Thumba (8.53°N, 76.86°E):</strong>{' '}
              Situated directly beneath the geomagnetic dip equator for E-region Equatorial
              Electrojet sounding. Westward Arabian Sea corridor (245°–268° azimuth) with strict 3σ
              impact containment verification prior to T−0 arming.
            </p>
            <p>
              <strong className="text-slate-100">Kulasekarapattinam SSLV Launch Complex (8.39°N, 78.05°E):</strong>{' '}
              ISRO&apos;s coastal Tamil Nadu launchpad enabling direct southward polar trajectories
              (172°–185° azimuth) over the Indian Ocean with zero Sri Lanka dogleg maneuver,
              significantly improving small-launcher payload fraction.
            </p>
          </div>
        </section>

        <section className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-slate-100">
              LPSC Transducer Standards &amp; IN-SPACe NGeP Guidelines
            </h3>
          </div>
          <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong className="text-slate-100">2026 LPSC Semi-Cryogenic PHTA Telemetry:</strong>{' '}
              Tracks high-pressure RP-1/LOX and LOX-Methane power-head chamber pressure (165 bar),
              turbopump shaft speed (~32,400 RPM), and injector ΔP across triple-modular-redundant
              (PT-A/B/C) 100 Hz strain-gauge channels with &lt;20 ms Mid-Value Selection isolation.
            </p>
            <p>
              <strong className="text-slate-100">IN-SPACe NGeP (Non-Governmental Entities) Authorization:</strong>{' '}
              Private Indian launch providers (Skyroot Vikram-S/I, Agnikul Agnibaan SOrTeD) follow
              IN-SPACe NGeP Norms, Guidelines &amp; Procedures requiring 3σ Monte Carlo range safety
              containment, verified Flight Termination System (FTS) destruct links, and SDSC SHAR /
              Kulasekarapattinam telemetry compatibility.
            </p>
            <p>
              <strong className="text-slate-100">Gaganyaan IADT-01 Recovery Benchmark:</strong>{' '}
              Dual-event apex cover jettison, drogue stabilization (18 m/s), and triple-main canopy
              deployment at 450 m AGL yielding nominal 5.2 m/s Bay of Bengal splashdown.
            </p>
          </div>
          <div className="pt-1 flex items-center gap-2 text-[11px] font-mono text-slate-400">
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span>Reference alignment: ISRO VSSC / LPSC / MOSDAC / IN-SPACe NGeP</span>
          </div>
        </section>
      </div>
    </div>
  );
};
