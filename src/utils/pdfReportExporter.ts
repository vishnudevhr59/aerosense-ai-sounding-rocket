import { jsPDF } from 'jspdf';
import {
  getLaunchRange,
  getMetEventsForVehicle,
  getVehiclePreset,
} from '../data/atmosphereModel';
import { SENSOR_SPECS } from '../data/rocketComponents';
import {
  buildStatisticalAnalysis,
  computeAtmosphericStatistics,
} from './statisticalAnalysis';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  SensorId,
  SensorRuntimeConfig,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';

export interface PdfReportInput {
  missionId: string;
  missionName: string;
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  anomalyMode: AnomalyMode;
  telemetry: TelemetryPoint[];
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  aiResult: AIAnalysisResult | null;
}

interface ChartSeriesPoint {
  x: number;
  y: number;
}

function drawVectorMiniChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  xLabel: string,
  yLabel: string,
  points: ChartSeriesPoint[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  strokeRgb: [number, number, number]
) {
  // Clean printable light border card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, x + 3, y + 5);

  const plotX = x + 9;
  const plotY = y + 8;
  const plotW = w - 12;
  const plotH = h - 14;

  // Grid & axes
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + (plotH * i) / 3;
    doc.line(plotX, gy, plotX + plotW, gy);
  }
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(plotX, plotY, plotX, plotY + plotH);
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

  // Axis min/max annotations
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text(yMax.toFixed(0), x + 1.5, plotY + 2);
  doc.text(yMin.toFixed(0), x + 1.5, plotY + plotH);
  doc.text(xLabel, plotX + plotW / 2, y + h - 1.5, { align: 'center' });
  doc.text(yLabel, plotX + 1.5, plotY + 2.5);

  if (points.length < 2) return;

  const dx = Math.max(0.0001, xMax - xMin);
  const dy = Math.max(0.0001, yMax - yMin);

  doc.setDrawColor(strokeRgb[0], strokeRgb[1], strokeRgb[2]);
  doc.setLineWidth(0.65);

  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const sx0 = plotX + ((Math.max(xMin, Math.min(xMax, p0.x)) - xMin) / dx) * plotW;
    const sy0 = plotY + plotH - ((Math.max(yMin, Math.min(yMax, p0.y)) - yMin) / dy) * plotH;
    const sx1 = plotX + ((Math.max(xMin, Math.min(xMax, p1.x)) - xMin) / dx) * plotW;
    const sy1 = plotY + plotH - ((Math.max(yMin, Math.min(yMax, p1.y)) - yMin) / dy) * plotH;
    doc.line(sx0, sy0, sx1, sy1);
  }
}

export function exportMissionReportPdf(input: PdfReportInput): string {
  const {
    missionId,
    missionName,
    vehiclePresetId,
    launchRangeId,
    anomalyMode,
    telemetry,
    sensorConfigs,
    aiResult,
  } = input;

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const metEvents = getMetEventsForVehicle(vehiclePresetId);
  const stats = computeAtmosphericStatistics(telemetry, vehiclePresetId);
  const analysis = aiResult ?? buildStatisticalAnalysis(telemetry, vehiclePresetId, anomalyMode);
  const activeSensors = SENSOR_SPECS.filter((s) => sensorConfigs[s.id]?.enabled);
  const totalMassG = 350 + activeSensors.reduce((sum, s) => sum + s.massGrams, 0);
  const totalPowerMw = 650 + activeSensors.reduce((sum, s) => sum + s.powerMw, 0);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 16) {
      doc.addPage();
      y = margin;
    }
  };

  const addSectionHeading = (numTitle: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(3, 105, 161);
    doc.text(numTitle, margin, y);
    y += 1.8;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageW - margin, y);
    y += 4.5;
  };

  // --- CLEAN PRINTABLE HEADER BLOCK ---
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, 25, 2, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(56, 189, 248);
  doc.text(
    `AEROSENSE AI  |  ISRO ROHINI (${vehicle.designation}) & LPSC TELEMETRY WORKBENCH`,
    margin + 5,
    y + 6.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  const wrappedTitle = doc.splitTextToSize(missionName, contentW - 10);
  doc.text(wrappedTitle[0] ?? missionName, margin + 5, y + 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Mission ID: ${missionId}   |   Range: ${range.code} (${range.coordinates})   |   Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`,
    margin + 5,
    y + 20.5
  );
  y += 30;

  // Readiness Verdict Callout Strip
  const verdictText = analysis.flightReadinessVerdict ?? 'GO — Nominal Envelope';
  const isNominal = verdictText.startsWith('GO');
  doc.setFillColor(isNominal ? 236 : 255, isNominal ? 253 : 247, isNominal ? 245 : 237);
  doc.setDrawColor(isNominal ? 16 : 234, isNominal ? 185 : 88, isNominal ? 129 : 12);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentW, 10, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(isNominal ? 6 : 154, isNominal ? 95 : 52, isNominal ? 70 : 18);
  doc.text(`Flight Readiness Verdict: ${verdictText}`, margin + 4, y + 6.3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Frames: ${telemetry.length}  |  Anomaly Mode: ${anomalyMode}`,
    pageW - margin - 4,
    y + 6.3,
    { align: 'right' }
  );
  y += 15;

  // --- SECTION 1: MISSION OBJECTIVES & VEHICLE PRESET ---
  addSectionHeading('1. Mission Objectives & Launch Vehicle Configuration');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const introText = doc.splitTextToSize(
    `Post-flight scientific and propulsion telemetry dossier for the simulated ${vehicle.name} two-stage sounding rocket launched from ${range.name} (${range.recoveryZone}). Target apogee: ${vehicle.apogeeTargetKm} km, Specific Impulse: ${vehicle.specificImpulseSec} s, Propellant Mass Fraction: ${(vehicle.propellantMassFraction * 100).toFixed(0)}%, Peak Nominal Chamber Pressure: ${vehicle.nominalPeakPcBar} bar. Active environmental payload sensors: ${activeSensors.length}/7 (${totalMassG} g sled mass, ${totalPowerMw} mW bus power).`,
    contentW
  );
  doc.text(introText, margin, y);
  y += introText.length * 4.2 + 4;

  // --- SECTION 2: FLIGHT DYNAMICS & PROPULSION KEY METRICS ---
  addSectionHeading('2. Flight Dynamics, Propulsion & Upper-Atmosphere Summary');
  const kpiPairs: [string, string, string, string][] = [
    ['Peak Simulated Apogee', `${stats.maxAltitudeKm} km (${stats.apogeeDeviationPct}% vs target)`, 'Peak Mach Number', `Mach ${stats.peakMach}`],
    ['Peak Chamber Pressure (Pc)', `${stats.peakPcBar} bar`, 'Peak Nozzle Throat Temp (Tt)', `${stats.peakThroatTempK} K`],
    ['Peak Dynamic Pressure (Q_max)', `${stats.peakQMaxKpa} kPa`, 'Peak Lateral G-Load', `${stats.peakLateralG} G`],
    ['Kalman Pc Noise Reduction', `${stats.kalmanNoiseReductionPct}%`, 'Peak Electron Density (Ne)', `${stats.peakElectronDensityCm3.toLocaleString()} e-/cm3`],
    ['Min Neutral Mass Density', `${stats.minNeutralDensityKgM3.toExponential(2)} kg/m3`, 'Dual-Event Recovery', 'Drogue 18 m/s | Main 5.2 m/s @ 450m'],
  ];

  const colW = [46, 45, 48, 43];
  kpiPairs.forEach((row, rIdx) => {
    ensureSpace(8);
    if (rIdx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 3.6, contentW, 6.4, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(margin, y - 3.6, contentW, 6.4, 'S');

    let cx = margin + 2;
    row.forEach((cell, cIdx) => {
      doc.setFont('helvetica', cIdx % 2 === 0 ? 'bold' : 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(cIdx % 2 === 0 ? 51 : 15, cIdx % 2 === 0 ? 65 : 23, cIdx % 2 === 0 ? 85 : 42);
      doc.text(cell, cx, y + 0.6);
      cx += colW[cIdx];
    });
    y += 6.4;
  });
  y += 5;

  // --- SECTION 3: VECTOR TELEMETRY PLOTS ---
  addSectionHeading('3. Scientific & Propulsion Vector Graphs');
  ensureSpace(46);
  const chartGap = 4;
  const chartW = (contentW - chartGap * 2) / 3;
  const chartH = 40;

  const altPts = telemetry.map((p) => ({ x: p.timeSec, y: p.altitudeKm }));
  const pcPts = telemetry
    .filter((p) => p.timeSec <= vehicle.sustainerBurnEndSec + 30)
    .map((p) => ({ x: p.timeSec, y: p.chamberPressureKalmanBar }));
  const ePts = telemetry
    .filter((p) => p.timeSec <= vehicle.apogeeTimeSec)
    .sort((a, b) => a.altitudeKm - b.altitudeKm)
    .map((p) => ({ x: p.altitudeKm, y: p.electronDensityLog10 }));

  drawVectorMiniChart(
    doc,
    margin,
    y,
    chartW,
    chartH,
    'Altitude (km) vs MET',
    'MET (s)',
    'km',
    altPts,
    0,
    vehicle.missionDurationSec,
    0,
    vehicle.apogeeTargetKm * 1.1,
    [2, 132, 199]
  );

  drawVectorMiniChart(
    doc,
    margin + chartW + chartGap,
    y,
    chartW,
    chartH,
    'Chamber Pc (bar) vs MET',
    'Burn (s)',
    'bar',
    pcPts,
    0,
    vehicle.sustainerBurnEndSec + 30,
    0,
    vehicle.nominalPeakPcBar * 1.2,
    [234, 88, 12]
  );

  drawVectorMiniChart(
    doc,
    margin + (chartW + chartGap) * 2,
    y,
    chartW,
    chartH,
    'Electron Density (log10)',
    'Alt (km)',
    'log10',
    ePts,
    0,
    vehicle.apogeeTargetKm * 1.05,
    0,
    6.5,
    [5, 150, 105]
  );

  y += chartH + 7;

  // --- SECTION 4: MET EVENT TIMELINE ---
  addSectionHeading('4. Mission Elapsed Time (MET) Event Sequence');
  ensureSpace(12);
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 3.5, contentW, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('MET', margin + 2, y + 0.5);
  doc.text('Flight Event', margin + 22, y + 0.5);
  doc.text('Nom. Alt', margin + 64, y + 0.5);
  doc.text('Subsystem', margin + 84, y + 0.5);
  doc.text('Verification Detail', margin + 108, y + 0.5);
  y += 6.2;

  metEvents.forEach((evt) => {
    ensureSpace(7.5);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 2.5, pageW - margin, y + 2.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(3, 105, 161);
    doc.text(evt.code, margin + 2, y + 0.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(evt.label, margin + 22, y + 0.5);
    doc.text(`${evt.nominalAltitudeKm} km`, margin + 64, y + 0.5);
    doc.text(evt.subsystem, margin + 84, y + 0.5);
    const shortDetail = doc.splitTextToSize(evt.detail, contentW - 110)[0] ?? evt.detail;
    doc.setTextColor(71, 85, 105);
    doc.text(shortDetail, margin + 108, y + 0.5);
    y += 5.8;
  });
  y += 5;

  // --- SECTION 5: ENVIRONMENTAL SENSOR & PAYLOAD INVENTORY ---
  addSectionHeading('5. Environmental Payload Sensor Inventory');
  ensureSpace(12);
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 3.5, contentW, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(15, 23, 42);
  doc.text('Instrument', margin + 2, y + 0.5);
  doc.text('Model', margin + 52, y + 0.5);
  doc.text('Measurement Range', margin + 96, y + 0.5);
  doc.text('Accuracy', margin + 142, y + 0.5);
  doc.text('Status', margin + 168, y + 0.5);
  y += 6.2;

  SENSOR_SPECS.forEach((s) => {
    ensureSpace(7);
    const enabled = sensorConfigs[s.id]?.enabled;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 2.4, pageW - margin, y + 2.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(s.name, margin + 2, y + 0.5);
    doc.text(s.model, margin + 52, y + 0.5);
    doc.setTextColor(71, 85, 105);
    doc.text(s.range, margin + 96, y + 0.5);
    doc.text(s.accuracy, margin + 142, y + 0.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(enabled ? 5 : 148, enabled ? 150 : 163, enabled ? 105 : 184);
    doc.text(enabled ? 'Active' : 'Disabled', margin + 168, y + 0.5);
    y += 5.6;
  });
  y += 5;

  // --- SECTION 6: GEMINI FLIGHT OFFICER REVIEW ---
  addSectionHeading('6. Gemini Flight Dynamics & Propulsion Diagnostics Officer Review');
  const writeParagraph = (label: string, body: string) => {
    const lines = doc.splitTextToSize(body, contentW);
    ensureSpace(lines.length * 4.1 + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(label, margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(lines, margin, y);
    y += lines.length * 4 + 3;
  };

  writeParagraph(`Executive Summary (${analysis.modelLabel})`, analysis.executiveSummary);
  writeParagraph('Thermal & Propulsion Trend Analysis', analysis.temperatureTrendAnalysis);
  writeParagraph('Upper-Atmosphere & Ionosphere Findings', analysis.atmosphericVariationDetection);

  if (analysis.scientificRecommendations.length > 0) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Flight Director Recommendations', margin, y);
    y += 4;
    analysis.scientificRecommendations.forEach((rec, i) => {
      const lines = doc.splitTextToSize(`${i + 1}. ${rec}`, contentW - 3);
      ensureSpace(lines.length * 4 + 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(51, 65, 85);
      doc.text(lines, margin + 2, y);
      y += lines.length * 3.9 + 1.5;
    });
    y += 2;
  }

  // --- SECTION 7: EDUCATIONAL SCOPE & DISCLAIMER ---
  ensureSpace(20);
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(253, 186, 116);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentW, 15, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(154, 52, 18);
  doc.text('Educational Simulation Scope & Scientific Disclaimer', margin + 3.5, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(124, 45, 18);
  const discLines = doc.splitTextToSize(
    'All launch vehicle dynamics, propulsion chamber pressures, stability margins, recovery descent profiles, and upper-atmosphere plasma metrics in this report are mathematically simulated for educational aerospace telemetry training and diagnostics study.',
    contentW - 7
  );
  doc.text(discLines, margin + 3.5, y + 9.2);

  // Page numbering footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `AEROSENSE AI · ${vehicle.designation} (${range.code}) Post-Flight Scientific Report`,
      margin,
      pageH - 7
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 7, { align: 'right' });
  }

  const filename = `${missionId.toLowerCase().replace(/[^a-z0-9-_]/g, '_')}_scientific_report.pdf`;
  doc.save(filename);
  return filename;
}
