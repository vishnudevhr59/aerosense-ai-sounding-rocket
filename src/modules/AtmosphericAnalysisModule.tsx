import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FLIGHT_PHASES } from '../data/atmosphereModel';
import { computeAtmosphericStatistics, computePhaseSummary } from '../utils/statisticalAnalysis';
import { FlightPhaseId, TelemetryPoint } from '../types/mission';

interface AtmosphericAnalysisModuleProps {
  telemetry: TelemetryPoint[];
  activeMissionLabel: string;
}

export const AtmosphericAnalysisModule: React.FC<AtmosphericAnalysisModuleProps> = ({
  telemetry,
  activeMissionLabel,
}) => {
  const [phaseA, setPhaseA] = useState<FlightPhaseId>('ascent');
  const [phaseB, setPhaseB] = useState<FlightPhaseId>('descent');
  const [branchFilter, setBranchFilter] = useState<'all' | 'ascent' | 'descent'>('all');

  const filteredData = useMemo(() => {
    const base =
      branchFilter === 'ascent'
        ? telemetry.filter((p) => p.timeSec <= 125)
        : branchFilter === 'descent'
          ? telemetry.filter((p) => p.timeSec >= 125)
          : telemetry;
    return [...base].sort((a, b) => a.altitudeKm - b.altitudeKm);
  }, [telemetry, branchFilter]);

  const stats = useMemo(() => computeAtmosphericStatistics(telemetry), [telemetry]);
  const summaryA = useMemo(() => computePhaseSummary(telemetry, phaseA), [telemetry, phaseA]);
  const summaryB = useMemo(() => computePhaseSummary(telemetry, phaseB), [telemetry, phaseB]);

  const phaseALabel = FLIGHT_PHASES.find((p) => p.id === phaseA)?.shortLabel ?? phaseA;
  const phaseBLabel = FLIGHT_PHASES.find((p) => p.id === phaseB)?.shortLabel ?? phaseB;

  const comparisonBarData = [
    {
      metric: 'Avg Alt (km)',
      [phaseALabel]: summaryA.avgAltitudeKm,
      [phaseBLabel]: summaryB.avgAltitudeKm,
    },
    {
      metric: 'Avg Humidity (%)',
      [phaseALabel]: summaryA.avgHumidityPct ?? 0,
      [phaseBLabel]: summaryB.avgHumidityPct ?? 0,
    },
    {
      metric: 'Avg AQI',
      [phaseALabel]: summaryA.avgAqi ?? 0,
      [phaseBLabel]: summaryB.avgAqi ?? 0,
    },
    {
      metric: 'Avg UV Index',
      [phaseALabel]: summaryA.avgUvIndex ?? 0,
      [phaseBLabel]: summaryB.avgUvIndex ?? 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 05 · Scientific Vertical Profiling & Phase Comparison
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Atmospheric Data Analysis
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Analyze simulated temperature, barometric pressure, relative humidity, and air quality
            against altitude, and compare atmospheric variations across simulated flight phases.
          </p>
        </div>

        {/* Trajectory Branch Filter */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
          {(
            [
              { id: 'all', label: 'Full Profile' },
              { id: 'ascent', label: 'Ascent Branch' },
              { id: 'descent', label: 'Descent Branch' },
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

      {/* Atmospheric Variation KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Tropospheric Lapse Rate</p>
          <p className="font-mono text-2xl font-bold text-cyan-300 tabular-nums mt-1">
            {stats.estimatedLapseRateCPerKm !== null
              ? `${stats.estimatedLapseRateCPerKm} °C/km`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">ISA reference: -6.50 °C/km</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Tropopause Thermal Minimum</p>
          <p className="font-mono text-2xl font-bold text-sky-300 tabular-nums mt-1">
            {stats.tropopauseMinTempC !== null ? `${stats.tropopauseMinTempC} °C` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Cold boundary layer near 18–20 km</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Pressure Span (0 – Peak)</p>
          <p className="font-mono text-2xl font-bold text-slate-100 tabular-nums mt-1">
            {stats.surfacePressureHpa !== null && stats.minPressureHpa !== null
              ? `${stats.surfacePressureHpa.toFixed(0)} → ${stats.minPressureHpa.toFixed(1)} hPa`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Barometric exponential decay</p>
        </div>
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Peak UV Irradiance</p>
          <p className="font-mono text-2xl font-bold text-orange-300 tabular-nums mt-1">
            {stats.maxUvIndex !== null ? `${stats.maxUvIndex} UV` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Dataset: {activeMissionLabel}</p>
        </div>
      </div>

      {/* 4 Core Scientific Plots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Temperature vs Altitude */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Temperature (°C) vs. Simulated Altitude (km)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Captures tropospheric cooling, tropopause cold trap, and stratospheric warming
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, 52]}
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
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(2)} km`}
                />
                <Line
                  type="monotone"
                  dataKey="temperatureC"
                  name="Temperature (°C)"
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

        {/* 2. Pressure vs Altitude */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Atmospheric Pressure (hPa) vs. Simulated Altitude (km)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Exponential barometric reduction with thinning atmospheric column mass
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, 52]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(2)} km`}
                />
                <Line
                  type="monotone"
                  dataKey="pressureHpa"
                  name="Pressure (hPa)"
                  stroke="#38bdf8"
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Humidity vs Altitude */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Relative Humidity (% RH) vs. Simulated Altitude (km)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Boundary-layer moisture concentration tapering sharply above the tropopause
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, 52]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1222',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(2)} km`}
                />
                <Line
                  type="monotone"
                  dataKey="humidityPct"
                  name="Humidity (% RH)"
                  stroke="#34d399"
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Air Quality & UV Trends */}
        <div className="aero-panel rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Air Quality (AQI) & UV Intensity Trends vs. Altitude
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Surface particulate clearing contrasted with rising upper-atmosphere solar UV flux
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="altitudeKm"
                  type="number"
                  domain={[0, 52]}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v} km`}
                />
                <YAxis
                  yAxisId="aqi"
                  stroke="#fb923c"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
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
                  labelFormatter={(l) => `Altitude: ${Number(l).toFixed(2)} km`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line
                  yAxisId="aqi"
                  type="monotone"
                  dataKey="airQualityAqi"
                  name="Air Quality (AQI)"
                  stroke="#fb923c"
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
      </div>

      {/* Interactive Flight Phase Comparison Module */}
      <div className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Cross-Phase Atmospheric Measurement Comparison
            </h3>
            <p className="text-xs text-slate-400">
              Select any two conceptual flight phases to compare mean environmental profiles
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
                {FLIGHT_PHASES.map((p) => (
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
                {FLIGHT_PHASES.map((p) => (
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
                  <th className="text-left py-2">Atmospheric Metric</th>
                  <th className="text-right py-2 text-cyan-300">{phaseALabel}</th>
                  <th className="text-right py-2 text-orange-300">{phaseBLabel}</th>
                  <th className="text-right py-2">Delta (B - A)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {[
                  {
                    label: 'Samples Recorded',
                    a: summaryA.sampleCount,
                    b: summaryB.sampleCount,
                    unit: '',
                  },
                  {
                    label: 'Mean Altitude',
                    a: summaryA.avgAltitudeKm,
                    b: summaryB.avgAltitudeKm,
                    unit: ' km',
                  },
                  {
                    label: 'Mean Temperature',
                    a: summaryA.avgTempC,
                    b: summaryB.avgTempC,
                    unit: ' °C',
                  },
                  {
                    label: 'Mean Pressure',
                    a: summaryA.avgPressureHpa,
                    b: summaryB.avgPressureHpa,
                    unit: ' hPa',
                  },
                  {
                    label: 'Mean Humidity',
                    a: summaryA.avgHumidityPct,
                    b: summaryB.avgHumidityPct,
                    unit: ' %',
                  },
                  {
                    label: 'Mean Air Quality',
                    a: summaryA.avgAqi,
                    b: summaryB.avgAqi,
                    unit: ' AQI',
                  },
                  {
                    label: 'Mean UV Index',
                    a: summaryA.avgUvIndex,
                    b: summaryB.avgUvIndex,
                    unit: ' UV',
                  },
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
