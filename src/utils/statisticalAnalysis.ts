import {
  AIAnalysisResult,
  AnomalyMode,
  FlightPhaseId,
  TelemetryPoint,
  VehiclePresetId,
} from '../types/mission';
import { getVehiclePreset } from '../data/atmosphereModel';

export interface PhaseMetrics {
  phase: FlightPhaseId;
  sampleCount: number;
  avgAltitudeKm: number;
  maxAltitudeKm: number;
  avgTempC: number | null;
  minTempC: number | null;
  maxTempC: number | null;
  avgPressureHpa: number | null;
  avgHumidityPct: number | null;
  avgAqi: number | null;
  avgUvIndex: number | null;
  maxMach: number;
  maxPcBar: number;
  maxQMaxKpa: number;
}

function avg(values: number[]): number | null {
  if (!values.length) return null;
  return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2));
}

export function computePhaseSummary(
  telemetry: TelemetryPoint[],
  phase: FlightPhaseId
): PhaseMetrics {
  const rows = telemetry.filter((p) => p.phase === phase);
  const temps = rows.map((r) => r.temperatureC).filter((v): v is number => v !== null);
  const pressures = rows.map((r) => r.pressureHpa).filter((v): v is number => v !== null);
  const humidities = rows.map((r) => r.humidityPct).filter((v): v is number => v !== null);
  const aqis = rows.map((r) => r.airQualityAqi).filter((v): v is number => v !== null);
  const uvs = rows.map((r) => r.uvIndex).filter((v): v is number => v !== null);
  const alts = rows.map((r) => r.altitudeKm);

  return {
    phase,
    sampleCount: rows.length,
    avgAltitudeKm: avg(alts) ?? 0,
    maxAltitudeKm: alts.length ? Number(Math.max(...alts).toFixed(2)) : 0,
    avgTempC: avg(temps),
    minTempC: temps.length ? Number(Math.min(...temps).toFixed(2)) : null,
    maxTempC: temps.length ? Number(Math.max(...temps).toFixed(2)) : null,
    avgPressureHpa: avg(pressures),
    avgHumidityPct: avg(humidities),
    avgAqi: avg(aqis),
    avgUvIndex: avg(uvs),
    maxMach: rows.length ? Number(Math.max(...rows.map((r) => r.machNumber)).toFixed(2)) : 0,
    maxPcBar: rows.length ? Number(Math.max(...rows.map((r) => r.chamberPressureBar)).toFixed(2)) : 0,
    maxQMaxKpa: rows.length ? Number(Math.max(...rows.map((r) => r.dynamicPressureKpa)).toFixed(2)) : 0,
  };
}

export function computeAtmosphericStatistics(
  telemetry: TelemetryPoint[],
  vehicleId: VehiclePresetId = 'rh-560-mk3'
) {
  const v = getVehiclePreset(vehicleId);
  if (telemetry.length === 0) {
    return {
      maxAltitudeKm: 0,
      nominalApogeeKm: v.apogeeTargetKm,
      apogeeDeviationPct: 0,
      peakMach: 0,
      peakQMaxKpa: 0,
      peakPcBar: 0,
      peakThroatTempK: 300,
      peakAxialG: 1.0,
      peakLateralG: 0,
      peakRollDegS: 0,
      peakElectronDensityCm3: 0,
      minNeutralDensityKgM3: 1.225,
      kalmanNoiseReductionPct: 0,
      surfaceTempC: null as number | null,
      tropopauseMinTempC: null as number | null,
      apogeeTempC: null as number | null,
      estimatedLapseRateCPerKm: null as number | null,
      surfacePressureHpa: null as number | null,
      minPressureHpa: null as number | null,
      surfaceHumidityPct: null as number | null,
      apogeeHumidityPct: null as number | null,
      maxUvIndex: null as number | null,
      meanRssiDbm: null as number | null,
      completenessPct: 0,
      flaggedAnomalyPoints: [] as TelemetryPoint[],
    };
  }

  const maxAltitudeKm = Math.max(...telemetry.map((p) => p.altitudeKm));
  const apogeeDeviationPct = Number(
    (((maxAltitudeKm - v.apogeeTargetKm) / Math.max(1, v.apogeeTargetKm)) * 100).toFixed(2)
  );
  const peakMach = Number(Math.max(...telemetry.map((p) => p.machNumber)).toFixed(2));
  const peakQMaxKpa = Number(Math.max(...telemetry.map((p) => p.dynamicPressureKpa)).toFixed(2));
  const peakPcBar = Number(Math.max(...telemetry.map((p) => p.chamberPressureBar)).toFixed(2));
  const peakThroatTempK = Number(Math.max(...telemetry.map((p) => p.nozzleThroatTempK)).toFixed(1));
  const peakAxialG = Number(
    Math.max(...telemetry.map((p) => p.accelerationG ?? 0)).toFixed(2)
  );
  const peakLateralG = Number(Math.max(...telemetry.map((p) => p.lateralG)).toFixed(2));
  const peakRollDegS = Number(Math.max(...telemetry.map((p) => p.rollRateDegS)).toFixed(1));
  const peakElectronDensityCm3 = Math.max(...telemetry.map((p) => p.electronDensityCm3));
  const minNeutralDensityKgM3 = Math.min(...telemetry.map((p) => p.neutralDensityKgM3));

  // Estimate Kalman filter RMS error reduction on Pc against nominal chamber pressure
  const burnSamples = telemetry.filter((p) => p.nominalChamberPressureBar > 5);
  let kalmanNoiseReductionPct = 0;
  if (burnSamples.length >= 3) {
    const rawRms = Math.sqrt(
      burnSamples.reduce(
        (acc, p) => acc + Math.pow(p.chamberPressureBar - p.nominalChamberPressureBar, 2),
        0
      ) / burnSamples.length
    );
    const kalmanRms = Math.sqrt(
      burnSamples.reduce(
        (acc, p) => acc + Math.pow(p.chamberPressureKalmanBar - p.nominalChamberPressureBar, 2),
        0
      ) / burnSamples.length
    );
    if (rawRms > 0.05) {
      kalmanNoiseReductionPct = Number(
        Math.max(0, Math.min(95, ((rawRms - kalmanRms) / rawRms) * 100)).toFixed(1)
      );
    }
  }

  const surfacePoint = telemetry[0];
  const apogeePoint = telemetry.reduce((best, cur) =>
    cur.altitudeM > best.altitudeM ? cur : best
  );

  // Estimate tropospheric lapse rate between 0 and 11 km during ascent
  const tropoPoints = telemetry.filter(
    (p) =>
      p.timeSec <= v.apogeeTimeSec &&
      p.altitudeKm >= 0.1 &&
      p.altitudeKm <= 12 &&
      p.temperatureC !== null
  );
  let estimatedLapseRateCPerKm: number | null = null;
  if (tropoPoints.length >= 2) {
    const first = tropoPoints[0];
    const last = tropoPoints[tropoPoints.length - 1];
    const dAlt = last.altitudeKm - first.altitudeKm;
    if (dAlt > 0.5 && first.temperatureC !== null && last.temperatureC !== null) {
      estimatedLapseRateCPerKm = Number(
        ((last.temperatureC - first.temperatureC) / dAlt).toFixed(2)
      );
    }
  }

  const validTemps = telemetry
    .map((p) => p.temperatureC)
    .filter((val): val is number => val !== null);
  const validPressures = telemetry
    .map((p) => p.pressureHpa)
    .filter((val): val is number => val !== null);
  const validUvs = telemetry.map((p) => p.uvIndex).filter((val): val is number => val !== null);

  let totalSlots = telemetry.length * 6;
  let filledSlots = 0;
  for (const p of telemetry) {
    if (p.temperatureC !== null) filledSlots++;
    if (p.pressureHpa !== null) filledSlots++;
    if (p.humidityPct !== null) filledSlots++;
    if (p.airQualityAqi !== null) filledSlots++;
    if (p.uvIndex !== null) filledSlots++;
    if (p.accelerationG !== null) filledSlots++;
  }

  const flaggedAnomalyPoints = telemetry.filter((p) => Boolean(p.anomalyFlag));

  return {
    maxAltitudeKm: Number(maxAltitudeKm.toFixed(2)),
    nominalApogeeKm: v.apogeeTargetKm,
    apogeeDeviationPct,
    peakMach,
    peakQMaxKpa,
    peakPcBar,
    peakThroatTempK,
    peakAxialG,
    peakLateralG,
    peakRollDegS,
    peakElectronDensityCm3,
    minNeutralDensityKgM3,
    kalmanNoiseReductionPct,
    surfaceTempC: surfacePoint.temperatureC,
    tropopauseMinTempC: validTemps.length ? Number(Math.min(...validTemps).toFixed(2)) : null,
    apogeeTempC: apogeePoint.temperatureC,
    estimatedLapseRateCPerKm,
    surfacePressureHpa: surfacePoint.pressureHpa,
    minPressureHpa: validPressures.length ? Number(Math.min(...validPressures).toFixed(4)) : null,
    surfaceHumidityPct: surfacePoint.humidityPct,
    apogeeHumidityPct: apogeePoint.humidityPct,
    maxUvIndex: validUvs.length ? Number(Math.max(...validUvs).toFixed(2)) : null,
    meanRssiDbm: avg(telemetry.map((p) => p.rssiDbm)),
    completenessPct: totalSlots ? Number(((filledSlots / totalSlots) * 100).toFixed(1)) : 0,
    flaggedAnomalyPoints,
  };
}

/**
 * Deterministic LPSC Propulsion & Atmospheric Diagnostics Engine.
 */
export function buildStatisticalAnalysis(
  telemetry: TelemetryPoint[],
  vehicleId: VehiclePresetId = 'rh-560-mk3',
  anomalyMode: AnomalyMode = 'none'
): AIAnalysisResult {
  const v = getVehiclePreset(vehicleId);
  const stats = computeAtmosphericStatistics(telemetry, vehicleId);
  const anomalies: AIAnalysisResult['anomalies'] = [];

  const pcExceedance = stats.peakPcBar > v.nominalPeakPcBar * 1.09;
  const throatDrift = stats.peakThroatTempK > v.nominalPeakThroatTempK * 1.07;
  const rollCoupling = stats.peakLateralG > 1.35 || stats.peakRollDegS > 225;
  const qMaxElevated = stats.peakQMaxKpa > v.nominalQMaxKpa * 1.05;

  if (pcExceedance || anomalyMode === 'chamber_oscillation') {
    anomalies.push({
      title: 'Chamber Pressure (Pc) Acoustic Oscillation Excursion',
      severity: 'High',
      altitudeContext: `Stage 1 / Stage 2 Powered Burn (Peak ${stats.peakPcBar} bar vs ${v.nominalPeakPcBar} bar nominal)`,
      explanation: `Raw Pc telemetry exhibited rapid oscillatory spikes exceeding nominal ${v.designation} LPSC chamber pressure limits. 1D Kalman signal conditioning attenuated RMS jitter by ${stats.kalmanNoiseReductionPct}%.`,
      confidencePct: 96,
    });
  }

  if (throatDrift || anomalyMode === 'thermocouple_drift') {
    anomalies.push({
      title: 'Nozzle Throat Thermocouple (Tt) Positive Bias Drift',
      severity: 'Moderate',
      altitudeContext: `Post-Booster Burnout Thermal Soak (Peak ${stats.peakThroatTempK} K vs ${v.nominalPeakThroatTempK} K nominal)`,
      explanation:
        'Nozzle throat temperature readings diverged progressively upward relative to nominal radiative cooling decay, indicating simulated thermocouple reference-junction drift or sensor erosion.',
      confidencePct: 94,
    });
  }

  if (rollCoupling || anomalyMode === 'fin_roll_coupling') {
    anomalies.push({
      title: 'Fin-Cant Roll-Pitch Coupling & Lateral G Resonance',
      severity: 'Moderate',
      altitudeContext: `Transonic / Supersonic Corridor (Peak Lateral ${stats.peakLateralG} G · Roll ${stats.peakRollDegS} °/s)`,
      explanation:
        'Elevated lateral accelerometer vibrations coupled with spin-rate excursions near Q_max indicate simulated fin-cant aerodynamic asymmetry requiring structural load review.',
      confidencePct: 93,
    });
  }

  if (anomalies.length === 0) {
    anomalies.push({
      title: 'All LPSC Propulsion & Atmospheric Channels Nominal',
      severity: 'Low',
      altitudeContext: `0.0 km – ${stats.maxAltitudeKm} km Full Flight Envelope`,
      explanation: `Chamber pressure (${stats.peakPcBar} bar), nozzle throat temperature (${stats.peakThroatTempK} K), Q_max (${stats.peakQMaxKpa} kPa), and lateral G-loads (${stats.peakLateralG} G) stayed tightly within ${v.designation} flight readiness margins.`,
      confidencePct: 97,
    });
  }

  const patterns: AIAnalysisResult['patterns'] = [
    {
      pattern: 'Two-Stage Powered Trajectory & Q_max Passage',
      layer: 'Troposphere – Stratosphere (0 – 45 km)',
      explanation: `${v.designation} reached Mach ${stats.peakMach} and peak dynamic pressure Q_max of ${stats.peakQMaxKpa} kPa while maintaining ${stats.apogeeDeviationPct >= 0 ? '+' : ''}${stats.apogeeDeviationPct}% apogee tracking relative to the ${v.apogeeTargetKm} km mission target.`,
      confidencePct: 95,
    },
    {
      pattern: 'Mesopause Thermal Minimum & Thermospheric Heating',
      layer: 'Mesosphere – Thermosphere (50 – 470 km)',
      explanation: `Atmospheric kinetic temperature transitioned from a cold mesopause (~-88 °C near 85 km) into rapid solar EUV thermospheric warming toward ${stats.apogeeTempC ?? 'N/A'} °C at ${stats.maxAltitudeKm} km.`,
      confidencePct: stats.maxAltitudeKm >= 90 ? 94 : 68,
    },
    {
      pattern: 'Ionospheric E/F-Region Electron Density Layering',
      layer: 'Ionosphere (85 – 470 km)',
      explanation: `Langmuir-probe simulated electron density peaked at ${stats.peakElectronDensityCm3.toLocaleString()} e⁻/cm³ while neutral mass density decayed to ${stats.minNeutralDensityKgM3.toExponential(2)} kg/m³.`,
      confidencePct: stats.maxAltitudeKm >= 100 ? 96 : 62,
    },
  ];

  const flightReadinessVerdict: AIAnalysisResult['flightReadinessVerdict'] =
    pcExceedance || anomalyMode === 'chamber_oscillation'
      ? 'NO-GO / Review Required'
      : throatDrift || rollCoupling || qMaxElevated || anomalyMode !== 'none'
        ? 'CAUTION — Minor Deviation'
        : 'GO — Nominal Envelope';

  const qualityRating: AIAnalysisResult['dataQualityAssessment']['overallRating'] =
    stats.completenessPct >= 95 && anomalies[0]?.severity === 'Low'
      ? 'Excellent'
      : stats.completenessPct >= 80
        ? 'Good'
        : 'Fair';

  return {
    source: 'statistical',
    generatedAt: new Date().toISOString(),
    modelLabel: `LPSC Flight Dynamics & ISA Diagnostics (${v.designation})`,
    flightReadinessVerdict,
    envelopeCompliance: {
      apogeeDeviationPct: stats.apogeeDeviationPct,
      qMaxPeakKpa: stats.peakQMaxKpa,
      qMaxStatus: qMaxElevated ? 'Elevated' : 'Nominal',
      pcPeakBar: stats.peakPcBar,
      pcStatus:
        pcExceedance || anomalyMode === 'chamber_oscillation'
          ? 'Oscillation Detected'
          : 'Nominal',
      throatThermalStatus:
        throatDrift || anomalyMode === 'thermocouple_drift' ? 'Drift Detected' : 'Nominal',
    },
    executiveSummary: `${v.name} achieved a simulated apogee of ${stats.maxAltitudeKm} km (${stats.apogeeDeviationPct >= 0 ? '+' : ''}${stats.apogeeDeviationPct}% vs ${v.apogeeTargetKm} km target) with peak Mach ${stats.peakMach}, Q_max ${stats.peakQMaxKpa} kPa, and peak chamber pressure ${stats.peakPcBar} bar. Upper-atmosphere vertical profiling captured neutral density decay and ionospheric electron density up to ${stats.peakElectronDensityCm3.toLocaleString()} e⁻/cm³. Readiness verdict: ${flightReadinessVerdict}.`,
    temperatureTrendAnalysis: `Ambient temperature cooled across the troposphere (${stats.estimatedLapseRateCPerKm ?? '-6.5'} °C/km), warmed through the stratospheric ozone layer, reached the cold mesopause near 85 km, and climbed sharply across the lower thermosphere due to solar EUV absorption.`,
    atmosphericVariationDetection: `Neutral density spanned over ten orders of magnitude down to ${stats.minNeutralDensityKgM3.toExponential(2)} kg/m³, while ionospheric plasma density revealed distinct equatorial E-region (~108 km) and F2-region (~315 km) electron density maxima.`,
    anomalies,
    patterns,
    dataQualityAssessment: {
      overallRating: qualityRating,
      completenessPct: stats.completenessPct,
      calibrationStability:
        flightReadinessVerdict === 'GO — Nominal Envelope'
          ? 'All LPSC propulsion & payload transducers within nominal calibration'
          : 'Transducer excursion flagged — inspect Kalman/EMA signal conditioning',
      summary: `Evaluated ${telemetry.length} simulated frames (${stats.completenessPct}% sensor completeness). 1D Kalman filtering reduced Pc noise RMS by ${stats.kalmanNoiseReductionPct}%.`,
    },
    scientificRecommendations: [
      'Inspect the Transducer Signal Conditioning view in Module 03 to compare raw vs. Kalman vs. EMA chamber pressure and throat temperature traces.',
      'Cross-check Ascent vs. Descent Mesosphere/Thermosphere profiles in Module 05 to verify ionospheric electron density symmetry.',
      'Invoke the Gemini Flight Dynamics & Propulsion Diagnostics Officer for full natural-language post-flight anomaly review.',
    ],
  };
}
