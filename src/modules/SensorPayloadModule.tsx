import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Filter, Power } from 'lucide-react';
import { ANOMALY_MODE_META, getVehiclePreset } from '../data/atmosphereModel';
import { SENSOR_SPECS } from '../data/rocketComponents';
import { computeAtmosphericStatistics } from '../utils/statisticalAnalysis';
import {
  AnomalyMode,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface SensorPayloadModuleProps {
  vehiclePresetId: VehiclePresetId;
  anomalyMode: AnomalyMode;
  onSelectAnomalyMode: (mode: AnomalyMode) => void;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  onToggleSensor: (id: SensorId) => void;
  simState: SimulationState;
}

function getSensorValue(point: TelemetryPoint, id: SensorId): number | null {
  switch (id) {
    case 'temperature':
      return point.temperatureC;
    case 'pressure':
      return point.pressureHpa;
    case 'humidity':
      return point.humidityPct;
    case 'airQuality':
      return point.airQualityAqi;
    case 'uvIntensity':
      return point.uvIndex;
    case 'altitude':
      return point.altitudeKm;
    case 'acceleration':
      return point.accelerationG;
  }
}

export const SensorPayloadModule: React.FC<SensorPayloadModuleProps> = ({
  vehiclePresetId,
  anomalyMode,
  onSelectAnomalyMode,
  currentSample,
  telemetry,
  sensorConfigs,
  onToggleSensor,
  simState,
}) => {
  const [selectedSensorId, setSelectedSensorId] = useState<SensorId>('temperature');
  const [filterChannel, setFilterChannel] = useState<'pc' | 'tt' | 'roll'>('pc');

  const vehicle = getVehiclePreset(vehiclePresetId);
  const selectedSpec =
    SENSOR_SPECS.find((s) => s.id === selectedSensorId) ?? SENSOR_SPECS[0];
  const chartSource = telemetry.length > 0 ? telemetry : [currentSample];
  const stats = useMemo(
    () => computeAtmosphericStatistics(chartSource, vehiclePresetId),
    [chartSource, vehiclePresetId]
  );

  const activeCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;

  // Focus burn window for propulsion transducer signal conditioning visibility
  const propulsionWindow = useMemo(() => {
    const cutoff = filterChannel === 'tt' ? vehicle.sustainerBurnEndSec + 110 : vehicle.sustainerBurnEndSec + 35;
    const sliced = chartSource.filter((p) => p.timeSec <= cutoff);
    return sliced.length > 0 ? sliced : chartSource;
  }, [chartSource, filterChannel, vehicle.sustainerBurnEndSec]);

  const deepDiveData = chartSource.map((pt) => ({
    timeSec: pt.timeSec,
    altitudeKm: pt.altitudeKm,
    value: getSensorValue(pt, selectedSensorId),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 03 · LPSC Propulsion Transducers, Signal Conditioning & Environmental Payload
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Propulsion Transducers & Sensor Diagnostics
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Monitor LPSC propulsion transducers (chamber pressure, nozzle throat temperature,
            axial/lateral G-load, Mach, Q_max), inject realistic sensor anomalies, compare Kalman
            vs. EMA signal conditioning, and toggle atmospheric payload instruments.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-300 tabular-nums">
          Vehicle: <span className="text-cyan-300 font-semibold">{vehicle.designation}</span> ·{' '}
          Active Payload: <span className="text-emerald-300">{activeCount}/7</span> ·{' '}
          State:{' '}
          <span className="text-orange-300">
            {simState === 'running' ? 'Live' : simState === 'completed' ? 'Recorded' : 'Standby'}
          </span>
        </div>
      </div>

      {/* LPSC Propulsion Transducer Live Readout Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          {
            label: 'Peak Chamber Pc',
            value: `${stats.peakPcBar.toFixed(1)} bar`,
            sub: `Nom ${vehicle.nominalPeakPcBar} bar`,
            tone: stats.peakPcBar > vehicle.nominalPeakPcBar * 1.09 ? 'text-rose-400' : 'text-orange-300',
          },
          {
            label: 'Peak Throat Temp Tt',
            value: `${stats.peakThroatTempK.toFixed(0)} K`,
            sub: `Nom ${vehicle.nominalPeakThroatTempK} K`,
            tone:
              stats.peakThroatTempK > vehicle.nominalPeakThroatTempK * 1.07
                ? 'text-rose-400'
                : 'text-amber-300',
          },
          {
            label: 'Peak Dynamic Q_max',
            value: `${stats.peakQMaxKpa.toFixed(1)} kPa`,
            sub: `Env ${vehicle.nominalQMaxKpa} kPa`,
            tone: 'text-cyan-300',
          },
          {
            label: 'Peak Mach Number',
            value: `M ${stats.peakMach.toFixed(2)}`,
            sub: `Nom M ${vehicle.nominalMaxMach}`,
            tone: 'text-emerald-300',
          },
          {
            label: 'Axial / Lateral Peak',
            value: `${stats.peakAxialG.toFixed(1)} / ${stats.peakLateralG.toFixed(2)} G`,
            sub: stats.peakLateralG > 1.35 ? 'Elevated Lateral' : 'Nominal Load',
            tone: stats.peakLateralG > 1.35 ? 'text-orange-400' : 'text-sky-300',
          },
          {
            label: 'Kalman RMS Gain',
            value: `${stats.kalmanNoiseReductionPct.toFixed(1)}%`,
            sub: 'Pc Noise Attenuation',
            tone: 'text-cyan-200',
          },
        ].map((card) => (
          <div key={card.label} className="aero-panel rounded-xl p-3.5">
            <p className="text-[11px] text-slate-400">{card.label}</p>
            <p className={`font-mono text-lg font-bold tabular-nums mt-1 ${card.tone}`}>
              {card.value}
            </p>
            <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Transducer Signal Conditioning & Anomaly Injection Workbench */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <Filter className="w-3.5 h-3.5" />
              <span>LPSC Transducer Signal Conditioning · 1D Kalman vs. EMA Filter Comparison</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Anomaly Injection & Live Filter Response
            </h3>
            <p className="text-xs text-slate-400 max-w-2xl">
              {ANOMALY_MODE_META[anomalyMode].description}
            </p>
          </div>

          {/* Channel Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
            {(
              [
                { id: 'pc', label: 'Chamber Pressure (Pc)' },
                { id: 'tt', label: 'Throat Temp (Tt)' },
                { id: 'roll', label: 'Roll Rate (°/s)' },
              ] as const
            ).map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setFilterChannel(ch.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  filterChannel === ch.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        {/* Anomaly Injection Selector Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5 mr-1">
            <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
            Fault Injection:
          </span>
          {(Object.keys(ANOMALY_MODE_META) as AnomalyMode[]).map((mode) => {
            const active = anomalyMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectAnomalyMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? mode === 'none'
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                      : 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {ANOMALY_MODE_META[mode].shortLabel}
              </button>
            );
          })}
        </div>

        {/* Filter Comparison Chart */}
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={propulsionWindow} margin={{ top: 10, right: 20, left: 4, bottom: 0 }}>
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
                tickFormatter={(v) =>
                  filterChannel === 'pc'
                    ? `${v} bar`
                    : filterChannel === 'tt'
                      ? `${v} K`
                      : `${v}°/s`
                }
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
              <Legend wrapperStyle={{ fontSize: '11px' }} />

              {filterChannel === 'pc' && (
                <>
                  <Line
                    type="monotone"
                    dataKey="chamberPressureBar"
                    name="Raw Transducer Pc (bar)"
                    stroke="#f97316"
                    strokeWidth={1.3}
                    strokeOpacity={0.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="chamberPressureKalmanBar"
                    name="1D Kalman Filtered (bar)"
                    stroke="#22d3ee"
                    strokeWidth={2.4}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="chamberPressureEmaBar"
                    name="EMA Filtered (alpha=0.30)"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="nominalChamberPressureBar"
                    name="Nominal LPSC Envelope"
                    stroke="#94a3b8"
                    strokeWidth={1.2}
                    strokeDasharray="2 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                </>
              )}

              {filterChannel === 'tt' && (
                <>
                  <Line
                    type="monotone"
                    dataKey="nozzleThroatTempK"
                    name="Raw Thermocouple Tt (K)"
                    stroke="#f97316"
                    strokeWidth={1.4}
                    strokeOpacity={0.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="nozzleThroatTempKalmanK"
                    name="1D Kalman Filtered (K)"
                    stroke="#22d3ee"
                    strokeWidth={2.4}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="nozzleThroatTempEmaK"
                    name="EMA Filtered (alpha=0.28)"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </>
              )}

              {filterChannel === 'roll' && (
                <>
                  <Line
                    type="monotone"
                    dataKey="rollRateDegS"
                    name="Raw Gyro Roll Rate (°/s)"
                    stroke="#f97316"
                    strokeWidth={1.5}
                    strokeOpacity={0.8}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="rollRateKalmanDegS"
                    name="1D Kalman Roll Rate (°/s)"
                    stroke="#22d3ee"
                    strokeWidth={2.4}
                    dot={false}
                    isAnimationActive={false}
                  />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 7 Interactive Environmental Sensor Payload Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-slate-100">
            Environmental Scientific Payload Channels
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Click any card to inspect historical curve · Toggle individual channels online/offline
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {SENSOR_SPECS.map((spec) => {
            const cfg = sensorConfigs[spec.id];
            const val = getSensorValue(currentSample, spec.id);
            const isSelected = selectedSensorId === spec.id;

            const historyValues = chartSource
              .map((p) => getSensorValue(p, spec.id))
              .filter((v): v is number => v !== null);
            const minVal = historyValues.length ? Math.min(...historyValues) : null;
            const maxVal = historyValues.length ? Math.max(...historyValues) : null;

            const sparkData = chartSource.slice(-45).map((p) => ({
              t: p.timeSec,
              v: getSensorValue(p, spec.id),
            }));

            return (
              <div
                key={spec.id}
                onClick={() => setSelectedSensorId(spec.id)}
                className={`aero-panel rounded-xl p-4 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-cyan-500/70 bg-slate-900/90'
                    : 'hover:border-slate-600/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: cfg.enabled ? spec.accentColor : '#475569' }}
                      />
                      <span className="font-mono truncate">{spec.model}</span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-slate-100 mt-1">
                      {spec.name}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSensor(spec.id);
                    }}
                    aria-label={`Toggle ${spec.name}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                      cfg.enabled
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {cfg.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums ${
                        cfg.enabled ? 'text-slate-50' : 'text-slate-500'
                      }`}
                    >
                      {cfg.enabled && val !== null
                        ? val.toFixed(spec.id === 'airQuality' ? 0 : 2)
                        : '—'}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{spec.unit}</span>
                  </div>
                  <span
                    className={`text-xs font-mono ${
                      cfg.enabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {cfg.enabled ? 'Nominal' : 'Offline'}
                  </span>
                </div>

                <div className="h-14 w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData}>
                      <Line
                        type="monotone"
                        dataKey="v"
                        stroke={cfg.enabled ? spec.accentColor : '#475569'}
                        strokeWidth={1.8}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>
                    Interval: {cfg.samplingIntervalSec}s ({spec.bus})
                  </span>
                  <span>
                    Span:{' '}
                    {minVal !== null && maxVal !== null
                      ? `${minVal.toFixed(1)} – ${maxVal.toFixed(1)}`
                      : 'No samples'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Sensor Historical Deep-Dive Graph */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Historical Payload Channel · {selectedSpec.model}
            </p>
            <h3 className="font-display text-lg font-semibold text-slate-100 mt-0.5">
              {selectedSpec.name} ({selectedSpec.unit}) vs. Mission Elapsed Time
            </h3>
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            Range: {selectedSpec.range} · Accuracy: {selectedSpec.accuracy}
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={deepDiveData} margin={{ top: 10, right: 20, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="sensorDetailGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={selectedSpec.accentColor} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={selectedSpec.accentColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="timeSec"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v}s`}
              />
              <YAxis stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1222',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(val: unknown) => [
                  `${Number(val).toFixed(2)} ${selectedSpec.unit}`,
                  selectedSpec.name,
                ]}
                labelFormatter={(l) => `MET: T+${l}s`}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={selectedSpec.accentColor}
                strokeWidth={2.2}
                fill="url(#sensorDetailGrad)"
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
