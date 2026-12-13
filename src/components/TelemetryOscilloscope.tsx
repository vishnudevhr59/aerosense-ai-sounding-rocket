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
import { Activity, Crosshair, Lock, Pause, Play, Unlock } from 'lucide-react';
import { TelemetryPoint } from '../types/mission';

interface TelemetryOscilloscopeProps {
  telemetry: TelemetryPoint[];
  vehicleDesignation: string;
}

type ScopeChannel = 'pc' | 'tt' | 'axialG' | 'qMax';

export const TelemetryOscilloscope: React.FC<TelemetryOscilloscopeProps> = ({
  telemetry,
  vehicleDesignation,
}) => {
  const [paused, setPaused] = useState<boolean>(false);
  const [frozenSnapshot, setFrozenSnapshot] = useState<TelemetryPoint[] | null>(null);
  const [zoomFactor, setZoomFactor] = useState<1 | 2 | 4 | 8>(2);
  const [panPct, setPanPct] = useState<number>(0);
  const [channels, setChannels] = useState<Record<ScopeChannel, boolean>>({
    pc: true,
    tt: true,
    axialG: true,
    qMax: true,
  });
  const [crosshairIndex, setCrosshairIndex] = useState<number | null>(null);
  const [crosshairLocked, setCrosshairLocked] = useState<boolean>(false);

  const sourceData = paused && frozenSnapshot ? frozenSnapshot : telemetry;

  const handleTogglePause = () => {
    if (!paused) {
      setFrozenSnapshot([...telemetry]);
      setPaused(true);
    } else {
      setPaused(false);
      setFrozenSnapshot(null);
    }
  };

  const windowedData = useMemo(() => {
    if (sourceData.length === 0) return [];
    const total = sourceData.length;
    const windowLen = Math.max(8, Math.ceil(total / zoomFactor));
    const maxStart = Math.max(0, total - windowLen);
    const startIdx = Math.round((panPct / 100) * maxStart);
    return sourceData.slice(startIdx, startIdx + windowLen);
  }, [sourceData, zoomFactor, panPct]);

  const activePoint: TelemetryPoint | null = useMemo(() => {
    if (windowedData.length === 0) return null;
    if (crosshairIndex !== null && windowedData[crosshairIndex]) {
      return windowedData[crosshairIndex];
    }
    return windowedData[windowedData.length - 1];
  }, [windowedData, crosshairIndex]);

  const toggleChannel = (ch: ScopeChannel) => {
    setChannels((prev) => ({ ...prev, [ch]: !prev[ch] }));
  };

  return (
    <section className="aero-panel rounded-xl p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-orange-400 shrink-0" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-50">
              Multi-Stream Oscilloscope &amp; Strip-Chart Recorder
            </h3>
            <p className="text-xs text-slate-400">
              Pause, zoom, pan, and lock precision crosshair across Pc, Nozzle Throat Tt, Axial G-Load &amp; Q_max ({vehicleDesignation})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePause}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              paused
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/60'
            }`}
          >
            {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
            {paused ? 'Resume Scope' : 'Freeze Buffer'}
          </button>

          <button
            type="button"
            onClick={() => setCrosshairLocked((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              crosshairLocked
                ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
            }`}
          >
            {crosshairLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {crosshairLocked ? 'Crosshair Locked' : 'Lock Crosshair'}
          </button>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {([1, 2, 4, 8] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoomFactor(z)}
                className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer ${
                  zoomFactor === z
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Channel Toggle Switches + Pan Scrubber */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'pc' as ScopeChannel, label: 'CH1 · Pc (bar)', color: 'border-orange-500/60 bg-orange-500/15 text-orange-200' },
              { id: 'tt' as ScopeChannel, label: 'CH2 · Throat Tt (K)', color: 'border-amber-500/60 bg-amber-500/15 text-amber-200' },
              { id: 'axialG' as ScopeChannel, label: 'CH3 · Axial G', color: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200' },
              { id: 'qMax' as ScopeChannel, label: 'CH4 · Dynamic Q (kPa)', color: 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200' },
            ]
          ).map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => toggleChannel(ch.id)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono cursor-pointer transition-colors whitespace-nowrap ${
                channels[ch.id]
                  ? ch.color
                  : 'border-slate-800 bg-slate-950/70 text-slate-500 hover:text-slate-300'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>

        {zoomFactor > 1 && (
          <div className="flex items-center gap-2.5 text-xs font-mono text-slate-400">
            <span>Timebase Pan</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={panPct}
              onChange={(e) => setPanPct(Number(e.target.value))}
              aria-label="Pan oscilloscope timebase window"
              className="w-36 accent-cyan-400 cursor-pointer"
            />
            <span className="tabular-nums text-cyan-300 w-9 text-right">{panPct}%</span>
          </div>
        )}
      </div>

      {/* Live 4-Channel Crosshair Digital Inspection Readout */}
      {activePoint && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-lg bg-[#050812] border border-cyan-500/30 p-3 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <span className="text-[10px] text-slate-400 block">CURSOR MET</span>
              <span className="text-slate-50 font-bold">T+{activePoint.timeSec.toFixed(1)}s</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-orange-400 block">CH1 · Pc (KALMAN)</span>
            <span className="text-orange-200 font-bold">
              {activePoint.chamberPressureKalmanBar.toFixed(2)} bar
            </span>
          </div>
          <div>
            <span className="text-[10px] text-amber-400 block">CH2 · THROAT Tt</span>
            <span className="text-amber-200 font-bold">
              {activePoint.nozzleThroatTempKalmanK.toFixed(0)} K
            </span>
          </div>
          <div>
            <span className="text-[10px] text-emerald-400 block">CH3 · AXIAL G</span>
            <span className="text-emerald-200 font-bold">
              {(activePoint.accelerationG ?? 0).toFixed(2)} G
            </span>
          </div>
          <div>
            <span className="text-[10px] text-cyan-400 block">CH4 · DYNAMIC Q</span>
            <span className="text-cyan-200 font-bold">
              {activePoint.dynamicPressureKpa.toFixed(1)} kPa
            </span>
          </div>
        </div>
      )}

      {/* Dual Synchronized Strip-Chart Oscilloscope Viewports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Strip 1: Propulsion Pc (bar) & Throat Temp Tt (K) */}
        <div className="rounded-xl bg-[#050812] border border-slate-800/90 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-orange-300 font-semibold">STRIP A · Pc (bar) &amp; Throat Tt (K)</span>
            <span>Hover/Click to inspect crosshair</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={windowedData}
                margin={{ top: 8, right: 10, left: -8, bottom: 0 }}
                onMouseMove={(state) => {
                  if (!crosshairLocked && typeof state?.activeTooltipIndex === 'number') {
                    setCrosshairIndex(state.activeTooltipIndex);
                  }
                }}
                onClick={(state) => {
                  if (typeof state?.activeTooltipIndex === 'number') {
                    setCrosshairIndex(state.activeTooltipIndex);
                    setCrosshairLocked(true);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#162238" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#475569"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickFormatter={(v) => `T+${v}s`}
                />
                <YAxis yAxisId="pc" stroke="#fb923c" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis
                  yAxisId="tt"
                  orientation="right"
                  stroke="#fbbf24"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090d1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                />
                {activePoint && (
                  <ReferenceLine
                    yAxisId="pc"
                    x={activePoint.timeSec}
                    stroke="#22d3ee"
                    strokeDasharray="3 3"
                  />
                )}
                {channels.pc && (
                  <Line
                    yAxisId="pc"
                    type="monotone"
                    dataKey="chamberPressureKalmanBar"
                    name="Pc Kalman (bar)"
                    stroke="#fb923c"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {channels.tt && (
                  <Line
                    yAxisId="tt"
                    type="monotone"
                    dataKey="nozzleThroatTempKalmanK"
                    name="Throat Temp (K)"
                    stroke="#fbbf24"
                    strokeWidth={1.8}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Strip 2: Axial G-Load (G) & Dynamic Pressure Q_max (kPa) */}
        <div className="rounded-xl bg-[#050812] border border-slate-800/90 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-cyan-300 font-semibold">STRIP B · Axial G-Load &amp; Q_max (kPa)</span>
            <span>Synchronized Timebase ({windowedData.length} samples)</span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={windowedData}
                margin={{ top: 8, right: 10, left: -8, bottom: 0 }}
                onMouseMove={(state) => {
                  if (!crosshairLocked && typeof state?.activeTooltipIndex === 'number') {
                    setCrosshairIndex(state.activeTooltipIndex);
                  }
                }}
                onClick={(state) => {
                  if (typeof state?.activeTooltipIndex === 'number') {
                    setCrosshairIndex(state.activeTooltipIndex);
                    setCrosshairLocked(true);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#162238" />
                <XAxis
                  dataKey="timeSec"
                  stroke="#475569"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickFormatter={(v) => `T+${v}s`}
                />
                <YAxis yAxisId="g" stroke="#34d399" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis
                  yAxisId="q"
                  orientation="right"
                  stroke="#22d3ee"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090d1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                />
                {activePoint && (
                  <ReferenceLine
                    yAxisId="g"
                    x={activePoint.timeSec}
                    stroke="#22d3ee"
                    strokeDasharray="3 3"
                  />
                )}
                {channels.axialG && (
                  <Line
                    yAxisId="g"
                    type="monotone"
                    dataKey="accelerationG"
                    name="Axial G-Load (G)"
                    stroke="#34d399"
                    strokeWidth={2.2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                {channels.qMax && (
                  <Line
                    yAxisId="q"
                    type="monotone"
                    dataKey="dynamicPressureKpa"
                    name="Dynamic Pressure Q (kPa)"
                    stroke="#22d3ee"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
