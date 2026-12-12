import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getLaunchRange, getVehiclePreset } from '../data/atmosphereModel';
import { buildStatisticalAnalysis } from '../utils/statisticalAnalysis';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  SimulationState,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface FlightOfficerSidePanelProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  anomalyMode: AnomalyMode;
  simState: SimulationState;
  missionName: string;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  aiResult: AIAnalysisResult | null;
  onAiResultChange: (result: AIAnalysisResult) => void;
  onOpenFullReport: () => void;
}

export const FlightOfficerSidePanel: React.FC<FlightOfficerSidePanelProps> = ({
  vehiclePresetId,
  launchRangeId,
  anomalyMode,
  simState,
  missionName,
  currentSample,
  telemetry,
  aiResult,
  onAiResultChange,
  onOpenFullReport,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);

  const liveDiagnostics = useMemo(
    () => buildStatisticalAnalysis(telemetry, vehiclePresetId, anomalyMode),
    [telemetry, vehiclePresetId, anomalyMode]
  );

  const activeReport = aiResult ?? liveDiagnostics;

  const peakPc = useMemo(
    () => Math.max(...telemetry.map((t) => t.chamberPressureBar), currentSample.chamberPressureBar),
    [telemetry, currentSample.chamberPressureBar]
  );
  const peakQMax = useMemo(
    () => Math.max(...telemetry.map((t) => t.dynamicPressureKpa), currentSample.dynamicPressureKpa),
    [telemetry, currentSample.dynamicPressureKpa]
  );
  const peakMach = useMemo(
    () => Math.max(...telemetry.map((t) => t.machNumber), currentSample.machNumber),
    [telemetry, currentSample.machNumber]
  );

  const pcRatioPct = Math.min(100, (currentSample.chamberPressureKalmanBar / (vehicle.nominalPeakPcBar * 1.15)) * 100);
  const qRatioPct = Math.min(100, (peakQMax / (vehicle.nominalQMaxKpa * 1.2)) * 100);
  const machRatioPct = Math.min(100, (peakMach / (vehicle.nominalMaxMach * 1.15)) * 100);

  const pcStatusLabel =
    simState === 'aborted'
      ? 'FTS Cutoff'
      : anomalyMode === 'chamber_oscillation'
        ? 'Oscillation Flagged'
        : peakPc > vehicle.nominalPeakPcBar * 1.12
          ? 'Over-Pressure'
          : 'Nominal';

  const qStatusLabel =
    anomalyMode === 'fin_roll_coupling'
      ? 'Roll Coupling @ Q_max'
      : peakQMax > vehicle.nominalQMaxKpa * 1.1
        ? 'Elevated'
        : 'Within Envelope';

  const machStatusLabel =
    peakMach > vehicle.nominalMaxMach * 1.08
      ? 'Above Envelope'
      : currentSample.machNumber >= 5
        ? 'Hypersonic'
        : currentSample.machNumber >= 1
          ? 'Supersonic'
          : 'Subsonic / Pad';

  const verdict =
    simState === 'aborted'
      ? 'ABORTED — Range Safety FTS Active'
      : activeReport.flightReadinessVerdict ?? 'GO — Nominal Envelope';

  const verdictStyle =
    simState === 'aborted' || verdict.startsWith('NO-GO')
      ? 'border-rose-500/60 bg-rose-950/40 text-rose-200'
      : verdict.startsWith('CAUTION')
        ? 'border-orange-500/60 bg-orange-950/35 text-orange-200'
        : 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200';

  const handleRunGeminiOfficer = async () => {
    if (telemetry.length < 3) {
      setErrorMsg('Scrub timeline or ignite flight for at least 3 frames before running Gemini review.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const step = Math.max(1, Math.floor(telemetry.length / 44));
      const sampled = telemetry.filter((_, idx) => idx % step === 0 || idx === telemetry.length - 1);

      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionName,
          vehiclePreset: vehicle,
          launchRange: range,
          totalFrames: telemetry.length,
          anomalyMode,
          samples: sampled,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `Gemini Officer returned HTTP ${response.status}`);
      }

      onAiResultChange(payload.analysis as AIAnalysisResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach the server-side Gemini Flight Readiness Officer.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="aero-panel rounded-xl p-5 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 pb-3.5">
        <div className="space-y-1">
          <p className="text-[11px] font-mono text-cyan-400">AI Flight Readiness Officer</p>
          <h3 className="font-display text-lg font-bold text-slate-50 leading-tight">
            Gemini Propulsion &amp; Envelope Review
          </h3>
        </div>
        <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
          <Brain className="w-4 h-4 text-cyan-300" />
        </div>
      </div>

      {/* Live Readiness Verdict */}
      <div className={`rounded-lg border p-3.5 space-y-1 ${verdictStyle}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono opacity-85">Flight Readiness Verdict</span>
          {simState === 'aborted' || verdict.startsWith('NO-GO') ? (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          ) : verdict.startsWith('CAUTION') ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          )}
        </div>
        <p className="font-display text-base font-bold">{verdict}</p>
        <p className="text-[11px] font-mono opacity-80">
          {aiResult ? `Source: ${aiResult.modelLabel}` : 'Live Envelope Monitor · Click Run for Gemini'}
        </p>
      </div>

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={handleRunGeminiOfficer}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        {loading ? 'Evaluating Pc, Q_max & Mach...' : 'Evaluate Envelopes with Gemini'}
      </button>

      {/* Explicit Error Message (No Silent Mock Fallback) */}
      {errorMsg && (
        <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs text-rose-100">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Gemini Officer API Error</p>
            <p className="text-[11px] text-rose-200/90 leading-relaxed">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Live Envelope Meters: Pc, Q_max, Mach */}
      <div className="space-y-3 rounded-lg bg-slate-950/75 border border-slate-800/80 p-3.5">
        <p className="text-[11px] font-mono text-slate-400">
          Live Trajectory &amp; Propulsion Envelopes ({vehicle.designation})
        </p>

        {/* Pc Chamber Pressure Meter */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300">Pc (Kalman / Peak)</span>
            <span className="tabular-nums text-orange-300 font-semibold">
              {currentSample.chamberPressureKalmanBar.toFixed(1)} / {peakPc.toFixed(1)} bar
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-200 ${
                anomalyMode === 'chamber_oscillation' ? 'bg-rose-400' : 'bg-orange-400'
              }`}
              style={{ width: `${Math.max(4, pcRatioPct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-500">Limit {vehicle.nominalPeakPcBar} bar</span>
            <span
              className={
                pcStatusLabel === 'Nominal' ? 'text-emerald-400' : 'text-orange-300 font-medium'
              }
            >
              {pcStatusLabel}
            </span>
          </div>
        </div>

        {/* Q_max Dynamic Pressure Meter */}
        <div className="space-y-1 pt-1 border-t border-slate-800/70">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300">Q_max (Peak Dynamic)</span>
            <span className="tabular-nums text-cyan-300 font-semibold">
              {peakQMax.toFixed(1)} kPa
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-200 ${
                anomalyMode === 'fin_roll_coupling' ? 'bg-orange-400' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.max(4, qRatioPct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-500">Nominal {vehicle.nominalQMaxKpa} kPa</span>
            <span
              className={
                qStatusLabel === 'Within Envelope' ? 'text-emerald-400' : 'text-orange-300 font-medium'
              }
            >
              {qStatusLabel}
            </span>
          </div>
        </div>

        {/* Mach Envelope Meter */}
        <div className="space-y-1 pt-1 border-t border-slate-800/70">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300">Mach (Live / Peak)</span>
            <span className="tabular-nums text-slate-100 font-semibold">
              M {currentSample.machNumber.toFixed(2)} / M {peakMach.toFixed(2)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-200"
              style={{ width: `${Math.max(4, machRatioPct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-500">Nominal M {vehicle.nominalMaxMach}</span>
            <span className="text-cyan-300">{machStatusLabel}</span>
          </div>
        </div>
      </div>

      {/* Instant Flight-Dynamics Diagnostics Output */}
      <div className="space-y-2.5 flex-1">
        <div className="flex items-center justify-between">
          <p className="text-xs font-mono text-slate-300 font-semibold">
            Flight-Dynamics Diagnostics
          </p>
          <span className="text-[11px] font-mono text-slate-500">
            {aiResult ? 'Gemini AI' : 'LPSC Rules'}
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
          {simState === 'aborted'
            ? `Range Safety Flight Termination executed at T+${currentSample.timeSec.toFixed(1)}s (${currentSample.altitudeKm.toFixed(1)} km). Chamber thrust terminated; inspect propulsion logs or press Reset to re-arm.`
            : activeReport.executiveSummary}
        </p>

        {/* Top Flagged Diagnostic Items */}
        <div className="space-y-2">
          {activeReport.anomalies.slice(0, 2).map((item, idx) => (
            <div
              key={idx}
              className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 truncate">{item.title}</span>
                <span
                  className={`text-[10px] font-mono shrink-0 ${
                    item.severity === 'High'
                      ? 'text-rose-400'
                      : item.severity === 'Moderate'
                        ? 'text-orange-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {item.severity} · {item.confidencePct}%
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                {item.explanation}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Link to Full Module 06 */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
          {telemetry.length} frames indexed
        </span>
        <button
          type="button"
          onClick={onOpenFullReport}
          className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          Full AI Review <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
