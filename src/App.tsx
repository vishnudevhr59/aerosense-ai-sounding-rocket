import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  Compass,
  Cpu,
  Database,
  FileText,
  FlaskConical,
  Gauge,
  Menu,
  Pause,
  Play,
  Radio,
  Rocket,
  Sparkles,
  Thermometer,
  X,
} from 'lucide-react';
import {
  createDefaultSensorConfigs,
  createInitialFilterState,
  createSeededMissions,
  formatMissionTime,
  generateCompleteMissionTelemetry,
  generateTelemetrySample,
  getLaunchRange,
  getMetEventsForVehicle,
  getVehiclePreset,
  SignalFilterState,
} from './data/atmosphereModel';
import {
  AIAnalysisResult,
  AnomalyMode,
  LaunchRangeId,
  MissionRecord,
  ModuleId,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryLogEntry,
  TelemetryPoint,
  VehiclePresetId,
} from './types/mission';
import { MissionDashboardModule } from './modules/MissionDashboardModule';
import { Rocket3DModule } from './modules/Rocket3DModule';
import { SensorPayloadModule } from './modules/SensorPayloadModule';
import { FlightSimulationModule } from './modules/FlightSimulationModule';
import { AtmosphericAnalysisModule } from './modules/AtmosphericAnalysisModule';
import { AIAnalysisModule } from './modules/AIAnalysisModule';
import { PayloadConfigModule } from './modules/PayloadConfigModule';
import { TelemetryStationModule } from './modules/TelemetryStationModule';
import { MissionStorageModule } from './modules/MissionStorageModule';
import { ReportGeneratorModule } from './modules/ReportGeneratorModule';
import { KnowledgeCenterModule } from './modules/KnowledgeCenterModule';
import { PropulsionVVLabModule } from './modules/PropulsionVVLabModule';
import { StabilityBallisticsModule } from './modules/StabilityBallisticsModule';
import { LaunchpadSplashScreen } from './components/LaunchpadSplashScreen';

const STORAGE_KEY = 'aerosense_rohini_lpsc_missions_v2';

interface NavItem {
  id: ModuleId;
  index: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', index: '01', label: 'Mission Control', icon: Gauge },
  { id: 'vvlab', index: '02', label: 'V&V Propulsion Lab', icon: FlaskConical },
  { id: 'stability', index: '03', label: 'Stability & Ballistics', icon: Compass },
  { id: 'rocket3d', index: '04', label: '3D Rohini Model', icon: Box },
  { id: 'sensors', index: '05', label: 'LPSC Transducers', icon: Thermometer },
  { id: 'simulation', index: '06', label: 'Flight Dynamics', icon: Rocket },
  { id: 'analysis', index: '07', label: 'Upper Atmosphere', icon: BarChart3 },
  { id: 'ai', index: '08', label: 'AI Flight Officer', icon: Sparkles },
  { id: 'payload', index: '09', label: 'Payload Config', icon: Cpu },
  { id: 'telemetry', index: '10', label: 'Range Telemetry', icon: Radio },
  { id: 'storage', index: '11', label: 'Mission Archive', icon: Database },
  { id: 'reports', index: '12', label: 'Post-Flight PDF', icon: FileText },
  { id: 'knowledge', index: '13', label: 'Knowledge Center', icon: BookOpen },
];

function loadInitialMissions(): MissionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MissionRecord[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].vehiclePresetId) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh Rohini seeded missions
  }
  return createSeededMissions();
}

function buildLogsFromTelemetry(
  points: TelemetryPoint[],
  vehicleId: VehiclePresetId
): TelemetryLogEntry[] {
  const entries: TelemetryLogEntry[] = [];
  const metEvents = getMetEventsForVehicle(vehicleId);
  const triggeredIds = new Set<string>();

  points.forEach((pt, idx) => {
    metEvents.forEach((evt) => {
      if (!triggeredIds.has(evt.id) && pt.timeSec >= evt.timeSec) {
        triggeredIds.add(evt.id);
        entries.push({
          id: `met-${evt.id}-${pt.packetId}`,
          packetId: pt.packetId,
          timestamp: new Date().toISOString(),
          missionTimeSec: pt.timeSec,
          phase: pt.phase,
          level: 'EVENT',
          message: `MET ${evt.label} confirmed (${evt.subsystem})`,
          payloadSummary: `Alt ${pt.altitudeKm.toFixed(1)} km · M ${pt.machNumber.toFixed(2)}`,
          rssiDbm: pt.rssiDbm,
          snrDb: pt.snrDb,
        });
      }
    });

    if (pt.anomalyFlag) {
      entries.push({
        id: `warn-${pt.packetId}-${idx}`,
        packetId: pt.packetId,
        timestamp: new Date().toISOString(),
        missionTimeSec: pt.timeSec,
        phase: pt.phase,
        level: 'WARNING',
        message: pt.anomalyFlag,
        payloadSummary: `Pc ${pt.chamberPressureBar} bar · Tt ${pt.nozzleThroatTempK} K · Lat ${pt.lateralG} G`,
        rssiDbm: pt.rssiDbm,
        snrDb: pt.snrDb,
      });
    } else if (idx % 4 === 0 || idx === points.length - 1) {
      entries.push({
        id: `tel-${pt.packetId}-${idx}`,
        packetId: pt.packetId,
        timestamp: new Date().toISOString(),
        missionTimeSec: pt.timeSec,
        phase: pt.phase,
        level: 'TELEMETRY',
        message: `LPSC frame decoded (${pt.stageActive} · ${pt.atmosphereLayer})`,
        payloadSummary: `Alt ${pt.altitudeKm.toFixed(1)} km · Pc ${pt.chamberPressureKalmanBar.toFixed(1)} bar · Q ${pt.dynamicPressureKpa.toFixed(1)} kPa`,
        rssiDbm: pt.rssiDbm,
        snrDb: pt.snrDb,
      });
    }
  });
  return entries.reverse();
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function telemetryToCsv(points: TelemetryPoint[]): string {
  const headers = [
    'packet_id',
    'met_s',
    'stage_active',
    'atmosphere_layer',
    'altitude_km',
    'nominal_altitude_km',
    'downrange_km',
    'mach_number',
    'dynamic_pressure_kpa',
    'pc_raw_bar',
    'pc_kalman_bar',
    'pc_ema_bar',
    'throat_temp_raw_k',
    'throat_temp_kalman_k',
    'axial_g',
    'lateral_g',
    'roll_rate_deg_s',
    'neutral_density_kg_m3',
    'electron_density_cm3',
    'temperature_c',
    'pressure_hpa',
    'humidity_pct',
    'uv_index',
    'rssi_dbm',
    'snr_db',
  ];
  const rows = points.map((p) =>
    [
      p.packetId,
      p.timeSec,
      p.stageActive,
      p.atmosphereLayer,
      p.altitudeKm,
      p.nominalAltitudeKm,
      p.downrangeKm,
      p.machNumber,
      p.dynamicPressureKpa,
      p.chamberPressureBar,
      p.chamberPressureKalmanBar,
      p.chamberPressureEmaBar,
      p.nozzleThroatTempK,
      p.nozzleThroatTempKalmanK,
      p.accelerationG ?? '',
      p.lateralG,
      p.rollRateDegS,
      p.neutralDensityKgM3.toExponential(3),
      p.electronDensityCm3,
      p.temperatureC ?? '',
      p.pressureHpa ?? '',
      p.humidityPct ?? '',
      p.uvIndex ?? '',
      p.rssiDbm,
      p.snrDb,
    ].join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [splashKey, setSplashKey] = useState<number>(1);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [missions, setMissions] = useState<MissionRecord[]>(() => loadInitialMissions());
  const initialMission = missions[0];

  const [vehiclePresetId, setVehiclePresetId] = useState<VehiclePresetId>(
    initialMission?.vehiclePresetId ?? 'rh-560-mk3'
  );
  const [launchRangeId, setLaunchRangeId] = useState<LaunchRangeId>(
    initialMission?.launchRangeId ?? 'sdsc-shar'
  );
  const [anomalyMode, setAnomalyMode] = useState<AnomalyMode>(
    initialMission?.anomalyMode ?? 'none'
  );

  const [activeMissionId, setActiveMissionId] = useState<string>(
    initialMission?.id ?? 'SHAR-RH560-01'
  );
  const [missionName, setMissionName] = useState<string>(
    initialMission?.missionName ?? 'RH-560 Mk-III Thermosphere Ionospheric Profile (SDSC SHAR)'
  );
  const [sensorConfigs, setSensorConfigs] = useState<Record<SensorId, SensorRuntimeConfig>>(
    () => initialMission?.sensorConfigs ?? createDefaultSensorConfigs()
  );
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>(
    () =>
      initialMission?.telemetry ??
      generateCompleteMissionTelemetry(
        createDefaultSensorConfigs(),
        'none',
        3,
        'rh-560-mk3',
        'sdsc-shar'
      )
  );
  const [logs, setLogs] = useState<TelemetryLogEntry[]>(() =>
    buildLogsFromTelemetry(
      initialMission?.telemetry ?? [],
      initialMission?.vehiclePresetId ?? 'rh-560-mk3'
    )
  );
  const [simState, setSimState] = useState<SimulationState>('completed');
  const [missionTimeSec, setMissionTimeSec] = useState<number>(
    initialMission?.durationSec ?? getVehiclePreset('rh-560-mk3').missionDurationSec
  );
  const [simSpeed, setSimSpeed] = useState<number>(5);
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(
    initialMission?.aiSummary ?? null
  );
  const [lastSavedMessage, setLastSavedMessage] = useState<string | null>(null);

  const packetCounterRef = useRef<number>(1001 + telemetry.length);
  const filterStateRef = useRef<SignalFilterState>(createInitialFilterState());
  const triggeredEventsRef = useRef<Set<string>>(new Set());

  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [missions]);

  const currentSample = useMemo<TelemetryPoint>(() => {
    if (telemetry.length > 0) {
      return telemetry[telemetry.length - 1];
    }
    return generateTelemetrySample(
      0,
      1001,
      sensorConfigs,
      anomalyMode,
      vehiclePresetId,
      launchRangeId
    );
  }, [telemetry, sensorConfigs, anomalyMode, vehiclePresetId, launchRangeId]);

  const regenerateProfile = useCallback(
    (
      nextVehicleId: VehiclePresetId,
      nextRangeId: LaunchRangeId,
      nextAnomaly: AnomalyMode
    ) => {
      const v = getVehiclePreset(nextVehicleId);
      const r = getLaunchRange(nextRangeId);
      const full = generateCompleteMissionTelemetry(
        sensorConfigs,
        nextAnomaly,
        v.missionDurationSec > 400 ? 3 : 2,
        nextVehicleId,
        nextRangeId
      );
      setVehiclePresetId(nextVehicleId);
      setLaunchRangeId(nextRangeId);
      setAnomalyMode(nextAnomaly);
      setTelemetry(full);
      setLogs(buildLogsFromTelemetry(full, nextVehicleId));
      setMissionTimeSec(v.missionDurationSec);
      setSimState('completed');
      setAiResult(null);
      setLastSavedMessage(null);
      setMissionName(
        nextAnomaly === 'none'
          ? `${v.designation} Nominal Aeronomy Profile (${r.code})`
          : `${v.designation} ${nextAnomaly.replace('_', ' ')} Test (${r.code})`
      );
      setActiveMissionId(
        `${r.code.replace(' ', '')}-${v.designation.replace(/\s+/g, '')}-${String(missions.length + 1).padStart(2, '0')}`
      );
    },
    [sensorConfigs, missions.length]
  );

  // Live simulation loop when running
  useEffect(() => {
    if (simState !== 'running') return;

    const tickMs = 220;
    const dur = vehicle.missionDurationSec;
    const metEvents = getMetEventsForVehicle(vehiclePresetId);

    const timer = window.setInterval(() => {
      setMissionTimeSec((prevTime) => {
        const step = Number((0.6 * simSpeed).toFixed(1));
        const nextTime = Math.min(dur, Number((prevTime + step).toFixed(1)));
        const nextPacketId = packetCounterRef.current++;
        const sample = generateTelemetrySample(
          nextTime,
          nextPacketId,
          sensorConfigs,
          anomalyMode,
          vehiclePresetId,
          launchRangeId,
          filterStateRef.current
        );

        setTelemetry((prev) => [...prev, sample]);

        const newEntries: TelemetryLogEntry[] = [];
        metEvents.forEach((evt) => {
          if (!triggeredEventsRef.current.has(evt.id) && sample.timeSec >= evt.timeSec) {
            triggeredEventsRef.current.add(evt.id);
            newEntries.push({
              id: `met-${evt.id}-${nextPacketId}`,
              packetId: nextPacketId,
              timestamp: new Date().toISOString(),
              missionTimeSec: sample.timeSec,
              phase: sample.phase,
              level: 'EVENT',
              message: `MET ${evt.label} confirmed (${evt.subsystem})`,
              payloadSummary: `Alt ${sample.altitudeKm.toFixed(1)} km · M ${sample.machNumber.toFixed(2)}`,
              rssiDbm: sample.rssiDbm,
              snrDb: sample.snrDb,
            });
          }
        });

        if (sample.anomalyFlag) {
          newEntries.push({
            id: `warn-${nextPacketId}`,
            packetId: nextPacketId,
            timestamp: new Date().toISOString(),
            missionTimeSec: sample.timeSec,
            phase: sample.phase,
            level: 'WARNING',
            message: sample.anomalyFlag,
            payloadSummary: `Pc ${sample.chamberPressureBar} bar · Tt ${sample.nozzleThroatTempK} K`,
            rssiDbm: sample.rssiDbm,
            snrDb: sample.snrDb,
          });
        } else {
          newEntries.push({
            id: `tel-${nextPacketId}`,
            packetId: nextPacketId,
            timestamp: new Date().toISOString(),
            missionTimeSec: sample.timeSec,
            phase: sample.phase,
            level: 'TELEMETRY',
            message: `LPSC packet decoded (${sample.stageActive})`,
            payloadSummary: `Alt ${sample.altitudeKm.toFixed(1)} km · Pc ${sample.chamberPressureKalmanBar.toFixed(1)} bar · Q ${sample.dynamicPressureKpa.toFixed(1)} kPa`,
            rssiDbm: sample.rssiDbm,
            snrDb: sample.snrDb,
          });
        }

        setLogs((prev) => [...newEntries, ...prev].slice(0, 240));

        if (nextTime >= dur) {
          setSimState('completed');
        }
        return nextTime;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [simState, simSpeed, sensorConfigs, anomalyMode, vehiclePresetId, launchRangeId, vehicle.missionDurationSec]);

  const handleStartSimulation = useCallback(() => {
    packetCounterRef.current = 2001;
    filterStateRef.current = createInitialFilterState();
    triggeredEventsRef.current = new Set();
    const firstSample = generateTelemetrySample(
      0,
      2000,
      sensorConfigs,
      anomalyMode,
      vehiclePresetId,
      launchRangeId,
      filterStateRef.current
    );
    setMissionTimeSec(0);
    setTelemetry([firstSample]);
    setLogs(buildLogsFromTelemetry([firstSample], vehiclePresetId));
    setAiResult(null);
    setLastSavedMessage(null);
    setMissionName(`${vehicle.designation} Live Flight (${range.code})`);
    setActiveMissionId(
      `${range.code.replace(' ', '')}-${vehicle.designation.replace(/\s+/g, '')}-${String(missions.length + 1).padStart(2, '0')}`
    );
    setSimState('running');
  }, [sensorConfigs, anomalyMode, vehiclePresetId, launchRangeId, vehicle.designation, range.code, missions.length]);

  const handlePauseSimulation = useCallback(() => {
    setSimState('paused');
  }, []);

  const handleResumeSimulation = useCallback(() => {
    if (missionTimeSec >= vehicle.missionDurationSec) {
      handleStartSimulation();
      return;
    }
    setSimState('running');
  }, [missionTimeSec, vehicle.missionDurationSec, handleStartSimulation]);

  const handleResetSimulation = useCallback(() => {
    packetCounterRef.current = 2001;
    filterStateRef.current = createInitialFilterState();
    triggeredEventsRef.current = new Set();
    const padSample = generateTelemetrySample(
      0,
      2000,
      sensorConfigs,
      anomalyMode,
      vehiclePresetId,
      launchRangeId,
      filterStateRef.current
    );
    setSimState('idle');
    setMissionTimeSec(0);
    setTelemetry([padSample]);
    setLogs(buildLogsFromTelemetry([padSample], vehiclePresetId));
    setAiResult(null);
    setLastSavedMessage(null);
  }, [sensorConfigs, anomalyMode, vehiclePresetId, launchRangeId]);

  const handleAbortSimulation = useCallback(() => {
    setSimState('aborted');
    const nextPacketId = packetCounterRef.current++;
    const abortFrame: TelemetryPoint = {
      ...currentSample,
      packetId: nextPacketId,
      chamberPressureBar: 0,
      chamberPressureKalmanBar: 0,
      chamberPressureEmaBar: 0,
      accelerationG: 0,
      anomalyFlag: 'RANGE SAFETY ABORT — Flight Termination System (FTS) activated',
    };
    setTelemetry((prev) => [...prev, abortFrame]);
    setLogs((prev) =>
      [
        {
          id: `abort-${nextPacketId}`,
          packetId: nextPacketId,
          timestamp: new Date().toISOString(),
          missionTimeSec: currentSample.timeSec,
          phase: currentSample.phase,
          level: 'WARNING' as const,
          message: 'RANGE SAFETY ABORT — Flight Termination System (FTS) thrust cutoff confirmed',
          payloadSummary: `Alt ${currentSample.altitudeKm.toFixed(1)} km · Pc 0.0 bar`,
          rssiDbm: currentSample.rssiDbm,
          snrDb: currentSample.snrDb,
        },
        ...prev,
      ].slice(0, 240)
    );
  }, [currentSample]);

  const handleScrubTime = useCallback(
    (targetSec: number) => {
      const dur = vehicle.missionDurationSec;
      const clamped = Math.max(0, Math.min(dur, Math.round(targetSec)));
      const dt = dur > 400 ? 2 : 1.5;
      const freshFilter = createInitialFilterState();
      const points: TelemetryPoint[] = [];
      let pid = 3001;

      for (let t = 0; t < clamped; t = Number((t + dt).toFixed(1))) {
        points.push(
          generateTelemetrySample(
            t,
            pid++,
            sensorConfigs,
            anomalyMode,
            vehiclePresetId,
            launchRangeId,
            freshFilter
          )
        );
      }
      points.push(
        generateTelemetrySample(
          clamped,
          pid++,
          sensorConfigs,
          anomalyMode,
          vehiclePresetId,
          launchRangeId,
          freshFilter
        )
      );

      packetCounterRef.current = pid;
      filterStateRef.current = freshFilter;
      const metEvents = getMetEventsForVehicle(vehiclePresetId);
      triggeredEventsRef.current = new Set(
        metEvents.filter((evt) => clamped >= evt.timeSec).map((evt) => evt.id)
      );

      setTelemetry(points);
      setLogs(buildLogsFromTelemetry(points, vehiclePresetId));
      setMissionTimeSec(clamped);
      setSimState(clamped >= dur ? 'completed' : clamped === 0 ? 'idle' : 'paused');
    },
    [vehicle.missionDurationSec, sensorConfigs, anomalyMode, vehiclePresetId, launchRangeId]
  );

  const handleReplaySplash = useCallback(() => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
    setMobileMenuOpen(false);
  }, []);

  const handleLoadFullInstant = useCallback(() => {
    regenerateProfile(vehiclePresetId, launchRangeId, anomalyMode);
  }, [regenerateProfile, vehiclePresetId, launchRangeId, anomalyMode]);

  const handleSelectVehicle = useCallback(
    (nextId: VehiclePresetId) => {
      regenerateProfile(nextId, launchRangeId, anomalyMode);
    },
    [regenerateProfile, launchRangeId, anomalyMode]
  );

  const handleSelectRange = useCallback(
    (nextRange: LaunchRangeId) => {
      regenerateProfile(vehiclePresetId, nextRange, anomalyMode);
    },
    [regenerateProfile, vehiclePresetId, anomalyMode]
  );

  const handleSelectAnomalyMode = useCallback(
    (nextMode: AnomalyMode) => {
      regenerateProfile(vehiclePresetId, launchRangeId, nextMode);
    },
    [regenerateProfile, vehiclePresetId, launchRangeId]
  );

  const handleToggleSensor = useCallback((id: SensorId) => {
    setSensorConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], enabled: !prev[id].enabled },
    }));
  }, []);

  const handleUpdateInterval = useCallback((id: SensorId, intervalSec: number) => {
    setSensorConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], samplingIntervalSec: intervalSec },
    }));
  }, []);

  const handleApplyPayloadPreset = useCallback((preset: 'full' | 'powerSaver' | 'airQuality') => {
    if (preset === 'full') {
      setSensorConfigs(createDefaultSensorConfigs());
    } else if (preset === 'powerSaver') {
      setSensorConfigs({
        temperature: { id: 'temperature', enabled: true, samplingIntervalSec: 2 },
        pressure: { id: 'pressure', enabled: true, samplingIntervalSec: 2 },
        humidity: { id: 'humidity', enabled: true, samplingIntervalSec: 5 },
        airQuality: { id: 'airQuality', enabled: false, samplingIntervalSec: 5 },
        uvIntensity: { id: 'uvIntensity', enabled: true, samplingIntervalSec: 2 },
        altitude: { id: 'altitude', enabled: true, samplingIntervalSec: 1 },
        acceleration: { id: 'acceleration', enabled: true, samplingIntervalSec: 1 },
      });
    } else {
      setSensorConfigs({
        temperature: { id: 'temperature', enabled: true, samplingIntervalSec: 1 },
        pressure: { id: 'pressure', enabled: true, samplingIntervalSec: 1 },
        humidity: { id: 'humidity', enabled: true, samplingIntervalSec: 1 },
        airQuality: { id: 'airQuality', enabled: true, samplingIntervalSec: 0.5 },
        uvIntensity: { id: 'uvIntensity', enabled: false, samplingIntervalSec: 2 },
        altitude: { id: 'altitude', enabled: true, samplingIntervalSec: 0.5 },
        acceleration: { id: 'acceleration', enabled: true, samplingIntervalSec: 1 },
      });
    }
  }, []);

  const handleSaveMission = useCallback(
    (customName?: string) => {
      const idNum = missions.length + 1;
      const newId = `${range.code.replace(' ', '')}-${vehicle.designation.replace(/\s+/g, '')}-${String(idNum).padStart(2, '0')}`;
      const validTemps = telemetry
        .map((p) => p.temperatureC)
        .filter((v): v is number => v !== null);
      const validPress = telemetry
        .map((p) => p.pressureHpa)
        .filter((v): v is number => v !== null);
      const validUv = telemetry.map((p) => p.uvIndex).filter((v): v is number => v !== null);
      const activeCount = Object.values(sensorConfigs).filter((s) => s.enabled).length;

      const record: MissionRecord = {
        id: newId,
        missionName: customName || missionName || `${vehicle.designation} Mission ${idNum}`,
        vehiclePresetId,
        launchRangeId,
        dateIso: new Date().toISOString(),
        durationSec: Math.round(missionTimeSec),
        maxAltitudeM: Math.max(...telemetry.map((p) => p.altitudeM), 0),
        peakMach: Math.max(...telemetry.map((p) => p.machNumber), 0),
        peakQMaxKpa: Math.max(...telemetry.map((p) => p.dynamicPressureKpa), 0),
        peakPcBar: Math.max(...telemetry.map((p) => p.chamberPressureBar), 0),
        minTemperatureC: validTemps.length ? Math.min(...validTemps) : 0,
        minPressureHpa: validPress.length ? Math.min(...validPress) : 0,
        maxUvIndex: validUv.length ? Math.max(...validUv) : 0,
        packetsReceived: telemetry.length,
        activeSensorCount: activeCount,
        totalSensorCount: 7,
        dataCollectionStatus:
          activeCount === 7 && missionTimeSec >= vehicle.splashdownSec ? 'Complete' : 'Partial',
        completionStatus:
          missionTimeSec >= vehicle.splashdownSec ? 'Mission Completed' : 'Partial Run',
        anomalyMode,
        anomalyInjected: anomalyMode !== 'none',
        sensorConfigs,
        telemetry,
        aiSummary: aiResult,
      };

      setMissions((prev) => [record, ...prev]);
      setActiveMissionId(newId);
      setMissionName(record.missionName);
      setLastSavedMessage(`Archived "${record.missionName}" as ${newId} in Mission Archive.`);
    },
    [
      missions.length,
      range.code,
      vehicle.designation,
      vehicle.splashdownSec,
      telemetry,
      sensorConfigs,
      missionName,
      vehiclePresetId,
      launchRangeId,
      missionTimeSec,
      anomalyMode,
      aiResult,
    ]
  );

  const handleLoadMission = useCallback((record: MissionRecord) => {
    const vId = record.vehiclePresetId ?? 'rh-560-mk3';
    const rId = record.launchRangeId ?? 'sdsc-shar';
    const aMode = record.anomalyMode ?? 'none';
    setVehiclePresetId(vId);
    setLaunchRangeId(rId);
    setAnomalyMode(aMode);
    setActiveMissionId(record.id);
    setMissionName(record.missionName);
    setSensorConfigs(record.sensorConfigs);
    setTelemetry(record.telemetry);
    setLogs(buildLogsFromTelemetry(record.telemetry, vId));
    setMissionTimeSec(record.durationSec);
    setSimState(
      record.durationSec >= getVehiclePreset(vId).splashdownSec ? 'completed' : 'paused'
    );
    setAiResult(record.aiSummary ?? null);
    setLastSavedMessage(`Loaded mission ${record.id} (${record.missionName}) into workbench.`);
  }, []);

  const handleDeleteMission = useCallback((id: string) => {
    setMissions((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleExportCurrentCsv = useCallback(() => {
    downloadFile(
      telemetryToCsv(telemetry),
      `${activeMissionId.toLowerCase()}_lpsc_telemetry.csv`,
      'text/csv;charset=utf-8'
    );
  }, [telemetry, activeMissionId]);

  const handleExportCurrentJson = useCallback(() => {
    downloadFile(
      JSON.stringify(
        {
          missionId: activeMissionId,
          missionName,
          vehiclePreset: vehicle,
          launchRange: range,
          anomalyMode,
          simulated: true,
          exportedAt: new Date().toISOString(),
          sensorConfigs,
          telemetry,
          aiAnalysis: aiResult,
        },
        null,
        2
      ),
      `${activeMissionId.toLowerCase()}_mission.json`,
      'application/json'
    );
  }, [activeMissionId, missionName, vehicle, range, anomalyMode, sensorConfigs, telemetry, aiResult]);

  const handleExportMissionJson = useCallback((mission: MissionRecord) => {
    downloadFile(
      JSON.stringify(mission, null, 2),
      `${mission.id.toLowerCase()}_mission.json`,
      'application/json'
    );
  }, []);

  const handleExportMissionCsv = useCallback((mission: MissionRecord) => {
    downloadFile(
      telemetryToCsv(mission.telemetry),
      `${mission.id.toLowerCase()}_telemetry.csv`,
      'text/csv;charset=utf-8'
    );
  }, []);

  return (
    <div className="min-h-screen bg-[#08090F] text-slate-100 flex">
      {/* Cinematic Launchpad Splash Screen (Auto-boot & Replayable via AEROSENSE AI Logo) */}
      <AnimatePresence>
        {showSplash && (
          <LaunchpadSplashScreen
            key={splashKey}
            vehiclePresetId={vehiclePresetId}
            launchRangeId={launchRangeId}
            onSelectVehicle={handleSelectVehicle}
            onSelectRange={handleSelectRange}
            onEnterConsole={() => setShowSplash(false)}
          />
        )}
      </AnimatePresence>

      {/* Desktop Persistent Aerospace Navigation Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-800/80 bg-[#080c17] sticky top-0 h-screen">
        <div className="px-4 py-3.5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={handleReplaySplash}
            title="Replay AEROSENSE AI Launchpad Splash Screen"
            className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-900/90 transition-colors cursor-pointer text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 group-hover:border-orange-400/70 flex items-center justify-center shrink-0 transition-colors">
              <Rocket className="w-4 h-4 text-cyan-400 group-hover:text-orange-300 transition-colors" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold tracking-wide text-slate-50 group-hover:text-cyan-200 truncate transition-colors">
                AEROSENSE AI
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                ISRO Rohini · Replay Intro
              </p>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Mission Modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 font-semibold'
                    : 'text-slate-400 border border-transparent hover:bg-slate-900/80 hover:text-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span className="font-mono text-[10px] text-slate-500">{item.index}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Vehicle</span>
            <span className="text-cyan-300 font-semibold">{vehicle.designation}</span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Range</span>
            <span className="text-orange-300">{range.code}</span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Link</span>
            <span
              className={
                simState === 'running'
                  ? 'text-emerald-300'
                  : simState === 'aborted'
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }
            >
              {simState === 'running'
                ? '● Live Telemetry'
                : simState === 'aborted'
                  ? '✖ FTS Aborted'
                  : simState === 'completed'
                    ? 'Completed'
                    : 'Standby'}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#080c17] border-r border-slate-800 h-full flex flex-col z-10">
            <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={handleReplaySplash}
                className="flex items-center gap-2 text-left cursor-pointer hover:text-cyan-200"
                title="Replay AEROSENSE AI Splash Screen"
              >
                <Rocket className="w-4 h-4 text-cyan-400" />
                <span className="font-display font-bold text-slate-50">AEROSENSE AI</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm cursor-pointer ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 font-semibold'
                        : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span className="font-mono text-xs text-slate-500">{item.index}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Aerospace Telemetry Ribbon */}
        <header className="no-print sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-800/80 bg-[#070b16]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReplaySplash}
              className="lg:hidden font-display text-sm font-bold tracking-wide text-cyan-300 hover:text-orange-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Replay Launchpad Splash Screen"
            >
              AEROSENSE AI
            </button>
            <div className="flex items-center gap-2 text-xs font-mono truncate">
              <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0 hidden sm:block" />
              <span className="text-slate-100 font-semibold truncate">{vehicle.designation}</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-orange-300 hidden sm:inline whitespace-nowrap">
                {range.code}
              </span>
              <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-cyan-300 hidden md:inline whitespace-nowrap">
                {currentSample.stageActive}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-4 text-xs font-mono tabular-nums">
              <span className="text-slate-400">
                MET <strong className="text-cyan-300">{formatMissionTime(missionTimeSec)}</strong>
              </span>
              <span className="text-slate-400">
                ALT <strong className="text-slate-100">{currentSample.altitudeKm.toFixed(1)} km</strong>
              </span>
              <span className="text-slate-400 hidden xl:inline">
                Pc <strong className="text-orange-300">{currentSample.chamberPressureKalmanBar.toFixed(1)} bar</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveModule(activeModule === 'vvlab' ? 'dashboard' : 'vvlab')}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeModule === 'vvlab'
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-cyan-400" />
              {activeModule === 'vvlab' ? 'Mission Console' : 'V&V Propulsion Lab'}
            </button>

            {simState === 'running' ? (
              <button
                type="button"
                onClick={handlePauseSimulation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 text-slate-950 font-semibold text-xs hover:bg-orange-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={simState === 'paused' ? handleResumeSimulation : handleStartSimulation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {simState === 'paused' ? 'Resume' : 'Launch Sim'}
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 aero-grid-bg p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <MissionDashboardModule
              missionName={missionName}
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              anomalyMode={anomalyMode}
              onSelectVehicle={handleSelectVehicle}
              onSelectRange={handleSelectRange}
              onSelectAnomalyMode={handleSelectAnomalyMode}
              simState={simState}
              missionTimeSec={missionTimeSec}
              simSpeed={simSpeed}
              onSetSimSpeed={setSimSpeed}
              onStart={handleStartSimulation}
              onPause={handlePauseSimulation}
              onResume={handleResumeSimulation}
              onAbort={handleAbortSimulation}
              onReset={handleResetSimulation}
              onScrubTime={handleScrubTime}
              currentSample={currentSample}
              telemetry={telemetry}
              sensorConfigs={sensorConfigs}
              aiResult={aiResult}
              onAiResultChange={setAiResult}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'vvlab' && (
            <PropulsionVVLabModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              onSelectVehicle={handleSelectVehicle}
              onSelectRange={handleSelectRange}
            />
          )}

          {activeModule === 'stability' && (
            <StabilityBallisticsModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              onSelectVehicle={handleSelectVehicle}
              onSelectRange={handleSelectRange}
            />
          )}

          {activeModule === 'rocket3d' && (
            <Rocket3DModule
              vehiclePresetId={vehiclePresetId}
              missionTimeSec={missionTimeSec}
              currentAltitudeKm={currentSample.altitudeKm}
              currentPhase={currentSample.phase}
              sensorConfigs={sensorConfigs}
              isSimRunning={simState === 'running'}
              onStartSim={handleStartSimulation}
              onPauseSim={handlePauseSimulation}
              onResetSim={handleResetSimulation}
            />
          )}

          {activeModule === 'sensors' && (
            <SensorPayloadModule
              vehiclePresetId={vehiclePresetId}
              anomalyMode={anomalyMode}
              onSelectAnomalyMode={handleSelectAnomalyMode}
              currentSample={currentSample}
              telemetry={telemetry}
              sensorConfigs={sensorConfigs}
              onToggleSensor={handleToggleSensor}
              simState={simState}
            />
          )}

          {activeModule === 'simulation' && (
            <FlightSimulationModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              anomalyMode={anomalyMode}
              onSelectVehicle={handleSelectVehicle}
              onSelectRange={handleSelectRange}
              onSelectAnomalyMode={handleSelectAnomalyMode}
              simState={simState}
              missionTimeSec={missionTimeSec}
              simSpeed={simSpeed}
              onSetSimSpeed={setSimSpeed}
              onStart={handleStartSimulation}
              onPause={handlePauseSimulation}
              onResume={handleResumeSimulation}
              onReset={handleResetSimulation}
              onLoadFullInstant={handleLoadFullInstant}
              onSaveMission={() => handleSaveMission()}
              currentSample={currentSample}
              telemetry={telemetry}
              lastSavedMessage={lastSavedMessage}
            />
          )}

          {activeModule === 'analysis' && (
            <AtmosphericAnalysisModule
              telemetry={telemetry}
              activeMissionLabel={activeMissionId}
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
            />
          )}

          {activeModule === 'ai' && (
            <AIAnalysisModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              telemetry={telemetry}
              missionName={missionName}
              aiResult={aiResult}
              onAiResultChange={setAiResult}
              anomalyMode={anomalyMode}
              onRunAnomalyDemo={handleSelectAnomalyMode}
            />
          )}

          {activeModule === 'payload' && (
            <PayloadConfigModule
              sensorConfigs={sensorConfigs}
              onToggleSensor={handleToggleSensor}
              onUpdateInterval={handleUpdateInterval}
              onApplyPreset={handleApplyPayloadPreset}
            />
          )}

          {activeModule === 'telemetry' && (
            <TelemetryStationModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              simState={simState}
              currentSample={currentSample}
              telemetry={telemetry}
              logs={logs}
              onExportCsv={handleExportCurrentCsv}
            />
          )}

          {activeModule === 'storage' && (
            <MissionStorageModule
              missions={missions}
              activeMissionId={activeMissionId}
              currentMissionName={missionName}
              onSaveCurrentMission={handleSaveMission}
              onLoadMission={handleLoadMission}
              onDeleteMission={handleDeleteMission}
              onExportMissionJson={handleExportMissionJson}
              onExportMissionCsv={handleExportMissionCsv}
            />
          )}

          {activeModule === 'reports' && (
            <ReportGeneratorModule
              vehiclePresetId={vehiclePresetId}
              launchRangeId={launchRangeId}
              anomalyMode={anomalyMode}
              missionName={missionName}
              missionId={activeMissionId}
              telemetry={telemetry}
              sensorConfigs={sensorConfigs}
              aiResult={aiResult}
              onExportCsv={handleExportCurrentCsv}
              onExportJson={handleExportCurrentJson}
            />
          )}

          {activeModule === 'knowledge' && <KnowledgeCenterModule />}
        </main>
      </div>
    </div>
  );
}
