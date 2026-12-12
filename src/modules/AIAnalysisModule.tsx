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
import { buildStatisticalAnalysis } from '../utils/statisticalAnalysis';
import { AIAnalysisResult, TelemetryPoint } from '../types/mission';

interface AIAnalysisModuleProps {
  telemetry: TelemetryPoint[];
  missionName: string;
  aiResult: AIAnalysisResult | null;
  onAiResultChange: (result: AIAnalysisResult) => void;
  anomalyInjected: boolean;
  onRunAnomalyDemo: () => void;
}

export const AIAnalysisModule: React.FC<AIAnalysisModuleProps> = ({
  telemetry,
  missionName,
  aiResult,
  onAiResultChange,
  anomalyInjected,
  onRunAnomalyDemo,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewSource, setViewSource] = useState<'active' | 'statistical'>('active');

  const localStatistical = useMemo(() => buildStatisticalAnalysis(telemetry), [telemetry]);

  const displayedAnalysis: AIAnalysisResult =
    viewSource === 'statistical' || !aiResult ? localStatistical : aiResult;

  const handleRunGeminiAnalysis = async () => {
    if (telemetry.length < 3) {
      setErrorMsg(
        'Collect at least 3 simulated telemetry frames (run the simulator or load a mission) before requesting AI analysis.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      // Downsample to at most 45 representative frames across flight phases to keep payload concise
      const step = Math.max(1, Math.floor(telemetry.length / 45));
      const sampled = telemetry.filter((_, idx) => idx % step === 0 || idx === telemetry.length - 1);

      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionName,
          totalFrames: telemetry.length,
          anomalyInjected,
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
          : 'Unable to reach the server-side Gemini AI analysis endpoint.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 06 · AI-Assisted Environmental Interpretation & Diagnostics
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            AI-Based Environmental Analysis
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Synthesize vertical temperature gradients, atmospheric layer transitions, sensor
            anomalies, environmental patterns, and telemetry data quality with confidence scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunAnomalyDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-orange-500/45 bg-orange-500/10 text-orange-200 text-xs font-medium hover:bg-orange-500/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Test Simulated Sensor Anomaly
          </button>

          <button
            type="button"
            onClick={handleRunGeminiAnalysis}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {loading ? 'Analyzing Telemetry...' : 'Run Gemini AI Analysis'}
          </button>
        </div>
      </div>

      {/* Mode Switcher: Gemini AI Synthesis vs Real-Time Statistical Diagnostics */}
      <div className="flex flex-wrap items-center justify-between gap-3 aero-panel rounded-xl px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Brain className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            Active Engine:{' '}
            <span className="font-mono text-cyan-300 font-medium">
              {displayedAnalysis.modelLabel}
            </span>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-slate-400 tabular-nums">
            {telemetry.length} simulated frames inspected
          </span>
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
            Gemini AI Report {aiResult ? '(Ready)' : '(Click Run)'}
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
            Statistical ISA Diagnostics
          </button>
        </div>
      </div>

      {/* Explicit Error Surface if Gemini API fails (never silently faked) */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/35 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm text-rose-100 space-y-1">
            <p className="font-semibold">Gemini AI Analysis Error</p>
            <p className="text-xs text-rose-200/90 leading-relaxed">{errorMsg}</p>
            <p className="text-xs text-slate-300">
              You can verify your Gemini API key in Settings &gt; Secrets, or inspect the local
              Statistical ISA Diagnostics displayed below.
            </p>
          </div>
        </div>
      )}

      {/* Executive Natural-Language Summary */}
      <div className="aero-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <h3 className="font-display text-lg font-semibold text-slate-50">
            Natural-Language Atmospheric Interpretation
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Source: {displayedAnalysis.source === 'gemini' ? 'Gemini AI Synthesis' : 'Local ISA Engine'} ·{' '}
            {new Date(displayedAnalysis.generatedAt).toLocaleTimeString()}
          </span>
        </div>
        <p className="text-base text-slate-200 leading-relaxed">
          {displayedAnalysis.executiveSummary}
        </p>
      </div>

      {/* Temperature Trend + Atmospheric Variation + Data Quality */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="aero-panel rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-cyan-400">
            <TrendingDown className="w-4 h-4" />
            <h4 className="font-display text-base font-semibold text-slate-100">
              Temperature Trend Analysis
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
              Atmospheric Variation Detection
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
                Data Quality Assessment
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
            Stability:{' '}
            <span className="text-slate-200">
              {displayedAnalysis.dataQualityAssessment.calibrationStability}
            </span>
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            {displayedAnalysis.dataQualityAssessment.summary}
          </p>
        </div>
      </div>

      {/* Sensor Anomaly Detection + Environmental Pattern Identification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="aero-panel rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-100 border-b border-slate-800 pb-2.5">
            Sensor Anomaly Detection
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
                      item.severity === 'Moderate' || item.severity === 'High'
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
            Environmental Pattern Identification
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
          Mission Scientist Recommendations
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
