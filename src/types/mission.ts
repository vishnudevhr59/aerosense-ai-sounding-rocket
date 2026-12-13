export type ModuleId =
  | 'dashboard'
  | 'rocket3d'
  | 'sensors'
  | 'simulation'
  | 'analysis'
  | 'ai'
  | 'payload'
  | 'telemetry'
  | 'storage'
  | 'reports'
  | 'knowledge'
  | 'vvlab'
  | 'stability'
  | 'level4';

export type VehiclePresetId = 'rh-300-mk2' | 'rh-560-mk3' | 'lpsc-methalox-demo';

export type LaunchRangeId = 'terls-thumba' | 'sdsc-shar';

export type AnomalyMode =
  | 'none'
  | 'chamber_oscillation'
  | 'thermocouple_drift'
  | 'fin_roll_coupling';

export type FlightPhaseId =
  | 'pre-launch'
  | 'ascent'
  | 'data-collection'
  | 'apogee'
  | 'descent'
  | 'recovery'
  | 'completed';

export type AtmosphereLayerName =
  | 'Troposphere'
  | 'Stratosphere'
  | 'Mesosphere'
  | 'Thermosphere';

export type SimulationState = 'idle' | 'running' | 'paused' | 'completed' | 'aborted';

export type SensorId =
  | 'temperature'
  | 'pressure'
  | 'humidity'
  | 'airQuality'
  | 'uvIntensity'
  | 'altitude'
  | 'acceleration';

export interface VehiclePreset {
  id: VehiclePresetId;
  name: string;
  designation: string;
  agencyLineage: string;
  stages: number;
  apogeeTargetKm: number;
  missionDurationSec: number;
  boosterBurnSec: number;
  stageSepSec: number;
  sustainerIgnSec: number;
  sustainerBurnEndSec: number;
  noseConeEjectSec: number;
  apogeeTimeSec: number;
  splashdownSec: number;
  propellantMassFraction: number;
  specificImpulseSec: number;
  nominalPeakPcBar: number;
  sustainerPeakPcBar: number;
  nominalPeakThroatTempK: number;
  nominalQMaxKpa: number;
  nominalMaxMach: number;
  nominalMaxAxialG: number;
  payloadCapacityKg: number;
  diameterMm: number;
  lengthM: number;
  description: string;
}

export interface LaunchRangePreset {
  id: LaunchRangeId;
  code: string;
  name: string;
  location: string;
  coordinates: string;
  launchAzimuthDeg: number;
  recoveryZone: string;
  scientificFocus: string;
  surfaceTempC: number;
  surfaceHumidityPct: number;
}

export interface MetEventDefinition {
  id: string;
  code: string;
  label: string;
  timeSec: number;
  nominalAltitudeKm: number;
  subsystem: 'Propulsion' | 'Separation' | 'Payload' | 'Recovery';
  detail: string;
}

export interface SensorSpec {
  id: SensorId;
  name: string;
  shortName: string;
  model: string;
  unit: string;
  secondaryUnit?: string;
  measurementPrinciple: string;
  range: string;
  accuracy: string;
  massGrams: number;
  powerMw: number;
  bus: 'I2C' | 'SPI' | 'UART' | 'ADC';
  bayPosition: string;
  defaultIntervalSec: number;
  dataBytesPerSample: number;
  accentColor: string;
  description: string;
}

export interface SensorRuntimeConfig {
  id: SensorId;
  enabled: boolean;
  samplingIntervalSec: number;
}

export interface TelemetryPoint {
  timeSec: number;
  phase: FlightPhaseId;
  atmosphereLayer: AtmosphereLayerName;
  stageActive: 'Pad' | 'Stage 1 Booster' | 'Coast / Sep' | 'Stage 2 Sustainer' | 'Ballistic Coast' | 'Re-entry / Recovery';
  altitudeM: number;
  altitudeKm: number;
  nominalAltitudeKm: number;
  downrangeKm: number;
  verticalVelocityMs: number;
  machNumber: number;
  dynamicPressureKpa: number;
  // LPSC Propulsion Transducer Channels (Raw + Signal Conditioned Kalman & EMA)
  chamberPressureBar: number;
  chamberPressureKalmanBar: number;
  chamberPressureEmaBar: number;
  nominalChamberPressureBar: number;
  nozzleThroatTempK: number;
  nozzleThroatTempKalmanK: number;
  nozzleThroatTempEmaK: number;
  lateralG: number;
  rollRateDegS: number;
  rollRateKalmanDegS: number;
  // Upper-Atmosphere Profiling Channels (Troposphere -> Thermosphere)
  neutralDensityKgM3: number;
  neutralDensityLog10: number;
  electronDensityCm3: number;
  electronDensityLog10: number;
  // Core Environmental Payload Channels
  temperatureC: number | null;
  pressureHpa: number | null;
  humidityPct: number | null;
  airQualityAqi: number | null;
  pm25UgM3: number | null;
  uvIndex: number | null;
  uvWm2: number | null;
  accelerationG: number | null;
  rssiDbm: number;
  snrDb: number;
  packetId: number;
  anomalyFlag?: string;
}

export interface TelemetryLogEntry {
  id: string;
  packetId: number;
  timestamp: string;
  missionTimeSec: number;
  phase: FlightPhaseId;
  level: 'INFO' | 'TELEMETRY' | 'EVENT' | 'WARNING';
  message: string;
  payloadSummary: string;
  rssiDbm: number;
  snrDb: number;
}

export interface PhaseDefinition {
  id: FlightPhaseId;
  index: number;
  label: string;
  shortLabel: string;
  startSec: number;
  endSec: number;
  description: string;
  altitudeRange: string;
}

export interface AIAnomalyFinding {
  title: string;
  severity: 'Low' | 'Moderate' | 'High';
  altitudeContext: string;
  explanation: string;
  confidencePct: number;
}

export interface AIPatternFinding {
  pattern: string;
  layer: string;
  explanation: string;
  confidencePct: number;
}

export interface AIAnalysisResult {
  source: 'gemini' | 'statistical';
  generatedAt: string;
  modelLabel: string;
  flightReadinessVerdict?: 'GO — Nominal Envelope' | 'CAUTION — Minor Deviation' | 'NO-GO / Review Required';
  envelopeCompliance?: {
    apogeeDeviationPct: number;
    qMaxPeakKpa: number;
    qMaxStatus: 'Nominal' | 'Elevated' | 'Exceeded';
    pcPeakBar: number;
    pcStatus: 'Nominal' | 'Oscillation Detected' | 'Under-Pressure';
    throatThermalStatus: 'Nominal' | 'Drift Detected' | 'Thermal Margin Low';
  };
  executiveSummary: string;
  temperatureTrendAnalysis: string;
  atmosphericVariationDetection: string;
  anomalies: AIAnomalyFinding[];
  patterns: AIPatternFinding[];
  dataQualityAssessment: {
    overallRating: 'Excellent' | 'Good' | 'Fair' | 'Degraded';
    completenessPct: number;
    calibrationStability: string;
    summary: string;
  };
  scientificRecommendations: string[];
}

export interface MissionRecord {
  id: string;
  missionName: string;
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  dateIso: string;
  durationSec: number;
  maxAltitudeM: number;
  peakMach: number;
  peakQMaxKpa: number;
  peakPcBar: number;
  minTemperatureC: number;
  minPressureHpa: number;
  maxUvIndex: number;
  packetsReceived: number;
  activeSensorCount: number;
  totalSensorCount: number;
  dataCollectionStatus: 'Complete' | 'Partial' | 'Nominal';
  completionStatus: 'Mission Completed' | 'Recovered' | 'Partial Run';
  anomalyMode: AnomalyMode;
  anomalyInjected: boolean;
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  telemetry: TelemetryPoint[];
  aiSummary?: AIAnalysisResult | null;
}

export type RocketComponentId =
  | 'noseCone'
  | 'payloadCompartment'
  | 'sensorModule'
  | 'avionicsCompartment'
  | 'structuralBody'
  | 'recoverySystem';

export interface RocketComponentInfo {
  id: RocketComponentId;
  name: string;
  zoneLabel: string;
  material: string;
  massEstimateKg: number;
  dimensions: string;
  educationalRole: string;
  highlights: string[];
  cameraTargetY: number;
  cameraDistance: number;
}
