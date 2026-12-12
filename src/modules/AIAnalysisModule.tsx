import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { getLaunchRange, getVehiclePreset } from '../data/atmosphereModel';
import { buildStatisticalAnalysis } from '../utils/statisticalAnalysis';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface AIAnalysisModuleProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  telemetry: TelemetryPoint[];
  missionName: string;
  aiResult: AIAnalysisResult | null;
  onAiResultChange: (result: AIAnalysisResult) => void;
  anomalyMode: AnomalyMode;
  onRunAnomalyDemo: (mode: AnomalyMode) => void;
}

export const AIAnalysisModule: React.FC<AIAnalysisModuleProps> = ({
  vehiclePresetId,
  launchRangeId,
  telemetry,
  missionName,
  aiResult,
  onAiResultChange,
  anomalyMode,
  onRunAnomalyDemo,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewSource, setViewSource] = useState<'active' | 'statistical'>('active');

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);

  const localStatistical = useMemo(
    () => buildStatisticalAnalysis(telemetry, vehiclePresetId, anomalyMode),
    [telemetry, vehiclePresetId, anomalyMode]
  );

  const displayedAnalysis: AIAnalysisResult =
    viewSource === 'statistical' || !aiResult ? localStatistical : aiResult;

  const handleRunGeminiAnalysis = async () => {
    if (telemetry.length < 3) {
      setErrorMsg(
        'Collect at least 3 simulated telemetry frames (run the flight simulation or load a mission) before requesting Gemini Flight Dynamics review.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const step = Math.max(1, Math.floor(telemetry.length / 48));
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
        throw new Error(payload?.error || `Analysis request failed (HTTP ${response.status})`);
      }

      onAiResultChange(payload.analysis as AIAnalysisResult);
      setViewSource('active');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach the server-side Gemini Flight Dynamics Officer endpoint.'
      );
    } finally {
      setLoading(false);
    }
  };

  const verdict = displayedAnalysis.flightReadinessVerdict ?? 'GO — Nominal Envelope';
  const verdictTone =
    verdict.startsWith('GO')
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
      : verdict.startsWith('CAUTION')
        ? 'text-orange-300 border-orange-500/45 bg-orange-500/10'
        : 'text-rose-300 border-rose-500/50 bg-rose-500/15';

  const envComp = displayedAnalysis.envelopeCompliance ?? localStatistical.envelopeCompliance!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 06 · AI Flight Readiness & Post-Flight Anomaly Review
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Gemini Flight Dynamics & Propulsion Diagnostics Officer
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Audits {vehicle.designation} flight telemetry against nominal {range.code} trajectory
            envelopes, flags Q_max, chamber pressure (Pc), or throat thermal excursions, and
            compiles a post-flight anomaly and performance review.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunGeminiAnalysis}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {loading ? 'Reviewing Flight Envelope...' : 'Run Gemini Flight Officer Review'}
        </button>
      </div>

      {/* Quick Transducer Fault Injection Stress-Test Bar */}
      <div className="aero-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-slate-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
            Fault Scenario Test:
          </span>
          {(
            [
              { id: 'chamber_oscillation', label: 'Inject Pc Oscillation' },
              { id: 'thermocouple_drift', label: 'Inject Tt Drift' },
              { id: 'fin_roll_coupling', label: 'Inject Roll Coupling' },
              { id: 'none', label: 'Reset Nominal' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onRunAnomalyDemo(btn.id)}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                anomalyMode === btn.id
                  ? btn.id === 'none'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-orange-500/60 bg-orange-500/15 text-orange-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setViewSource('active')}
            disabled={!aiResult}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              viewSource === 'active' && aiResult
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Gemini Officer {aiResult ? '(Ready)' : '(Click Run)'}
          </button>
          <button
            type="button"
            onClick={() => setViewSource('statistical')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
              viewSource === 'statistical' || !aiResult
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            LPSC Envelope Engine
          </button>
        </div>
      </div>

      {/* Explicit Error Surface if Gemini API fails */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/35 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm text-rose-100 space-y-1">
            <p className="font-semibold">Gemini Flight Officer API Error</p>
            <p className="text-xs text-rose-200/90 leading-relaxed">{errorMsg}</p>
            <p className="text-xs text-slate-300">
              Verify your Gemini API key in Settings &gt; Secrets, or review the deterministic LPSC
              Envelope Engine diagnostics below.
            </p>
          </div>
        </div>
      )}

      {/* Flight Readiness Verdict & Nominal Envelope Compliance Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className={`rounded-xl p-4 border xl:col-span-2 ${verdictTone}`}>
          <p className="text-xs font-mono opacity-80">Flight Readiness & Review Verdict</p>
          <p className="font-display text-xl font-bold mt-1">{verdict}</p>
          <p className="text-xs font-mono opacity-80 mt-2">
            Engine: {displayedAnalysis.modelLabel}
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Apogee vs. Nominal Target</p>
          <p className="font-mono text-xl font-bold text-cyan-300 tabular-nums mt-1">
            {envComp.apogeeDeviationPct >= 0 ? '+' : ''}
            {envComp.apogeeDeviationPct.toFixed(2)}%
          </p>
          <p className="text-[11px] font-mono text-slate-400 mt-1">
            Target {vehicle.apogeeTargetKm} km ({vehicle.designation})
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Q_max Envelope Check</p>
          <p className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
            {envComp.qMaxPeakKpa.toFixed(1)} kPa
          </p>
          <p
            className={`text-[11px] font-mono mt-1 ${
              envComp.qMaxStatus === 'Nominal' ? 'text-emerald-400' : 'text-orange-400'
            }`}
          >
            Status: {envComp.qMaxStatus}
          </p>
        </div>

        <div className="aero-panel rounded-xl p-4">
          <p className="text-xs text-slate-400">Chamber Pc & Throat Tt</p>
          <p className="font-mono text-xl font-bold text-orange-300 tabular-nums mt-1">
            {envComp.pcPeakBar.toFixed(1)} bar
          </p>
          <p
            className={`text-[11px] font-mono mt-1 ${
              envComp.pcStatus === 'Nominal' && envComp.throatThermalStatus === 'Nominal'
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            Pc: {envComp.pcStatus} · Tt: {envComp.throatThermalStatus}
          </p>
        </div>
      </div>

      {/* Post-Flight Performance & Anomaly Executive Summary */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-slate-50">
              Post-Flight Performance & Anomaly Summary
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {displayedAnalysis.source === 'gemini' ? 'Gemini AI Review' : 'LPSC Deterministic Review'} ·{' '}
            {new Date(displayedAnalysis.generatedAt).toLocaleTimeString()}
          </span>
        </div>
        <p className="text-base text-slate-200 leading-relaxed">
          {displayedAnalysis.executiveSummary}
        </p>
      </div>

      {/* Thermal Trend + Upper-Atmosphere Variation + Data Quality */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="aero-panel rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-cyan-400">
            <TrendingDown className="w-4 h-4" />
            <h4 className="font-display text-base font-semibold text-slate-100">
              Thermal & Propulsion Trend Review
            </h4>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {displayedAnalysis.temperatureTrendAnalysis}
          </p>
        </div>

        <div className="aero-panel rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sky-400">
            <Sparkles className="w-4 h-4" />
            <h4 className="font-display text-base font-semibold text-slate-100">
              Upper-Atmosphere & Ionosphere Findings
            </h4>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {displayedAnalysis.atmosphericVariationDetection}
          </p>
        </div>

        <div className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <h4 className="font-display text-base font-semibold text-slate-100">
                Telemetry Quality & Calibration
              </h4>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-300">
              {displayedAnalysis.dataQualityAssessment.overallRating}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">Channel Completeness</span>
              <span className="text-cyan-300 tabular-nums">
                {displayedAnalysis.dataQualityAssessment.completenessPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${Math.min(100, displayedAnalysis.dataQualityAssessment.completenessPct)}%` }}
              />
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Calibration:{' '}
            <span className="text-slate-200">
              {displayedAnalysis.dataQualityAssessment.calibrationStability}
            </span>
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            {displayedAnalysis.dataQualityAssessment.summary}
          </p>
        </div>
      </div>

      {/* Propulsion & Transducer Anomaly Detection + Flight Pattern Identification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aero-panel rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-2.5">
            Flagged Propulsion & Transducer Anomalies
          </h3>
          <div className="space-y-3">
            {displayedAnalysis.anomalies.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-100">{item.title}</p>
                  <span
                    className={`font-mono text-xs font-medium ${
                      item.severity === 'High'
                        ? 'text-rose-400'
                        : item.severity === 'Moderate'
                          ? 'text-orange-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    Severity: {item.severity} · Confidence {item.confidencePct}%
                  </span>
                </div>
                <p className="text-xs font-mono text-cyan-400">{item.altitudeContext}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{item.explanation}</p>
                <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className={`h-full ${
                      item.severity === 'High'
                        ? 'bg-rose-400'
                        : item.severity === 'Moderate'
                          ? 'bg-orange-400'
                          : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(10, item.confidencePct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="aero-panel rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-2.5">
            Flight Dynamics & Atmospheric Patterns
          </h3>
          <div className="space-y-3">
            {displayedAnalysis.patterns.map((pat, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-100">{pat.pattern}</p>
                  <span className="font-mono text-xs text-cyan-300 tabular-nums">
                    Confidence {pat.confidencePct}%
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-400">{pat.layer}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{pat.explanation}</p>
                <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${Math.min(100, Math.max(10, pat.confidencePct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-100">
          Flight Director & LPSC Diagnostics Recommendations
        </h3>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {displayedAnalysis.scientificRecommendations.map((rec, i) => (
            <li
              key={i}
              className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
