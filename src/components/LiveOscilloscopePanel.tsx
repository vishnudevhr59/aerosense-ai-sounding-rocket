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
import { LiveTelemetryFrame, formatMetClock } from '../engine/flightPhysicsEngine';

interface LiveOscilloscopePanelProps {
  history: LiveTelemetryFrame[];
  vehicleDesignation: string;
  compact?: boolean;
}

type ChannelKey = 'pc' | 'tt' | 'q' | 'axialG';

interface ScopeRow {
  t: number;
  pc: number;
  tt: number;
  q: number;
  axialG: number;
}

export const LiveOscilloscopePanel: React.FC<LiveOscilloscopePanelProps> = ({
  history,
  vehicleDesignation,
  compact = false,
}) => {
  const [paused, setPaused] = useState(false);
  const [frozenRows, setFrozenRows] = useState<ScopeRow[] | null>(null);
  const [zoomFactor, setZoomFactor] = useState<1 | 2 | 4>(1);
  const [panPct, setPanPct] = useState<number>(100);
  const [lockedIdx, setLockedIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [channels, setChannels] = useState<Record<ChannelKey, boolean>>({
    pc: true,
    tt: true,
    q: true,
    axialG: true,
  });

  const liveRows: ScopeRow[] = useMemo(
    () =>
      history.map((f) => ({
        t: Number(f.timeSec.toFixed(1)),
        pc: Number(f.tmr.kalmanPcBar.toFixed(2)),
        tt: f.nozzleThroatTempK,
        q: Number(f.dynamicPressureKpa.toFixed(1)),
        axialG: Number(f.axialG.toFixed(2)),
      })),
    [history]
  );

  const source = paused && frozenRows ? frozenRows : liveRows;

  const windowed = useMemo(() => {
    if (source.length === 0) return [];
    const winLen = Math.max(12, Math.ceil(source.length / zoomFactor));
    const maxStart = Math.max(0, source.length - winLen);
    const start = Math.round((panPct / 100) * maxStart);
    return source.slice(start, start + winLen);
  }, [source, zoomFactor, panPct]);

  const inspectedIdx = lockedIdx !== null ? lockedIdx : hoverIdx;
  const activeSample: ScopeRow | null =
    inspectedIdx !== null && windowed[inspectedIdx]
      ? windowed[inspectedIdx]
      : windowed[windowed.length - 1] ?? null;

  const handleTogglePause = () => {
    if (!paused) {
      setFrozenRows(liveRows);
      setPaused(true);
    } else {
      setPaused(false);
      setFrozenRows(null);
    }
  };

  const toggleCh = (key: ChannelKey) => {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className="aero-panel rounded-xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-orange-400 shrink-0" />
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-50">
              Multi-Channel Telemetry Oscilloscope &amp; Strip-Chart Recorder
            </h3>
            <p className="text-xs text-slate-400">
              Live scrolling Pc (bar), Nozzle Throat Tt (K), Dynamic Pressure q (kPa) &amp; Axial G ({vehicleDesignation})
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
            {paused ? 'Resume Live' : 'Pause Scope'}
          </button>

          <button
            type="button"
            onClick={() => setLockedIdx((prev) => (prev !== null ? null : Math.max(0, windowed.length - 1)))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              lockedIdx !== null
                ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
            }`}
          >
            {lockedIdx !== null ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {lockedIdx !== null ? 'Unlock Cursor' : 'Lock Crosshair'}
          </button>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {([1, 2, 4] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoomFactor(z)}
                className={`px-2 py-0.5 rounded text-xs font-mono tabular-nums cursor-pointer ${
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

      {/* Channel Toggles & Pan */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'pc' as ChannelKey, label: 'CH1 · Pc (bar)', tone: 'border-orange-500/60 bg-orange-500/15 text-orange-200' },
              { key: 'tt' as ChannelKey, label: 'CH2 · Throat Tt (K)', tone: 'border-amber-500/60 bg-amber-500/15 text-amber-200' },
              { key: 'q' as ChannelKey, label: 'CH3 · Dynamic q (kPa)', tone: 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200' },
              { key: 'axialG' as ChannelKey, label: 'CH4 · Axial G', tone: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200' },
            ]
          ).map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => toggleCh(c.key)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-mono cursor-pointer transition-colors whitespace-nowrap ${
                channels[c.key]
                  ? c.tone
                  : 'border-slate-800 bg-slate-950/70 text-slate-500 hover:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {zoomFactor > 1 && (
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>Window Pan</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={panPct}
              onChange={(e) => setPanPct(Number(e.target.value))}
              className="w-28 accent-cyan-400 cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Crosshair Digital Readout Bar */}
      {activeSample && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-lg bg-[#050812] border border-cyan-500/30 p-2.5 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div>
              <span className="text-[10px] text-slate-400 block">CURSOR MET</span>
              <span className="text-slate-100 font-bold">{formatMetClock(activeSample.t)}</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-orange-400 block">CH1 · KALMAN Pc</span>
            <span className="text-orange-200 font-bold">{activeSample.pc.toFixed(2)} bar</span>
          </div>
          <div>
            <span className="text-[10px] text-amber-400 block">CH2 · THROAT Tt</span>
            <span className="text-amber-200 font-bold">{activeSample.tt} K</span>
          </div>
          <div>
            <span className="text-[10px] text-cyan-400 block">CH3 · DYNAMIC q</span>
            <span className="text-cyan-200 font-bold">{activeSample.q.toFixed(1)} kPa</span>
          </div>
          <div>
            <span className="text-[10px] text-emerald-400 block">CH4 · AXIAL G</span>
            <span className="text-emerald-200 font-bold">{activeSample.axialG.toFixed(2)} G</span>
          </div>
        </div>
      )}

      {/* Dual Synchronized Strip-Chart Oscilloscope */}
      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-2' : 'xl:grid-cols-2'} gap-4`}>
        <div className="rounded-lg bg-[#050812] border border-slate-800/90 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-orange-300 font-semibold">STRIP 1 · Chamber Pc &amp; Throat Tt</span>
            <span>Click trace to pin crosshair</span>
          </div>
          <div className={compact ? 'h-44 w-full' : 'h-52 w-full'}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={windowed}
                margin={{ top: 6, right: 8, left: -12, bottom: 0 }}
                onMouseMove={(s) => {
                  if (lockedIdx === null && typeof s?.activeTooltipIndex === 'number') {
                    setHoverIdx(s.activeTooltipIndex);
                  }
                }}
                onClick={(s) => {
                  if (typeof s?.activeTooltipIndex === 'number') {
                    setLockedIdx(s.activeTooltipIndex);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#162238" />
                <XAxis dataKey="t" stroke="#475569" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `${v}s`} />
                <YAxis yAxisId="pc" stroke="#fb923c" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis yAxisId="tt" orientation="right" stroke="#fbbf24" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070910',
                    borderColor: '#334155',
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                {activeSample && (
                  <ReferenceLine yAxisId="pc" x={activeSample.t} stroke="#22d3ee" strokeDasharray="3 3" />
                )}
                {channels.pc && (
                  <Line yAxisId="pc" type="monotone" dataKey="pc" name="Pc (bar)" stroke="#fb923c" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                )}
                {channels.tt && (
                  <Line yAxisId="tt" type="monotone" dataKey="tt" name="Throat Tt (K)" stroke="#fbbf24" strokeWidth={1.8} dot={false} isAnimationActive={false} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg bg-[#050812] border border-slate-800/90 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-cyan-300 font-semibold">STRIP 2 · Dynamic Pressure q &amp; Axial G</span>
            <span>{windowed.length} live samples</span>
          </div>
          <div className={compact ? 'h-44 w-full' : 'h-52 w-full'}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={windowed}
                margin={{ top: 6, right: 8, left: -12, bottom: 0 }}
                onMouseMove={(s) => {
                  if (lockedIdx === null && typeof s?.activeTooltipIndex === 'number') {
                    setHoverIdx(s.activeTooltipIndex);
                  }
                }}
                onClick={(s) => {
                  if (typeof s?.activeTooltipIndex === 'number') {
                    setLockedIdx(s.activeTooltipIndex);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#162238" />
                <XAxis dataKey="t" stroke="#475569" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `${v}s`} />
                <YAxis yAxisId="q" stroke="#22d3ee" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis yAxisId="g" orientation="right" stroke="#34d399" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070910',
                    borderColor: '#334155',
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                {activeSample && (
                  <ReferenceLine yAxisId="q" x={activeSample.t} stroke="#22d3ee" strokeDasharray="3 3" />
                )}
                {channels.q && (
                  <Line yAxisId="q" type="monotone" dataKey="q" name="Dynamic q (kPa)" stroke="#22d3ee" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                )}
                {channels.axialG && (
                  <Line yAxisId="g" type="monotone" dataKey="axialG" name="Axial G" stroke="#34d399" strokeWidth={2.0} dot={false} isAnimationActive={false} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
