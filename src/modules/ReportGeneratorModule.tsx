import React, { useMemo } from 'react';
import { Download, FileCode, FileText, Printer } from 'lucide-react';
import {
  getLaunchRange,
  getMetEventsForVehicle,
  getVehiclePreset,
} from '../data/atmosphereModel';
import { SENSOR_SPECS } from '../data/rocketComponents';
import {
  buildStatisticalAnalysis,
  computeAtmosphericStatistics,
} from '../utils/statisticalAnalysis';
import { exportMissionReportPdf } from '../utils/pdfReportExporter';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  SensorId,
  SensorRuntimeConfig,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

interface ReportGeneratorModuleProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  anomalyMode: AnomalyMode;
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
  vehiclePresetId,
  launchRangeId,
  anomalyMode,
  missionName,
  missionId,
  telemetry,
  sensorConfigs,
  aiResult,
  onExportCsv,
  onExportJson,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);

  const stats = useMemo(
    () => computeAtmosphericStatistics(telemetry, vehiclePresetId),
    [telemetry, vehiclePresetId]
  );
  const analysis = useMemo(
    () => aiResult ?? buildStatisticalAnalysis(telemetry, vehiclePresetId, anomalyMode),
    [aiResult, telemetry, vehiclePresetId, anomalyMode]
  );

  const activeSensors = SENSOR_SPECS.filter((s) => sensorConfigs[s.id]?.enabled);
  const totalMassG = 350 + activeSensors.reduce((sum, s) => sum + s.massGrams, 0);
  const totalPowerMw = 650 + activeSensors.reduce((sum, s) => sum + s.powerMw, 0);

  const altPath = useMemo(
    () =>
      buildPolylinePath(
        telemetry.map((p) => ({ x: p.timeSec, y: p.altitudeKm })),
        0,
        vehicle.missionDurationSec,
        0,
        vehicle.apogeeTargetKm * 1.1
      ),
    [telemetry, vehicle.missionDurationSec, vehicle.apogeeTargetKm]
  );

  const pcPath = useMemo(() => {
    const burn = telemetry.filter((p) => p.timeSec <= vehicle.sustainerBurnEndSec + 30);
    return buildPolylinePath(
      burn.map((p) => ({ x: p.timeSec, y: p.chamberPressureKalmanBar })),
      0,
      vehicle.sustainerBurnEndSec + 30,
      0,
      vehicle.nominalPeakPcBar * 1.2
    );
  }, [telemetry, vehicle.sustainerBurnEndSec, vehicle.nominalPeakPcBar]);

  const eDensPath = useMemo(() => {
    const ascent = telemetry
      .filter((p) => p.timeSec <= vehicle.apogeeTimeSec)
      .sort((a, b) => a.altitudeKm - b.altitudeKm);
    return buildPolylinePath(
      ascent.map((p) => ({ x: p.altitudeKm, y: p.electronDensityLog10 })),
      0,
      vehicle.apogeeTargetKm * 1.05,
      0,
      6.5
    );
  }, [telemetry, vehicle.apogeeTimeSec, vehicle.apogeeTargetKm]);

  const handleDownloadHtmlReport = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${missionName} — LPSC / Rohini Post-Flight Report</title>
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
  <h1>AEROSENSE AI — ${vehicle.name} Post-Flight Performance & Anomaly Report</h1>
  <div class="meta">Mission ID: ${missionId} | Range: ${range.code} (${range.coordinates}) | Verdict: ${analysis.flightReadinessVerdict ?? 'Nominal'} | Generated: ${new Date().toISOString()}</div>

  <h2>1. Mission Objectives & Vehicle Configuration</h2>
  <p>Conceptual two-stage sounding rocket flight-dynamics and environmental telemetry study based on ${vehicle.name} (${vehicle.apogeeTargetKm} km target apogee, Isp ${vehicle.specificImpulseSec} s, Propellant Mass Fraction ${(vehicle.propellantMassFraction * 100).toFixed(0)}%) launched from ${range.name}.</p>

  <h2>2. Payload Configuration</h2>
  <p>Active Environmental Channels: ${activeSensors.length} of ${SENSOR_SPECS.length}. Estimated Payload Sled Mass: ${totalMassG} g. Electrical Bus Load: ${totalPowerMw} mW.</p>

  <h2>3. Sensor & Transducer Inventory</h2>
  <table>
    <thead><tr><th>Sensor</th><th>Model</th><th>Range</th><th>Accuracy</th><th>Status</th></tr></thead>
    <tbody>
      ${SENSOR_SPECS.map(
        (s) =>
          `<tr><td>${s.name}</td><td>${s.model}</td><td>${s.range}</td><td>${s.accuracy}</td><td>${sensorConfigs[s.id].enabled ? 'Active' : 'Disabled'}</td></tr>`
      ).join('')}
    </tbody>
  </table>

  <h2>4. Simulation & Signal Conditioning Methodology</h2>
  <p>Flight dynamics model Booster/Sustainer chamber pressure (Pc), nozzle throat temperature (Tt), Mach number, dynamic pressure (Q_max), and 4-layer atmospheric vertical profiles (Troposphere, Stratosphere, Mesosphere, Thermosphere) with real-time 1D Kalman and EMA transducer filtering.</p>

  <h2>5. MET Event Timeline</h2>
  <table>
    <thead><tr><th>MET</th><th>Event</th><th>Nominal Alt</th><th>Subsystem</th><th>Detail</th></tr></thead>
    <tbody>
      ${metEvents.map(
        (e) => `<tr><td>${e.code}</td><td>${e.label}</td><td>${e.nominalAltitudeKm} km</td><td>${e.subsystem}</td><td>${e.detail}</td></tr>`
      ).join('')}
    </tbody>
  </table>

  <h2>6. Flight Dynamics & Upper-Atmosphere Measurements</h2>
  <table>
    <tbody>
      <tr><th>Peak Simulated Apogee</th><td>${stats.maxAltitudeKm} km (${stats.apogeeDeviationPct}% vs target)</td><th>Peak Mach Number</th><td>Mach ${stats.peakMach}</td></tr>
      <tr><th>Peak Chamber Pressure (Pc)</th><td>${stats.peakPcBar} bar</td><th>Peak Nozzle Throat Temp (Tt)</th><td>${stats.peakThroatTempK} K</td></tr>
      <tr><th>Peak Dynamic Pressure (Q_max)</th><td>${stats.peakQMaxKpa} kPa</td><th>Kalman Pc Noise Reduction</th><td>${stats.kalmanNoiseReductionPct}%</td></tr>
      <tr><th>Peak Electron Density (Ne)</th><td>${stats.peakElectronDensityCm3.toLocaleString()} e-/cm³</td><th>Min Neutral Mass Density</th><td>${stats.minNeutralDensityKgM3.toExponential(2)} kg/m³</td></tr>
    </tbody>
  </table>

  <h2>7. Scientific & Propulsion Graphs</h2>
  <div class="charts">
    <div class="chart-box">
      <div class="chart-title">Altitude (km) vs MET (s)</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#0284c7" stroke-width="2" points="${altPath}" /></svg>
    </div>
    <div class="chart-box">
      <div class="chart-title">Chamber Pressure Pc (bar) vs MET</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#ea580c" stroke-width="2" points="${pcPath}" /></svg>
    </div>
    <div class="chart-box">
      <div class="chart-title">Electron Density (log10) vs Alt</div>
      <svg viewBox="0 0 320 140" width="100%"><polyline fill="none" stroke="#059669" stroke-width="2" points="${eDensPath}" /></svg>
    </div>
  </div>

  <h2>8. Gemini Flight Dynamics & Propulsion Diagnostics Officer Review</h2>
  <p><strong>Verdict:</strong> ${analysis.flightReadinessVerdict ?? 'Nominal'} (${analysis.modelLabel})</p>
  <p><strong>Summary:</strong> ${analysis.executiveSummary}</p>
  <p><strong>Thermal & Propulsion:</strong> ${analysis.temperatureTrendAnalysis}</p>
  <p><strong>Upper Atmosphere:</strong> ${analysis.atmosphericVariationDetection}</p>

  <h2>9. Results & 10. Limitations</h2>
  <div class="disclaimer">All vehicle flight dynamics, propulsion transducer profiles, and upper-atmosphere plasma metrics are computationally simulated for educational aerospace engineering and diagnostics study.</div>

  <h2>11. Conclusion</h2>
  <p>The AEROSENSE AI Rohini / LPSC workbench demonstrates integrated two-stage flight-dynamics modeling, transducer fault injection with Kalman/EMA signal conditioning, upper-atmosphere vertical profiling, and AI-assisted post-flight readiness review.</p>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${missionId.toLowerCase()}_lpsc_postflight_report.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [pdfNotice, setPdfNotice] = React.useState<string | null>(null);

  const handleExportPdf = () => {
    const filename = exportMissionReportPdf({
      missionId,
      missionName,
      vehiclePresetId,
      launchRangeId,
      anomalyMode,
      telemetry,
      sensorConfigs,
      aiResult,
    });
    setPdfNotice(`Generated and downloaded printable PDF report: ${filename}`);
    window.setTimeout(() => setPdfNotice(null), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 11 · Post-Flight Anomaly &amp; Performance Summary Report
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Scientific &amp; Post-Flight Report Generator
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Export a clean printable client-side PDF or HTML engineering dossier for{' '}
            {vehicle.designation} / {range.code} combining MET event timeline, propulsion envelopes,
            embedded vector graphs, and Gemini Flight Officer diagnostics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF Report (.PDF)
          </button>
          <button
            type="button"
            onClick={handleDownloadHtmlReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-orange-500/60 bg-orange-500/15 text-orange-200 font-semibold text-xs hover:bg-orange-500/25 cursor-pointer whitespace-nowrap"
          >
            <FileCode className="w-3.5 h-3.5" />
            HTML
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-medium hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print View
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

      {pdfNotice && (
        <div className="no-print rounded-lg border border-emerald-500/50 bg-emerald-950/30 px-4 py-2.5 text-xs font-mono text-emerald-200">
          ● {pdfNotice}
        </div>
      )}

      <article className="print-report aero-panel rounded-xl p-6 sm:p-8 space-y-7 max-w-5xl">
        <header className="border-b border-slate-700/80 pb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-cyan-400">
              AEROSENSE AI · ISRO ROHINI ({vehicle.designation}) & LPSC TELEMETRY WORKBENCH
            </p>
            <h3 className="font-display text-2xl font-bold text-slate-50 mt-1">{missionName}</h3>
            <p className="text-xs font-mono text-slate-400 mt-1 tabular-nums">
              Mission ID: {missionId} · Range: {range.code} ({range.coordinates}) · Generated:{' '}
              {new Date().toLocaleString()}
            </p>
          </div>
          <div className="text-right text-xs font-mono text-orange-300">
            {analysis.flightReadinessVerdict ?? 'GO — Nominal Envelope'}
            <div className="text-slate-400">{telemetry.length} Telemetry Frames</div>
          </div>
        </header>

        <section className="space-y-2">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            1. Mission Objectives & Vehicle Preset
          </h4>
          <p className="text-sm text-slate-300 leading-relaxed">
            Simulated {vehicle.name} two-stage flight-dynamics and upper-atmosphere aeronomy mission
            from {range.name} ({range.recoveryZone}). Target apogee {vehicle.apogeeTargetKm} km,
            specific impulse {vehicle.specificImpulseSec} s, propellant mass fraction{' '}
            {(vehicle.propellantMassFraction * 100).toFixed(0)}%, and nominal peak chamber pressure{' '}
            {vehicle.nominalPeakPcBar} bar.
          </p>
        </section>

        <section className="space-y-3">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            2. Payload Configuration & 3. Sensor Inventory
          </h4>
          <p className="text-sm text-slate-300 leading-relaxed">
            Configured with <strong className="text-slate-100">{activeSensors.length}/7 active environmental sensors</strong>{' '}
            ({totalMassG} g estimated sled mass · {totalPowerMw} mW bus load) integrated alongside
            LPSC chamber pressure, nozzle throat thermocouple, and 6-DOF inertial transducers.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono">
                  <th className="text-left py-2 pr-3">Instrument</th>
                  <th className="text-left py-2 px-2">Model</th>
                  <th className="text-left py-2 px-2">Range</th>
                  <th className="text-right py-2 pl-2">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {SENSOR_SPECS.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 text-slate-100 font-medium">{s.name}</td>
                    <td className="py-2 px-2 font-mono text-slate-300">{s.model}</td>
                    <td className="py-2 px-2 font-mono text-slate-400">{s.range}</td>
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

        <section className="space-y-3">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            4. Simulation Methodology & 5. MET Event Sequence
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {metEvents.map((evt) => (
              <div
                key={evt.id}
                className="p-2.5 rounded-lg bg-slate-900/75 border border-slate-800 space-y-0.5"
              >
                <div className="font-mono text-cyan-400 tabular-nums">
                  {evt.code} · {evt.subsystem}
                </div>
                <div className="font-semibold text-slate-100">{evt.label}</div>
                <div className="text-slate-400 font-mono">{evt.nominalAltitudeKm} km nom.</div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            6. Propulsion & Upper-Atmosphere Measurements & 7. Vector Graphs
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak Apogee / Mach</div>
              <div className="text-base font-bold text-cyan-300 mt-0.5">
                {stats.maxAltitudeKm} km · M {stats.peakMach}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak Pc / Tt</div>
              <div className="text-base font-bold text-orange-300 mt-0.5">
                {stats.peakPcBar} bar · {stats.peakThroatTempK} K
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak Q_max / Lat G</div>
              <div className="text-base font-bold text-slate-100 mt-0.5">
                {stats.peakQMaxKpa} kPa · {stats.peakLateralG} G
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-slate-400 font-sans">Peak Electron Density</div>
              <div className="text-base font-bold text-emerald-300 mt-0.5">
                {stats.peakElectronDensityCm3.toLocaleString()} e⁻/cm³
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Altitude (km) vs. MET (s)', path: altPath, color: '#22d3ee' },
              { title: 'Chamber Pressure Pc (bar) vs. MET', path: pcPath, color: '#fb923c' },
              { title: 'Electron Density (log10) vs. Alt', path: eDensPath, color: '#34d399' },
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

        <section className="space-y-2.5">
          <h4 className="font-display text-base font-semibold text-cyan-300">
            8. Gemini Flight Dynamics & Propulsion Diagnostics Officer Review & 9. Results
          </h4>
          <p className="text-xs font-mono text-slate-400">
            Engine: {analysis.modelLabel} · Verdict: {analysis.flightReadinessVerdict ?? 'Nominal'} ·
            Kalman Pc Noise Attenuation: {stats.kalmanNoiseReductionPct}%
          </p>
          <p className="text-sm text-slate-200 leading-relaxed">{analysis.executiveSummary}</p>
          <p className="text-sm text-slate-300 leading-relaxed">
            {analysis.temperatureTrendAnalysis} {analysis.atmosphericVariationDetection}
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
          <div className="p-4 rounded-lg bg-orange-950/20 border border-orange-500/30 space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-orange-300">
              10. Limitations & Educational Scope
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              AEROSENSE AI is an educational flight-dynamics and telemetry diagnostics workbench
              inspired by ISRO Rohini sounding rockets and LPSC instrumentation. All data is
              mathematically simulated for university aerospace training and demonstration.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-900/75 border border-slate-800 space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-cyan-300">11. Conclusion</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              The mission validated two-stage MET event sequencing, Kalman/EMA transducer signal
              conditioning, four-layer upper-atmosphere vertical profiling, and Gemini-assisted
              post-flight anomaly review.
            </p>
          </div>
        </section>
      </article>
    </div>
  );
};
