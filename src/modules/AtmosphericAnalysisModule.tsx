import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getFlightPhasesForVehicle,
  getLaunchRange,
  getVehiclePreset,
} from '../data/atmosphereModel';
import { computeAtmosphericStatistics, computePhaseSummary } from '../utils/statisticalAnalysis';
import {
  FlightPhaseId,
  LaunchRangeId,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface AtmosphericAnalysisModuleProps {
  telemetry: TelemetryPoint[];
  activeMissionLabel: string;
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
}

export const AtmosphericAnalysisModule: React.FC<AtmosphericAnalysisModuleProps> = ({
  telemetry,
  activeMissionLabel,
  vehiclePresetId,
  launchRangeId,
}) => {
  const [phaseA, setPhaseA] = useState<FlightPhaseId>('ascent');
  const [phaseB, setPhaseB] = useState<FlightPhaseId>('descent');
  const [branchFilter, setBranchFilter] = useState<'all' | 'ascent' | 'descent'>('ascent');

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const phases = getFlightPhasesForVehicle(vehiclePresetId);

  const filteredData = useMemo(() => {
    const base =
      branchFilter === 'ascent'
        ? telemetry.filter((p) => p.timeSec <= vehicle.apogeeTimeSec)
        : branchFilter === 'descent'
          ? telemetry.filter((p) => p.timeSec >= vehicle.apogeeTimeSec)
          : telemetry;
    return [...base].sort((a, b) => a.altitudeKm - b.altitudeKm);
  }, [telemetry, branchFilter, vehicle.apogeeTimeSec]);

  const stats = useMemo(
    () => computeAtmosphericStatistics(telemetry, vehiclePresetId),
    [telemetry, vehiclePresetId]
  );
  const summaryA = useMemo(() => computePhaseSummary(telemetry, phaseA), [telemetry, phaseA]);
  const summaryB = useMemo(() => computePhaseSummary(telemetry, phaseB), [telemetry, phaseB]);

  const phaseALabel = phases.find((p) => p.id === phaseA)?.shortLabel ?? phaseA;
  const phaseBLabel = phases.find((p) => p.id === phaseB)?.shortLabel ?? phaseB;

  const comparisonBarData = [
    {
      metric: 'Avg Alt (km)',
      [phaseALabel]: summaryA.avgAltitudeKm,
      [phaseBLabel]: summaryB.avgAltitudeKm,
    },
    {
      metric: 'Max Mach',
      [phaseALabel]: summaryA.maxMach,
      [phaseBLabel]: summaryB.maxMach,
    },
    {
      metric: 'Max Q (kPa)',
      [phaseALabel]: summaryA.maxQMaxKpa,
      [phaseBLabel]: summaryB.maxQMaxKpa,
    },
    {
      metric: 'Avg UV Index',
      [phaseALabel]: summaryA.avgUvIndex ?? 0,
      [phaseBLabel]: summaryB.avgUvIndex ?? 0,
    },
  ];

  const maxAltAxis = Math.max(120, Math.ceil(vehicle.apogeeTargetKm / 20) * 20);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 05 · Upper-Atmosphere Aeronomy & Ionospheric Vertical Profiling
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Upper-Atmosphere Vertical Profiles
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Inspect Neutral Mass Density, Ionospheric Electron Density, and Kinetic Temperature
            across the Troposphere, Stratosphere, Mesosphere, and Thermosphere from {range.code} (
            {range.scientificFocus}).
          </p>
        </div>

        {/* Trajectory Branch Filter */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
          {(
            [
              { id: 'ascent', label: 'Upleg Ascent' },
              { id: 'descent', label: 'Downleg Descent' },
              { id: 'all', label: 'Full Flight' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setBranchFilter(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                branchFilter === item.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Upper-Atmosphere KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Peak Ionospheric Electron Density</p>
          <p className="font-mono text-2xl font-bold text-emerald-300 tabular-nums mt-1">
            {stats.peakElectronDensityCm3.toLocaleString()}
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">e⁻/cm³ (E / F2 Layer Peak)</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Min Neutral Mass Density</p>
          <p className="font-mono text-2xl font-bold text-cyan-300 tabular-nums mt-1">
            {stats.minNeutralDensityKgM3.toExponential(2)}
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">kg/m³ near {stats.maxAltitudeKm} km</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Mesopause / Tropopause Min</p>
          <p className="font-mono text-2xl font-bold text-sky-300 tabular-nums mt-1">
            {stats.tropopauseMinTempC !== null ? `${stats.tropopauseMinTempC} °C` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Cold thermal trap before thermosphere</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Thermospheric Apogee Temp</p>
          <p className="font-mono text-2xl font-bold text-orange-300 tabular-nums mt-1">
            {stats.apogeeTempC !== null ? `${stats.apogeeTempC} °C` : '—'}
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">Dataset: {activeMissionLabel}</p>
        </div>
      </div>

      {/* 4 Multi-Layer Upper-Atmosphere Vertical Profile Plots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Temperature vs Altitude (Troposphere -> Thermosphere) */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Temperature (°C) vs. Altitude (Troposphere → Thermosphere)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Reference lines at 11 km (Tropopause), 50 km (Stratopause), and 85 km (Mesopause)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, maxAltAxis]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}°C`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(1)} km`}
                />
                <ReferenceLine x={11} stroke="#475569" strokeDasharray="3 3" />
                <ReferenceLine x={50} stroke="#0891b2" strokeDasharray="3 3" />
                <ReferenceLine x={85} stroke="#f97316" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="temperatureC"
                  name="Kinetic Temperature (°C)"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Neutral Mass Density (log10 kg/m^3) vs Altitude */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Neutral Mass Density (log₁₀ kg/m³) vs. Altitude
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Logarithmic atmospheric mass density spanning 10 orders of magnitude to thermospheric apogee
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, maxAltAxis]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[-13, 1]}
                  tickFormatter={(v) => `10^${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown) => [
                    `10^${Number(val).toFixed(2)} kg/m³`,
                    'Neutral Density',
                  ]}
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(1)} km`}
                />
                <ReferenceLine x={85} stroke="#f97316" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="neutralDensityLog10"
                  name="log10 Neutral Density"
                  stroke="#38bdf8"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Ionospheric Electron Density (log10 e-/cm^3) vs Altitude */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Ionospheric Electron Density (log₁₀ e⁻/cm³) vs. Altitude
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Langmuir probe plasma profile capturing equatorial E-region (~108 km) and F2-region (~315 km)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, maxAltAxis]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[0, 6.5]}
                  tickFormatter={(v) => `10^${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown) => [
                    `10^${Number(val).toFixed(2)} e⁻/cm³`,
                    'Electron Density (Ne)',
                  ]}
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(1)} km`}
                />
                <ReferenceLine x={108} stroke="#34d399" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="electronDensityLog10"
                  name="log10 Electron Density"
                  stroke="#34d399"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Lower-Atmosphere Pressure, Humidity & UV Radiance */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Humidity (% RH) & Solar UV Index vs. Altitude
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Tropospheric water-vapor falloff contrasted against exoatmospheric UV irradiance rise
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, maxAltAxis]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  yAxisId="hum"
                  stroke="#34d399"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  yAxisId="uv"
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
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(1)} km`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line
                  yAxisId="hum"
                  type="monotone"
                  dataKey="humidityPct"
                  name="Humidity (% RH)"
                  stroke="#34d399"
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

      {/* Interactive Flight Phase Comparison Module */}
      <div className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Cross-Phase Aerodynamic & Atmospheric Comparison
            </h3>
            <p className="text-xs text-slate-400">
              Compare mean atmospheric and propulsion envelopes across any two flight phases
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-cyan-300 font-medium">Phase A</span>
              <select
                value={phaseA}
                onChange={(e) => setPhaseA(e.target.value as FlightPhaseId)}
                className="bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.index}. {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-orange-300 font-medium">Phase B</span>
              <select
                value={phaseB}
                onChange={(e) => setPhaseB(e.target.value as FlightPhaseId)}
                className="bg-slate-900 border border-slate-700 rounded-md px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-orange-500"
              >
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.index}. {p.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-center">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonBarData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="metric" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey={phaseALabel} fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey={phaseBLabel} fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="text-left py-2">Flight / Atmospheric Metric</th>
                  <th className="text-right py-2 text-cyan-300">{phaseALabel}</th>
                  <th className="text-right py-2 text-orange-300">{phaseBLabel}</th>
                  <th className="text-right py-2">Delta (B - A)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {[
                  { label: 'Mean Altitude', a: summaryA.avgAltitudeKm, b: summaryB.avgAltitudeKm, unit: ' km' },
                  { label: 'Peak Mach', a: summaryA.maxMach, b: summaryB.maxMach, unit: '' },
                  { label: 'Peak Chamber Pc', a: summaryA.maxPcBar, b: summaryB.maxPcBar, unit: ' bar' },
                  { label: 'Peak Q_max', a: summaryA.maxQMaxKpa, b: summaryB.maxQMaxKpa, unit: ' kPa' },
                  { label: 'Mean Temperature', a: summaryA.avgTempC, b: summaryB.avgTempC, unit: ' °C' },
                  { label: 'Mean Humidity', a: summaryA.avgHumidityPct, b: summaryB.avgHumidityPct, unit: ' %' },
                  { label: 'Mean UV Index', a: summaryA.avgUvIndex, b: summaryB.avgUvIndex, unit: ' UV' },
                ].map((row) => {
                  const delta =
                    row.a !== null && row.b !== null ? Number((row.b - row.a).toFixed(2)) : null;
                  return (
                    <tr key={row.label}>
                      <td className="py-2.5 text-slate-300 font-sans">{row.label}</td>
                      <td className="py-2.5 text-right text-slate-100">
                        {row.a !== null ? `${row.a}${row.unit}` : '—'}
                      </td>
                      <td className="py-2.5 text-right text-slate-100">
                        {row.b !== null ? `${row.b}${row.unit}` : '—'}
                      </td>
                      <td
                        className={`py-2.5 text-right ${
                          delta === null
                            ? 'text-slate-500'
                            : delta >= 0
                              ? 'text-cyan-300'
                              : 'text-orange-300'
                        }`}
                      >
                        {delta !== null ? `${delta > 0 ? '+' : ''}${delta}${row.unit}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
