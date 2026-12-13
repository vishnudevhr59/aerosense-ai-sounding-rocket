import {
  AnomalyMode,
  AtmosphereLayerName,
  FlightPhaseId,
  LaunchRangeId,
  LaunchRangePreset,
  MetEventDefinition,
  MissionRecord,
  PhaseDefinition,
  SensorId,
  SensorRuntimeConfig,
  TelemetryPoint,
  VehiclePreset,
  VehiclePresetId,
} from '../types/mission';

export const VEHICLE_PRESETS: Record<VehiclePresetId, VehiclePreset> = {
  'rh-300-mk2': {
    id: 'rh-300-mk2',
    name: 'ISRO Rohini RH-300 Mk-II',
    designation: 'RH-300 Mk-II',
    agencyLineage: 'VSSC / LPSC Rohini Sounding Rocket Series',
    stages: 2,
    apogeeTargetKm: 116,
    missionDurationSec: 340,
    boosterBurnSec: 18,
    stageSepSec: 21,
    sustainerIgnSec: 24,
    sustainerBurnEndSec: 40,
    noseConeEjectSec: 68,
    apogeeTimeSec: 172,
    splashdownSec: 332,
    propellantMassFraction: 0.67,
    specificImpulseSec: 248,
    nominalPeakPcBar: 58.5,
    sustainerPeakPcBar: 44.0,
    nominalPeakThroatTempK: 2680,
    nominalQMaxKpa: 138,
    nominalMaxMach: 5.4,
    nominalMaxAxialG: 14.2,
    payloadCapacityKg: 70,
    diameterMm: 305,
    lengthM: 5.9,
    description:
      'Lower-thermosphere and mesosphere aeronomy sounding rocket configuration targeting ~116 km apogee for E-region ionospheric and neutral atmosphere profiling.',
  },
  'rh-560-mk3': {
    id: 'rh-560-mk3',
    name: 'ISRO Rohini RH-560 Mk-III',
    designation: 'RH-560 Mk-III',
    agencyLineage: 'ISRO Heavy Two-Stage Sounding Rocket (SDSC SHAR)',
    stages: 2,
    apogeeTargetKm: 470,
    missionDurationSec: 660,
    boosterBurnSec: 26,
    stageSepSec: 31,
    sustainerIgnSec: 36,
    sustainerBurnEndSec: 62,
    noseConeEjectSec: 94,
    apogeeTimeSec: 335,
    splashdownSec: 645,
    propellantMassFraction: 0.74,
    specificImpulseSec: 266,
    nominalPeakPcBar: 68.0,
    sustainerPeakPcBar: 52.5,
    nominalPeakThroatTempK: 2940,
    nominalQMaxKpa: 184,
    nominalMaxMach: 8.6,
    nominalMaxAxialG: 16.8,
    payloadCapacityKg: 100,
    diameterMm: 560,
    lengthM: 9.1,
    description:
      'Flagship two-stage Indian sounding rocket engineered to lift 100 kg scientific payloads to ~470 km into the F-region thermosphere for ionospheric plasma and electrodynamics studies.',
  },
  'lpsc-methalox-demo': {
    id: 'lpsc-methalox-demo',
    name: 'LPSC LOX-Methane / Semi-Cryo Demonstrator',
    designation: 'LPSC Methalox Demo',
    agencyLineage: 'ISRO LPSC Semi-Cryogenic / LOX-CH4 Upper-Stage Tech Demo',
    stages: 2,
    apogeeTargetKm: 620,
    missionDurationSec: 780,
    boosterBurnSec: 42,
    stageSepSec: 46,
    sustainerIgnSec: 52,
    sustainerBurnEndSec: 108,
    noseConeEjectSec: 126,
    apogeeTimeSec: 392,
    splashdownSec: 760,
    propellantMassFraction: 0.81,
    specificImpulseSec: 348,
    nominalPeakPcBar: 82.0,
    sustainerPeakPcBar: 64.5,
    nominalPeakThroatTempK: 3220,
    nominalQMaxKpa: 212,
    nominalMaxMach: 11.4,
    nominalMaxAxialG: 8.6,
    payloadCapacityKg: 180,
    diameterMm: 720,
    lengthM: 11.8,
    description:
      'Pump-fed Semi-Cryogenic (LOX/RP-1) booster paired with an LPSC LOX-Methane (LCH4) restartable upper-stage technology demonstrator targeting 620 km F-region thermospheric profiling.',
  },
};

export const LAUNCH_RANGES: Record<LaunchRangeId, LaunchRangePreset> = {
  'terls-thumba': {
    id: 'terls-thumba',
    code: 'TERLS',
    name: 'Thumba Equatorial Rocket Launching Station',
    location: 'Thiruvananthapuram, Kerala, India',
    coordinates: '8.5314° N, 76.8690° E',
    launchAzimuthDeg: 252,
    recoveryZone: 'Arabian Sea Safety Corridor',
    scientificFocus: 'Magnetic Equator Electrojet & E-Region Aeronomy',
    surfaceTempC: 29.5,
    surfaceHumidityPct: 76,
  },
  'sdsc-shar': {
    id: 'sdsc-shar',
    code: 'SDSC SHAR',
    name: 'Satish Dhawan Space Centre, Sriharikota',
    location: 'Sriharikota, Andhra Pradesh, India',
    coordinates: '13.7199° N, 80.2304° E',
    launchAzimuthDeg: 112,
    recoveryZone: 'Bay of Bengal Downrange Splashdown Zone',
    scientificFocus: 'High-Altitude Thermosphere & F-Region Ionosphere Profiling',
    surfaceTempC: 31.2,
    surfaceHumidityPct: 71,
  },
};

export const ANOMALY_MODE_META: Record<
  AnomalyMode,
  { label: string; shortLabel: string; description: string }
> = {
  none: {
    label: 'Nominal Transducers (Clean)',
    shortLabel: 'Nominal',
    description: 'All propulsion pressure, throat thermal, and IMU attitude channels within nominal LPSC calibration.',
  },
  chamber_oscillation: {
    label: 'Chamber Pressure Oscillation (Pc)',
    shortLabel: 'Pc Oscillation',
    description:
      'Injects simulated high-frequency acoustic combustion instability (±8.5 bar oscillation) during Stage 1/2 burn to test Kalman/EMA conditioning & diagnostics.',
  },
  thermocouple_drift: {
    label: 'Nozzle Throat Thermocouple Drift (Tt)',
    shortLabel: 'Tt Thermal Drift',
    description:
      'Injects progressive positive bias drift (+340 K offset + noise) on the nozzle throat thermocouple channel after booster burnout.',
  },
  fin_roll_coupling: {
    label: 'Fin-Cant Roll Coupling & Lateral Vibration',
    shortLabel: 'Roll Coupling',
    description:
      'Simulates transonic/supersonic roll-pitch coupling near Q_max with elevated lateral G-load (±2.4 G) and roll-rate resonance.',
  },
};

export const MISSION_DURATION_SEC = 660;
export const PEAK_SIMULATED_ALTITUDE_M = 470000;

export function getVehiclePreset(id: VehiclePresetId): VehiclePreset {
  return VEHICLE_PRESETS[id] ?? VEHICLE_PRESETS['rh-560-mk3'];
}

export function getLaunchRange(id: LaunchRangeId): LaunchRangePreset {
  return LAUNCH_RANGES[id] ?? LAUNCH_RANGES['sdsc-shar'];
}

export function getMetEventsForVehicle(vehicleId: VehiclePresetId): MetEventDefinition[] {
  const v = getVehiclePreset(vehicleId);
  return [
    {
      id: 't0-ignition',
      code: 'T+00:00',
      label: 'T-0 Ignition',
      timeSec: 0,
      nominalAltitudeKm: 0,
      subsystem: 'Propulsion',
      detail: `${v.designation} Stage 1 booster ignition sequence initiated; chamber pressure rise verified.`,
    },
    {
      id: 'booster-burnout',
      code: formatShortMet(v.boosterBurnSec),
      label: 'Booster Burnout',
      timeSec: v.boosterBurnSec,
      nominalAltitudeKm: Number((v.apogeeTargetKm * 0.045).toFixed(1)),
      subsystem: 'Propulsion',
      detail: 'Stage 1 chamber pressure tail-off below 4 bar; vehicle transitions to aerodynamic coast.',
    },
    {
      id: 'stage-separation',
      code: formatShortMet(v.stageSepSec),
      label: 'Stage Separation',
      timeSec: v.stageSepSec,
      nominalAltitudeKm: Number((v.apogeeTargetKm * 0.068).toFixed(1)),
      subsystem: 'Separation',
      detail: 'Interstage separation command confirmed via umbilical breakwire and axial accelerometer step.',
    },
    {
      id: 'sustainer-ignition',
      code: formatShortMet(v.sustainerIgnSec),
      label: 'Sustainer Ignition',
      timeSec: v.sustainerIgnSec,
      nominalAltitudeKm: Number((v.apogeeTargetKm * 0.095).toFixed(1)),
      subsystem: 'Propulsion',
      detail: 'Stage 2 sustainer ignition confirmed; high-Mach acceleration toward upper atmosphere.',
    },
    {
      id: 'nose-cone-eject',
      code: formatShortMet(v.noseConeEjectSec),
      label: 'Nose Cone Ejection',
      timeSec: v.noseConeEjectSec,
      nominalAltitudeKm: Number((v.apogeeTargetKm * 0.34).toFixed(1)),
      subsystem: 'Payload',
      detail: 'Clamshell fairing jettisoned above sensible atmosphere to expose Langmuir and atmospheric probes.',
    },
    {
      id: 'apogee-deploy',
      code: formatShortMet(v.apogeeTimeSec),
      label: 'Apogee Payload Deploy',
      timeSec: v.apogeeTimeSec,
      nominalAltitudeKm: v.apogeeTargetKm,
      subsystem: 'Payload',
      detail: `Simulated peak altitude (~${v.apogeeTargetKm} km) reached; zero-G upper-atmosphere experiment window active.`,
    },
    {
      id: 'splashdown',
      code: formatShortMet(v.splashdownSec),
      label: 'Splashdown',
      timeSec: v.splashdownSec,
      nominalAltitudeKm: 0,
      subsystem: 'Recovery',
      detail: 'Downrange sea-surface impact/recovery beacon confirmed; telemetry archiving complete.',
    },
  ];
}

function formatShortMet(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getFlightPhasesForVehicle(vehicleId: VehiclePresetId): PhaseDefinition[] {
  const v = getVehiclePreset(vehicleId);
  const dur = v.missionDurationSec;
  return [
    {
      id: 'pre-launch',
      index: 1,
      label: 'T-0 Ignition & Liftoff',
      shortLabel: 'Ignition',
      startSec: 0,
      endSec: 4,
      description: 'Pad telemetry lock, transducer zeroing, and Stage 1 ignition transient.',
      altitudeRange: '0.0 – 0.4 km',
    },
    {
      id: 'ascent',
      index: 2,
      label: 'Two-Stage Powered Ascent',
      shortLabel: 'Ascent',
      startSec: 4,
      endSec: v.sustainerBurnEndSec,
      description:
        'Stage 1 Booster burn, max dynamic pressure (Q_max), interstage separation, and Stage 2 Sustainer burn.',
      altitudeRange: `0.4 – ${Math.round(v.apogeeTargetKm * 0.24)} km`,
    },
    {
      id: 'data-collection',
      index: 3,
      label: 'Nose Cone Eject & Profiling',
      shortLabel: 'Profiling',
      startSec: v.sustainerBurnEndSec,
      endSec: v.apogeeTimeSec - 18,
      description:
        'Exoatmospheric fairing ejection and active mesosphere/thermosphere neutral & electron density profiling.',
      altitudeRange: `${Math.round(v.apogeeTargetKm * 0.24)} – ${Math.round(v.apogeeTargetKm * 0.96)} km`,
    },
    {
      id: 'apogee',
      index: 4,
      label: 'Apogee Payload Deploy',
      shortLabel: 'Apogee',
      startSec: v.apogeeTimeSec - 18,
      endSec: v.apogeeTimeSec + 22,
      description: `Micro-G apex window near ${v.apogeeTargetKm} km apogee for primary ionospheric plasma & neutral density measurements.`,
      altitudeRange: `${Math.round(v.apogeeTargetKm * 0.96)} – ${v.apogeeTargetKm} km`,
    },
    {
      id: 'descent',
      index: 5,
      label: 'Ballistic Re-Entry Descent',
      shortLabel: 'Descent',
      startSec: v.apogeeTimeSec + 22,
      endSec: v.splashdownSec - 35,
      description:
        'Downleg atmospheric re-entry providing symmetric descent profiles across Thermosphere, Mesosphere, and Stratosphere.',
      altitudeRange: `${Math.round(v.apogeeTargetKm * 0.96)} – 12 km`,
    },
    {
      id: 'recovery',
      index: 6,
      label: 'Terminal Descent & Splashdown',
      shortLabel: 'Splashdown',
      startSec: v.splashdownSec - 35,
      endSec: v.splashdownSec,
      description:
        'Lower-atmosphere aerodynamic deceleration and sea-range splashdown confirmation.',
      altitudeRange: '12.0 – 0.0 km',
    },
    {
      id: 'completed',
      index: 7,
      label: 'Mission Completion & Review',
      shortLabel: 'Complete',
      startSec: v.splashdownSec,
      endSec: dur,
      description:
        'Telemetry frame checksum validated, Kalman filter residuals logged, and post-flight review ready.',
      altitudeRange: '0.0 km',
    },
  ];
}

// Default export for backward-compatible references
export const FLIGHT_PHASES: PhaseDefinition[] = getFlightPhasesForVehicle('rh-560-mk3');

export function getPhaseForTime(
  timeSec: number,
  vehicleId: VehiclePresetId = 'rh-560-mk3'
): FlightPhaseId {
  const phases = getFlightPhasesForVehicle(vehicleId);
  for (const p of phases) {
    if (timeSec < p.endSec) return p.id;
  }
  return 'completed';
}

export function getPhaseDefinition(
  phase: FlightPhaseId,
  vehicleId: VehiclePresetId = 'rh-560-mk3'
): PhaseDefinition {
  const phases = getFlightPhasesForVehicle(vehicleId);
  return phases.find((p) => p.id === phase) ?? phases[0];
}

export function getAtmosphereLayerName(altitudeKm: number): AtmosphereLayerName {
  if (altitudeKm < 11) return 'Troposphere';
  if (altitudeKm < 50) return 'Stratosphere';
  if (altitudeKm < 85) return 'Mesosphere';
  return 'Thermosphere';
}

function sensorNoise(seed: number, amplitude: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return ((x - Math.floor(x)) * 2 - 1) * amplitude;
}

/**
 * Returns the active Ionospheric sub-layer (D, E, F1, F2) based on Indian
 * equatorial MOSDAC / VSSC vertical sounding profiles.
 */
export function getIonosphereLayerLabel(altitudeKm: number): string {
  if (altitudeKm < 60) return 'Neutral Atmosphere';
  if (altitudeKm < 92) return 'Ionosphere D-Layer (60–92 km)';
  if (altitudeKm < 150) return 'Ionosphere E-Layer / Electrojet (92–150 km)';
  if (altitudeKm < 230) return 'Ionosphere F1-Layer (150–230 km)';
  return 'Ionosphere F2-Peak / Topside (>230 km)';
}

/**
 * Computes conceptual upper-atmosphere physical state from 0 km to 650 km
 * calibrated to the ISRO MOSDAC / VSSC Tropical Reference Atmosphere
 * (Indian equatorial tropopause cold point ~16.8 km / -78.5°C, Stratosphere,
 * Mesosphere, Thermosphere, and Ionosphere D/E/F1/F2 electron density).
 */
export function computeAtmosphericProfile(
  altitudeM: number,
  timeSec = 0,
  rangeId: LaunchRangeId = 'sdsc-shar'
) {
  const range = getLaunchRange(rangeId);
  const hKm = Math.max(0, altitudeM / 1000);

  // 1. ISRO MOSDAC / VSSC Tropical Reference Temperature Profile (°C):
  // 0-16.8 km Equatorial Troposphere (surface ~30°C -> -78.5°C cold-point tropopause)
  // 16.8-20 km Tropical Tropopause Layer (-78.5°C -> -74°C)
  // 20-48.5 km Stratosphere (-74°C -> -1.5°C ozone UV heating)
  // 48.5-86 km Mesosphere (-1.5°C -> -91°C mesopause minimum)
  // 86-165 km Lower Thermosphere (-91°C -> +440°C solar EUV absorption)
  // 165-650 km Upper Thermosphere (+440°C -> +840°C asymptotic exospheric temp)
  let tempC = range.surfaceTempC;
  if (hKm <= 16.8) {
    tempC = range.surfaceTempC - ((range.surfaceTempC + 78.5) / 16.8) * hKm;
  } else if (hKm <= 20) {
    tempC = -78.5 + 1.4 * (hKm - 16.8);
  } else if (hKm <= 48.5) {
    tempC = -74.02 + 2.54 * (hKm - 20);
  } else if (hKm <= 86) {
    tempC = -1.63 - 2.38 * (hKm - 48.5);
  } else if (hKm <= 165) {
    tempC = -90.88 + 6.72 * (hKm - 86);
  } else {
    tempC = 440.0 + 400 * (1 - Math.exp(-(hKm - 165) / 125));
  }

  // Slight descent offset for realistic spatial comparison
  if (timeSec > 200) {
    tempC += 0.9;
  }

  // 2. Neutral Mass Density rho (kg/m^3) across 0 -> 650 km (MOSDAC / NRLMSISE equatorial)
  let neutralDensityKgM3: number;
  if (hKm < 86) {
    neutralDensityKgM3 = 1.185 * Math.exp(-hKm / 7.35);
  } else if (hKm < 155) {
    const rho86 = 1.185 * Math.exp(-86 / 7.35);
    neutralDensityKgM3 = rho86 * Math.exp(-(hKm - 86) / 11.8);
  } else {
    const rho155 = 1.185 * Math.exp(-86 / 7.35) * Math.exp(-69 / 11.8);
    neutralDensityKgM3 = rho155 * Math.exp(-(hKm - 155) / 52.0);
  }
  neutralDensityKgM3 = Math.max(1e-13, neutralDensityKgM3);

  // 3. Static Pressure (hPa)
  const tempK = Math.max(180, tempC + 273.15);
  const pressureHpa =
    hKm < 90
      ? Math.max(1e-5, 1011.8 * Math.exp(-hKm / 7.3))
      : Math.max(1e-9, (neutralDensityKgM3 * 287.05 * tempK) / 100);

  // 4. Ionospheric Electron Density (e-/cm^3): D (~76 km), E (~108 km), F1 (~185 km), F2 (~320 km)
  // Equatorial ranges like TERLS have pronounced E-region electrojet & F2 equatorial ionization anomaly
  const electrojetBoost = rangeId === 'terls-thumba' ? 1.38 : 1.12;
  const dRegion = 620 * Math.exp(-Math.pow((hKm - 76) / 8.5, 2));
  const eRegion = 1.28e5 * electrojetBoost * Math.exp(-Math.pow((hKm - 108) / 14, 2));
  const f1Region = 2.65e5 * Math.exp(-Math.pow((hKm - 185) / 28, 2));
  const f2Region = 1.08e6 * Math.exp(-Math.pow((hKm - 320) / 82, 2));
  const electronDensityCm3 =
    hKm < 55 ? Math.max(1, 5 * Math.exp((hKm - 55) / 8)) : Math.max(10, dRegion + eRegion + f1Region + f2Region);

  // 5. Relative Humidity (% RH)
  const humidityPct =
    hKm < 12
      ? Math.max(1.2, range.surfaceHumidityPct * Math.exp(-hKm / 3.6) + 3 * Math.sin(hKm * 0.7))
      : Math.max(0.1, 2.2 * Math.exp(-(hKm - 12) / 10));

  // 6. Air Quality (AQI & PM2.5)
  const pm25UgM3 =
    hKm < 4
      ? Math.max(1.0, 18.2 * Math.exp(-hKm / 1.7))
      : Math.max(0.1, 1.6 * Math.exp(-(hKm - 4) / 12));
  const airQualityAqi = Math.max(2, Math.min(180, Math.round(pm25UgM3 * 2.8)));

  // 7. UV Index (rises through stratosphere, plateaus above ozone layer)
  const uvIndex =
    hKm < 25
      ? 5.2 + 0.36 * hKm
      : hKm < 60
        ? 14.2 + 0.44 * (hKm - 25)
        : 29.6 + Math.min(4.5, (hKm - 60) * 0.015);
  const uvWm2 = uvIndex * 2.5;

  // Local speed of sound (m/s) for Mach computation
  const soundSpeedMs = Math.sqrt(1.4 * 287.05 * Math.min(420, Math.max(185, tempC + 273.15)));

  return {
    atmosphereLayer: getAtmosphereLayerName(hKm),
    temperatureC: Number((tempC + sensorNoise(timeSec * 1.3 + hKm, 0.28)).toFixed(2)),
    pressureHpa: Number(pressureHpa.toFixed(pressureHpa >= 1 ? 2 : 5)),
    humidityPct: Number(Math.max(0.1, Math.min(100, humidityPct + sensorNoise(timeSec * 2.1, 0.4))).toFixed(1)),
    airQualityAqi: Math.max(2, Math.round(airQualityAqi + sensorNoise(timeSec * 2.5, 1.2))),
    pm25UgM3: Number(Math.max(0.1, pm25UgM3 + sensorNoise(timeSec * 2.7, 0.15)).toFixed(2)),
    uvIndex: Number(Math.max(0.5, uvIndex + sensorNoise(timeSec * 3.1, 0.15)).toFixed(2)),
    uvWm2: Number(Math.max(1.2, uvWm2 + sensorNoise(timeSec * 3.3, 0.4)).toFixed(2)),
    neutralDensityKgM3,
    neutralDensityLog10: Number(Math.log10(neutralDensityKgM3).toFixed(3)),
    electronDensityCm3: Math.round(electronDensityCm3),
    electronDensityLog10: Number(Math.log10(Math.max(1, electronDensityCm3)).toFixed(3)),
    soundSpeedMs,
  };
}

/**
 * Computes rigorous conceptual two-stage sounding rocket flight dynamics
 * & LPSC propulsion transducer channels for RH-300 Mk-II or RH-560 Mk-III.
 */
export function computeFlightKinematics(
  timeSec: number,
  vehicleId: VehiclePresetId = 'rh-560-mk3',
  rangeId: LaunchRangeId = 'sdsc-shar'
) {
  const v = getVehiclePreset(vehicleId);
  const t = Math.max(0, Math.min(v.missionDurationSec, timeSec));
  const tApogee = v.apogeeTimeSec;
  const tSplash = v.splashdownSec;

  // Stage activity classification
  let stageActive: TelemetryPoint['stageActive'] = 'Pad';
  if (t <= 0.2) {
    stageActive = 'Pad';
  } else if (t <= v.boosterBurnSec) {
    stageActive = 'Stage 1 Booster';
  } else if (t < v.sustainerIgnSec) {
    stageActive = 'Coast / Sep';
  } else if (t <= v.sustainerBurnEndSec) {
    stageActive = 'Stage 2 Sustainer';
  } else if (t <= tApogee + 45) {
    stageActive = 'Ballistic Coast';
  } else {
    stageActive = 'Re-entry / Recovery';
  }

  // Smooth sub-orbital altitude & vertical velocity trajectory peaking at v.apogeeTargetKm
  let altitudeKm = 0;
  let verticalVelocityMs = 0;
  if (t > 0 && t <= tApogee) {
    const u = t / tApogee; // 0 -> 1
    // Two-stage powered acceleration shaping into ballistic parabola
    const curve = 1 - Math.pow(1 - u, 2.25);
    altitudeKm = v.apogeeTargetKm * curve;
    verticalVelocityMs =
      ((v.apogeeTargetKm * 1000) * 2.25 * Math.pow(1 - u, 1.25)) / tApogee;
    // Ramp velocity smoothly from 0 at T+0 during initial booster climb
    if (t < v.boosterBurnSec) {
      const ramp = Math.sin(((t / v.boosterBurnSec) * Math.PI) / 2);
      verticalVelocityMs *= Math.max(0.08, ramp);
    }
  } else if (t > tApogee && t < tSplash) {
    const u = (t - tApogee) / (tSplash - tApogee); // 0 -> 1
    altitudeKm = v.apogeeTargetKm * (1 - Math.pow(u, 1.85));
    verticalVelocityMs =
      -((v.apogeeTargetKm * 1000) * 1.85 * Math.pow(u, 0.85)) / (tSplash - tApogee);
    // Atmospheric braking in final 25s
    if (tSplash - t < 25) {
      const brake = Math.max(0.05, (tSplash - t) / 25);
      verticalVelocityMs *= brake;
    }
  } else {
    altitudeKm = 0;
    verticalVelocityMs = 0;
  }

  const altitudeM = Math.max(0, altitudeKm * 1000);
  const env = computeAtmosphericProfile(altitudeM, t, rangeId);

  // Horizontal speed & downrange distance (typical sounding rocket ~82-85° launch elevation)
  const maxDownrangeKm =
    vehicleId === 'lpsc-methalox-demo' ? 420 : vehicleId === 'rh-560-mk3' ? 215 : 68;
  const downrangeKm =
    t >= tSplash ? maxDownrangeKm : maxDownrangeKm * Math.pow(Math.min(1, t / tSplash), 0.94);
  const horizVelMs = t > 0 && t < tSplash ? (maxDownrangeKm * 1000) / tSplash : 0;
  const totalSpeedMs = Math.sqrt(verticalVelocityMs * verticalVelocityMs + horizVelMs * horizVelMs);

  // Mach number & Dynamic Pressure Q = 0.5 * rho * V^2 (in kPa)
  const machNumber = Number((totalSpeedMs / Math.max(240, env.soundSpeedMs)).toFixed(2));
  const rawQPa = 0.5 * env.neutralDensityKgM3 * totalSpeedMs * totalSpeedMs;
  // Scale gently to match realistic LPSC Q_max envelope (~138 kPa for RH-300, ~184 kPa for RH-560)
  const dynamicPressureKpa = Number(Math.min(v.nominalQMaxKpa * 1.12, rawQPa / 1000).toFixed(2));

  // Nominal LPSC Chamber Pressure Pc (bar) — Stage 1 Booster & Stage 2 Sustainer regressive/neutral trace
  let nominalPcBar = 0;
  if (t > 0 && t <= v.boosterBurnSec) {
    const b = t / v.boosterBurnSec;
    const rise = 1 - Math.exp(-t / 1.1);
    const tail = b > 0.85 ? Math.max(0, 1 - (b - 0.85) / 0.15) : 1;
    nominalPcBar = v.nominalPeakPcBar * rise * tail * (0.9 + 0.12 * Math.sin(b * Math.PI));
  } else if (t >= v.sustainerIgnSec && t <= v.sustainerBurnEndSec) {
    const sDur = v.sustainerBurnEndSec - v.sustainerIgnSec;
    const s = (t - v.sustainerIgnSec) / sDur;
    const rise = 1 - Math.exp(-(t - v.sustainerIgnSec) / 1.0);
    const tail = s > 0.88 ? Math.max(0, 1 - (s - 0.88) / 0.12) : 1;
    nominalPcBar = v.sustainerPeakPcBar * rise * tail * (0.92 + 0.1 * Math.sin(s * Math.PI));
  }

  // Nozzle Throat Temperature Tt (K) — rapid thermal soak during Stage 1/2 burns, radiative cooling after burnout
  let nominalThroatTempK = 302;
  if (t > 0 && t <= v.boosterBurnSec) {
    const b = t / v.boosterBurnSec;
    nominalThroatTempK = 302 + (v.nominalPeakThroatTempK - 302) * (1 - Math.exp(-b * 3.4));
  } else if (t > v.boosterBurnSec && t < v.sustainerIgnSec) {
    const cool = Math.exp(-(t - v.boosterBurnSec) / 16);
    nominalThroatTempK = 302 + (v.nominalPeakThroatTempK * 0.92 - 302) * cool;
  } else if (t >= v.sustainerIgnSec && t <= v.sustainerBurnEndSec) {
    const s = (t - v.sustainerIgnSec) / (v.sustainerBurnEndSec - v.sustainerIgnSec);
    nominalThroatTempK =
      1650 + (v.nominalPeakThroatTempK * 1.03 - 1650) * (1 - Math.exp(-s * 2.8));
  } else if (t > v.sustainerBurnEndSec) {
    const cool = Math.exp(-(t - v.sustainerBurnEndSec) / 120);
    nominalThroatTempK = 310 + (v.nominalPeakThroatTempK * 0.96 - 310) * cool;
  }

  // Axial G-load (thrust + gravity during burns, micro-G coast near apogee, re-entry drag pulse)
  let axialG = 1.0;
  if (t > 0 && t <= v.boosterBurnSec) {
    const b = t / v.boosterBurnSec;
    axialG = 2.4 + (v.nominalMaxAxialG * 0.72) * (0.65 + 0.55 * b);
  } else if (t > v.boosterBurnSec && t < v.sustainerIgnSec) {
    axialG = 0.35;
  } else if (t >= v.sustainerIgnSec && t <= v.sustainerBurnEndSec) {
    const s = (t - v.sustainerIgnSec) / (v.sustainerBurnEndSec - v.sustainerIgnSec);
    axialG = 3.2 + (v.nominalMaxAxialG - 3.2) * (0.55 + 0.45 * s);
  } else if (t > v.sustainerBurnEndSec && t < tSplash - 48) {
    axialG = 0.04;
  } else if (t >= tSplash - 48 && t < tSplash) {
    const reU = (t - (tSplash - 48)) / 48;
    axialG = 0.8 + 6.8 * Math.sin(reU * Math.PI);
  } else {
    axialG = 1.0;
  }

  // Nominal spin-stabilized sounding rocket roll rate (~140 - 210 deg/s) and small lateral G
  const nominalRollDegS =
    t <= 0 || t >= tSplash
      ? 0
      : t < v.sustainerBurnEndSec
        ? 185 * (1 - Math.exp(-t / 12))
        : 175 * Math.exp(-(t - v.sustainerBurnEndSec) / 520);
  const nominalLateralG =
    t <= 0 || t >= tSplash ? 0.02 : 0.18 + 0.25 * Math.min(1, dynamicPressureKpa / 120);

  return {
    stageActive,
    altitudeM,
    altitudeKm,
    downrangeKm,
    verticalVelocityMs,
    machNumber,
    dynamicPressureKpa,
    nominalPcBar: Number(nominalPcBar.toFixed(2)),
    nominalThroatTempK: Number(nominalThroatTempK.toFixed(1)),
    axialG: Number(axialG.toFixed(2)),
    nominalLateralG: Number(nominalLateralG.toFixed(2)),
    nominalRollDegS: Number(nominalRollDegS.toFixed(1)),
    env,
  };
}

/**
 * Stateful 1D Kalman Filter + Exponential Moving Average (EMA) conditioner
 * for demonstrating live LPSC transducer signal conditioning.
 */
export interface SignalFilterState {
  pcKalmanX: number;
  pcKalmanP: number;
  pcEma: number;
  ttKalmanX: number;
  ttKalmanP: number;
  ttEma: number;
  rollKalmanX: number;
  rollKalmanP: number;
  initialized: boolean;
}

export function createInitialFilterState(): SignalFilterState {
  return {
    pcKalmanX: 0,
    pcKalmanP: 2.0,
    pcEma: 0,
    ttKalmanX: 302,
    ttKalmanP: 25.0,
    ttEma: 302,
    rollKalmanX: 0,
    rollKalmanP: 4.0,
    initialized: false,
  };
}

function kalmanStep(
  prevX: number,
  prevP: number,
  measurement: number,
  processQ: number,
  measureR: number
): { x: number; p: number } {
  const predP = prevP + processQ;
  const gainK = predP / (predP + measureR);
  const nextX = prevX + gainK * (measurement - prevX);
  const nextP = (1 - gainK) * predP;
  return { x: nextX, p: nextP };
}

export function generateTelemetrySample(
  timeSec: number,
  packetId: number,
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>,
  anomalyModeOrBool: AnomalyMode | boolean = 'none',
  vehicleId: VehiclePresetId = 'rh-560-mk3',
  rangeId: LaunchRangeId = 'sdsc-shar',
  filterState?: SignalFilterState
): TelemetryPoint {
  const anomalyMode: AnomalyMode =
    typeof anomalyModeOrBool === 'boolean'
      ? anomalyModeOrBool
        ? 'chamber_oscillation'
        : 'none'
      : anomalyModeOrBool;

  const v = getVehiclePreset(vehicleId);
  const phase = getPhaseForTime(timeSec, vehicleId);
  const kin = computeFlightKinematics(timeSec, vehicleId, rangeId);
  const env = kin.env;

  // Slant range & S-band RF link budget (dBm / SNR)
  const slantRangeKm = Math.sqrt(
    Math.pow(kin.altitudeKm, 2) + Math.pow(kin.downrangeKm, 2)
  );
  const pathLossDb = 19.5 * Math.log10(Math.max(1, slantRangeKm + 1));
  const rssiDbm = Number((-54 - pathLossDb + sensorNoise(timeSec * 4.1, 1.3)).toFixed(1));
  const snrDb = Number(
    Math.max(7.2, 31.0 - pathLossDb * 0.44 + sensorNoise(timeSec * 4.7, 0.8)).toFixed(1)
  );

  // Raw propulsion transducer measurements with realistic instrumentation noise
  let pcRaw =
    kin.nominalPcBar > 0.2
      ? Math.max(0, kin.nominalPcBar + sensorNoise(timeSec * 6.3, 1.15))
      : Math.max(0, sensorNoise(timeSec * 6.3, 0.08));
  let ttRaw = Math.max(290, kin.nominalThroatTempK + sensorNoise(timeSec * 7.1, 18));
  let lateralGRaw = Math.max(0, kin.nominalLateralG + sensorNoise(timeSec * 5.9, 0.09));
  let rollRaw = Math.max(0, kin.nominalRollDegS + sensorNoise(timeSec * 5.3, 4.5));
  let anomalyFlag: string | undefined;

  // Apply selectable LPSC Transducer Anomaly Injection modes
  if (anomalyMode === 'chamber_oscillation') {
    const inBooster = timeSec >= 6 && timeSec <= v.boosterBurnSec - 1;
    const inSustainer =
      timeSec >= v.sustainerIgnSec + 3 && timeSec <= v.sustainerBurnEndSec - 2;
    if (inBooster || inSustainer) {
      const osc = 8.6 * Math.sin(timeSec * 4.7) + sensorNoise(timeSec * 9.1, 2.4);
      pcRaw = Math.max(0, pcRaw + osc);
      lateralGRaw += Math.abs(osc) * 0.08;
      anomalyFlag = 'Pc acoustic combustion oscillation anomaly (±8.6 bar excursion)';
    }
  } else if (anomalyMode === 'thermocouple_drift') {
    if (timeSec >= v.boosterBurnSec) {
      const driftProgress = Math.min(1, (timeSec - v.boosterBurnSec) / 90);
      const driftOffset = 345 * driftProgress + sensorNoise(timeSec * 8.3, 38);
      ttRaw += driftOffset;
      if (driftProgress > 0.25) {
        anomalyFlag = `Nozzle throat thermocouple calibration drift (+${Math.round(driftOffset)} K bias)`;
      }
    }
  } else if (anomalyMode === 'fin_roll_coupling') {
    if (timeSec >= 10 && timeSec <= v.sustainerBurnEndSec + 18) {
      const resonance = 78 * Math.sin(timeSec * 2.1) + 42;
      rollRaw = Math.max(0, rollRaw + resonance);
      lateralGRaw += 1.65 + Math.abs(Math.sin(timeSec * 3.1)) * 0.95;
      anomalyFlag = 'Fin-cant roll-pitch coupling resonance & elevated lateral G-load';
    }
  }

  // Signal Conditioning: 1D Kalman Filter + Exponential Moving Average (alpha = 0.28)
  let pcKalman = pcRaw;
  let pcEma = pcRaw;
  let ttKalman = ttRaw;
  let ttEma = ttRaw;
  let rollKalman = rollRaw;

  if (filterState) {
    if (!filterState.initialized) {
      filterState.pcKalmanX = pcRaw;
      filterState.pcEma = pcRaw;
      filterState.ttKalmanX = ttRaw;
      filterState.ttEma = ttRaw;
      filterState.rollKalmanX = rollRaw;
      filterState.initialized = true;
    } else {
      const pcK = kalmanStep(filterState.pcKalmanX, filterState.pcKalmanP, pcRaw, 3.8, 14.0);
      filterState.pcKalmanX = pcK.x;
      filterState.pcKalmanP = pcK.p;
      filterState.pcEma = 0.3 * pcRaw + 0.7 * filterState.pcEma;

      const ttK = kalmanStep(filterState.ttKalmanX, filterState.ttKalmanP, ttRaw, 45.0, 260.0);
      filterState.ttKalmanX = ttK.x;
      filterState.ttKalmanP = ttK.p;
      filterState.ttEma = 0.28 * ttRaw + 0.72 * filterState.ttEma;

      const rK = kalmanStep(filterState.rollKalmanX, filterState.rollKalmanP, rollRaw, 18.0, 95.0);
      filterState.rollKalmanX = rK.x;
      filterState.rollKalmanP = rK.p;
    }
    pcKalman = filterState.pcKalmanX;
    pcEma = filterState.pcEma;
    ttKalman = filterState.ttKalmanX;
    ttEma = filterState.ttEma;
    rollKalman = filterState.rollKalmanX;
  }

  // Slight altitude trajectory penalty if chamber oscillation occurred
  const altScale = anomalyMode === 'chamber_oscillation' ? 0.965 : 1.0;
  const actualAltKm = Number((kin.altitudeKm * altScale).toFixed(2));
  const actualAltM = Number((actualAltKm * 1000).toFixed(1));

  return {
    timeSec: Number(timeSec.toFixed(1)),
    phase,
    atmosphereLayer: env.atmosphereLayer,
    stageActive: kin.stageActive,
    altitudeM: actualAltM,
    altitudeKm: actualAltKm,
    nominalAltitudeKm: Number(kin.altitudeKm.toFixed(2)),
    downrangeKm: Number(kin.downrangeKm.toFixed(2)),
    verticalVelocityMs: Number(kin.verticalVelocityMs.toFixed(1)),
    machNumber: kin.machNumber,
    dynamicPressureKpa: kin.dynamicPressureKpa,
    chamberPressureBar: Number(pcRaw.toFixed(2)),
    chamberPressureKalmanBar: Number(pcKalman.toFixed(2)),
    chamberPressureEmaBar: Number(pcEma.toFixed(2)),
    nominalChamberPressureBar: kin.nominalPcBar,
    nozzleThroatTempK: Number(ttRaw.toFixed(1)),
    nozzleThroatTempKalmanK: Number(ttKalman.toFixed(1)),
    nozzleThroatTempEmaK: Number(ttEma.toFixed(1)),
    lateralG: Number(lateralGRaw.toFixed(2)),
    rollRateDegS: Number(rollRaw.toFixed(1)),
    rollRateKalmanDegS: Number(rollKalman.toFixed(1)),
    neutralDensityKgM3: env.neutralDensityKgM3,
    neutralDensityLog10: env.neutralDensityLog10,
    electronDensityCm3: env.electronDensityCm3,
    electronDensityLog10: env.electronDensityLog10,
    temperatureC: sensorConfigs.temperature.enabled ? env.temperatureC : null,
    pressureHpa: sensorConfigs.pressure.enabled ? env.pressureHpa : null,
    humidityPct: sensorConfigs.humidity.enabled ? env.humidityPct : null,
    airQualityAqi: sensorConfigs.airQuality.enabled ? env.airQualityAqi : null,
    pm25UgM3: sensorConfigs.airQuality.enabled ? env.pm25UgM3 : null,
    uvIndex: sensorConfigs.uvIntensity.enabled ? env.uvIndex : null,
    uvWm2: sensorConfigs.uvIntensity.enabled ? env.uvWm2 : null,
    accelerationG: sensorConfigs.acceleration.enabled
      ? Number((kin.axialG + sensorNoise(timeSec * 5.2, 0.08)).toFixed(2))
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

export function generateCompleteMissionTelemetry(
  sensorConfigs: Record<SensorId, SensorRuntimeConfig> = createDefaultSensorConfigs(),
  anomalyModeOrBool: AnomalyMode | boolean = 'none',
  stepSec?: number,
  vehicleId: VehiclePresetId = 'rh-560-mk3',
  rangeId: LaunchRangeId = 'sdsc-shar'
): TelemetryPoint[] {
  const v = getVehiclePreset(vehicleId);
  const dt = stepSec ?? (v.missionDurationSec > 400 ? 3 : 2);
  const filterState = createInitialFilterState();
  const points: TelemetryPoint[] = [];
  let packetId = 1001;

  for (let t = 0; t <= v.missionDurationSec; t += dt) {
    points.push(
      generateTelemetrySample(t, packetId++, sensorConfigs, anomalyModeOrBool, vehicleId, rangeId, filterState)
    );
  }
  return points;
}

export function createSeededMissions(): MissionRecord[] {
  const defaultConfigs = createDefaultSensorConfigs();
  const rh560Nominal = generateCompleteMissionTelemetry(
    defaultConfigs,
    'none',
    3,
    'rh-560-mk3',
    'sdsc-shar'
  );
  const rh300Anomaly = generateCompleteMissionTelemetry(
    defaultConfigs,
    'chamber_oscillation',
    2,
    'rh-300-mk2',
    'terls-thumba'
  );

  return [
    {
      id: 'SHAR-RH560-01',
      missionName: 'RH-560 Mk-III Thermosphere Ionospheric Profile (SDSC SHAR)',
      vehiclePresetId: 'rh-560-mk3',
      launchRangeId: 'sdsc-shar',
      dateIso: '2026-11-24T05:30:00Z',
      durationSec: VEHICLE_PRESETS['rh-560-mk3'].missionDurationSec,
      maxAltitudeM: Math.max(...rh560Nominal.map((p) => p.altitudeM)),
      peakMach: Math.max(...rh560Nominal.map((p) => p.machNumber)),
      peakQMaxKpa: Math.max(...rh560Nominal.map((p) => p.dynamicPressureKpa)),
      peakPcBar: Math.max(...rh560Nominal.map((p) => p.chamberPressureBar)),
      minTemperatureC: Math.min(...rh560Nominal.map((p) => p.temperatureC ?? 999)),
      minPressureHpa: Math.min(...rh560Nominal.map((p) => p.pressureHpa ?? 9999)),
      maxUvIndex: Math.max(...rh560Nominal.map((p) => p.uvIndex ?? 0)),
      packetsReceived: rh560Nominal.length,
      activeSensorCount: 7,
      totalSensorCount: 7,
      dataCollectionStatus: 'Complete',
      completionStatus: 'Mission Completed',
      anomalyMode: 'none',
      anomalyInjected: false,
      sensorConfigs: defaultConfigs,
      telemetry: rh560Nominal,
      aiSummary: null,
    },
    {
      id: 'TERLS-RH300-02',
      missionName: 'RH-300 Mk-II Equatorial Electrojet & Pc Oscillation Test (TERLS)',
      vehiclePresetId: 'rh-300-mk2',
      launchRangeId: 'terls-thumba',
      dateIso: '2026-12-06T09:10:00Z',
      durationSec: VEHICLE_PRESETS['rh-300-mk2'].missionDurationSec,
      maxAltitudeM: Math.max(...rh300Anomaly.map((p) => p.altitudeM)),
      peakMach: Math.max(...rh300Anomaly.map((p) => p.machNumber)),
      peakQMaxKpa: Math.max(...rh300Anomaly.map((p) => p.dynamicPressureKpa)),
      peakPcBar: Math.max(...rh300Anomaly.map((p) => p.chamberPressureBar)),
      minTemperatureC: Math.min(...rh300Anomaly.map((p) => p.temperatureC ?? 999)),
      minPressureHpa: Math.min(...rh300Anomaly.map((p) => p.pressureHpa ?? 9999)),
      maxUvIndex: Math.max(...rh300Anomaly.map((p) => p.uvIndex ?? 0)),
      packetsReceived: rh300Anomaly.length,
      activeSensorCount: 7,
      totalSensorCount: 7,
      dataCollectionStatus: 'Complete',
      completionStatus: 'Recovered',
      anomalyMode: 'chamber_oscillation',
      anomalyInjected: true,
      sensorConfigs: defaultConfigs,
      telemetry: rh300Anomaly,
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
