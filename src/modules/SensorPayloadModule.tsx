import React, { useState } from 'react';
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
import { Activity, Power } from 'lucide-react';
import { SENSOR_SPECS } from '../data/rocketComponents';
import { SensorId, SensorRuntimeConfig, SimulationState, TelemetryPoint } from '../types/mission';

interface SensorPayloadModuleProps {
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
  currentSample,
  telemetry,
  sensorConfigs,
  onToggleSensor,
  simState,
}) => {
  const [selectedSensorId, setSelectedSensorId] = useState<SensorId>('temperature');

  const selectedSpec =
    SENSOR_SPECS.find((s) => s.id === selectedSensorId) ?? SENSOR_SPECS[0];
  const chartSource = telemetry.length > 0 ? telemetry : [currentSample];

  const activeCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;

  const deepDiveData = chartSource.map((pt) => ({
    timeSec: pt.timeSec,
    altitudeKm: pt.altitudeKm,
    value: getSensorValue(pt, selectedSensorId),
  }));

  // Data collection timeline matrix (tracks active sample density per sensor)
  const timelineBuckets = [0, 50, 100, 150, 200, 250];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 03 · Simulated Multi-Channel Atmospheric Payload
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Environmental Sensor Payload
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Monitor live simulated sensor readings, inspect historical curves, verify channel health,
            and enable or disable individual payload instruments in real time.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-300 tabular-nums">
          Active Instruments: <span className="text-cyan-300 font-semibold">{activeCount} / 7</span>{' '}
          · Sampling State:{' '}
          <span className="text-orange-300">
            {simState === 'running' ? 'Streaming' : simState === 'completed' ? 'Recorded' : 'Standby'}
          </span>
        </div>
      </div>

      {/* 7 Interactive Sensor Cards */}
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

          const sparkData = chartSource.slice(-40).map((p) => ({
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
                  <h3 className="font-display text-base font-semibold text-slate-100 mt-1">
                    {spec.name}
                  </h3>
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

              {/* Primary Value */}
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      cfg.enabled ? 'text-slate-50' : 'text-slate-500'
                    }`}
                  >
                    {cfg.enabled && val !== null ? val.toFixed(spec.id === 'airQuality' ? 0 : 2) : '—'}
                  </span>
                  <span className="font-mono text-xs text-slate-400">{spec.unit}</span>
                </div>
                <span
                  className={`text-xs font-mono ${
                    cfg.enabled ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {cfg.enabled ? 'Health: Nominal' : 'Health: Offline'}
                </span>
              </div>

              {/* Mini Sparkline */}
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

              {/* Metadata footer */}
              <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>
                  Interval: {cfg.samplingIntervalSec}s ({spec.bus})
                </span>
                <span>
                  Range:{' '}
                  {minVal !== null && maxVal !== null
                    ? `${minVal.toFixed(1)} – ${maxVal.toFixed(1)}`
                    : 'No samples'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Sensor Detailed Historical Graph */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-cyan-400">
              Historical Telemetry Channel · {selectedSpec.model}
            </p>
            <h3 className="font-display text-lg font-semibold text-slate-100 mt-0.5">
              {selectedSpec.name} ({selectedSpec.unit}) vs. Mission Elapsed Time
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{selectedSpec.description}</p>
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            Range: {selectedSpec.range} · Accuracy: {selectedSpec.accuracy}
          </div>
        </div>

        <div className="h-72 w-full">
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
                formatter={(val: unknown) => [
                  `${Number(val).toFixed(2)} ${selectedSpec.unit}`,
                  selectedSpec.name,
                ]}
                labelFormatter={(l) => `Mission Time: T+${l}s`}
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

      {/* Data Collection Timeline Matrix */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Channel Data Collection Timeline
            </h3>
            <p className="text-xs text-slate-400">
              Coverage map of recorded simulated frames across 50-second mission windows
            </p>
          </div>
          <Activity className="w-4 h-4 text-cyan-400" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="text-left py-2 pr-4 font-medium">Sensor Channel</th>
                {timelineBuckets.map((start) => (
                  <th key={start} className="text-center py-2 px-2 font-medium tabular-nums">
                    T+{start}–{start + 50}s
                  </th>
                ))}
                <th className="text-right py-2 pl-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {SENSOR_SPECS.map((spec) => {
                const enabled = sensorConfigs[spec.id].enabled;
                return (
                  <tr key={spec.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-200 whitespace-nowrap">
                      {spec.name}
                    </td>
                    {timelineBuckets.map((start) => {
                      const bucketSamples = chartSource.filter(
                        (p) =>
                          p.timeSec >= start &&
                          p.timeSec < start + 50 &&
                          getSensorValue(p, spec.id) !== null
                      );
                      const hasData = bucketSamples.length > 0;
                      return (
                        <td key={start} className="py-2.5 px-2 text-center">
                          <div
                            className={`h-5 rounded flex items-center justify-center font-mono text-[10px] tabular-nums ${
                              hasData
                                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/35'
                                : 'bg-slate-900 text-slate-600 border border-slate-800'
                            }`}
                          >
                            {hasData ? `${bucketSamples.length} pts` : '—'}
                          </div>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right font-mono whitespace-nowrap">
                      <span className={enabled ? 'text-emerald-400' : 'text-slate-500'}>
                        {enabled ? 'Sampling' : 'Paused'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
