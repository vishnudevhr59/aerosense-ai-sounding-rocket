import {
  FlightPhaseId,
  MissionRecord,
  PhaseDefinition,
  SensorId,
  SensorRuntimeConfig,
  TelemetryPoint,
} from '../types/mission';

export const MISSION_DURATION_SEC = 300;
export const PEAK_SIMULATED_ALTITUDE_M = 50200; // 50.2 km conceptual educational upper-stratosphere profile

export const FLIGHT_PHASES: PhaseDefinition[] = [
  {
    id: 'pre-launch',
    index: 1,
    label: 'Pre-Launch Checks',
    shortLabel: 'Pre-Launch',
    startSec: 0,
    endSec: 10,
    description:
      'Ground station telemetry verification, environmental sensor baseline calibration, and payload deck power validation.',
    altitudeRange: '0.0 km',
  },
  {
    id: 'ascent',
    index: 2,
    label: 'Simulated Ascent',
    shortLabel: 'Ascent',
    startSec: 10,
    endSec: 65,
    description:
      'Conceptual powered and coasting climb through the troposphere and tropopause with rapid pressure and temperature gradients.',
    altitudeRange: '0.0 – 28.5 km',
  },
  {
    id: 'data-collection',
    index: 3,
    label: 'Atmospheric Data Collection',
    shortLabel: 'Profiling',
    startSec: 65,
    endSec: 115,
    description:
      'Primary upper-atmospheric profiling window sampling stratospheric temperature inversion, ozone-band UV flux, and low-pressure stability.',
    altitudeRange: '28.5 – 49.5 km',
  },
  {
    id: 'apogee',
    index: 4,
    label: 'Maximum Altitude (Apogee)',
    shortLabel: 'Apogee',
    startSec: 115,
    endSec: 135,
    description:
      'Near-zero vertical velocity window at ~50.2 km simulated apogee providing low-vibration atmospheric reference readings.',
    altitudeRange: '49.5 – 50.2 km',
  },
  {
    id: 'descent',
    index: 5,
    label: 'Simulated Descent',
    shortLabel: 'Descent',
    startSec: 135,
    endSec: 230,
    description:
      'Controlled re-entry through the stratosphere and troposphere enabling comparison of ascent vs. descent atmospheric profiles.',
    altitudeRange: '50.2 – 5.2 km',
  },
  {
    id: 'recovery',
    index: 6,
    label: 'Parachute Recovery',
    shortLabel: 'Recovery',
    startSec: 230,
    endSec: 285,
    description:
      'Conceptual drogue and main canopy deployment slowing descent velocity for safe educational payload retrieval.',
    altitudeRange: '5.2 – 0.0 km',
  },
  {
    id: 'completed',
    index: 7,
    label: 'Mission Completion',
    shortLabel: 'Complete',
    startSec: 285,
    endSec: 300,
    description:
      'Touchdown confirmed, post-flight telemetry checksum verified, and dataset ready for archival and scientific reporting.',
    altitudeRange: '0.0 km',
  },
];

export function getPhaseForTime(timeSec: number): FlightPhaseId {
  if (timeSec < 10) return 'pre-launch';
  if (timeSec < 65) return 'ascent';
  if (timeSec < 115) return 'data-collection';
  if (timeSec < 135) return 'apogee';
  if (timeSec < 230) return 'descent';
  if (timeSec < 285) return 'recovery';
  return 'completed';
}

export function getPhaseDefinition(phase: FlightPhaseId): PhaseDefinition {
  return FLIGHT_PHASES.find((p) => p.id === phase) ?? FLIGHT_PHASES[0];
}

// Smooth deterministic pseudo-noise for realistic sensor jitter without pure randomness
function sensorNoise(seed: number, amplitude: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * amplitude;
}

/**
 * Computes conceptual simulated altitude (m) and vertical velocity (m/s)
 * across the 300s educational sounding rocket profile.
 */
export function computeFlightKinematics(timeSec: number): {
  altitudeM: number;
  verticalVelocityMs: number;
  accelerationG: number;
  downrangeKm: number;
} {
  const t = Math.max(0, Math.min(MISSION_DURATION_SEC, timeSec));

  if (t <= 10) {
    return {
      altitudeM: 0,
      verticalVelocityMs: 0,
      accelerationG: 1.0,
      downrangeKm: 0,
    };
  }

  // Smooth parabolic ascent & apogee (10s -> 125s apex at 50,200m)
  let altitudeM = 0;
  let verticalVelocityMs = 0;
  let accelerationG = 1.0;

  if (t <= 125) {
    const u = (t - 10) / 115; // 0 -> 1
    // Smooth eased launch and coast curve: peak at u=1
    const curve = 1 - Math.pow(1 - u, 2.15);
    altitudeM = PEAK_SIMULATED_ALTITUDE_M * curve;

    // Derivative for conceptual vertical velocity (m/s)
    const duDt = 1 / 115;
    verticalVelocityMs = PEAK_SIMULATED_ALTITUDE_M * 2.15 * Math.pow(1 - u, 1.15) * duDt;

    // Conceptual educational acceleration profile (gentle boost then coasting micro-g near apogee)
    if (t < 24) {
      const boostU = (t - 10) / 14;
      accelerationG = 1.0 + 4.8 * Math.sin(boostU * Math.PI);
    } else if (t < 115) {
      accelerationG = 0.25 + 0.65 * Math.exp(-(t - 24) / 18);
    } else {
      accelerationG = 0.08 + Math.abs(sensorNoise(t, 0.03));
    }
  } else if (t <= 230) {
    // Descent from 50,200m down to 5,200m
    const u = (t - 125) / 105; // 0 -> 1
    const drop = (PEAK_SIMULATED_ALTITUDE_M - 5200) * Math.pow(u, 1.55);
    altitudeM = PEAK_SIMULATED_ALTITUDE_M - drop;
    verticalVelocityMs = -((PEAK_SIMULATED_ALTITUDE_M - 5200) * 1.55 * Math.pow(u, 0.55)) / 105;
    // Aerodynamic drag deceleration increasing in denser air
    accelerationG = 0.15 + 2.4 * Math.pow(u, 2.2);
  } else if (t <= 285) {
    // Parachute recovery from 5,200m down to 0m
    const u = (t - 230) / 55; // 0 -> 1
    altitudeM = 5200 * Math.pow(1 - u, 1.15);
    verticalVelocityMs = -(5200 * 1.15 * Math.pow(Math.max(0.001, 1 - u), 0.15)) / 55;
    // Canopy opening impulse near t=232s then steady ~1G descent
    const chutePulse = 2.6 * Math.exp(-Math.pow((t - 233) / 3.2, 2));
    accelerationG = 1.0 + chutePulse;
  } else {
    altitudeM = 0;
    verticalVelocityMs = 0;
    accelerationG = 1.0;
  }

  // Downrange horizontal drift up to 24.6 km
  const flightProgress = Math.max(0, Math.min(1, (t - 10) / 275));
  const downrangeKm = 24.6 * Math.pow(flightProgress, 0.92);

  return {
    altitudeM: Math.max(0, altitudeM),
    verticalVelocityMs,
    accelerationG,
    downrangeKm,
  };
}

/**
 * International Standard Atmosphere (ISA) educational environmental profile
 * for altitude 0 – 52 km.
 */
export function computeAtmosphericProfile(altitudeM: number, timeSec = 0) {
  const hKm = Math.max(0, altitudeM / 1000);

  // 1. Temperature (°C) following ISA layers:
  // 0–11 km: Troposphere (21°C ground -> -50.5°C, lapse -6.5 °C/km)
  // 11–20 km: Tropopause isothermal (-50.5°C to -55.0°C)
  // 20–32 km: Lower Stratosphere (+1.0 °C/km warming)
  // 32–47 km: Upper Stratosphere (+2.75 °C/km ozone UV absorption warming)
  // 47–52 km: Stratopause (~ -1.8°C)
  let tempC = 21.0;
  if (hKm <= 11) {
    tempC = 21.0 - 6.5 * hKm;
  } else if (hKm <= 20) {
    tempC = -50.5 - 0.5 * (hKm - 11);
  } else if (hKm <= 32) {
    tempC = -55.0 + 1.05 * (hKm - 20);
  } else if (hKm <= 47) {
    tempC = -42.4 + 2.7 * (hKm - 32);
  } else {
    tempC = -1.9 - 0.2 * (hKm - 47);
  }

  // Slight ascent/descent diurnal/spatial offset (0.6°C) for realistic scientific comparison
  if (timeSec > 135) {
    tempC += 0.65;
  }

  // 2. Atmospheric Pressure (hPa) barometric exponential decay (scale height ~7.4 km)
  const pressureHpa = 1013.25 * Math.exp(-hKm / 7.35);

  // 3. Relative Humidity (% RH): ~62% surface, drops sharply above planetary boundary layer & tropopause
  const humidityPct =
    hKm < 12
      ? Math.max(1.5, 62 * Math.exp(-hKm / 3.8) + 4 * Math.sin(hKm * 0.7))
      : Math.max(0.4, 2.6 * Math.exp(-(hKm - 12) / 9));

  // 4. Air Quality (AQI & PM2.5 µg/m³): highest in lower boundary layer (0–3 km), cleaner aloft
  const pm25UgM3 =
    hKm < 4
      ? Math.max(1.2, 16.5 * Math.exp(-hKm / 1.8) + 2.4 * Math.exp(-Math.pow((hKm - 1.4) / 0.5, 2)))
      : Math.max(0.4, 1.9 * Math.exp(-(hKm - 4) / 10));
  const airQualityAqi = Math.max(4, Math.min(180, Math.round(pm25UgM3 * 2.9)));

  // 5. UV Intensity (UV Index & W/m²): increases with altitude as ozone column overhead thins
  const uvIndex =
    hKm < 25
      ? 4.8 + 0.34 * hKm
      : 13.3 + 0.52 * (hKm - 25);
  const uvWm2 = uvIndex * 2.5;

  return {
    temperatureC: Number((tempC + sensorNoise(timeSec * 1.3 + hKm, 0.22)).toFixed(2)),
    pressureHpa: Number(Math.max(0.7, pressureHpa + sensorNoise(timeSec * 1.7, 0.15)).toFixed(2)),
    humidityPct: Number(Math.max(0.3, Math.min(100, humidityPct + sensorNoise(timeSec * 2.1, 0.45))).toFixed(1)),
    airQualityAqi: Math.max(3, Math.round(airQualityAqi + sensorNoise(timeSec * 2.5, 1.4))),
    pm25UgM3: Number(Math.max(0.2, pm25UgM3 + sensorNoise(timeSec * 2.7, 0.18)).toFixed(2)),
    uvIndex: Number(Math.max(0.5, uvIndex + sensorNoise(timeSec * 3.1, 0.16)).toFixed(2)),
    uvWm2: Number(Math.max(1.2, uvWm2 + sensorNoise(timeSec * 3.3, 0.4)).toFixed(2)),
  };
}

export function generateTelemetrySample(
  timeSec: number,
  packetId: number,
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>,
  injectAnomaly = false
): TelemetryPoint {
  const phase = getPhaseForTime(timeSec);
  const kin = computeFlightKinematics(timeSec);
  const env = computeAtmosphericProfile(kin.altitudeM, timeSec);

  // Slant range for conceptual S-band telemetry link quality (dBm / SNR)
  const slantRangeKm = Math.sqrt(Math.pow(kin.altitudeM / 1000, 2) + Math.pow(kin.downrangeKm, 2));
  const pathLossDb = 18 * Math.log10(Math.max(1, slantRangeKm + 1));
  const rssiDbm = Number((-58 - pathLossDb + sensorNoise(timeSec * 4.1, 1.2)).toFixed(1));
  const snrDb = Number(Math.max(8.5, 29.5 - pathLossDb * 0.46 + sensorNoise(timeSec * 4.7, 0.8)).toFixed(1));

  let temperatureC: number | null = sensorConfigs.temperature.enabled ? env.temperatureC : null;
  let humidityPct: number | null = sensorConfigs.humidity.enabled ? env.humidityPct : null;
  let anomalyFlag: string | undefined;

  // Optional educational anomaly injection near 24–28 km during ascent for testing AI anomaly detection
  if (injectAnomaly && timeSec >= 56 && timeSec <= 62) {
    if (temperatureC !== null) {
      temperatureC = Number((temperatureC + 14.8).toFixed(2));
    }
    if (humidityPct !== null) {
      humidityPct = Number(Math.min(95, humidityPct + 22.5).toFixed(1));
    }
    anomalyFlag = 'Simulated transient thermal/humidity spike near tropopause transition';
  }

  return {
    timeSec: Number(timeSec.toFixed(1)),
    phase,
    altitudeM: Number(kin.altitudeM.toFixed(1)),
    altitudeKm: Number((kin.altitudeM / 1000).toFixed(2)),
    downrangeKm: Number(kin.downrangeKm.toFixed(2)),
    verticalVelocityMs: Number(kin.verticalVelocityMs.toFixed(1)),
    temperatureC,
    pressureHpa: sensorConfigs.pressure.enabled ? env.pressureHpa : null,
    humidityPct,
    airQualityAqi: sensorConfigs.airQuality.enabled ? env.airQualityAqi : null,
    pm25UgM3: sensorConfigs.airQuality.enabled ? env.pm25UgM3 : null,
    uvIndex: sensorConfigs.uvIntensity.enabled ? env.uvIndex : null,
    uvWm2: sensorConfigs.uvIntensity.enabled ? env.uvWm2 : null,
    accelerationG: sensorConfigs.acceleration.enabled
      ? Number((kin.accelerationG + sensorNoise(timeSec * 5.2, 0.04)).toFixed(2))
      : null,
    rssiDbm,
    snrDb,
    packetId,
    anomalyFlag,
  };
}

export function createDefaultSensorConfigs(): Record<SensorId, SensorRuntimeConfig> {
  return {
    temperature: { id: 'temperature', enabled: true, samplingIntervalSec: 1 },
    pressure: { id: 'pressure', enabled: true, samplingIntervalSec: 1 },
    humidity: { id: 'humidity', enabled: true, samplingIntervalSec: 1 },
    airQuality: { id: 'airQuality', enabled: true, samplingIntervalSec: 2 },
    uvIntensity: { id: 'uvIntensity', enabled: true, samplingIntervalSec: 1 },
    altitude: { id: 'altitude', enabled: true, samplingIntervalSec: 0.5 },
    acceleration: { id: 'acceleration', enabled: true, samplingIntervalSec: 0.5 },
  };
}

/**
 * Generates a full 300-second simulated mission dataset (sampled every 2s = 151 points)
 * so charts, analysis, AI, storage, and reports have realistic scientific data immediately.
 */
export function generateCompleteMissionTelemetry(
  sensorConfigs: Record<SensorId, SensorRuntimeConfig> = createDefaultSensorConfigs(),
  injectAnomaly = false,
  stepSec = 2
): TelemetryPoint[] {
  const points: TelemetryPoint[] = [];
  let packetId = 1001;
  for (let t = 0; t <= MISSION_DURATION_SEC; t += stepSec) {
    points.push(generateTelemetrySample(t, packetId++, sensorConfigs, injectAnomaly));
  }
  return points;
}

export function createSeededMissions(): MissionRecord[] {
  const defaultConfigs = createDefaultSensorConfigs();
  const nominalTelemetry = generateCompleteMissionTelemetry(defaultConfigs, false, 2);
  const anomalyTelemetry = generateCompleteMissionTelemetry(defaultConfigs, true, 2);

  return [
    {
      id: 'AEROSENSE-M01',
      missionName: 'AEROSENSE-1 Baseline Stratospheric Profile',
      dateIso: '2026-11-18T09:15:00Z',
      durationSec: 300,
      maxAltitudeM: Math.max(...nominalTelemetry.map((p) => p.altitudeM)),
      minTemperatureC: Math.min(
        ...nominalTelemetry.map((p) => p.temperatureC ?? 999)
      ),
      minPressureHpa: Math.min(
        ...nominalTelemetry.map((p) => p.pressureHpa ?? 9999)
      ),
      maxUvIndex: Math.max(...nominalTelemetry.map((p) => p.uvIndex ?? 0)),
      packetsReceived: nominalTelemetry.length,
      activeSensorCount: 7,
      totalSensorCount: 7,
      dataCollectionStatus: 'Complete',
      completionStatus: 'Mission Completed',
      anomalyInjected: false,
      sensorConfigs: defaultConfigs,
      telemetry: nominalTelemetry,
      aiSummary: null,
    },
    {
      id: 'AEROSENSE-M02',
      missionName: 'AEROSENSE-2 Tropopause Anomaly Calibration Run',
      dateIso: '2026-12-03T14:40:00Z',
      durationSec: 300,
      maxAltitudeM: Math.max(...anomalyTelemetry.map((p) => p.altitudeM)),
      minTemperatureC: Math.min(
        ...anomalyTelemetry.map((p) => p.temperatureC ?? 999)
      ),
      minPressureHpa: Math.min(
        ...anomalyTelemetry.map((p) => p.pressureHpa ?? 9999)
      ),
      maxUvIndex: Math.max(...anomalyTelemetry.map((p) => p.uvIndex ?? 0)),
      packetsReceived: anomalyTelemetry.length,
      activeSensorCount: 7,
      totalSensorCount: 7,
      dataCollectionStatus: 'Complete',
      completionStatus: 'Recovered',
      anomalyInjected: true,
      sensorConfigs: defaultConfigs,
      telemetry: anomalyTelemetry,
      aiSummary: null,
    },
  ];
}

export function formatMissionTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
