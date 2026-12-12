import React from 'react';
import { BatteryCharging, CheckCircle2, Cpu, Gauge, Scale, ShieldAlert } from 'lucide-react';
import { SENSOR_SPECS } from '../data/rocketComponents';
import { SensorId, SensorRuntimeConfig } from '../types/mission';

interface PayloadConfigModuleProps {
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  onToggleSensor: (id: SensorId) => void;
  onUpdateInterval: (id: SensorId, intervalSec: number) => void;
  onApplyPreset: (preset: 'full' | 'powerSaver' | 'airQuality') => void;
}

const MAX_PAYLOAD_MASS_G = 1200; // Conceptual payload bay limit (including 350g chassis/avionics)
const BASE_CHASSIS_MASS_G = 350;
const BASE_AVIONICS_POWER_MW = 650;
const MAX_POWER_BUS_MW = 2400;
const BATTERY_CAPACITY_MWH = 24400; // Conceptual 11.1V 2200mAh LiFePO4 pack
const MAX_DOWNLINK_BPS = 4800;

export const PayloadConfigModule: React.FC<PayloadConfigModuleProps> = ({
  sensorConfigs,
  onToggleSensor,
  onUpdateInterval,
  onApplyPreset,
}) => {
  const activeSpecs = SENSOR_SPECS.filter((s) => sensorConfigs[s.id]?.enabled);

  const sensorsMassG = activeSpecs.reduce((sum, s) => sum + s.massGrams, 0);
  const totalMassG = BASE_CHASSIS_MASS_G + sensorsMassG;
  const massUtilizationPct = Math.min(100, (totalMassG / MAX_PAYLOAD_MASS_G) * 100);

  const sensorsPowerMw = activeSpecs.reduce((sum, s) => {
    const interval = sensorConfigs[s.id].samplingIntervalSec;
    // Higher sampling frequency increases duty-cycle power modestly
    const freqFactor = interval <= 0.5 ? 1.18 : interval <= 1 ? 1.0 : interval <= 2 ? 0.88 : 0.75;
    return sum + s.powerMw * freqFactor;
  }, 0);
  const totalPowerMw = Math.round(BASE_AVIONICS_POWER_MW + sensorsPowerMw);
  const powerUtilizationPct = Math.min(100, (totalPowerMw / MAX_POWER_BUS_MW) * 100);
  const estimatedBatteryHours = Number((BATTERY_CAPACITY_MWH / Math.max(1, totalPowerMw)).toFixed(1));

  // Simulated telemetry bit rate (bits/sec) including packet framing overhead
  const telemetryBps = Math.round(
    180 +
      activeSpecs.reduce(
        (sum, s) => sum + (s.dataBytesPerSample * 8) / sensorConfigs[s.id].samplingIntervalSec,
        0
      )
  );
  const bandwidthPct = Math.min(100, (telemetryBps / MAX_DOWNLINK_BPS) * 100);

  const compatibilityChecks = [
    {
      label: 'Structural Mass Margin',
      passed: totalMassG <= MAX_PAYLOAD_MASS_G,
      detail: `${totalMassG} g / ${MAX_PAYLOAD_MASS_G} g conceptual sled limit (${MAX_PAYLOAD_MASS_G - totalMassG} g spare)`,
    },
    {
      label: 'Regulated Power Rail Margin',
      passed: totalPowerMw <= MAX_POWER_BUS_MW,
      detail: `${totalPowerMw} mW / ${MAX_POWER_BUS_MW} mW bus limit (~${estimatedBatteryHours} h endurance)`,
    },
    {
      label: 'S-Band Telemetry Link Bandwidth',
      passed: telemetryBps <= MAX_DOWNLINK_BPS,
      detail: `${telemetryBps} bps / ${MAX_DOWNLINK_BPS} bps educational downlink allocation`,
    },
    {
      label: 'Primary Reference Altimeter Present',
      passed: sensorConfigs.altitude.enabled,
      detail: sensorConfigs.altitude.enabled
        ? 'Altitude sensor enabled for vertical layer tagging'
        : 'Warning: enable Altitude sensor to map readings against height',
    },
    {
      label: 'Minimum Atmospheric Science Suite',
      passed: activeSpecs.length >= 3,
      detail: `${activeSpecs.length} of 7 instruments selected across I2C / SPI / UART / ADC buses`,
    },
  ];

  const allCompatible = compatibilityChecks.every((c) => c.passed);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 07 · Modular Instrument Deck Engineering
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Payload Configuration
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Configure the conceptual environmental sensor payload, adjust per-channel sampling
            intervals, and evaluate live mass, electrical power, and telemetry compatibility budgets.
          </p>
        </div>

        {/* Configuration Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onApplyPreset('full')}
            className="px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 text-xs font-medium hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
          >
            Full Science Suite
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('powerSaver')}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            Low-Power Profile
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('airQuality')}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            Boundary-Layer Focus
          </button>
        </div>
      </div>

      {/* Live Engineering Budgets Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="aero-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-cyan-400" />
              Estimated Payload Mass
            </span>
            <span className="font-mono text-cyan-300 tabular-nums">
              {massUtilizationPct.toFixed(0)}% of budget
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {totalMassG}
            </span>
            <span className="font-mono text-xs text-slate-400">/ {MAX_PAYLOAD_MASS_G} g</span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${massUtilizationPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Chassis {BASE_CHASSIS_MASS_G} g + Sensors {sensorsMassG} g
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <BatteryCharging className="w-3.5 h-3.5 text-orange-400" />
              Estimated Power Draw
            </span>
            <span className="font-mono text-orange-300 tabular-nums">
              ~{estimatedBatteryHours} h endurance
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {totalPowerMw}
            </span>
            <span className="font-mono text-xs text-slate-400">mW ({(totalPowerMw / 1000).toFixed(2)} W)</span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-orange-400 transition-all"
              style={{ width: `${powerUtilizationPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Avionics {BASE_AVIONICS_POWER_MW} mW + Sensors {Math.round(sensorsPowerMw)} mW
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Telemetry Bandwidth Load
            </span>
            <span className="font-mono text-emerald-300 tabular-nums">
              {bandwidthPct.toFixed(0)}% of S-Band
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {telemetryBps}
            </span>
            <span className="font-mono text-xs text-slate-400">/ {MAX_DOWNLINK_BPS} bps</span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${bandwidthPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {activeSpecs.length} active channels framed with CRC-16
          </p>
        </div>
      </div>

      {/* Main Split: Sensor Configuration Table + Visual Bay Layout & Compatibility */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 aero-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-100">
                Environmental Sensor Selection & Sampling Rates
              </h3>
              <p className="text-xs text-slate-400">
                Changes synchronize immediately with the 3D rocket payload bay, sensor monitor, and flight simulator
              </p>
            </div>
            <Cpu className="w-4 h-4 text-cyan-400" />
          </div>

          <div className="space-y-3">
            {SENSOR_SPECS.map((spec) => {
              const cfg = sensorConfigs[spec.id];
              return (
                <div
                  key={spec.id}
                  className={`p-3.5 rounded-lg border transition-colors ${
                    cfg.enabled
                      ? 'bg-slate-900/80 border-slate-700/80'
                      : 'bg-slate-950/60 border-slate-800/60 opacity-65'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={() => onToggleSensor(spec.id)}
                        className="mt-1 h-4 w-4 accent-cyan-400 cursor-pointer shrink-0"
                        aria-label={`Select ${spec.name}`}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-semibold text-slate-100">
                            {spec.name}
                          </span>
                          <span className="font-mono text-[11px] text-cyan-400">{spec.model}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{spec.measurementPrinciple}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 mt-1.5 tabular-nums">
                          <span>Range: {spec.range}</span>
                          <span>·</span>
                          <span>Accuracy: {spec.accuracy}</span>
                          <span>·</span>
                          <span>Mass: {spec.massGrams} g</span>
                          <span>·</span>
                          <span>Power: {spec.powerMw} mW</span>
                          <span>·</span>
                          <span>Bus: {spec.bus}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-xs text-slate-400">
                        Interval
                        <select
                          value={cfg.samplingIntervalSec}
                          disabled={!cfg.enabled}
                          onChange={(e) => onUpdateInterval(spec.id, Number(e.target.value))}
                          className="ml-2 bg-slate-950 border border-slate-700 rounded-md px-2 py-1 font-mono text-xs text-slate-100 disabled:opacity-40"
                        >
                          <option value={0.5}>0.5 s (2 Hz)</option>
                          <option value={1}>1.0 s (1 Hz)</option>
                          <option value={2}>2.0 s (0.5 Hz)</option>
                          <option value={5}>5.0 s (0.2 Hz)</option>
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Visual Payload Bay Schematic + Compatibility Checklist */}
        <div className="space-y-5">
          <div className="aero-panel rounded-xl p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Visual Payload Bay Deck Schematic
            </h3>
            <p className="text-xs text-slate-400">
              Conceptual 3-tier mounting layout inside Ø 220 mm aluminum payload bay
            </p>
            <div className="rounded-lg bg-[#050914] border border-slate-800 p-3">
              <svg viewBox="0 0 280 260" className="w-full h-auto block">
                {/* Outer Payload Cylinder Shell */}
                <rect
                  x="30"
                  y="16"
                  width="220"
                  height="228"
                  rx="14"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                {/* Structural Standoff Rails */}
                <line x1="54" y1="24" x2="54" y2="236" stroke="#475569" strokeWidth="3" />
                <line x1="226" y1="24" x2="226" y2="236" stroke="#475569" strokeWidth="3" />

                {/* Tier 1: Upper Atmospheric Probes */}
                <line x1="42" y1="88" x2="238" y2="88" stroke="#06b6d4" strokeOpacity="0.45" strokeWidth="2" />
                <text x="140" y="34" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  TIER 1 · EXTERNAL PORT PROBES
                </text>
                {(['temperature', 'humidity', 'uvIntensity'] as SensorId[]).map((id, i) => {
                  const spec = SENSOR_SPECS.find((s) => s.id === id)!;
                  const on = sensorConfigs[id].enabled;
                  return (
                    <g key={id} transform={`translate(${66 + i * 54}, 44)`}>
                      <rect
                        width="44"
                        height="34"
                        rx="5"
                        fill={on ? `${spec.accentColor}26` : '#0f172a'}
                        stroke={on ? spec.accentColor : '#334155'}
                        strokeWidth="1.4"
                      />
                      <text
                        x="22"
                        y="20"
                        textAnchor="middle"
                        fill={on ? '#f8fafc' : '#64748b'}
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {spec.shortName}
                      </text>
                    </g>
                  );
                })}

                {/* Tier 2: Pressure & Aerosol Chamber */}
                <line x1="42" y1="162" x2="238" y2="162" stroke="#06b6d4" strokeOpacity="0.45" strokeWidth="2" />
                <text x="140" y="106" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  TIER 2 · BAROMETRIC & PARTICULATE BAY
                </text>
                {(['pressure', 'airQuality'] as SensorId[]).map((id, i) => {
                  const spec = SENSOR_SPECS.find((s) => s.id === id)!;
                  const on = sensorConfigs[id].enabled;
                  return (
                    <g key={id} transform={`translate(${68 + i * 76}, 116)`}>
                      <rect
                        width="68"
                        height="36"
                        rx="5"
                        fill={on ? `${spec.accentColor}26` : '#0f172a'}
                        stroke={on ? spec.accentColor : '#334155'}
                        strokeWidth="1.4"
                      />
                      <text
                        x="34"
                        y="21"
                        textAnchor="middle"
                        fill={on ? '#f8fafc' : '#64748b'}
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {spec.shortName}
                      </text>
                    </g>
                  );
                })}

                {/* Tier 3: Navigation & Inertial Bulkhead */}
                <text x="140" y="180" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  TIER 3 · ALTIMETER & INERTIAL DECK
                </text>
                {(['altitude', 'acceleration'] as SensorId[]).map((id, i) => {
                  const spec = SENSOR_SPECS.find((s) => s.id === id)!;
                  const on = sensorConfigs[id].enabled;
                  return (
                    <g key={id} transform={`translate(${68 + i * 76}, 190)`}>
                      <rect
                        width="68"
                        height="36"
                        rx="5"
                        fill={on ? `${spec.accentColor}26` : '#0f172a'}
                        stroke={on ? spec.accentColor : '#334155'}
                        strokeWidth="1.4"
                      />
                      <text
                        x="34"
                        y="21"
                        textAnchor="middle"
                        fill={on ? '#f8fafc' : '#64748b'}
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {spec.shortName}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Compatibility Verification */}
          <div className="aero-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-display text-base font-semibold text-slate-100">
                Simulated Payload Compatibility
              </h3>
              <span
                className={`font-mono text-xs font-semibold ${
                  allCompatible ? 'text-emerald-400' : 'text-orange-400'
                }`}
              >
                {allCompatible ? 'Verified' : 'Attention'}
              </span>
            </div>

            <div className="space-y-2.5">
              {compatibilityChecks.map((check) => (
                <div key={check.label} className="flex items-start gap-2.5 text-xs">
                  {check.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium text-slate-200">{check.label}</p>
                    <p className="text-slate-400 mt-0.5">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
