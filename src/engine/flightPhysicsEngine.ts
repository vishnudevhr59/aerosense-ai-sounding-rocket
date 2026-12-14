/**
 * AEROSENSE AI — Real-Time 60 FPS Variable-Mass Flight Dynamics,
 * MOSDAC Tropical Atmosphere, Barrowman CG/CP Stability & LPSC TMR Propulsion Engine.
 *
 * Educational aerospace simulation engine — not an operational launch or propulsion controller.
 */

export type WorkbenchVehicleId = 'rh-300-mk2' | 'rh-560-mk3' | 'lpsc-methalox' | 'hlvm3-gaganyaan';
export type WorkbenchRangeId = 'sdsc-shar' | 'terls-thumba' | 'kulasekarapattinam';
export type LaunchPadState = 'STANDBY' | 'ARMED' | 'COUNTDOWN' | 'IN_FLIGHT' | 'HOLD' | 'ABORTED' | 'SPLASHDOWN';
export type TmrChannelId = 'PT-A' | 'PT-B' | 'PT-C';
export type TmrFaultMode = 'none' | 'hard_spike' | 'thermal_drift' | 'drop_zero';

export type FlightRegimeId =
  | 'PAD'
  | 'COUNTDOWN'
  | 'STAGE_1_BOOST'
  | 'STAGE_SEP'
  | 'STAGE_2_SUSTAINER'
  | 'UNPOWERED_COAST'
  | 'APOGEE_DEPLOY'
  | 'DROGUE_DESCENT'
  | 'MAIN_CHUTE'
  | 'SPLASHDOWN'
  | 'ABORTED';

export interface VehicleConfig {
  id: WorkbenchVehicleId;
  designation: string;
  fullName: string;
  agency: string;
  propulsionType:
    | 'Single-Stage Solid (HTPB)'
    | 'Two-Stage Solid (HTPB)'
    | 'LPSC Semi-Cryo PHTA / LOX-CH4'
    | 'HLVM3 Crew Module & IADT-01 Recovery';
  apogeeTargetKm: number;
  lengthMm: number;
  diameterMm: number;
  noseLengthMm: number;
  stage1WetKg: number;
  stage1PropKg: number;
  stage1DryKg: number;
  stage2WetKg: number;
  stage2PropKg: number;
  stage2DryKg: number;
  defaultPayloadKg: number;
  defaultFinSpanMm: number;
  finRootChordMm: number;
  finTipChordMm: number;
  finSweepDeg: number;
  stage1ThrustKn: number;
  stage1BurnSec: number;
  stageSepDelaySec: number;
  stage2ThrustKn: number;
  stage2BurnSec: number;
  ispSeaSec: number;
  ispVacSec: number;
  nominalPcBar: number;
  sustainerPcBar: number;
  nominalThroatTempK: number;
  structuralQMaxKpa: number;
  expansionRatio: number;
  corridorMinDrKm: number;
  corridorMaxDrKm: number;
  corridorHalfWidthKm: number;
  isLiquid: boolean;
  isSingleStage?: boolean;
  isCrewModule?: boolean;
}

export interface RangeConfig {
  id: WorkbenchRangeId;
  code: string;
  name: string;
  location: string;
  latitudeDeg: number;
  longitudeDeg: number;
  coordLabel: string;
  azimuthDeg: number;
  seaName: string;
  safetyCorridorSummary: string;
  surfaceTempC: number;
  surfaceHumidityPct: number;
  baseWindShearMs: number;
}

export interface MosdacAtmospherePoint {
  altitudeKm: number;
  layer: 'Troposphere' | 'Stratosphere' | 'Mesosphere' | 'Thermosphere';
  ionosphereRegion: string;
  temperatureK: number;
  temperatureC: number;
  pressurePa: number;
  densityKgM3: number;
  speedOfSoundMs: number;
  electronDensityCm3: number;
  neutralDensityCm3: number;
}

export interface StabilitySnapshot {
  xCgMm: number;
  xCpMm: number;
  staticMarginCal: number;
  status: 'NOMINAL' | 'OVER_STABLE' | 'UNSTABLE';
  liftoffTwRatio: number;
  totalMassKg: number;
  propellantFractionRemaining: number;
  cnAlpha: number;
}

export interface ValveStates {
  movOpen: boolean; // Main Oxidizer Valve (or Stage-1 Igniter Arm)
  mfvOpen: boolean; // Main Fuel Valve (or Stage-2 Sustainer Arm)
  ggvOpen: boolean; // Gas Generator / Pressurant Valve
  n2Purge: boolean; // Nitrogen Purge Line
}

export interface TmrSnapshot {
  nominalPcBar: number;
  ptA: number;
  ptB: number;
  ptC: number;
  votedPcBar: number;
  kalmanPcBar: number;
  emaPcBar: number;
  isolatedChannel: TmrChannelId | null;
  isolationLatencyMs: number;
  residualBar: number;
  turbopumpRpm: number;
  injectorDeltaPBar: number;
  mixtureRatioOF: number;
}

export interface MetCalloutEvent {
  id: string;
  code: string;
  label: string;
  triggered: boolean;
  triggerTimeSec: number | null;
  altitudeKm: number | null;
  detail: string;
}

export interface LiveTelemetryFrame {
  frameIndex: number;
  timeSec: number;
  regime: FlightRegimeId;
  regimeLabel: string;
  altitudeM: number;
  altitudeKm: number;
  downrangeM: number;
  downrangeKm: number;
  crossrangeKm: number;
  vxMs: number;
  vyMs: number;
  speedMs: number;
  mach: number;
  flightPathAngleDeg: number;
  massKg: number;
  propellantRemainingKg: number;
  thrustKn: number;
  dragKn: number;
  dynamicPressureKpa: number;
  axialG: number;
  nozzleThroatTempK: number;
  atmosphere: MosdacAtmospherePoint;
  stability: StabilitySnapshot;
  tmr: TmrSnapshot;
}

export interface MonteCarloImpactPoint {
  runId: number;
  elevOffsetDeg: number;
  windShearMs: number;
  downrangeKm: number;
  crossrangeKm: number;
  apogeeKm: number;
  inCorridor: boolean;
}

export interface MonteCarloDispersionResult {
  runs: MonteCarloImpactPoint[];
  meanDrKm: number;
  meanCrKm: number;
  semiMajor3SigKm: number;
  semiMinor3SigKm: number;
  angleDeg: number;
  containedCount: number;
  ellipseContained: boolean;
  windShearMs: number;
}

export interface SimulationParams {
  vehicleId: WorkbenchVehicleId;
  rangeId: WorkbenchRangeId;
  finSpanMm: number;
  payloadMassKg: number;
  launchElevationDeg: number;
  windShearMs: number;
  faultChannel: TmrChannelId;
  faultMode: TmrFaultMode;
  valves: ValveStates;
}

export interface IntegratorInternalState {
  frameIndex: number;
  timeSec: number;
  xM: number;
  yM: number;
  zM: number;
  vxMs: number;
  vyMs: number;
  vzMs: number;
  massKg: number;
  stage1PropKg: number;
  stage2PropKg: number;
  stage1Jettisoned: boolean;
  apogeeReached: boolean;
  apogeeAltM: number;
  apogeeTimeSec: number;
  maxQKpa: number;
  maxQTimeSec: number;
  maxQDetected: boolean;
  drogueDeployed: boolean;
  mainChuteDeployed: boolean;
  mainChuteDeployTimeSec: number;
  splashdown: boolean;
  aborted: boolean;
  kalmanEstPc: number;
  kalmanP: number;
  emaPc: number;
  throatTempK: number;
  faultStartTimeSec: number | null;
  callouts: Record<string, { timeSec: number; altitudeKm: number; detail: string }>;
}

export const G0 = 9.80665;
const EARTH_RADIUS_M = 6371000;

export const WORKBENCH_VEHICLES: Record<WorkbenchVehicleId, VehicleConfig> = {
  'rh-300-mk2': {
    id: 'rh-300-mk2',
    designation: 'RH-300 Mk-II',
    fullName: 'ISRO VSSC Rohini RH-300 Mk-II (Single-Stage)',
    agency: 'ISRO VSSC · Thumba',
    propulsionType: 'Single-Stage Solid (HTPB)',
    apogeeTargetKm: 115,
    lengthMm: 5900,
    diameterMm: 305,
    noseLengthMm: 1080,
    stage1WetKg: 430,
    stage1PropKg: 315,
    stage1DryKg: 115,
    stage2WetKg: 42,
    stage2PropKg: 0,
    stage2DryKg: 42,
    defaultPayloadKg: 70,
    defaultFinSpanMm: 260,
    finRootChordMm: 620,
    finTipChordMm: 240,
    finSweepDeg: 42,
    stage1ThrustKn: 56.5,
    stage1BurnSec: 18.5,
    stageSepDelaySec: 2.0,
    stage2ThrustKn: 0,
    stage2BurnSec: 0,
    ispSeaSec: 236,
    ispVacSec: 264,
    nominalPcBar: 58.5,
    sustainerPcBar: 12.0,
    nominalThroatTempK: 2880,
    structuralQMaxKpa: 190,
    expansionRatio: 11.4,
    corridorMinDrKm: 20,
    corridorMaxDrKm: 200,
    corridorHalfWidthKm: 35,
    isLiquid: false,
    isSingleStage: true,
  },
  'rh-560-mk3': {
    id: 'rh-560-mk3',
    designation: 'RH-560 Mk-III',
    fullName: 'ISRO VSSC Rohini RH-560 Mk-III (Two-Stage)',
    agency: 'ISRO VSSC · SDSC SHAR',
    propulsionType: 'Two-Stage Solid (HTPB)',
    apogeeTargetKm: 470,
    lengthMm: 9100,
    diameterMm: 560,
    noseLengthMm: 1680,
    stage1WetKg: 1020,
    stage1PropKg: 765,
    stage1DryKg: 255,
    stage2WetKg: 490,
    stage2PropKg: 345,
    stage2DryKg: 145,
    defaultPayloadKg: 100,
    defaultFinSpanMm: 460,
    finRootChordMm: 980,
    finTipChordMm: 380,
    finSweepDeg: 46,
    stage1ThrustKn: 108.0,
    stage1BurnSec: 21.0,
    stageSepDelaySec: 3.0,
    stage2ThrustKn: 49.5,
    stage2BurnSec: 24.0,
    ispSeaSec: 245,
    ispVacSec: 282,
    nominalPcBar: 68.0,
    sustainerPcBar: 54.0,
    nominalThroatTempK: 3060,
    structuralQMaxKpa: 245,
    expansionRatio: 14.2,
    corridorMinDrKm: 85,
    corridorMaxDrKm: 480,
    corridorHalfWidthKm: 55,
    isLiquid: false,
  },
  'lpsc-methalox': {
    id: 'lpsc-methalox',
    designation: 'LPSC PHTA / LOX-CH4',
    fullName: 'ISRO LPSC 2026 Semi-Cryogenic PHTA / LOX-Methane Demonstrator',
    agency: 'ISRO LPSC · Mahendragiri / Bengaluru',
    propulsionType: 'LPSC Semi-Cryo PHTA / LOX-CH4',
    apogeeTargetKm: 610,
    lengthMm: 11800,
    diameterMm: 720,
    noseLengthMm: 2100,
    stage1WetKg: 1850,
    stage1PropKg: 1460,
    stage1DryKg: 390,
    stage2WetKg: 680,
    stage2PropKg: 520,
    stage2DryKg: 160,
    defaultPayloadKg: 180,
    defaultFinSpanMm: 560,
    finRootChordMm: 1220,
    finTipChordMm: 460,
    finSweepDeg: 48,
    stage1ThrustKn: 168.0,
    stage1BurnSec: 29.0,
    stageSepDelaySec: 3.0,
    stage2ThrustKn: 62.0,
    stage2BurnSec: 32.0,
    ispSeaSec: 312,
    ispVacSec: 358,
    nominalPcBar: 165.0,
    sustainerPcBar: 84.5,
    nominalThroatTempK: 3340,
    structuralQMaxKpa: 280,
    expansionRatio: 18.5,
    corridorMinDrKm: 130,
    corridorMaxDrKm: 640,
    corridorHalfWidthKm: 75,
    isLiquid: true,
  },
  'hlvm3-gaganyaan': {
    id: 'hlvm3-gaganyaan',
    designation: 'HLVM3 Gaganyaan',
    fullName: 'HLVM3 Gaganyaan Crew-Module Re-entry & IADT-01 Parachute Profile',
    agency: 'ISRO HSFC / VSSC · SDSC SHAR',
    propulsionType: 'HLVM3 Crew Module & IADT-01 Recovery',
    apogeeTargetKm: 126,
    lengthMm: 8400,
    diameterMm: 620,
    noseLengthMm: 1920,
    stage1WetKg: 1150,
    stage1PropKg: 810,
    stage1DryKg: 340,
    stage2WetKg: 420,
    stage2PropKg: 210,
    stage2DryKg: 210,
    defaultPayloadKg: 240,
    defaultFinSpanMm: 490,
    finRootChordMm: 1020,
    finTipChordMm: 410,
    finSweepDeg: 45,
    stage1ThrustKn: 112.0,
    stage1BurnSec: 17.5,
    stageSepDelaySec: 2.5,
    stage2ThrustKn: 42.0,
    stage2BurnSec: 14.0,
    ispSeaSec: 268,
    ispVacSec: 304,
    nominalPcBar: 74.0,
    sustainerPcBar: 52.0,
    nominalThroatTempK: 3120,
    structuralQMaxKpa: 225,
    expansionRatio: 15.0,
    corridorMinDrKm: 35,
    corridorMaxDrKm: 280,
    corridorHalfWidthKm: 48,
    isLiquid: true,
    isCrewModule: true,
  },
};

export const WORKBENCH_RANGES: Record<WorkbenchRangeId, RangeConfig> = {
  'sdsc-shar': {
    id: 'sdsc-shar',
    code: 'SDSC SHAR',
    name: 'Satish Dhawan Space Centre, Sriharikota',
    location: 'Sriharikota, Andhra Pradesh',
    latitudeDeg: 13.72,
    longitudeDeg: 80.23,
    coordLabel: '13.72°N, 80.23°E',
    azimuthDeg: 102,
    seaName: 'Bay of Bengal',
    safetyCorridorSummary: 'Bay of Bengal Eastward Corridor · 98°–118° Azimuth · NOTAM Sea Box',
    surfaceTempC: 30.8,
    surfaceHumidityPct: 76,
    baseWindShearMs: 22,
  },
  'terls-thumba': {
    id: 'terls-thumba',
    code: 'TERLS Thumba',
    name: 'Thumba Equatorial Rocket Launching Station',
    location: 'Thiruvananthapuram, Kerala',
    latitudeDeg: 8.53,
    longitudeDeg: 76.86,
    coordLabel: '8.53°N, 76.86°E',
    azimuthDeg: 255,
    seaName: 'Arabian Sea',
    safetyCorridorSummary: 'Arabian Sea Westward Equatorial Electrojet Corridor · 245°–268° Az',
    surfaceTempC: 29.4,
    surfaceHumidityPct: 83,
    baseWindShearMs: 18,
  },
  kulasekarapattinam: {
    id: 'kulasekarapattinam',
    code: 'Kulasekarapattinam',
    name: 'Kulasekarapattinam SSLV Launch Complex',
    location: 'Thoothukudi, Tamil Nadu',
    latitudeDeg: 8.39,
    longitudeDeg: 78.05,
    coordLabel: '8.39°N, 78.05°E',
    azimuthDeg: 178,
    seaName: 'Indian Ocean',
    safetyCorridorSummary: 'Direct Southward Polar SSLV Corridor · 172°–185° Az · Zero Dogleg',
    surfaceTempC: 31.2,
    surfaceHumidityPct: 74,
    baseWindShearMs: 20,
  },
};

export const MET_CALLOUT_DEFINITIONS = [
  { id: 'ignition', code: 'EVT-01', label: 'IGNITION' },
  { id: 'maxq', code: 'EVT-02', label: 'MAX-Q' },
  { id: 'stage_sep', code: 'EVT-03', label: 'BOOSTER SEP' },
  { id: 'sustainer_ign', code: 'EVT-04', label: 'SUSTAINER IGN' },
  { id: 'apogee', code: 'EVT-05', label: 'APOGEE DEPLOY' },
  { id: 'drogue', code: 'EVT-06', label: 'DROGUE CHUTE' },
  { id: 'main_chute', code: 'EVT-07', label: 'MAIN CHUTE @ 450m' },
  { id: 'splashdown', code: 'EVT-08', label: 'SPLASHDOWN' },
] as const;

export function formatMetClock(sec: number): string {
  const isNeg = sec < 0;
  const abs = Math.abs(sec);
  const mins = Math.floor(abs / 60);
  const rem = abs - mins * 60;
  const wholeSec = Math.floor(rem);
  const tenths = Math.floor((rem - wholeSec) * 10);
  return `${isNeg ? 'T-' : 'T+'}${String(mins).padStart(2, '0')}:${String(wholeSec).padStart(2, '0')}.${tenths}`;
}

/**
 * Projects downrange & crossrange distances (km) along a launch range's azimuth
 * into WGS-84 geographic latitude/longitude for Google Maps ground-track overlays.
 */
export function computeLatLngFromDownrange(
  range: RangeConfig,
  downrangeKm: number,
  crossrangeKm = 0
): { lat: number; lng: number } {
  const azRad = (range.azimuthDeg * Math.PI) / 180;
  const northKm = downrangeKm * Math.cos(azRad) - crossrangeKm * Math.sin(azRad);
  const eastKm = downrangeKm * Math.sin(azRad) + crossrangeKm * Math.cos(azRad);
  const lat = range.latitudeDeg + northKm / 110.574;
  const lng = range.longitudeDeg + eastKm / (111.32 * Math.cos((range.latitudeDeg * Math.PI) / 180));
  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

/**
 * ISRO MOSDAC / VSSC Tropical Reference Atmosphere (Indian Equatorial Profile)
 * Captures the distinct equatorial cold-point tropopause (-78.5°C at 16.8 km),
 * stratopause (48.5 km), mesopause (86 km), thermosphere up to 650 km, and
 * Ionosphere D / E-Electrojet / F1 / F2 electron density layers.
 */
export function computeMosdacAtmosphere(
  altitudeKm: number,
  rangeId: WorkbenchRangeId = 'sdsc-shar'
): MosdacAtmospherePoint {
  const h = Math.max(0, Math.min(700, altitudeKm));
  const surfaceT = rangeId === 'terls-thumba' ? 302.55 : 303.95; // K (~29.4-30.8°C)

  let tempK: number;
  let layer: MosdacAtmospherePoint['layer'];

  if (h <= 16.8) {
    // Tropical troposphere: -6.45 K/km down to -78.5°C cold-point tropopause
    layer = 'Troposphere';
    tempK = surfaceT - 6.45 * h;
  } else if (h <= 48.5) {
    // Tropical stratosphere warming up to 271 K at 48.5 km
    layer = 'Stratosphere';
    tempK = 194.65 + ((h - 16.8) / (48.5 - 16.8)) * (271.0 - 194.65);
  } else if (h <= 86.0) {
    // Mesosphere cooling to 184 K at 86 km mesopause
    layer = 'Mesosphere';
    tempK = 271.0 - ((h - 48.5) / (86.0 - 48.5)) * (271.0 - 184.0);
  } else {
    // Thermosphere rising toward ~980 K exospheric temperature
    layer = 'Thermosphere';
    const expTerm = 1 - Math.exp(-(h - 86.0) / 115.0);
    tempK = 184.0 + 796.0 * expTerm;
  }

  // Piecewise barometric scale height approximation calibrated to MOSDAC/MSIS-E-90
  let pressurePa: number;
  if (h <= 16.8) {
    pressurePa = 101325 * Math.exp(-h / 7.45);
  } else if (h <= 50) {
    const p16 = 101325 * Math.exp(-16.8 / 7.45);
    pressurePa = p16 * Math.exp(-(h - 16.8) / 6.35);
  } else if (h <= 90) {
    const p50 = 101325 * Math.exp(-16.8 / 7.45) * Math.exp(-33.2 / 6.35);
    pressurePa = p50 * Math.exp(-(h - 50) / 6.6);
  } else {
    const p90 =
      101325 * Math.exp(-16.8 / 7.45) * Math.exp(-33.2 / 6.35) * Math.exp(-40 / 6.6);
    pressurePa = p90 * Math.exp(-(h - 90) / 26.5);
  }

  const R_specific = 287.05;
  const densityKgM3 = Math.max(1e-13, pressurePa / (R_specific * tempK));
  const speedOfSoundMs = Math.sqrt(1.4 * R_specific * Math.min(tempK, 320));

  // Ionosphere D / E (Equatorial Electrojet enhanced over TERLS) / F1 / F2 Chapman layers
  const eElectrojetBoost = rangeId === 'terls-thumba' ? 1.45 : 1.05;
  const dLayer = 9.5e2 * Math.exp(-Math.pow((h - 76) / 9, 2));
  const eLayer = 1.15e5 * eElectrojetBoost * Math.exp(-Math.pow((h - 108) / 14, 2));
  const f1Layer = 2.6e5 * Math.exp(-Math.pow((h - 185) / 34, 2));
  const f2Layer = 1.12e6 * Math.exp(-Math.pow((h - 320) / 78, 2));
  const electronDensityCm3 = h < 55 ? 0 : Math.round(dLayer + eLayer + f1Layer + f2Layer);

  let ionosphereRegion = 'Neutral Atmosphere';
  if (h >= 60 && h < 92) ionosphereRegion = 'D-Layer (60–90 km)';
  else if (h >= 92 && h < 145)
    ionosphereRegion =
      rangeId === 'terls-thumba' ? 'E-Layer (Equatorial Electrojet)' : 'E-Layer (92–145 km)';
  else if (h >= 145 && h < 235) ionosphereRegion = 'F1-Layer (145–235 km)';
  else if (h >= 235) ionosphereRegion = 'F2-Layer Peak (>235 km)';

  // Neutral particle number density (cm^-3)
  const avgMolarMassKg = 0.02896;
  const avogadro = 6.022e23;
  const neutralDensityCm3 = (densityKgM3 / avgMolarMassKg) * avogadro * 1e-6;

  return {
    altitudeKm: Number(h.toFixed(2)),
    layer,
    ionosphereRegion,
    temperatureK: Number(tempK.toFixed(1)),
    temperatureC: Number((tempK - 273.15).toFixed(1)),
    pressurePa,
    densityKgM3,
    speedOfSoundMs: Number(speedOfSoundMs.toFixed(1)),
    electronDensityCm3,
    neutralDensityCm3,
  };
}

/**
 * Barrowman-method static aerodynamic stability & live CG shift as propellant depletes.
 */
export function computeBarrowmanStability(
  vehicle: VehicleConfig,
  propRemainingKg: number,
  finSpanMm: number,
  payloadMassKg: number
): StabilitySnapshot {
  const totalPropNominal = vehicle.stage1PropKg + vehicle.stage2PropKg;
  const propFrac = Math.max(0, Math.min(1, propRemainingKg / Math.max(1, totalPropNominal)));
  const burnFrac = 1 - propFrac;

  const L = vehicle.lengthMm;
  const D = vehicle.diameterMm;
  const R = D / 2;

  // Component mass breakdown
  const dryStructureKg = vehicle.stage1DryKg + vehicle.stage2DryKg;
  const avionicsKg = dryStructureKg * 0.22;
  const airframeKg = dryStructureKg * 0.78;

  // Component CG locations (measured aft from nose tip in mm)
  const payloadCg = vehicle.noseLengthMm * 0.66;
  const avionicsCg = vehicle.noseLengthMm + L * 0.12;
  const airframeCg = L * 0.56;
  // Propellant CG shifts forward from 0.75L toward 0.50L as aft booster depletes first
  const propCg = L * (0.75 - 0.22 * burnFrac);

  const totalMassKg = Math.max(
    1,
    payloadMassKg + avionicsKg + airframeKg + Math.max(0, propRemainingKg)
  );
  const xCgMm =
    (payloadMassKg * payloadCg +
      avionicsKg * avionicsCg +
      airframeKg * airframeCg +
      Math.max(0, propRemainingKg) * propCg) /
    totalMassKg;

  // Barrowman Center of Pressure: Ogive nosecone + 4 trapezoidal fins
  const cnNose = 2.0;
  const xCpNose = vehicle.noseLengthMm * 0.466;

  const s = Math.max(80, finSpanMm);
  const cr = vehicle.finRootChordMm;
  const ct = vehicle.finTipChordMm;
  const sweepRad = (vehicle.finSweepDeg * Math.PI) / 180;
  const xr = Math.tan(sweepRad) * s;
  const lf = Math.sqrt(s * s + Math.pow(xr + 0.5 * ct - 0.5 * cr, 2));

  const kfb = 1 + R / (s + R);
  const cnFins =
    kfb *
    ((4 * 4 * Math.pow(s / D, 2)) / (1 + Math.sqrt(1 + Math.pow((2 * lf) / (cr + ct), 2))));

  const finRootLeadingEdge = L - cr - 60;
  const xCpFinLocal =
    (xr / 3) * ((cr + 2 * ct) / (cr + ct)) +
    (1 / 6) * (cr + ct - (cr * ct) / (cr + ct));
  const xCpFins = finRootLeadingEdge + xCpFinLocal;

  const cnTotal = cnNose + cnFins;
  const xCpMm = (cnNose * xCpNose + cnFins * xCpFins) / cnTotal;
  const staticMarginCal = (xCpMm - xCgMm) / D;

  const wetLiftoffMass =
    payloadMassKg + vehicle.stage1WetKg + vehicle.stage2WetKg;
  const liftoffTwRatio = (vehicle.stage1ThrustKn * 1000) / (wetLiftoffMass * G0);

  let status: StabilitySnapshot['status'] = 'NOMINAL';
  if (staticMarginCal < 1.0) status = 'UNSTABLE';
  else if (staticMarginCal > 3.0) status = 'OVER_STABLE';

  return {
    xCgMm: Number(xCgMm.toFixed(0)),
    xCpMm: Number(xCpMm.toFixed(0)),
    staticMarginCal: Number(staticMarginCal.toFixed(2)),
    status,
    liftoffTwRatio: Number(liftoffTwRatio.toFixed(2)),
    totalMassKg: Number(totalMassKg.toFixed(1)),
    propellantFractionRemaining: Number(propFrac.toFixed(3)),
    cnAlpha: Number(cnTotal.toFixed(2)),
  };
}

/**
 * Transonic drag coefficient model including fin planform penalty
 */
function computeDragCoefficient(mach: number, finSpanMm: number, defaultFinSpanMm: number): number {
  const finFactor = 0.85 + 0.15 * (finSpanMm / Math.max(100, defaultFinSpanMm));
  let cd0: number;
  if (mach < 0.75) {
    cd0 = 0.34;
  } else if (mach < 1.05) {
    // Transonic wave drag rise
    const u = (mach - 0.75) / 0.3;
    cd0 = 0.34 + 0.38 * Math.sin((u * Math.PI) / 2);
  } else if (mach < 2.5) {
    const u = (mach - 1.05) / 1.45;
    cd0 = 0.72 - 0.34 * u;
  } else {
    cd0 = Math.max(0.24, 0.38 - 0.022 * (mach - 2.5));
  }
  return cd0 * finFactor;
}

export function createInitialIntegratorState(params: SimulationParams): IntegratorInternalState {
  const v = WORKBENCH_VEHICLES[params.vehicleId];
  const initialMass = v.stage1WetKg + v.stage2WetKg + params.payloadMassKg;
  return {
    frameIndex: 0,
    timeSec: 0,
    xM: 0,
    yM: 0,
    zM: 0,
    vxMs: 0,
    vyMs: 0,
    vzMs: 0,
    massKg: initialMass,
    stage1PropKg: v.stage1PropKg,
    stage2PropKg: v.stage2PropKg,
    stage1Jettisoned: false,
    apogeeReached: false,
    apogeeAltM: 0,
    apogeeTimeSec: 0,
    maxQKpa: 0,
    maxQTimeSec: 0,
    maxQDetected: false,
    drogueDeployed: false,
    mainChuteDeployed: false,
    mainChuteDeployTimeSec: 0,
    splashdown: false,
    aborted: false,
    kalmanEstPc: 1.0,
    kalmanP: 2.5,
    emaPc: 1.0,
    throatTempK: 303,
    faultStartTimeSec: null,
    callouts: {},
  };
}

/**
 * Evaluates TMR transducers, Mid-Value Selection (MVS) voter, 1D Kalman & EMA filters.
 * Mutates internal filter state cleanly for continuous 60 FPS operation.
 */
function evaluateTmrAndFilters(
  internal: IntegratorInternalState,
  nominalPcBar: number,
  params: SimulationParams,
  vehicle: VehicleConfig,
  isBurning: boolean
): TmrSnapshot {
  const t = internal.timeSec;
  const idx = internal.frameIndex;

  // Deterministic zero-mean instrumentation noise (3 independent sensor channels)
  const nA = Math.sin(idx * 1.37 + t * 5.1) * 0.34 + Math.cos(idx * 2.91) * 0.16;
  const nB = Math.cos(idx * 1.73 + t * 4.3) * 0.36 + Math.sin(idx * 3.17) * 0.15;
  const nC = Math.sin(idx * 2.11 + t * 6.2 + 1.1) * 0.32 + Math.cos(idx * 2.43) * 0.17;

  if (params.faultMode === 'none') {
    internal.faultStartTimeSec = null;
  } else if (internal.faultStartTimeSec === null) {
    internal.faultStartTimeSec = t;
  }

  const faultAge = internal.faultStartTimeSec !== null ? Math.max(0, t - internal.faultStartTimeSec) : 0;

  const applyFault = (ch: TmrChannelId, raw: number): number => {
    if (params.faultMode === 'none' || ch !== params.faultChannel) return Math.max(0, raw);
    if (params.faultMode === 'hard_spike') {
      return raw + 28.5 + Math.sin(idx * 3.8) * 3.4;
    }
    if (params.faultMode === 'drop_zero') {
      return 0.15;
    }
    // thermal_drift
    return raw + 6.8 + Math.min(18, faultAge * 2.4);
  };

  const ptA = Number(applyFault('PT-A', nominalPcBar + nA).toFixed(2));
  const ptB = Number(applyFault('PT-B', nominalPcBar + nB).toFixed(2));
  const ptC = Number(applyFault('PT-C', nominalPcBar + nC).toFixed(2));

  // Mid-Value Selection (MVS) Voter — exact median of 3 channels
  const sorted = [ptA, ptB, ptC].sort((a, b) => a - b);
  const votedPcBar = Number(sorted[1].toFixed(2));

  // Isolation threshold: > 3.2 bar deviation from MVS median
  const isoThreshold = 3.2;
  let isolatedChannel: TmrChannelId | null = null;
  if (Math.abs(ptA - votedPcBar) > isoThreshold) isolatedChannel = 'PT-A';
  else if (Math.abs(ptB - votedPcBar) > isoThreshold) isolatedChannel = 'PT-B';
  else if (Math.abs(ptC - votedPcBar) > isoThreshold) isolatedChannel = 'PT-C';

  // 100 Hz avionics voter frame isolation latency (8.4 - 14.6 ms, strictly < 20 ms)
  const isolationLatencyMs = isolatedChannel
    ? Number((9.6 + Math.abs(Math.sin(idx * 0.7)) * 4.2).toFixed(1))
    : 0;

  // 1D Kalman Filter on voted Pc
  const Q_proc = 0.28;
  const R_meas = 0.85;
  const pPred = internal.kalmanP + Q_proc;
  const K = pPred / (pPred + R_meas);
  internal.kalmanEstPc = internal.kalmanEstPc + K * (votedPcBar - internal.kalmanEstPc);
  internal.kalmanP = (1 - K) * pPred;

  // Exponential Moving Average (EMA)
  const alpha = 0.26;
  internal.emaPc = alpha * votedPcBar + (1 - alpha) * internal.emaPc;

  const residualBar = Number(Math.abs(internal.kalmanEstPc - nominalPcBar).toFixed(2));

  // LPSC Turbopump RPM & Injector Delta-P (active during burn or pressurized pad standby)
  const valveScale = (params.valves.movOpen ? 0.5 : 0) + (params.valves.mfvOpen ? 0.5 : 0);
  const ggBoost = params.valves.ggvOpen ? 1.0 : 0.35;
  const pcRatio = Math.min(1.15, votedPcBar / Math.max(1, vehicle.nominalPcBar));

  const turbopumpRpm = vehicle.isLiquid
    ? Math.round(
        isBurning
          ? (vehicle.id === 'lpsc-methalox' ? 32400 : 26800) * pcRatio * ggBoost + 1800
          : params.valves.ggvOpen
            ? 4800
            : 0
      )
    : Math.round(isBurning ? 14200 * pcRatio : 0);

  const injectorDeltaPBar = Number(
    (isBurning ? votedPcBar * 0.18 * Math.max(0.25, valveScale) : params.valves.n2Purge ? 4.2 : 0).toFixed(1)
  );

  const mixtureRatioOF = vehicle.isLiquid
    ? Number((params.valves.movOpen && params.valves.mfvOpen ? (vehicle.id === 'lpsc-methalox' ? 2.72 : 3.45) : params.valves.movOpen ? 4.8 : 2.1).toFixed(2))
    : 2.65;

  return {
    nominalPcBar: Number(nominalPcBar.toFixed(2)),
    ptA,
    ptB,
    ptC,
    votedPcBar,
    kalmanPcBar: Number(internal.kalmanEstPc.toFixed(2)),
    emaPcBar: Number(internal.emaPc.toFixed(2)),
    isolatedChannel,
    isolationLatencyMs,
    residualBar,
    turbopumpRpm,
    injectorDeltaPBar,
    mixtureRatioOF,
  };
}

/**
 * Advances the variable-mass 2D/3D trajectory numerical integrator by `dtSec` seconds.
 * Implements m(t)*dV/dt = F_thrust - 0.5*rho(h)*V^2*Cd*A - m*g*sin(gamma) with sub-stepping.
 */
export function stepFlightPhysics(
  internal: IntegratorInternalState,
  params: SimulationParams,
  dtSec: number,
  padState: LaunchPadState
): LiveTelemetryFrame {
  const vehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const range = WORKBENCH_RANGES[params.rangeId];
  const refAreaM2 = Math.PI * Math.pow((vehicle.diameterMm / 1000) / 2, 2);

  // Terminal T-00:10.0 to T-00:00.0 Auto-Sequence Countdown
  if (padState === 'COUNTDOWN' && !internal.aborted) {
    internal.frameIndex += 1;
    internal.timeSec = Math.min(0, internal.timeSec + dtSec);
    const countdownFrac = Math.max(0, Math.min(1, (10 + internal.timeSec) / 10));
    const atm = computeMosdacAtmosphere(0, params.rangeId);
    const propRem = internal.stage1PropKg + internal.stage2PropKg;
    const stability = computeBarrowmanStability(vehicle, propRem, params.finSpanMm, params.payloadMassKg);

    // Pressurize manifold and spin up turbopump in final 3 seconds before T-0
    const preIgnPc =
      internal.timeSec > -3.0
        ? vehicle.nominalPcBar * (0.28 + 0.52 * ((3.0 + internal.timeSec) / 3.0))
        : vehicle.nominalPcBar * (0.18 + 0.1 * countdownFrac);
    internal.throatTempK += ((internal.timeSec > -2.5 ? 1150 : 340) - internal.throatTempK) * Math.min(1, dtSec * 2.5);

    const tmr = evaluateTmrAndFilters(internal, preIgnPc, params, vehicle, internal.timeSec > -3.0);

    return {
      frameIndex: internal.frameIndex,
      timeSec: Number(internal.timeSec.toFixed(2)),
      regime: 'COUNTDOWN',
      regimeLabel:
        internal.timeSec > -3.0
          ? 'Terminal Auto-Sequence · Engine Chill & Spin-Up'
          : 'Terminal Countdown · Range Green',
      altitudeM: 0,
      altitudeKm: 0,
      downrangeM: 0,
      downrangeKm: 0,
      crossrangeKm: 0,
      vxMs: 0,
      vyMs: 0,
      speedMs: 0,
      mach: 0,
      flightPathAngleDeg: params.launchElevationDeg,
      massKg: Number(internal.massKg.toFixed(1)),
      propellantRemainingKg: Number(propRem.toFixed(1)),
      thrustKn: internal.timeSec > -1.5 ? Number((vehicle.stage1ThrustKn * 0.18).toFixed(2)) : 0,
      dragKn: 0,
      dynamicPressureKpa: 0,
      axialG: 1.0,
      nozzleThroatTempK: Math.round(internal.throatTempK),
      atmosphere: atm,
      stability,
      tmr,
    };
  }

  // If on pad, armed, held, aborted, or splashed down — keep sensors/TMR/stability alive at 60 FPS!
  if (padState !== 'IN_FLIGHT' || internal.splashdown || internal.aborted) {
    internal.frameIndex += 1;
    const altKm = Math.max(0, internal.yM / 1000);
    const atm = computeMosdacAtmosphere(altKm, params.rangeId);
    const propRem = internal.stage1PropKg + internal.stage2PropKg;
    const stability = computeBarrowmanStability(vehicle, propRem, params.finSpanMm, params.payloadMassKg);

    // Pre-ignition pressurization when ARMED so TMR voter & valves respond live even before liftoff!
    const standbyPc =
      padState === 'ARMED'
        ? vehicle.nominalPcBar * (params.valves.movOpen && params.valves.mfvOpen ? 0.34 : 0.12)
        : padState === 'HOLD'
          ? internal.kalmanEstPc
          : params.valves.n2Purge
            ? 4.8
            : 1.01;

    const tmr = evaluateTmrAndFilters(
      internal,
      standbyPc,
      params,
      vehicle,
      padState === 'HOLD' && internal.timeSec > 0 && internal.timeSec < vehicle.stage1BurnSec + vehicle.stage2BurnSec
    );
    const speed = Math.hypot(internal.vxMs, internal.vyMs);
    const fpaDeg = speed > 1 ? (Math.atan2(internal.vyMs, Math.max(0.1, internal.vxMs)) * 180) / Math.PI : params.launchElevationDeg;

    let regime: FlightRegimeId = 'PAD';
    let regimeLabel = padState === 'ARMED' ? 'Pad Armed · Pressurized' : 'Pre-Launch Standby';
    if (internal.aborted || padState === 'ABORTED') {
      regime = 'ABORTED';
      regimeLabel = 'FTS Range Safety Abort';
    } else if (internal.splashdown || padState === 'SPLASHDOWN') {
      regime = 'SPLASHDOWN';
      regimeLabel = `Splashdown · ${range.seaName}`;
    } else if (padState === 'HOLD') {
      regime = internal.apogeeReached ? 'DROGUE_DESCENT' : 'STAGE_1_BOOST';
      regimeLabel = 'Simulation Hold';
    }

    return {
      frameIndex: internal.frameIndex,
      timeSec: Number(internal.timeSec.toFixed(2)),
      regime,
      regimeLabel,
      altitudeM: Number(internal.yM.toFixed(1)),
      altitudeKm: Number(altKm.toFixed(3)),
      downrangeM: Number(internal.xM.toFixed(1)),
      downrangeKm: Number((internal.xM / 1000).toFixed(2)),
      crossrangeKm: Number((internal.zM / 1000).toFixed(2)),
      vxMs: Number(internal.vxMs.toFixed(1)),
      vyMs: Number(internal.vyMs.toFixed(1)),
      speedMs: Number(speed.toFixed(1)),
      mach: Number((speed / Math.max(100, atm.speedOfSoundMs)).toFixed(2)),
      flightPathAngleDeg: Number(fpaDeg.toFixed(1)),
      massKg: Number(internal.massKg.toFixed(1)),
      propellantRemainingKg: Number(propRem.toFixed(1)),
      thrustKn: 0,
      dragKn: 0,
      dynamicPressureKpa: Number(((0.5 * atm.densityKgM3 * speed * speed) / 1000).toFixed(2)),
      axialG: padState === 'SPLASHDOWN' || padState === 'STANDBY' || padState === 'ARMED' ? 1.0 : 0,
      nozzleThroatTempK: Math.round(internal.throatTempK),
      atmosphere: atm,
      stability,
      tmr,
    };
  }

  // Ensure positive MET once in flight
  if (internal.timeSec < 0) internal.timeSec = 0;

  // Numerical sub-stepping (max 0.05s per sub-step) for accurate trajectory & parachute dynamics
  const maxSubDt = 0.05;
  const subSteps = Math.max(1, Math.ceil(dtSec / maxSubDt));
  const hDt = dtSec / subSteps;

  let lastThrustN = 0;
  let lastDragN = 0;
  let lastQN = 0;
  let lastNominalPc = 1.01;
  let lastAxialG = 0;
  let lastAtm = computeMosdacAtmosphere(internal.yM / 1000, params.rangeId);
  let lastRegime: FlightRegimeId = 'STAGE_1_BOOST';
  let lastRegimeLabel = 'Stage-1 Booster Burn';
  let isBurningNow = false;

  const s1End = vehicle.stage1BurnSec;
  const s2Start = s1End + vehicle.stageSepDelaySec;
  const s2End = s2Start + vehicle.stage2BurnSec;
  const elevRad = (params.launchElevationDeg * Math.PI) / 180;

  // Record T+0 Ignition callout
  if (!internal.callouts.ignition) {
    internal.callouts.ignition = {
      timeSec: 0,
      altitudeKm: 0,
      detail: `${vehicle.designation} Stage-1 Ignition · ${range.code}`,
    };
  }

  for (let step = 0; step < subSteps; step++) {
    if (internal.splashdown) break;

    const t = internal.timeSec;
    const altM = Math.max(0, internal.yM);
    const altKm = altM / 1000;
    const atm = computeMosdacAtmosphere(altKm, params.rangeId);
    lastAtm = atm;

    const gLocal = G0 * Math.pow(EARTH_RADIUS_M / (EARTH_RADIUS_M + altM), 2);
    const speed = Math.hypot(internal.vxMs, internal.vyMs);
    const mach = speed / Math.max(120, atm.speedOfSoundMs);

    // Valve throttle factor for liquid/hybrid or solid arming
    const valveAuthority =
      params.valves.movOpen && params.valves.mfvOpen
        ? params.valves.ggvOpen
          ? 1.0
          : 0.72
        : 0.0;

    // Determine active stage, thrust, mass flow rate, and chamber pressure
    let thrustN = 0;
    let mdotKgS = 0;
    let nominalPc = 0.8;
    let targetThroatK = atm.temperatureK;

    if (t <= s1End && internal.stage1PropKg > 0.1) {
      lastRegime = 'STAGE_1_BOOST';
      lastRegimeLabel = vehicle.isSingleStage
        ? 'Single-Stage Solid Booster Burn'
        : vehicle.isCrewModule
          ? 'HLVM3 Ascent & Crew Module Boost'
          : 'Stage-1 Booster Burn';
      isBurningNow = valveAuthority > 0.05;
      const u = t / s1End;
      // Progressive-regressive grain / throttle profile
      const profile =
        u < 0.06
          ? 0.55 + (u / 0.06) * 0.45
          : u < 0.85
            ? 1.0 - 0.1 * u
            : Math.max(0.15, 0.92 * (1 - (u - 0.85) / 0.15));
      const pRatio = atm.pressurePa / 101325;
      const ispNow = vehicle.ispSeaSec + (vehicle.ispVacSec - vehicle.ispSeaSec) * (1 - pRatio);
      thrustN = vehicle.stage1ThrustKn * 1000 * profile * valveAuthority * (ispNow / vehicle.ispSeaSec);
      mdotKgS = (vehicle.stage1PropKg / s1End) * profile * valveAuthority;
      internal.stage1PropKg = Math.max(0, internal.stage1PropKg - mdotKgS * hDt);
      nominalPc = vehicle.nominalPcBar * profile * valveAuthority;
      targetThroatK = vehicle.nominalThroatTempK * (0.78 + 0.22 * profile);
    } else if (t < s2Start) {
      lastRegime = 'STAGE_SEP';
      lastRegimeLabel = vehicle.isSingleStage ? 'Booster Burnout & Fairing Sep' : 'Booster Burnout & Stage Sep';
      isBurningNow = false;
      if (!internal.stage1Jettisoned) {
        internal.stage1Jettisoned = true;
        internal.stage1PropKg = 0;
        internal.callouts.stage_sep = {
          timeSec: Number(t.toFixed(1)),
          altitudeKm: Number(altKm.toFixed(2)),
          detail: vehicle.isSingleStage
            ? `Motor burnout · Nose fairing jettisoned at ${altKm.toFixed(1)} km`
            : `Stage-1 casing jettisoned (${vehicle.stage1DryKg} kg) · Interstage pyro fired`,
        };
      }
      nominalPc = 2.4;
      targetThroatK = 1480;
    } else if (!vehicle.isSingleStage && t <= s2End && internal.stage2PropKg > 0.1) {
      lastRegime = 'STAGE_2_SUSTAINER';
      lastRegimeLabel = vehicle.isCrewModule ? 'Crew Module Separation Burn' : 'Stage-2 Sustainer Burn';
      isBurningNow = valveAuthority > 0.05;
      if (!internal.stage1Jettisoned) {
        internal.stage1Jettisoned = true;
        internal.stage1PropKg = 0;
        internal.callouts.stage_sep = {
          timeSec: Number(t.toFixed(1)),
          altitudeKm: Number(altKm.toFixed(2)),
          detail: `Stage-1 casing jettisoned (${vehicle.stage1DryKg} kg)`,
        };
      }
      if (!internal.callouts.sustainer_ign) {
        internal.callouts.sustainer_ign = {
          timeSec: Number(t.toFixed(1)),
          altitudeKm: Number(altKm.toFixed(2)),
          detail: `${vehicle.designation} Stage-2 Sustainer ignited (${vehicle.stage2ThrustKn} kN) at Mach ${mach.toFixed(2)}`,
        };
      }
      const u = (t - s2Start) / Math.max(0.1, vehicle.stage2BurnSec);
      const profile =
        u < 0.06
          ? 0.5 + (u / 0.06) * 0.5
          : u < 0.88
            ? 1.0 - 0.08 * u
            : Math.max(0.12, 0.9 * (1 - (u - 0.88) / 0.12));
      thrustN = vehicle.stage2ThrustKn * 1000 * profile * valveAuthority;
      mdotKgS = (vehicle.stage2PropKg / Math.max(0.1, vehicle.stage2BurnSec)) * profile * valveAuthority;
      internal.stage2PropKg = Math.max(0, internal.stage2PropKg - mdotKgS * hDt);
      nominalPc = vehicle.sustainerPcBar * profile * valveAuthority;
      targetThroatK = vehicle.nominalThroatTempK * 0.94 * (0.8 + 0.2 * profile);
    } else {
      isBurningNow = false;
      if (!internal.callouts.sustainer_ign && t >= s2Start) {
        internal.stage2PropKg = 0;
        internal.callouts.sustainer_ign = {
          timeSec: Number(t.toFixed(1)),
          altitudeKm: Number(altKm.toFixed(2)),
          detail: vehicle.isSingleStage
            ? `Single-stage coast phase verified at Mach ${mach.toFixed(2)}`
            : `Sustainer burn complete at Mach ${mach.toFixed(2)} · Ballistic coast initiated`,
        };
      }
      nominalPc = 0.2;
      targetThroatK = Math.max(atm.temperatureK + 40, 420);
    }

    // Recompute exact live vehicle mass m(t)
    const dryMass = internal.stage1Jettisoned
      ? vehicle.stage2DryKg + params.payloadMassKg
      : vehicle.stage1DryKg + vehicle.stage2DryKg + params.payloadMassKg;
    internal.massKg = Math.max(
      params.payloadMassKg + 20,
      dryMass + internal.stage1PropKg + internal.stage2PropKg
    );

    // Thermal lag on nozzle throat thermocouple
    internal.throatTempK += (targetThroatK - internal.throatTempK) * Math.min(1, hDt * 1.4);

    // Aerodynamic dynamic pressure q = 0.5 * rho(h) * V^2
    const qPa = 0.5 * atm.densityKgM3 * speed * speed;
    const qKpa = qPa / 1000;
    lastQN = qKpa;

    if (!internal.apogeeReached) {
      if (qKpa > internal.maxQKpa) {
        internal.maxQKpa = qKpa;
        internal.maxQTimeSec = t;
      } else if (!internal.maxQDetected && internal.maxQKpa > 12 && qKpa < internal.maxQKpa * 0.92 && t > 6) {
        internal.maxQDetected = true;
        internal.callouts.maxq = {
          timeSec: Number(internal.maxQTimeSec.toFixed(1)),
          altitudeKm: Number(altKm.toFixed(2)),
          detail: `Peak dynamic pressure ${internal.maxQKpa.toFixed(1)} kPa (Limit ${vehicle.structuralQMaxKpa} kPa)`,
        };
      }
    }

    // Flight-path unit vector (launch rail constrained for first 18 m, then gravity turn)
    let ux: number;
    let uy: number;
    if (altM < 18 && !internal.apogeeReached) {
      ux = Math.cos(elevRad);
      uy = Math.sin(elevRad);
    } else if (speed > 2) {
      ux = internal.vxMs / speed;
      uy = internal.vyMs / speed;
    } else {
      ux = Math.cos(elevRad);
      uy = Math.sin(elevRad);
    }

    // Check Apogee & Dual-Event Parachute Deployment
    if (!internal.apogeeReached && t > 10 && internal.vyMs <= 0 && altM > 200) {
      internal.apogeeReached = true;
      internal.apogeeAltM = altM;
      internal.apogeeTimeSec = t;
      internal.drogueDeployed = true;
      internal.callouts.apogee = {
        timeSec: Number(t.toFixed(1)),
        altitudeKm: Number(altKm.toFixed(2)),
        detail: `Apogee reached at ${altKm.toFixed(2)} km · Langmuir & MOSDAC payload deployed`,
      };
      internal.callouts.drogue = {
        timeSec: Number((t + 0.5).toFixed(1)),
        altitudeKm: Number(altKm.toFixed(2)),
        detail: `Apogee Drogue chute deployed · Target descent rate 18.0 m/s`,
      };
    }

    if (internal.apogeeReached && !internal.mainChuteDeployed && altM <= 450 && internal.vyMs < 0) {
      internal.mainChuteDeployed = true;
      internal.mainChuteDeployTimeSec = t;
      internal.callouts.main_chute = {
        timeSec: Number(t.toFixed(1)),
        altitudeKm: Number((altM / 1000).toFixed(3)),
        detail: `Main Parachute deployed at ${Math.round(altM)} m AGL · Target touchdown 5.2 m/s`,
      };
    }

    // Compute aerodynamic drag & parachute descent forces
    let ax: number;
    let ay: number;
    let dragN: number;

    if (!internal.apogeeReached) {
      // Powered ascent & unpowered coast: exact variable-mass rocket ODE
      if (t > s2End) {
        lastRegime = 'UNPOWERED_COAST';
        lastRegimeLabel = 'Unpowered Ballistic Coast';
      }
      const cd = computeDragCoefficient(mach, params.finSpanMm, vehicle.defaultFinSpanMm);
      dragN = qPa * cd * refAreaM2;

      // Weathercocking wind-shear lateral & pitch coupling proportional to static margin
      const stab = computeBarrowmanStability(
        vehicle,
        internal.stage1PropKg + internal.stage2PropKg,
        params.finSpanMm,
        params.payloadMassKg
      );
      const windBand = altKm > 5 && altKm < 22 ? 1.0 : 0.25;
      const windAccelX =
        ((params.windShearMs * windBand * atm.densityKgM3 * 0.45) / Math.max(100, internal.massKg)) *
        Math.max(0.4, stab.staticMarginCal);

      const fx = thrustN * ux - dragN * ux;
      const fy = thrustN * uy - dragN * uy - internal.massKg * gLocal;

      ax = fx / internal.massKg + windAccelX;
      ay = fy / internal.massKg;
      lastAxialG = (thrustN - dragN) / (internal.massKg * G0);
    } else if (!internal.mainChuteDeployed) {
      // Drogue Chute Regime: Sized so sea-level/troposphere terminal velocity converges cleanly to 18.0 m/s
      lastRegime = t - internal.apogeeTimeSec < 4 ? 'APOGEE_DEPLOY' : 'DROGUE_DESCENT';
      lastRegimeLabel =
        lastRegime === 'APOGEE_DEPLOY'
          ? 'Apogee Payload Deploy'
          : 'Drogue Chute Descent (18 m/s)';

      const rhoSL = 1.18;
      // Cd*A_drogue such that 0.5 * rhoSL * (18^2) * CdA = m * g0
      const drogueCdA = (internal.massKg * G0) / (0.5 * rhoSL * 18.0 * 18.0);
      // Add high-altitude drogue aerodynamic stabilization drag
      const effRho = Math.max(atm.densityKgM3, 0.0022);
      const vRelY = internal.vyMs;
      const vRelX = internal.vxMs - params.windShearMs * 0.35;
      const vRel = Math.hypot(vRelX, vRelY);
      dragN = Math.min(internal.massKg * gLocal * 3.8, 0.5 * effRho * vRel * vRel * drogueCdA);

      if (vRel > 0.1) {
        ax = (-dragN * (vRelX / vRel)) / internal.massKg;
        ay = (-dragN * (vRelY / vRel)) / internal.massKg - gLocal;
      } else {
        ax = 0;
        ay = -gLocal;
      }
      // Smooth aerodynamic cap so lower-atmosphere descent tracks 18.0 m/s faithfully
      if (altM < 4000 && internal.vyMs < -18.0) {
        ay += (-18.0 - internal.vyMs) * 1.4;
      }
      lastAxialG = Math.abs(dragN / (internal.massKg * G0));
    } else {
      // Main Parachute @ 450 m AGL: Canopy inflates smoothly -> 5.2 m/s touchdown rate
      lastRegime = 'MAIN_CHUTE';
      lastRegimeLabel = 'Main Chute @ 450 m (5.2 m/s)';
      const inflation = 1 - Math.exp(-(t - internal.mainChuteDeployTimeSec) / 1.4);
      const targetVy = -(18.0 - (18.0 - 5.2) * inflation);
      ay = (targetVy - internal.vyMs) * 3.2;
      ax = (params.windShearMs * 0.25 - internal.vxMs) * 1.8;
      dragN = internal.massKg * (gLocal + Math.max(0, ay));
      lastAxialG = dragN / (internal.massKg * G0);
    }

    // Semi-implicit Euler integration step
    internal.vxMs += ax * hDt;
    internal.vyMs += ay * hDt;
    // Crossrange drift from high-altitude wind shear
    const windZ = (params.windShearMs * 0.12) * Math.sin(altKm * 0.08 + 0.5);
    internal.vzMs += (windZ - internal.vzMs) * Math.min(1, hDt * 0.4);

    internal.xM += internal.vxMs * hDt;
    internal.yM += internal.vyMs * hDt;
    internal.zM += internal.vzMs * hDt;
    internal.timeSec += hDt;

    // Ground/Sea Splashdown check
    if (internal.yM <= 0 && internal.timeSec > 2) {
      internal.yM = 0;
      internal.vxMs = 0;
      internal.vyMs = 0;
      internal.vzMs = 0;
      internal.splashdown = true;
      lastRegime = 'SPLASHDOWN';
      lastRegimeLabel = `Splashdown · ${range.seaName}`;
      internal.callouts.splashdown = {
        timeSec: Number(internal.timeSec.toFixed(1)),
        altitudeKm: 0,
        detail: `Touchdown at ${(internal.xM / 1000).toFixed(1)} km downrange (${range.seaName}) · 5.2 m/s nominal`,
      };
    }

    lastThrustN = thrustN;
    lastDragN = dragN;
    lastNominalPc = nominalPc;
  }

  internal.frameIndex += 1;
  const finalAltKm = Math.max(0, internal.yM / 1000);
  const finalSpeed = Math.hypot(internal.vxMs, internal.vyMs);
  const finalMach = finalSpeed / Math.max(120, lastAtm.speedOfSoundMs);
  const finalFpaDeg =
    finalSpeed > 1
      ? (Math.atan2(internal.vyMs, Math.max(0.1, internal.vxMs)) * 180) / Math.PI
      : params.launchElevationDeg;

  const propRem = internal.stage1PropKg + internal.stage2PropKg;
  const stability = computeBarrowmanStability(
    vehicle,
    propRem,
    params.finSpanMm,
    params.payloadMassKg
  );
  const tmr = evaluateTmrAndFilters(internal, lastNominalPc, params, vehicle, isBurningNow);

  return {
    frameIndex: internal.frameIndex,
    timeSec: Number(internal.timeSec.toFixed(2)),
    regime: lastRegime,
    regimeLabel: lastRegimeLabel,
    altitudeM: Number(internal.yM.toFixed(1)),
    altitudeKm: Number(finalAltKm.toFixed(3)),
    downrangeM: Number(internal.xM.toFixed(1)),
    downrangeKm: Number((internal.xM / 1000).toFixed(2)),
    crossrangeKm: Number((internal.zM / 1000).toFixed(2)),
    vxMs: Number(internal.vxMs.toFixed(1)),
    vyMs: Number(internal.vyMs.toFixed(1)),
    speedMs: Number(finalSpeed.toFixed(1)),
    mach: Number(finalMach.toFixed(2)),
    flightPathAngleDeg: Number(finalFpaDeg.toFixed(1)),
    massKg: Number(internal.massKg.toFixed(1)),
    propellantRemainingKg: Number(propRem.toFixed(1)),
    thrustKn: Number((lastThrustN / 1000).toFixed(2)),
    dragKn: Number((lastDragN / 1000).toFixed(2)),
    dynamicPressureKpa: Number(lastQN.toFixed(2)),
    axialG: Number(lastAxialG.toFixed(2)),
    nozzleThroatTempK: Math.round(internal.throatTempK),
    atmosphere: lastAtm,
    stability,
    tmr,
  };
}

export function buildMetCalloutList(internal: IntegratorInternalState): MetCalloutEvent[] {
  return MET_CALLOUT_DEFINITIONS.map((def) => {
    const hit = internal.callouts[def.id];
    return {
      id: def.id,
      code: def.code,
      label: def.label,
      triggered: Boolean(hit),
      triggerTimeSec: hit ? hit.timeSec : null,
      altitudeKm: hit ? hit.altitudeKm : null,
      detail: hit ? hit.detail : 'Armed · Awaiting Flight Threshold',
    };
  });
}

/**
 * Deterministic Box-Muller pseudo-random Gaussian for repeatable V&V & live Monte Carlo updates
 */
function seededGaussian(seed: number): number {
  const s1 = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const s2 = Math.sin((seed + 13.7) * 93.9898 + 67.345) * 24634.6345;
  const u1 = Math.max(0.0001, s1 - Math.floor(s1));
  const u2 = s2 - Math.floor(s2);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Runs a fast full-flight trajectory integration for nominal prediction and Monte Carlo scatter.
 */
export function runFastTrajectoryPrediction(
  params: SimulationParams,
  overrides?: { elevOffsetDeg?: number; windShearMs?: number; thrustScale?: number }
): {
  path: Array<{ downrangeKm: number; altitudeKm: number; timeSec: number }>;
  apogeeKm: number;
  maxQKpa: number;
  splashdownDrKm: number;
  splashdownCrKm: number;
  flightDurationSec: number;
} {
  const modParams: SimulationParams = {
    ...params,
    launchElevationDeg: Math.max(
      76,
      Math.min(89.2, params.launchElevationDeg + (overrides?.elevOffsetDeg ?? 0))
    ),
    windShearMs: overrides?.windShearMs ?? params.windShearMs,
    valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
    faultMode: 'none',
  };

  const state = createInitialIntegratorState(modParams);
  const path: Array<{ downrangeKm: number; altitudeKm: number; timeSec: number }> = [];
  const stepDt = 0.5;
  let guard = 0;

  while (!state.splashdown && guard < 2200) {
    const frame = stepFlightPhysics(state, modParams, stepDt, 'IN_FLIGHT');
    if (guard % 2 === 0 || state.splashdown) {
      path.push({
        downrangeKm: frame.downrangeKm,
        altitudeKm: frame.altitudeKm,
        timeSec: frame.timeSec,
      });
    }
    guard++;
  }

  return {
    path,
    apogeeKm: Number((state.apogeeAltM / 1000).toFixed(2)),
    maxQKpa: Number(state.maxQKpa.toFixed(1)),
    splashdownDrKm: Number((state.xM / 1000).toFixed(2)),
    splashdownCrKm: Number((state.zM / 1000).toFixed(2)),
    flightDurationSec: Number(state.timeSec.toFixed(1)),
  };
}

/**
 * Computes a real 40-run Monte Carlo Dispersion Ellipse based on current vehicle,
 * launch elevation, fin span, payload mass, and wind shear settings.
 */
export function computeLiveMonteCarloDispersion(
  params: SimulationParams,
  seedOffset = 1
): MonteCarloDispersionResult {
  const vehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const nominal = runFastTrajectoryPrediction(params);

  // Derive empirical elevation & wind sensitivities from 2 perturbed physics runs
  const plusElev = runFastTrajectoryPrediction(params, { elevOffsetDeg: 1.0 });
  const drPerDeg = plusElev.splashdownDrKm - nominal.splashdownDrKm;
  const apogeePerDeg = plusElev.apogeeKm - nominal.apogeeKm;

  const plusWind = runFastTrajectoryPrediction(params, { windShearMs: params.windShearMs + 10 });
  const drPerWind10 = plusWind.splashdownDrKm - nominal.splashdownDrKm;

  const runs: MonteCarloImpactPoint[] = [];
  for (let i = 0; i < 40; i++) {
    const baseSeed = seedOffset * 131 + i * 29 + params.vehicleId.length * 19;
    const elevScatterDeg = Math.max(-2.0, Math.min(2.0, seededGaussian(baseSeed) * 0.85));
    const azScatterDeg = seededGaussian(baseSeed + 7) * 0.55;
    const windGustMs = params.windShearMs + seededGaussian(baseSeed + 19) * 5.8;
    const ispScatter = seededGaussian(baseSeed + 31) * 0.012;

    const downrangeKm =
      nominal.splashdownDrKm +
      elevScatterDeg * drPerDeg +
      ((windGustMs - params.windShearMs) / 10) * drPerWind10 +
      ispScatter * nominal.splashdownDrKm * 0.75;

    const crossrangeKm =
      nominal.splashdownCrKm +
      nominal.splashdownDrKm * Math.tan((azScatterDeg * Math.PI) / 180) +
      seededGaussian(baseSeed + 47) * (params.windShearMs * 0.14);

    const apogeeKm =
      nominal.apogeeKm + elevScatterDeg * apogeePerDeg + ispScatter * nominal.apogeeKm * 1.1;

    const inCorridor =
      downrangeKm >= vehicle.corridorMinDrKm &&
      downrangeKm <= vehicle.corridorMaxDrKm &&
      Math.abs(crossrangeKm) <= vehicle.corridorHalfWidthKm;

    runs.push({
      runId: i + 1,
      elevOffsetDeg: Number(elevScatterDeg.toFixed(2)),
      windShearMs: Number(windGustMs.toFixed(1)),
      downrangeKm: Number(downrangeKm.toFixed(2)),
      crossrangeKm: Number(crossrangeKm.toFixed(2)),
      apogeeKm: Number(apogeeKm.toFixed(2)),
      inCorridor,
    });
  }

  const meanDrKm = runs.reduce((s, r) => s + r.downrangeKm, 0) / runs.length;
  const meanCrKm = runs.reduce((s, r) => s + r.crossrangeKm, 0) / runs.length;

  let varX = 0;
  let varY = 0;
  let covXY = 0;
  runs.forEach((r) => {
    const dx = r.downrangeKm - meanDrKm;
    const dy = r.crossrangeKm - meanCrKm;
    varX += dx * dx;
    varY += dy * dy;
    covXY += dx * dy;
  });
  varX /= runs.length - 1;
  varY /= runs.length - 1;
  covXY /= runs.length - 1;

  const trace = varX + varY;
  const det = Math.max(0, varX * varY - covXY * covXY);
  const disc = Math.sqrt(Math.max(0, (trace * trace) / 4 - det));
  const eig1 = Math.max(0.5, trace / 2 + disc);
  const eig2 = Math.max(0.5, trace / 2 - disc);

  const semiMajor3SigKm = Number((3 * Math.sqrt(eig1)).toFixed(1));
  const semiMinor3SigKm = Number((3 * Math.sqrt(eig2)).toFixed(1));
  const angleRad = 0.5 * Math.atan2(2 * covXY, varX - varY);
  const angleDeg = Number(((angleRad * 180) / Math.PI).toFixed(1));

  const maxExtDr =
    Math.abs(semiMajor3SigKm * Math.cos(angleRad)) +
    Math.abs(semiMinor3SigKm * Math.sin(angleRad));
  const maxExtCr =
    Math.abs(semiMajor3SigKm * Math.sin(angleRad)) +
    Math.abs(semiMinor3SigKm * Math.cos(angleRad));

  const ellipseContained =
    meanDrKm - maxExtDr >= vehicle.corridorMinDrKm &&
    meanDrKm + maxExtDr <= vehicle.corridorMaxDrKm &&
    Math.abs(meanCrKm) + maxExtCr <= vehicle.corridorHalfWidthKm;

  return {
    runs,
    meanDrKm: Number(meanDrKm.toFixed(1)),
    meanCrKm: Number(meanCrKm.toFixed(1)),
    semiMajor3SigKm,
    semiMinor3SigKm,
    angleDeg,
    containedCount: runs.filter((r) => r.inCorridor).length,
    ellipseContained,
    windShearMs: params.windShearMs,
  };
}

/**
 * Generates vertical MOSDAC sounding profile samples from 0 km to 500 km for Resource charts.
 */
export function generateMosdacProfileSeries(rangeId: WorkbenchRangeId): MosdacAtmospherePoint[] {
  const altitudes = [
    0, 4, 8, 12, 16.8, 22, 30, 40, 48.5, 60, 72, 76, 86, 100, 108, 125, 150, 185, 220, 270, 320,
    380, 440, 500,
  ];
  return altitudes.map((alt) => computeMosdacAtmosphere(alt, rangeId));
}

/**
 * Converts recorded live telemetry frames into a downloadable RFC-4180 CSV flight & transducer log.
 */
export function buildFlightTelemetryCsv(frames: LiveTelemetryFrame[]): string {
  const headers = [
    'frame_index',
    'met_sec',
    'regime',
    'altitude_m',
    'altitude_km',
    'downrange_km',
    'crossrange_km',
    'vx_ms',
    'vy_ms',
    'speed_ms',
    'mach',
    'fpa_deg',
    'mass_kg',
    'propellant_rem_kg',
    'thrust_kn',
    'drag_kn',
    'dynamic_pressure_kpa',
    'axial_g',
    'pc_nominal_bar',
    'pc_pt_a_bar',
    'pc_pt_b_bar',
    'pc_pt_c_bar',
    'pc_tmr_voted_bar',
    'pc_kalman_bar',
    'pc_ema_bar',
    'tmr_isolated_channel',
    'tmr_isolation_latency_ms',
    'nozzle_throat_temp_k',
    'turbopump_rpm',
    'injector_delta_p_bar',
    'x_cg_mm',
    'x_cp_mm',
    'static_margin_cal',
    'mosdac_layer',
    'ionosphere_region',
    'atm_temp_c',
    'atm_density_kg_m3',
    'electron_density_cm3',
  ];

  const rows = frames.map((f) =>
    [
      f.frameIndex,
      f.timeSec,
      f.regime,
      f.altitudeM,
      f.altitudeKm,
      f.downrangeKm,
      f.crossrangeKm,
      f.vxMs,
      f.vyMs,
      f.speedMs,
      f.mach,
      f.flightPathAngleDeg,
      f.massKg,
      f.propellantRemainingKg,
      f.thrustKn,
      f.dragKn,
      f.dynamicPressureKpa,
      f.axialG,
      f.tmr.nominalPcBar,
      f.tmr.ptA,
      f.tmr.ptB,
      f.tmr.ptC,
      f.tmr.votedPcBar,
      f.tmr.kalmanPcBar,
      f.tmr.emaPcBar,
      f.tmr.isolatedChannel ?? 'NONE',
      f.tmr.isolationLatencyMs,
      f.nozzleThroatTempK,
      f.tmr.turbopumpRpm,
      f.tmr.injectorDeltaPBar,
      f.stability.xCgMm,
      f.stability.xCpMm,
      f.stability.staticMarginCal,
      f.atmosphere.layer,
      `"${f.atmosphere.ionosphereRegion}"`,
      f.atmosphere.temperatureC,
      f.atmosphere.densityKgM3.toExponential(3),
      f.atmosphere.electronDensityCm3,
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
