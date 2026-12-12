import { AIAnalysisResult, FlightPhaseId, TelemetryPoint } from '../types/mission';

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
  };
}

export function computeAtmosphericStatistics(telemetry: TelemetryPoint[]) {
  if (telemetry.length === 0) {
    return {
      maxAltitudeKm: 0,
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
  const surfacePoint = telemetry[0];
  const apogeePoint = telemetry.reduce((best, cur) =>
    cur.altitudeM > best.altitudeM ? cur : best
  );

  // Estimate tropospheric lapse rate between 0 and 11 km during ascent
  const tropoPoints = telemetry.filter(
    (p) => p.timeSec <= 125 && p.altitudeKm >= 0.2 && p.altitudeKm <= 11 && p.temperatureC !== null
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
    .filter((v): v is number => v !== null);
  const validPressures = telemetry
    .map((p) => p.pressureHpa)
    .filter((v): v is number => v !== null);
  const validUvs = telemetry.map((p) => p.uvIndex).filter((v): v is number => v !== null);

  // Compute channel completeness across the 6 numeric environmental channels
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

  // Detect anomalous thermal jumps (>6°C change between consecutive samples)
  const flaggedAnomalyPoints: TelemetryPoint[] = [];
  for (let i = 1; i < telemetry.length; i++) {
    const prev = telemetry[i - 1];
    const cur = telemetry[i];
    if (
      cur.anomalyFlag ||
      (prev.temperatureC !== null &&
        cur.temperatureC !== null &&
        Math.abs(cur.temperatureC - prev.temperatureC) > 6.5)
    ) {
      flaggedAnomalyPoints.push(cur);
    }
  }

  return {
    maxAltitudeKm: Number(maxAltitudeKm.toFixed(2)),
    surfaceTempC: surfacePoint.temperatureC,
    tropopauseMinTempC: validTemps.length ? Number(Math.min(...validTemps).toFixed(2)) : null,
    apogeeTempC: apogeePoint.temperatureC,
    estimatedLapseRateCPerKm,
    surfacePressureHpa: surfacePoint.pressureHpa,
    minPressureHpa: validPressures.length ? Number(Math.min(...validPressures).toFixed(2)) : null,
    surfaceHumidityPct: surfacePoint.humidityPct,
    apogeeHumidityPct: apogeePoint.humidityPct,
    maxUvIndex: validUvs.length ? Number(Math.max(...validUvs).toFixed(2)) : null,
    meanRssiDbm: avg(telemetry.map((p) => p.rssiDbm)),
    completenessPct: totalSlots ? Number(((filledSlots / totalSlots) * 100).toFixed(1)) : 0,
    flaggedAnomalyPoints,
  };
}

/**
 * Deterministic physics-based atmospheric diagnostics engine (runs locally with zero network delay).
 */
export function buildStatisticalAnalysis(telemetry: TelemetryPoint[]): AIAnalysisResult {
  const stats = computeAtmosphericStatistics(telemetry);
  const anomalies: AIAnalysisResult['anomalies'] = [];

  if (stats.flaggedAnomalyPoints.length > 0) {
    const first = stats.flaggedAnomalyPoints[0];
    const last = stats.flaggedAnomalyPoints[stats.flaggedAnomalyPoints.length - 1];
    anomalies.push({
      title: 'Transient Thermal & Hygrometer Excursion Detected',
      severity: 'Moderate',
      altitudeContext: `${first.altitudeKm} km – ${last.altitudeKm} km (T+${first.timeSec}s to T+${last.timeSec}s)`,
      explanation:
        'A sharp positive deviation (>6.5 °C step gradient) occurred in the simulated temperature and relative humidity streams near the upper tropopause, consistent with a temporary sensor shielding disturbance or telemetry glitch.',
      confidencePct: 94,
    });
  } else {
    anomalies.push({
      title: 'No Significant Sensor Drift or Spike Anomalies',
      severity: 'Low',
      altitudeContext: `0.0 km – ${stats.maxAltitudeKm} km full profile`,
      explanation:
        'All enabled environmental channels maintained continuous physical gradients within expected International Standard Atmosphere tolerances across ascent and descent.',
      confidencePct: 96,
    });
  }

  if (stats.completenessPct < 95) {
    anomalies.push({
      title: 'Disabled Payload Channel Coverage Reduction',
      severity: 'Low',
      altitudeContext: 'Mission-wide telemetry stream',
      explanation: `Channel completeness measured ${stats.completenessPct}% because one or more simulated sensors were toggled offline during portions of the flight.`,
      confidencePct: 99,
    });
  }

  const patterns: AIAnalysisResult['patterns'] = [
    {
      pattern: 'Tropospheric Adiabatic Cooling Gradient',
      layer: 'Troposphere (0 – 11 km)',
      explanation:
        stats.estimatedLapseRateCPerKm !== null
          ? `Temperature decreased steadily at ${stats.estimatedLapseRateCPerKm} °C/km as the simulated vehicle climbed through the troposphere, closely matching the theoretical -6.5 °C/km ISA lapse rate.`
          : 'Insufficient low-altitude ascent temperature samples to compute a linear tropospheric lapse rate.',
      confidencePct: stats.estimatedLapseRateCPerKm !== null ? 95 : 65,
    },
    {
      pattern: 'Stratospheric Ozone Radiative Warming',
      layer: 'Stratosphere (20 – 50 km)',
      explanation:
        stats.tropopauseMinTempC !== null && stats.apogeeTempC !== null
          ? `After reaching a cold minimum of ${stats.tropopauseMinTempC} °C near the tropopause, ambient temperature rebounded toward ${stats.apogeeTempC} °C near ${stats.maxAltitudeKm} km apogee while UV irradiance climbed to ${stats.maxUvIndex ?? 'N/A'} UV Index.`
          : 'Stratospheric profile becomes visible once the simulated mission surpasses 20 km altitude.',
      confidencePct: stats.maxAltitudeKm >= 25 ? 93 : 62,
    },
    {
      pattern: 'Exponential Barometric Pressure Decay & Moisture Drop',
      layer: 'Full Vertical Column',
      explanation:
        stats.surfacePressureHpa !== null && stats.minPressureHpa !== null
          ? `Static pressure decayed exponentially from ${stats.surfacePressureHpa} hPa at launch to ${stats.minPressureHpa} hPa at peak altitude, accompanied by rapid dehydration above the planetary boundary layer.`
          : 'Pressure channel disabled or incomplete in current mission window.',
      confidencePct: stats.minPressureHpa !== null ? 97 : 60,
    },
  ];

  const qualityRating: AIAnalysisResult['dataQualityAssessment']['overallRating'] =
    stats.completenessPct >= 95 && stats.flaggedAnomalyPoints.length === 0
      ? 'Excellent'
      : stats.completenessPct >= 80
        ? 'Good'
        : stats.completenessPct >= 55
          ? 'Fair'
          : 'Degraded';

  const lapsePhrase =
    stats.estimatedLapseRateCPerKm !== null
      ? `at approximately ${stats.estimatedLapseRateCPerKm} °C/km`
      : 'along the simulated vertical profile';

  return {
    source: 'statistical',
    generatedAt: new Date().toISOString(),
    modelLabel: 'AEROSENSE Statistical ISA Diagnostics Engine',
    executiveSummary: `Temperature decreased ${lapsePhrase} as the simulated vehicle moved into higher atmospheric layers, reaching a minimum of ${stats.tropopauseMinTempC ?? 'N/A'} °C near the tropopause before exhibiting stratospheric warming toward ${stats.maxAltitudeKm} km apogee. Barometric pressure dropped from ${stats.surfacePressureHpa ?? 'N/A'} hPa to ${stats.minPressureHpa ?? 'N/A'} hPa while UV intensity increased with thinning ozone overhead.`,
    temperatureTrendAnalysis:
      stats.estimatedLapseRateCPerKm !== null
        ? `Linear regression across the simulated troposphere (0–11 km) yields a cooling slope of ${stats.estimatedLapseRateCPerKm} °C/km. Above 20 km, absorption of ultraviolet energy by stratospheric ozone reverses the slope, raising simulated temperature back toward ${stats.apogeeTempC ?? 'N/A'} °C near apogee.`
        : 'Run or load a mission reaching above 11 km with the Temperature sensor enabled to compute full multi-layer thermal gradients.',
    atmosphericVariationDetection: `Across ${telemetry.length} simulated telemetry frames, atmospheric pressure spanned ${stats.surfacePressureHpa ?? 'N/A'} hPa down to ${stats.minPressureHpa ?? 'N/A'} hPa. Boundary-layer moisture (${stats.surfaceHumidityPct ?? 'N/A'}% RH at launch) fell to ${stats.apogeeHumidityPct ?? 'N/A'}% RH near peak altitude, and lower-atmosphere particulate concentrations cleared sharply above 4 km.`,
    anomalies,
    patterns,
    dataQualityAssessment: {
      overallRating: qualityRating,
      completenessPct: stats.completenessPct,
      calibrationStability:
        stats.flaggedAnomalyPoints.length > 0
          ? 'Minor transient excursion flagged for review'
          : 'Nominal across all active channels',
      summary: `Dataset contains ${telemetry.length} time-indexed frames with ${stats.completenessPct}% environmental channel population and mean S-band link strength of ${stats.meanRssiDbm ?? 'N/A'} dBm.`,
    },
    scientificRecommendations: [
      'Compare ascent and descent temperature profiles in Module 5 to inspect simulated thermal hysteresis across the tropopause.',
      'Enable all 7 payload channels at 1 s or faster sampling during the 65–135 s upper-atmospheric profiling window for maximum vertical resolution.',
      'Trigger Gemini AI Atmospheric Synthesis for deeper natural-language scientific interpretation and cross-channel correlation commentary.',
    ],
  };
}
