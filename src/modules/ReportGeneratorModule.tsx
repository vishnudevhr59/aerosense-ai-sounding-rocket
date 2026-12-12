import React, { useMemo } from 'react';
import { Download, FileCode, FileText, Printer } from 'lucide-react';
import { FLIGHT_PHASES } from '../data/atmosphereModel';
import { SENSOR_SPECS } from '../data/rocketComponents';
import {
  buildStatisticalAnalysis,
  computeAtmosphericStatistics,
} from '../utils/statisticalAnalysis';
import {
  AIAnalysisResult,
  SensorId,
  SensorRuntimeConfig,
  TelemetryPoint,
} from '../types/mission';

interface ReportGeneratorModuleProps {
  missionName: string;
  missionId: string;
  telemetry: TelemetryPoint[];
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  aiResult: AIAnalysisResult | null;
  onExportCsv: () => void;
  onExportJson: () => void;
}

function buildPolylinePath(
  points: { x: number; y: number }[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  width = 320,
  height = 140,
  pad = 24
): string {
  if (points.length === 0) return '';
  const dx = Math.max(0.0001, xMax - xMin);
  const dy = Math.max(0.0001, yMax - yMin);
  return points
    .map((p) => {
      const px = pad + ((p.x - xMin) / dx) * (width - pad * 2);
      const py = height - pad - ((p.y - yMin) / dy) * (height - pad * 2);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');
}

export const ReportGeneratorModule: React.FC<ReportGeneratorModuleProps> = ({
  missionName,
  missionId,
  telemetry,
  sensorConfigs,
  aiResult,
  onExportCsv,
  onExportJson,
}) => {
  const stats = useMemo(() => computeAtmosphericStatistics(telemetry), [telemetry]);
  const analysis = useMemo(
    () => aiResult ?? buildStatisticalAnalysis(telemetry),
    [aiResult, telemetry]
  );

  const activeSensors = SENSOR_SPECS.filter((s) => sensorConfigs[s.id]?.enabled);
  const totalMassG = 350 + activeSensors.reduce((sum, s) => sum + s.massGrams, 0);
  const totalPowerMw = 650 + activeSensors.reduce((sum, s) => sum + s.powerMw, 0);

  const altPath = useMemo(
    () =>
      buildPolylinePath(
        telemetry.map((p) => ({ x: p.timeSec, y: p.altitudeKm })),
        0,
        300,
        0,
        55
      ),
    [telemetry]
  );

  const tempPath = useMemo(() => {
    const ascent = telemetry
      .filter((p) => p.temperatureC !== null)
      .sort((a, b) => a.altitudeKm - b.altitudeKm);
    return buildPolylinePath(
      ascent.map((p) => ({ x: p.altitudeKm, y: p.temperatureC as number })),
      0,
      52,
      -65,
      30
    );
  }, [telemetry]);

  const pressPath = useMemo(() => {
    const valid = telemetry
      .filter((p) => p.pressureHpa !== null)
      .sort((a, b) => a.altitudeKm - b.altitudeKm);
    return buildPolylinePath(
      valid.map((p) => ({ x: p.altitudeKm, y: p.pressureHpa as number })),
      0,
      52,
      0,
      1050
    );
  }, [telemetry]);

  const handleDownloadHtmlReport = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${missionName} — Scientific Mission Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; max-width: 920px; margin: 32px auto; padding: 0 24px; line-height: 1.6; }
  h1 { font-size: 26px; margin-bottom: 4px; color: #0f172a; }
  h2 { font-size: 17px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 28px; color: #0369a1; }
  .meta { font-family: monospace; font-size: 12px; color: #475569; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; }
  .charts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0; }
  .chart-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
  .chart-title { font-size: 12px; font-weight: 600; margin-bottom: 6px; }
  .disclaimer { background: #fff7ed; border: 1px solid #fdba74; padding: 12px; border-radius: 6px; font-size: 13px; }
</style>
</head>
<body>
  <h1>AEROSENSE AI — Scientific Mission Report</h1>
  <div class="meta">Mission ID: ${missionId} | Mission: ${missionName} | Generated: ${new Date().toISOString()} | Data Notice: Educational Conceptual Simulation</div>

  <h2>1. Mission Objectives</h2>
  <p>Demonstrate how a conceptual educational sounding rocket carrying a modular environmental sensor payload collects synchronized atmospheric measurements across vertical strata and transmits real-time telemetry to a ground-based monitoring station.</p>

  <h2>2. Payload Configuration</h2>
  <p>Active Environmental Channels: ${activeSensors.length} of ${SENSOR_SPECS.length}. Estimated Payload Mass: ${totalMassG} g (within 1,200 g conceptual sled budget). Estimated Power Draw: ${totalPowerMw} mW on regulated 5 V / 3.3 V avionics rails.</p>

  <h2>3. Sensor Information</h2>
  <table>
    <thead><tr><th>Sensor</th><th>Model</th><th>Range</th><th>Accuracy</th><th>Interval</th><th>Status</th></tr></thead>
    <tbody>
      ${SENSOR_SPECS.map(
        (s) =>
          `<tr><td>${s.name}</td><td>${s.model}</td><td>${s.range}</td><td>${s.accuracy}</td><td>${sensorConfigs[s.id].samplingIntervalSec}s</td><td>${sensorConfigs[s.id].enabled ? 'Active' : 'Disabled'}</td></tr>`
      ).join('')}
    </tbody>
  </table>

  <h2>4. Simulation Methodology</h2>
  <p>Flight kinematics follow a 300-second conceptual sub-orbital trajectory peaking at ~50.2 km simulated altitude. Atmospheric variables are computed from a multi-layer International Standard Atmosphere (ISA) model covering the troposphere (0–11 km), tropopause (11–20 km), stratosphere (20–47 km), and stratopause (47–52 km).</p>

  <h2>5. Flight Timeline</h2>
  <table>
    <thead><tr><th>Phase</th><th>Window</th><th>Altitude Range</th><th>Description</th></tr></thead>
    <tbody>
      ${FLIGHT_PHASES.map(
        (p) => `<tr><td>${p.index}. ${p.label}</td><td>T+${p.startSec}s – T+${p.endSec}s</td><td>${p.altitudeRange}</td><td>${p.description}</td></tr>`
      ).join('')}
    </tbody>
  </table>

  <h2>6. Environmental Measurements Summary</h2>
  <table>
    <tbody>
      <tr><th>Peak Simulated Altitude</th><td>${stats.maxAltitudeKm} km</td><th>Telemetry Frames Recorded</th><td>${telemetry.length}</td></tr>
      <tr><th>Surface Temperature</th><td>${stats.surfaceTempC ?? 'N/A'} °C</td><th>Tropopause Minimum Temperature</th><td>${stats.tropopauseMinTempC ?? 'N/A'} °C</td></tr>
      <tr><th>Estimated Lapse Rate</th><td>${stats.estimatedLapseRateCPerKm ?? 'N/A'} °C/km</td><th>Pressure Range</th><td>${stats.surfacePressureHpa ?? 'N/A'} → ${stats.minPressureHpa ?? 'N/A'} hPa</td></tr>
      <tr><th>Peak UV Index</th><td>${stats.maxUvIndex ?? 'N/A'}</td><th>Data Completeness</th><td>${stats.completenessPct}%</td></tr>
    </tbody>
  </table>

  <h2>7. Scientific Graphs (Simulated Profiles)</h2>
  <div class="charts">
    <div class="chart-box">
      <div class="chart-title">Altitude (km) vs Time (s)</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#0284c7" stroke-width="2" points="${altPath}" /></svg>
    </div>
    <div class="chart-box">
      <div class="chart-title">Temperature (°C) vs Altitude (km)</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#0891b2" stroke-width="2" points="${tempPath}" /></svg>
    </div>
    <div class="chart-box">
      <div class="chart-title">Pressure (hPa) vs Altitude (km)</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#ea580c" stroke-width="2" points="${pressPath}" /></svg>
    </div>
  </div>

  <h2>8. AI Environmental Analysis (${analysis.modelLabel})</h2>
  <p><strong>Executive Summary:</strong> ${analysis.executiveSummary}</p>
  <p><strong>Temperature Trend:</strong> ${analysis.temperatureTrendAnalysis}</p>
  <p><strong>Atmospheric Variation:</strong> ${analysis.atmosphericVariationDetection}</p>

  <h2>9. Results</h2>
  <p>The conceptual payload successfully profiled vertical thermal cooling across the troposphere, captured exponential pressure attenuation and boundary-layer particulate clearing, and confirmed upper-atmosphere ultraviolet irradiance rise with ${analysis.dataQualityAssessment.completenessPct}% telemetry completeness.</p>

  <h2>10. Limitations</h2>
  <div class="disclaimer">This report reflects an educational and scientific computer simulation. All trajectory kinematics, RF link figures, and atmospheric measurements are mathematically modeled for university laboratory demonstration and do not represent operational rocket propulsion or flight-certified hardware.</div>

  <h2>11. Conclusion</h2>
  <p>AEROSENSE AI demonstrates an end-to-end aerospace research pipeline uniting modular payload engineering, real-time ground station telemetry, vertical atmospheric profiling, and AI-assisted environmental interpretation.</p>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${missionId.toLowerCase()}_scientific_report.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 10 · Automated Publication-Ready Mission Documentation
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Scientific Report Generation
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Compile a structured aerospace research report containing mission objectives, payload
            configuration, methodology, timeline, measurements, embedded graphs, AI findings,
            limitations, and conclusions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadHtmlReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download HTML Report
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-cyan-500/50 cursor-pointer whitespace-nowrap"
          >
            <FileCode className="w-3.5 h-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-cyan-500/50 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Live Printable Scientific Report Document Preview */}
      <article className="print-report aero-panel rounded-xl p-6 sm:p-8 space-y-7 max-w-5xl">
        {/* Document Masthead */}
        <header className="border-b border-slate-700/80 pb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-cyan-400">
              AEROSENSE AI · UNIVERSITY AEROSPACE LABORATORY SIMULATION REPORT
            </p>
            <h3 className="font-display text-2xl font-bold text-slate-50 mt-1">{missionName}</h3>
            <p className="text-xs font-mono text-slate-400 mt-1 tabular-nums">
              Mission ID: {missionId} · Generated: {new Date().toLocaleString()} · Simulated Dataset
            </p>
          </div>
          <div className="text-right text-xs font-mono text-orange-300">
            Educational Simulation Report
            <div className="text-slate-400">{telemetry.length} Telemetry Frames</div>
          </div>
        </header>

        {/* 1. Mission Objectives */}
        <section className="space-y-2">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            1. Mission Objectives
          </h4>
          <p className="text-sm text-slate-300 leading-relaxed">
            The primary objective of this conceptual sounding rocket mission is to demonstrate
            vertical atmospheric profiling using a modular environmental sensor payload. The
            simulation captures synchronized temperature, barometric pressure, relative humidity, air
            quality, ultraviolet radiance, altitude, and inertial acceleration data from surface
            level to approximately {stats.maxAltitudeKm} km simulated apogee and evaluates live
            ground-station telemetry reception and AI-assisted environmental interpretation.
          </p>
        </section>

        {/* 2. Payload Configuration & 3. Sensor Information */}
        <section className="space-y-3">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            2. Payload Configuration & 3. Sensor Information
          </h4>
          <p className="text-sm text-slate-300 leading-relaxed">
            Configured with <strong className="text-slate-100">{activeSensors.length} active sensors</strong>{' '}
            out of 7 conceptual channels. Total estimated payload mass is{' '}
            <span className="font-mono text-cyan-300">{totalMassG} g</span> (1,200 g sled ceiling)
            with an estimated electrical bus load of{' '}
            <span className="font-mono text-orange-300">{totalPowerMw} mW</span>.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="text-left py-2 pr-3">Instrument</th>
                  <th className="text-left py-2 px-2">Model</th>
                  <th className="text-left py-2 px-2">Range</th>
                  <th className="text-left py-2 px-2">Accuracy</th>
                  <th className="text-right py-2 px-2">Interval</th>
                  <th className="text-right py-2 pl-2">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {SENSOR_SPECS.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 text-slate-100 font-medium">{s.name}</td>
                    <td className="py-2 px-2 font-mono text-slate-300">{s.model}</td>
                    <td className="py-2 px-2 font-mono text-slate-400">{s.range}</td>
                    <td className="py-2 px-2 font-mono text-slate-400">{s.accuracy}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-200">
                      {sensorConfigs[s.id].samplingIntervalSec}s
                    </td>
                    <td className="py-2 pl-2 text-right font-mono">
                      <span
                        className={
                          sensorConfigs[s.id].enabled ? 'text-emerald-400' : 'text-slate-500'
                        }
                      >
                        {sensorConfigs[s.id].enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Simulation Methodology & 5. Flight Timeline */}
        <section className="space-y-3">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            4. Simulation Methodology & 5. Flight Timeline
          </h4>
          <p className="text-sm text-slate-300 leading-relaxed">
            Atmospheric parameters are modeled using International Standard Atmosphere (ISA) vertical
            equations across the troposphere (0–11 km), tropopause (11–20 km), and stratosphere
            (20–50 km), paired with exponential barometric scale-height attenuation, boundary-layer
            particulate decay, and solar UV radiative growth. The conceptual flight spans 7 distinct
            operational phases over 300 simulated seconds:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {FLIGHT_PHASES.map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-0.5"
              >
                <div className="font-mono text-cyan-400 tabular-nums">
                  0{p.index} · T+{p.startSec}–{p.endSec}s
                </div>
                <div className="font-semibold text-slate-100">{p.label}</div>
                <div className="text-slate-400 font-mono">{p.altitudeRange}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Environmental Measurements & 7. Graphs */}
        <section className="space-y-4">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            6. Environmental Measurements & 7. Scientific Graphs
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak Simulated Alt</div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                {stats.maxAltitudeKm} km
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Tropopause Min Temp</div>
              <div className="text-lg font-bold text-sky-300 mt-0.5">
                {stats.tropopauseMinTempC ?? '—'} °C
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Min Pressure</div>
              <div className="text-lg font-bold text-slate-100 mt-0.5">
                {stats.minPressureHpa ?? '—'} hPa
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak UV Index</div>
              <div className="text-lg font-bold text-orange-300 mt-0.5">
                {stats.maxUvIndex ?? '—'} UV
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Altitude (km) vs. Time (s)', path: altPath, color: '#22d3ee' },
              { title: 'Temperature (°C) vs. Altitude (km)', path: tempPath, color: '#38bdf8' },
              { title: 'Pressure (hPa) vs. Altitude (km)', path: pressPath, color: '#fb923c' },
            ].map((g) => (
              <div
                key={g.title}
                className="p-3 rounded-lg bg-[#050914] border border-slate-800 space-y-2"
              >
                <p className="text-xs font-mono text-slate-300">{g.title}</p>
                <svg viewBox="0 0 320 140" className="w-full h-32 block">
                  <line x1="24" y1="116" x2="296" y2="116" stroke="#1e293b" strokeWidth="1" />
                  <line x1="24" y1="24" x2="24" y2="116" stroke="#1e293b" strokeWidth="1" />
                  {g.path && (
                    <polyline
                      fill="none"
                      stroke={g.color}
                      strokeWidth="2.2"
                      points={g.path}
                    />
                  )}
                </svg>
              </div>
            ))}
          </div>
        </section>

        {/* 8. AI Analysis & 9. Results */}
        <section className="space-y-2.5">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            8. AI Environmental Analysis & 9. Results
          </h4>
          <p className="text-xs font-mono text-slate-400">
            Analysis Source: {analysis.modelLabel} · Data Quality:{' '}
            {analysis.dataQualityAssessment.overallRating} (
            {analysis.dataQualityAssessment.completenessPct}% completeness)
          </p>
          <p className="text-sm text-slate-200 leading-relaxed">{analysis.executiveSummary}</p>
          <p className="text-sm text-slate-300 leading-relaxed">
            {analysis.temperatureTrendAnalysis} {analysis.atmosphericVariationDetection}
          </p>
        </section>

        {/* 10. Limitations & 11. Conclusion */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
          <div className="p-4 rounded-lg bg-orange-950/20 border border-orange-500/30 space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-orange-300">
              10. Limitations & Educational Scope
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              AEROSENSE AI is an educational atmospheric simulation and visualization platform. All
              flight trajectories, sensor channels, and telemetry frames are computationally modeled
              from standard atmospheric equations and conceptual payload specs; no physical rocket
              propulsion or flight-control instructions are provided.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-900/75 border border-slate-800 space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-cyan-300">11. Conclusion</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              The simulated mission validated end-to-end environmental payload monitoring, vertical
              atmospheric layer characterization, real-time ground telemetry decoding, and
              AI-assisted scientific interpretation suitable for university aerospace engineering
              instruction and exhibition demonstration.
            </p>
          </div>
        </section>
      </article>
    </div>
  );
};
