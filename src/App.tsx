import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  Cpu,
  Database,
  FileText,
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
  MISSION_DURATION_SEC,
  createDefaultSensorConfigs,
  createSeededMissions,
  formatMissionTime,
  generateCompleteMissionTelemetry,
  generateTelemetrySample,
  getPhaseDefinition,
} from './data/atmosphereModel';
import {
  AIAnalysisResult,
  FlightPhaseId,
  MissionRecord,
  ModuleId,
  SensorId,
  SensorRuntimeConfig,
  SimulationState,
  TelemetryLogEntry,
  TelemetryPoint,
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

const STORAGE_KEY = 'aerosense_ai_missions_v1';

interface NavItem {
  id: ModuleId;
  index: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', index: '01', label: 'Mission Control', icon: Gauge },
  { id: 'rocket3d', index: '02', label: '3D Rocket Model', icon: Box },
  { id: 'sensors', index: '03', label: 'Sensor Payload', icon: Thermometer },
  { id: 'simulation', index: '04', label: 'Flight Simulation', icon: Rocket },
  { id: 'analysis', index: '05', label: 'Atmospheric Analysis', icon: BarChart3 },
  { id: 'ai', index: '06', label: 'AI Interpretation', icon: Sparkles },
  { id: 'payload', index: '07', label: 'Payload Config', icon: Cpu },
  { id: 'telemetry', index: '08', label: 'Ground Station', icon: Radio },
  { id: 'storage', index: '09', label: 'Mission Storage', icon: Database },
  { id: 'reports', index: '10', label: 'Scientific Report', icon: FileText },
  { id: 'knowledge', index: '11', label: 'Knowledge Center', icon: BookOpen },
];

function loadInitialMissions(): MissionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MissionRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seeded demonstration missions
  }
  return createSeededMissions();
}

function buildLogsFromTelemetry(points: TelemetryPoint[]): TelemetryLogEntry[] {
  const entries: TelemetryLogEntry[] = [];
  let prevPhase: FlightPhaseId | null = null;
  points.forEach((pt, idx) => {
    const phaseChanged = prevPhase !== pt.phase;
    prevPhase = pt.phase;
    if (phaseChanged) {
      const def = getPhaseDefinition(pt.phase);
      entries.push({
        id: `evt-${pt.packetId}-${idx}`,
        packetId: pt.packetId,
        timestamp: new Date().toISOString(),
        missionTimeSec: pt.timeSec,
        phase: pt.phase,
        level: 'EVENT',
        message: `Entered phase: ${def.label}`,
        payloadSummary: `Alt ${pt.altitudeKm.toFixed(2)} km`,
        rssiDbm: pt.rssiDbm,
        snrDb: pt.snrDb,
      });
    }
    if (pt.anomalyFlag) {
      entries.push({
        id: `warn-${pt.packetId}-${idx}`,
        packetId: pt.packetId,
        timestamp: new Date().toISOString(),
        missionTimeSec: pt.timeSec,
        phase: pt.phase,
        level: 'WARNING',
        message: pt.anomalyFlag,
        payloadSummary: `Temp ${pt.temperatureC ?? 'N/A'}°C · Hum ${pt.humidityPct ?? 'N/A'}%`,
        rssiDbm: pt.rssiDbm,
        snrDb: pt.snrDb,
      });
    } else if (idx % 3 === 0 || idx === points.length - 1) {
      entries.push({
        id: `tel-${pt.packetId}-${idx}`,
        packetId: pt.packetId,
        timestamp: new Date().toISOString(),
        missionTimeSec: pt.timeSec,
        phase: pt.phase,
        level: 'TELEMETRY',
        message: `Simulated atmospheric frame decoded (CRC-16 OK)`,
        payloadSummary: `Alt ${pt.altitudeKm.toFixed(2)} km · T ${pt.temperatureC?.toFixed(1) ?? '—'}°C · P ${pt.pressureHpa?.toFixed(1) ?? '—'} hPa`,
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
    'mission_time_s',
    'phase',
    'altitude_m',
    'altitude_km',
    'downrange_km',
    'vertical_velocity_ms',
    'temperature_c',
    'pressure_hpa',
    'humidity_pct',
    'air_quality_aqi',
    'pm25_ug_m3',
    'uv_index',
    'uv_wm2',
    'acceleration_g',
    'rssi_dbm',
    'snr_db',
  ];
  const rows = points.map((p) =>
    [
      p.packetId,
      p.timeSec,
      p.phase,
      p.altitudeM,
      p.altitudeKm,
      p.downrangeKm,
      p.verticalVelocityMs,
      p.temperatureC ?? '',
      p.pressureHpa ?? '',
      p.humidityPct ?? '',
      p.airQualityAqi ?? '',
      p.pm25UgM3 ?? '',
      p.uvIndex ?? '',
      p.uvWm2 ?? '',
      p.accelerationG ?? '',
      p.rssiDbm,
      p.snrDb,
    ].join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [missions, setMissions] = useState<MissionRecord[]>(() => loadInitialMissions());
  const initialMission = missions[0];

  const [activeMissionId, setActiveMissionId] = useState<string>(
    initialMission?.id ?? 'AEROSENSE-M01'
  );
  const [missionName, setMissionName] = useState<string>(
    initialMission?.missionName ?? 'AEROSENSE-1 Baseline Stratospheric Profile'
  );
  const [sensorConfigs, setSensorConfigs] = useState<Record<SensorId, SensorRuntimeConfig>>(
    () => initialMission?.sensorConfigs ?? createDefaultSensorConfigs()
  );
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>(
    () => initialMission?.telemetry ?? generateCompleteMissionTelemetry()
  );
  const [logs, setLogs] = useState<TelemetryLogEntry[]>(() =>
    buildLogsFromTelemetry(initialMission?.telemetry ?? [])
  );
  const [simState, setSimState] = useState<SimulationState>('completed');
  const [missionTimeSec, setMissionTimeSec] = useState<number>(MISSION_DURATION_SEC);
  const [simSpeed, setSimSpeed] = useState<number>(5);
  const [anomalyInjected, setAnomalyInjected] = useState<boolean>(
    initialMission?.anomalyInjected ?? false
  );
  const [aiResult, setAiResult] = useState<AIAnalysisResult | null>(
    initialMission?.aiSummary ?? null
  );
  const [lastSavedMessage, setLastSavedMessage] = useState<string | null>(null);

  const packetCounterRef = useRef<number>(1001 + telemetry.length);
  const lastPhaseRef = useRef<FlightPhaseId>('completed');

  // Persist missions to localStorage whenever missions list updates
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
    return generateTelemetrySample(0, 1001, sensorConfigs, anomalyInjected);
  }, [telemetry, sensorConfigs, anomalyInjected]);

  // Live simulation loop when running
  useEffect(() => {
    if (simState !== 'running') return;

    const tickMs = 250;
    const timer = window.setInterval(() => {
      setMissionTimeSec((prevTime) => {
        const nextTime = Math.min(MISSION_DURATION_SEC, Number((prevTime + 0.5 * simSpeed).toFixed(1)));
        const nextPacketId = packetCounterRef.current++;
        const sample = generateTelemetrySample(
          nextTime,
          nextPacketId,
          sensorConfigs,
          anomalyInjected
        );

        setTelemetry((prev) => [...prev, sample]);

        const newEntries: TelemetryLogEntry[] = [];
        if (lastPhaseRef.current !== sample.phase) {
          lastPhaseRef.current = sample.phase;
          const phaseDef = getPhaseDefinition(sample.phase);
          newEntries.push({
            id: `evt-${nextPacketId}`,
            packetId: nextPacketId,
            timestamp: new Date().toISOString(),
            missionTimeSec: sample.timeSec,
            phase: sample.phase,
            level: 'EVENT',
            message: `Entered phase: ${phaseDef.label}`,
            payloadSummary: `Alt ${sample.altitudeKm.toFixed(2)} km`,
            rssiDbm: sample.rssiDbm,
            snrDb: sample.snrDb,
          });
        }
        if (sample.anomalyFlag) {
          newEntries.push({
            id: `warn-${nextPacketId}`,
            packetId: nextPacketId,
            timestamp: new Date().toISOString(),
            missionTimeSec: sample.timeSec,
            phase: sample.phase,
            level: 'WARNING',
            message: sample.anomalyFlag,
            payloadSummary: `Temp ${sample.temperatureC ?? 'N/A'}°C`,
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
            message: 'Simulated packet decoded (CRC-16 OK)',
            payloadSummary: `Alt ${sample.altitudeKm.toFixed(2)} km · T ${sample.temperatureC?.toFixed(1) ?? '—'}°C · P ${sample.pressureHpa?.toFixed(1) ?? '—'} hPa`,
            rssiDbm: sample.rssiDbm,
            snrDb: sample.snrDb,
          });
        }

        setLogs((prev) => [...newEntries, ...prev].slice(0, 220));

        if (nextTime >= MISSION_DURATION_SEC) {
          setSimState('completed');
        }
        return nextTime;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [simState, simSpeed, sensorConfigs, anomalyInjected]);

  const handleStartSimulation = useCallback(() => {
    packetCounterRef.current = 2001;
    lastPhaseRef.current = 'pre-launch';
    const firstSample = generateTelemetrySample(0, 2000, sensorConfigs, anomalyInjected);
    setMissionTimeSec(0);
    setTelemetry([firstSample]);
    setLogs(buildLogsFromTelemetry([firstSample]));
    setAiResult(null);
    setLastSavedMessage(null);
    setMissionName(`AEROSENSE Live Simulated Run #${missions.length + 1}`);
    setActiveMissionId(`AEROSENSE-M${String(missions.length + 1).padStart(2, '0')}`);
    setSimState('running');
  }, [sensorConfigs, anomalyInjected, missions.length]);

  const handlePauseSimulation = useCallback(() => {
    setSimState('paused');
  }, []);

  const handleResumeSimulation = useCallback(() => {
    if (missionTimeSec >= MISSION_DURATION_SEC) {
      handleStartSimulation();
      return;
    }
    setSimState('running');
  }, [missionTimeSec, handleStartSimulation]);

  const handleResetSimulation = useCallback(() => {
    packetCounterRef.current = 2001;
    lastPhaseRef.current = 'pre-launch';
    const padSample = generateTelemetrySample(0, 2000, sensorConfigs, anomalyInjected);
    setSimState('idle');
    setMissionTimeSec(0);
    setTelemetry([padSample]);
    setLogs(buildLogsFromTelemetry([padSample]));
    setAiResult(null);
    setLastSavedMessage(null);
  }, [sensorConfigs, anomalyInjected]);

  const handleLoadFullInstant = useCallback(() => {
    const full = generateCompleteMissionTelemetry(sensorConfigs, anomalyInjected, 2);
    setTelemetry(full);
    setLogs(buildLogsFromTelemetry(full));
    setMissionTimeSec(MISSION_DURATION_SEC);
    setSimState('completed');
    setAiResult(null);
    setMissionName(
      anomalyInjected
        ? `AEROSENSE Simulated Anomaly Run #${missions.length + 1}`
        : `AEROSENSE Complete Profile Run #${missions.length + 1}`
    );
    setActiveMissionId(`AEROSENSE-M${String(missions.length + 1).padStart(2, '0')}`);
    setLastSavedMessage(null);
  }, [sensorConfigs, anomalyInjected, missions.length]);

  const handleRunAnomalyDemo = useCallback(() => {
    const fullAnomaly = generateCompleteMissionTelemetry(sensorConfigs, true, 2);
    setAnomalyInjected(true);
    setTelemetry(fullAnomaly);
    setLogs(buildLogsFromTelemetry(fullAnomaly));
    setMissionTimeSec(MISSION_DURATION_SEC);
    setSimState('completed');
    setAiResult(null);
    setMissionName('AEROSENSE Tropopause Anomaly Test Flight');
    setActiveMissionId(`AEROSENSE-ANOM-${String(missions.length + 1).padStart(2, '0')}`);
  }, [sensorConfigs, missions.length]);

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
      const newId = `AEROSENSE-M${String(idNum).padStart(2, '0')}`;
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
        missionName: customName || missionName || `AEROSENSE Mission ${idNum}`,
        dateIso: new Date().toISOString(),
        durationSec: Math.round(missionTimeSec),
        maxAltitudeM: Math.max(...telemetry.map((p) => p.altitudeM), 0),
        minTemperatureC: validTemps.length ? Math.min(...validTemps) : 0,
        minPressureHpa: validPress.length ? Math.min(...validPress) : 0,
        maxUvIndex: validUv.length ? Math.max(...validUv) : 0,
        packetsReceived: telemetry.length,
        activeSensorCount: activeCount,
        totalSensorCount: 7,
        dataCollectionStatus: activeCount === 7 && missionTimeSec >= 280 ? 'Complete' : 'Partial',
        completionStatus: missionTimeSec >= 285 ? 'Mission Completed' : 'Partial Run',
        anomalyInjected,
        sensorConfigs,
        telemetry,
        aiSummary: aiResult,
      };

      setMissions((prev) => [record, ...prev]);
      setActiveMissionId(newId);
      setMissionName(record.missionName);
      setLastSavedMessage(`Saved "${record.missionName}" as ${newId} in Mission Data Storage.`);
    },
    [missions.length, telemetry, sensorConfigs, missionName, missionTimeSec, anomalyInjected, aiResult]
  );

  const handleLoadMission = useCallback((record: MissionRecord) => {
    setActiveMissionId(record.id);
    setMissionName(record.missionName);
    setSensorConfigs(record.sensorConfigs);
    setTelemetry(record.telemetry);
    setLogs(buildLogsFromTelemetry(record.telemetry));
    setMissionTimeSec(record.durationSec);
    setSimState(record.durationSec >= 285 ? 'completed' : 'paused');
    setAnomalyInjected(record.anomalyInjected);
    setAiResult(record.aiSummary ?? null);
    setLastSavedMessage(`Loaded mission ${record.id} (${record.missionName}) into workspace.`);
  }, []);

  const handleDeleteMission = useCallback((id: string) => {
    setMissions((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleExportCurrentCsv = useCallback(() => {
    downloadFile(
      telemetryToCsv(telemetry),
      `${activeMissionId.toLowerCase()}_telemetry.csv`,
      'text/csv;charset=utf-8'
    );
  }, [telemetry, activeMissionId]);

  const handleExportCurrentJson = useCallback(() => {
    downloadFile(
      JSON.stringify(
        {
          missionId: activeMissionId,
          missionName,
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
  }, [activeMissionId, missionName, sensorConfigs, telemetry, aiResult]);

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

  const phaseDef = getPhaseDefinition(currentSample.phase);

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 flex">
      {/* Desktop Persistent Aerospace Navigation Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-800/80 bg-[#080d1a] sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold tracking-wide text-slate-50 truncate">
                AEROSENSE AI
              </h1>
              <p className="text-[11px] text-slate-400 truncate">Sounding Rocket Mission Lab</p>
            </div>
          </div>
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
            <span>Sim Status</span>
            <span className={simState === 'running' ? 'text-cyan-300' : 'text-slate-300'}>
              {simState === 'running' ? '● Streaming' : simState === 'completed' ? 'Completed' : 'Standby'}
            </span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Active ID</span>
            <span className="text-slate-300">{activeMissionId}</span>
          </div>
          <p className="text-[10px] text-slate-500 pt-1 leading-snug">
            Educational atmospheric simulation platform. All flight & sensor data simulated.
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#080d1a] border-r border-slate-800 h-full flex flex-col z-10">
            <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-cyan-400" />
                <span className="font-display font-bold text-slate-50">AEROSENSE AI</span>
              </div>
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
            <div className="flex items-center gap-2 text-xs font-mono truncate">
              <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0 hidden sm:block" />
              <span className="text-slate-100 font-semibold truncate">{missionName}</span>
              <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-cyan-300 hidden md:inline whitespace-nowrap">
                {phaseDef.shortLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <div className="hidden sm:flex items-center gap-4 text-xs font-mono tabular-nums">
              <span className="text-slate-400">
                MET <strong className="text-cyan-300">{formatMissionTime(missionTimeSec)}</strong>
              </span>
              <span className="text-slate-400">
                ALT <strong className="text-slate-100">{currentSample.altitudeKm.toFixed(2)} km</strong>
              </span>
            </div>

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
                {simState === 'paused' ? 'Resume' : 'Run Mission'}
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 aero-grid-bg p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <MissionDashboardModule
              missionName={missionName}
              simState={simState}
              missionTimeSec={missionTimeSec}
              simSpeed={simSpeed}
              onSetSimSpeed={setSimSpeed}
              onStart={handleStartSimulation}
              onPause={handlePauseSimulation}
              onResume={handleResumeSimulation}
              onReset={handleResetSimulation}
              currentSample={currentSample}
              telemetry={telemetry}
              sensorConfigs={sensorConfigs}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'rocket3d' && (
            <Rocket3DModule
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
              currentSample={currentSample}
              telemetry={telemetry}
              sensorConfigs={sensorConfigs}
              onToggleSensor={handleToggleSensor}
              simState={simState}
            />
          )}

          {activeModule === 'simulation' && (
            <FlightSimulationModule
              simState={simState}
              missionTimeSec={missionTimeSec}
              simSpeed={simSpeed}
              anomalyInjected={anomalyInjected}
              onToggleAnomaly={() => setAnomalyInjected((v) => !v)}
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
            />
          )}

          {activeModule === 'ai' && (
            <AIAnalysisModule
              telemetry={telemetry}
              missionName={missionName}
              aiResult={aiResult}
              onAiResultChange={setAiResult}
              anomalyInjected={anomalyInjected}
              onRunAnomalyDemo={handleRunAnomalyDemo}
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
