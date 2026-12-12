import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Radio, Search, Terminal } from 'lucide-react';
import {
  formatMissionTime,
  getLaunchRange,
  getMetEventsForVehicle,
  getVehiclePreset,
} from '../data/atmosphereModel';
import {
  LaunchRangeId,
  SimulationState,
  TelemetryLogEntry,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface TelemetryStationModuleProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  simState: SimulationState;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  logs: TelemetryLogEntry[];
  onExportCsv: () => void;
}

export const TelemetryStationModule: React.FC<TelemetryStationModuleProps> = ({
  vehiclePresetId,
  launchRangeId,
  simState,
  currentSample,
  telemetry,
  logs,
  onExportCsv,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);
  const [logFilter, setLogFilter] = useState<'ALL' | 'EVENT' | 'TELEMETRY' | 'WARNING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const slantRangeKm = Math.sqrt(
    Math.pow(currentSample.altitudeKm, 2) + Math.pow(currentSample.downrangeKm, 2)
  );

  // Signal quality percentage from RSSI (-55 dBm strong -> -105 dBm weak)
  const signalQualityPct = Math.max(
    12,
    Math.min(100, Math.round(((currentSample.rssiDbm + 110) / 55) * 100))
  );

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (logFilter !== 'ALL' && entry.level !== logFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          entry.message.toLowerCase().includes(q) ||
          entry.payloadSummary.toLowerCase().includes(q) ||
          entry.phase.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, logFilter, searchQuery]);

  const livePacketJson = useMemo(
    () =>
      JSON.stringify(
        {
          pkt_id: currentSample.packetId,
          vehicle: vehicle.designation,
          range: range.code,
          met_s: currentSample.timeSec,
          stage: currentSample.stageActive,
          layer: currentSample.atmosphereLayer,
          alt_km: currentSample.altitudeKm,
          mach: currentSample.machNumber,
          q_kpa: currentSample.dynamicPressureKpa,
          lpsc_propulsion: {
            pc_raw_bar: currentSample.chamberPressureBar,
            pc_kalman_bar: currentSample.chamberPressureKalmanBar,
            tt_kalman_k: currentSample.nozzleThroatTempKalmanK,
            axial_g: currentSample.accelerationG,
            lateral_g: currentSample.lateralG,
            roll_deg_s: currentSample.rollRateKalmanDegS,
          },
          upper_atmosphere: {
            temp_c: currentSample.temperatureC,
            neutral_rho_kgm3: Number(currentSample.neutralDensityKgM3.toExponential(2)),
            electron_ne_cm3: currentSample.electronDensityCm3,
          },
          rf_link: {
            station: range.code,
            band: '2.24 GHz S-Band',
            rssi_dbm: currentSample.rssiDbm,
            snr_db: currentSample.snrDb,
            crc16: 'OK',
          },
        },
        null,
        2
      ),
    [currentSample, vehicle.designation, range.code]
  );

  const rfChartData = telemetry.length > 0 ? telemetry.slice(-60) : [currentSample];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 08 · Simulated S-Band Receiver & WebSocket-Ready Stream Architecture
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Telemetry Ground Station
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Monitor simulated RF downlink reception, packet integrity counters, live JSON sensor
            frames, signal-quality link margin, and searchable mission telemetry logs.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Download Telemetry CSV
        </button>
      </div>

      {/* Ground Station Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Communication Link Status</p>
          <p className="font-mono text-xl font-bold text-cyan-300 mt-1">
            {simState === 'running'
              ? '● Receiving Live Stream'
              : simState === 'completed'
                ? '● Post-Flight Synced'
                : '● Carrier Locked (Idle)'}
          </p>
          <p className="text-xs font-mono text-slate-400 mt-2">
            2.240 GHz · QPSK · Slant {slantRangeKm.toFixed(1)} km
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Data Packet Counter</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
              {telemetry.length}
            </span>
            <span className="font-mono text-xs text-emerald-400">frames (99.8% CRC OK)</span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-2 tabular-nums">
            Latest Seq #{currentSample.packetId} · {formatMissionTime(currentSample.timeSec)}
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Signal Quality Indicator</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {currentSample.rssiDbm.toFixed(1)} dBm
            </span>
            <span className="font-mono text-xs text-cyan-300 tabular-nums">
              {signalQualityPct}% Link
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-900 overflow-hidden mt-2.5">
            <div
              className={`h-full transition-all ${
                signalQualityPct > 65
                  ? 'bg-emerald-400'
                  : signalQualityPct > 35
                    ? 'bg-cyan-400'
                    : 'bg-orange-400'
              }`}
              style={{ width: `${signalQualityPct}%` }}
            />
          </div>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Signal-to-Noise Ratio (SNR)</p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="font-mono text-3xl font-bold text-orange-300 tabular-nums">
              {currentSample.snrDb.toFixed(1)}
            </span>
            <span className="font-mono text-xs text-slate-400">dB</span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-2">
            Decoder Threshold: 6.0 dB · Nominal Margin
          </p>
        </div>
      </div>

      {/* RF Signal Quality Chart + Live Decoded Sensor Packet Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aero-panel rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Simulated RF Link Quality (RSSI & SNR)
              </h3>
              <p className="text-xs text-slate-400">
                Free-space path loss variation as simulated slant range peaks near apogee
              </p>
            </div>
            <Radio className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rfChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis
                  yAxisId="rssi"
                  stroke="#22d3ee"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[-110, -50]}
                  tickFormatter={(v) => `${v}`}
                />
                <YAxis
                  yAxisId="snr"
                  orientation="right"
                  stroke="#fb923c"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  domain={[0, 35]}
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
                  yAxisId="rssi"
                  type="monotone"
                  dataKey="rssiDbm"
                  name="RSSI (dBm)"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="snr"
                  type="monotone"
                  dataKey="snrDb"
                  name="SNR (dB)"
                  stroke="#fb923c"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Structured Sensor Data Stream Frame */}
        <div className="aero-panel rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Live Decoded Telemetry Frame
              </h3>
              <p className="text-xs text-slate-400">
                Structured JSON packet schema ready for WebSocket or Python ML consumers
              </p>
            </div>
            <Terminal className="w-4 h-4 text-cyan-400" />
          </div>
          <pre className="flex-1 rounded-lg bg-[#050811] border border-slate-800 p-3.5 font-mono text-xs text-cyan-200 overflow-x-auto leading-relaxed">
            {livePacketJson}
          </pre>
        </div>
      </div>

      {/* MET Event Ground Station Checkpoints */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-100">
          {range.code} Ground Station MET Event Checkpoints ({vehicle.designation})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs font-mono">
          {metEvents.map((evt) => {
            const reached = currentSample.timeSec >= evt.timeSec;
            return (
              <div
                key={evt.id}
                className={`p-2.5 rounded-lg border ${
                  reached
                    ? 'bg-slate-900/90 border-cyan-500/40 text-slate-100'
                    : 'bg-slate-950/60 border-slate-800 text-slate-500'
                }`}
              >
                <div className="text-[11px] text-cyan-400">{evt.code}</div>
                <div className="font-sans font-semibold mt-0.5 truncate">{evt.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {reached ? 'Confirmed' : 'Armed'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Searchable Telemetry Log Console */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Ground Station Telemetry Log
            </h3>
            <p className="text-xs text-slate-400">
              Showing {filteredLogs.length} of {logs.length} recorded simulated events & packet summaries
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter packets or phase..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
              {(['ALL', 'EVENT', 'TELEMETRY', 'WARNING'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLogFilter(lvl)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                    logFilter === lvl
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-lg bg-[#050811] border border-slate-800 divide-y divide-slate-800/70 font-mono text-xs">
          {filteredLogs.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              No telemetry entries match the current filter.
            </div>
          ) : (
            filteredLogs.slice(0, 80).map((entry) => (
              <div
                key={entry.id}
                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-900/50"
              >
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="text-slate-500 tabular-nums">#{entry.packetId}</span>
                  <span className="text-cyan-400 tabular-nums">
                    {formatMissionTime(entry.missionTimeSec)}
                  </span>
                  <span
                    className={`font-semibold ${
                      entry.level === 'WARNING'
                        ? 'text-orange-400'
                        : entry.level === 'EVENT'
                          ? 'text-emerald-400'
                          : 'text-slate-300'
                    }`}
                  >
                    {entry.level}
                  </span>
                  <span className="text-slate-200 truncate">{entry.message}</span>
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  {entry.payloadSummary} · {entry.rssiDbm} dBm
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
