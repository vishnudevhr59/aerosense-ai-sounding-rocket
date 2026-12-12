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
  | 'knowledge';

export type FlightPhaseId =
  | 'pre-launch'
  | 'ascent'
  | 'data-collection'
  | 'apogee'
  | 'descent'
  | 'recovery'
  | 'completed';

export type SimulationState = 'idle' | 'running' | 'paused' | 'completed';

export type SensorId =
  | 'temperature'
  | 'pressure'
  | 'humidity'
  | 'airQuality'
  | 'uvIntensity'
  | 'altitude'
  | 'acceleration';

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
  altitudeM: number;
  altitudeKm: number;
  downrangeKm: number;
  verticalVelocityMs: number;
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
  dateIso: string;
  durationSec: number;
  maxAltitudeM: number;
  minTemperatureC: number;
  minPressureHpa: number;
  maxUvIndex: number;
  packetsReceived: number;
  activeSensorCount: number;
  totalSensorCount: number;
  dataCollectionStatus: 'Complete' | 'Partial' | 'Nominal';
  completionStatus: 'Mission Completed' | 'Recovered' | 'Partial Run';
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
