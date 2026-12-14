import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  BookOpen,
  Cloud,
  Columns2,
  Compass,
  Download,
  FlaskConical,
  Gauge,
  Grid2x2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  IntegratorInternalState,
  LaunchPadState,
  LiveTelemetryFrame,
  MetCalloutEvent,
  SimulationParams,
  TmrChannelId,
  TmrFaultMode,
  ValveStates,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
  WorkbenchRangeId,
  WorkbenchVehicleId,
  buildFlightTelemetryCsv,
  buildMetCalloutList,
  computeLiveMonteCarloDispersion,
  createInitialIntegratorState,
  formatMetClock,
  runFastTrajectoryPrediction,
  stepFlightPhysics,
} from './engine/flightPhysicsEngine';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LaunchpadSplashScreen } from './components/LaunchpadSplashScreen';
import {
  CONSOLE_LAYOUTS,
  ConsoleLayoutId,
  LiveFlightConsole,
} from './components/LiveFlightConsole';
import { StabilityPropulsionLab } from './components/StabilityPropulsionLab';
import { IndianSpaceResourcesTab } from './components/IndianSpaceResourcesTab';
import { FlightVVSuiteTab } from './components/FlightVVSuiteTab';
import { IndianRangesGoogleMap } from './components/IndianRangesGoogleMap';
import { MissionAiHubTab } from './components/MissionAiHubTab';

type WorkbenchTabId = 'console' | 'map' | 'stability' | 'ai' | 'resources' | 'vv';

interface SavedMissionLog {
  id: string;
  ownerId: string;
  missionTitle: string;
  vehicleId: WorkbenchVehicleId;
  rangeId: WorkbenchRangeId;
  apogeeKm: number;
  maxQKpa: number;
  splashdownDrKm: number;
  vvPassedCount: number;
  notes: string;
}

const WORKBENCH_TABS: Array<{
  id: WorkbenchTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'console', label: 'Flight Console', shortLabel: 'Console', icon: LayoutDashboard },
  { id: 'map', label: 'Range Map', shortLabel: 'Map', icon: MapIcon },
  { id: 'stability', label: 'Stability & LPSC', shortLabel: 'LPSC Lab', icon: Compass },
  { id: 'ai', label: 'Mission AI Hub', shortLabel: 'AI Hub', icon: Sparkles },
  { id: 'resources', label: 'ISRO Resources', shortLabel: 'ISRO', icon: BookOpen },
  { id: 'vv', label: 'Flight V&V', shortLabel: 'V&V', icon: FlaskConical },
];

const VEHICLE_IDS: WorkbenchVehicleId[] = [
  'rh-300-mk2',
  'rh-560-mk3',
  'lpsc-methalox',
  'hlvm3-gaganyaan',
];

const RANGE_IDS: WorkbenchRangeId[] = ['sdsc-shar', 'terls-thumba', 'kulasekarapattinam'];

function createDefaultParams(
  vehicleId: WorkbenchVehicleId = 'rh-560-mk3',
  rangeId: WorkbenchRangeId = 'sdsc-shar'
): SimulationParams {
  const v = WORKBENCH_VEHICLES[vehicleId];
  const r = WORKBENCH_RANGES[rangeId];
  return {
    vehicleId,
    rangeId,
    finSpanMm: v.defaultFinSpanMm,
    payloadMassKg: v.defaultPayloadKg,
    launchElevationDeg: 84.5,
    windShearMs: r.baseWindShearMs,
    faultChannel: 'PT-B',
    faultMode: 'none',
    valves: {
      movOpen: true,
      mfvOpen: true,
      ggvOpen: true,
      n2Purge: false,
    },
  };
}

function downloadCsvFile(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function AeroSenseWorkbench() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashKey, setSplashKey] = useState(1);
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>('console');
  const [consoleLayout, setConsoleLayout] = useState<ConsoleLayoutId>('director');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  // Google Maps Case A Quota Exceeded Banner State
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Firebase Auth & Cloud Mission Logs State
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudLogs, setCloudLogs] = useState<SavedMissionLog[]>([]);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);

  const [params, setParams] = useState<SimulationParams>(() => createDefaultParams());
  const [padState, setPadState] = useState<LaunchPadState>('STANDBY');
  const [timeWarp, setTimeWarp] = useState<number>(5);
  const [mcSeed, setMcSeed] = useState<number>(1);

  const paramsRef = useRef<SimulationParams>(params);
  paramsRef.current = params;

  const padStateRef = useRef<LaunchPadState>(padState);
  padStateRef.current = padState;

  const timeWarpRef = useRef<number>(timeWarp);
  timeWarpRef.current = timeWarp;

  const integratorRef = useRef<IntegratorInternalState>(createInitialIntegratorState(params));
  const fullLogRef = useRef<LiveTelemetryFrame[]>([]);

  const [currentFrame, setCurrentFrame] = useState<LiveTelemetryFrame>(() =>
    stepFlightPhysics(integratorRef.current, params, 0, 'STANDBY')
  );
  const [history, setHistory] = useState<LiveTelemetryFrame[]>(() => [currentFrame]);
  const [trail, setTrail] = useState<
    Array<{ downrangeKm: number; altitudeKm: number; regime: string }>
  >([{ downrangeKm: 0, altitudeKm: 0, regime: 'PAD' }]);
  const [callouts, setCallouts] = useState<MetCalloutEvent[]>(() =>
    buildMetCalloutList(integratorRef.current)
  );

  // Listen for Google Maps Tier-1 quota exceeded event
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load saved Cloud Mission Logs for the authenticated operator
  const loadUserCloudLogs = useCallback(async (uid: string) => {
    try {
      const q = query(collection(db, 'missionLogs'), where('ownerId', '==', uid));
      const snap = await getDocs(q);
      const rows: SavedMissionLog[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          missionTitle: String(data.missionTitle || 'Saved Mission'),
          vehicleId: (data.vehicleId as WorkbenchVehicleId) || 'rh-560-mk3',
          rangeId: (data.rangeId as WorkbenchRangeId) || 'sdsc-shar',
          apogeeKm: Number(data.apogeeKm || 0),
          maxQKpa: Number(data.maxQKpa || 0),
          splashdownDrKm: Number(data.splashdownDrKm || 0),
          vvPassedCount: Number(data.vvPassedCount || 0),
          notes: String(data.notes || ''),
        };
      });
      setCloudLogs(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'missionLogs');
    }
  }, []);

  // Sync Firebase Auth session & UserProfile
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setCloudLogs([]);
        return;
      }

      try {
        const profileRef = doc(db, 'users', u.uid);
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.preferredLayout) {
            setConsoleLayout(data.preferredLayout as ConsoleLayoutId);
          }
        } else if (u.emailVerified) {
          await setDoc(profileRef, {
            uid: u.uid,
            displayName: (u.displayName || u.email || 'Flight Director').slice(0, 120),
            ...(u.photoURL ? { photoUrl: u.photoURL.slice(0, 512) } : {}),
            preferredVehicle: paramsRef.current.vehicleId,
            preferredRange: paramsRef.current.rangeId,
            preferredLayout: consoleLayout,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await loadUserCloudLogs(u.uid);
      } catch (err) {
        console.error('Profile sync warning:', err);
      }
    });
    return () => unsub();
  }, [loadUserCloudLogs]);

  const handleGoogleSignIn = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setCloudStatus(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setCloudStatus('Signed in — Cloud Mission Sync active.');
    } catch (err) {
      setCloudStatus(err instanceof Error ? err.message : 'Sign-in cancelled.');
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setCloudStatus('Signed out.');
  }, []);

  const nominalPrediction = useMemo(
    () => runFastTrajectoryPrediction(params),
    [
      params.vehicleId,
      params.rangeId,
      params.finSpanMm,
      params.payloadMassKg,
      params.launchElevationDeg,
      params.windShearMs,
    ]
  );

  const dispersion = useMemo(
    () => computeLiveMonteCarloDispersion(params, mcSeed),
    [
      params.vehicleId,
      params.rangeId,
      params.finSpanMm,
      params.payloadMassKg,
      params.launchElevationDeg,
      params.windShearMs,
      mcSeed,
    ]
  );

  // Save current mission or V&V run to Firestore
  const handleSaveCloudMission = useCallback(
    async (vvPassedCount = 0, customNote?: string) => {
      if (!user) {
        setCloudStatus('Sign in with Google to save mission snapshots to Firestore.');
        return;
      }
      if (!user.emailVerified) {
        setCloudStatus('Verified email account required to save cloud missions.');
        return;
      }

      const v = WORKBENCH_VEHICLES[paramsRef.current.vehicleId];
      const r = WORKBENCH_RANGES[paramsRef.current.rangeId];
      const achievedApogee = Math.max(
        integratorRef.current.apogeeAltM / 1000,
        nominalPrediction.apogeeKm
      );
      const achievedMaxQ = Math.max(
        integratorRef.current.maxQKpa,
        nominalPrediction.maxQKpa
      );

      try {
        await addDoc(collection(db, 'missionLogs'), {
          ownerId: user.uid,
          missionTitle: `${v.designation} · ${r.code} (${new Date().toLocaleTimeString()})`.slice(
            0,
            160
          ),
          vehicleId: paramsRef.current.vehicleId,
          rangeId: paramsRef.current.rangeId,
          apogeeKm: Math.min(2000, Math.max(0, Number(achievedApogee.toFixed(2)))),
          maxQKpa: Math.min(2000, Math.max(0, Number(achievedMaxQ.toFixed(1)))),
          splashdownDrKm: Math.min(5000, Math.max(0, Number(dispersion.meanDrKm.toFixed(1)))),
          vvPassedCount: Math.min(3, Math.max(0, Math.round(vvPassedCount))),
          notes: (
            customNote ||
            `Elev ${paramsRef.current.launchElevationDeg}° · Fin ${paramsRef.current.finSpanMm}mm · Payload ${paramsRef.current.payloadMassKg}kg`
          ).slice(0, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCloudStatus('Saved mission snapshot to Cloud.');
        await loadUserCloudLogs(user.uid);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'missionLogs');
      }
    },
    [user, nominalPrediction.apogeeKm, nominalPrediction.maxQKpa, dispersion.meanDrKm, loadUserCloudLogs]
  );

  const handleDeleteCloudMission = useCallback(
    async (logId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'missionLogs', logId));
        setCloudLogs((prev) => prev.filter((item) => item.id !== logId));
        setCloudStatus('Mission snapshot removed.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `missionLogs/${logId}`);
      }
    },
    [user]
  );

  // Continuous 60 FPS numerical flight & propulsion loop (supports COUNTDOWN T-10s -> T-0 -> IN_FLIGHT)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let chartThrottleCounter = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      let stateNow = padStateRef.current;
      const pNow = paramsRef.current;
      const simDt =
        stateNow === 'IN_FLIGHT'
          ? rawDt * timeWarpRef.current
          : stateNow === 'COUNTDOWN'
            ? rawDt
            : 0;

      const nextFrame = stepFlightPhysics(integratorRef.current, pNow, simDt, stateNow);

      // Automatic transition from Terminal Countdown T-0 to IN_FLIGHT ignition
      if (stateNow === 'COUNTDOWN' && integratorRef.current.timeSec >= 0) {
        stateNow = 'IN_FLIGHT';
        padStateRef.current = 'IN_FLIGHT';
        setPadState('IN_FLIGHT');
      }

      setCurrentFrame(nextFrame);

      chartThrottleCounter += 1;
      if (chartThrottleCounter % 3 === 0 || integratorRef.current.splashdown) {
        setHistory((prev) => {
          const next = [...prev, nextFrame];
          return next.length > 260 ? next.slice(next.length - 260) : next;
        });

        if (stateNow === 'IN_FLIGHT' || stateNow === 'COUNTDOWN') {
          fullLogRef.current.push(nextFrame);
          if (stateNow === 'IN_FLIGHT') {
            setTrail((prev) => {
              const last = prev[prev.length - 1];
              if (
                !last ||
                Math.abs(last.downrangeKm - nextFrame.downrangeKm) > 0.15 ||
                Math.abs(last.altitudeKm - nextFrame.altitudeKm) > 0.15
              ) {
                return [
                  ...prev,
                  {
                    downrangeKm: nextFrame.downrangeKm,
                    altitudeKm: nextFrame.altitudeKm,
                    regime: nextFrame.regime,
                  },
                ];
              }
              return prev;
            });
          }
          setCallouts(buildMetCalloutList(integratorRef.current));
        }

        if (integratorRef.current.splashdown && stateNow === 'IN_FLIGHT') {
          padStateRef.current = 'SPLASHDOWN';
          setPadState('SPLASHDOWN');
          setCallouts(buildMetCalloutList(integratorRef.current));
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const resetIntegratorWithParams = useCallback(
    (nextParams: SimulationParams, nextPadState: LaunchPadState, startAtCountdown = false) => {
      const fresh = createInitialIntegratorState(nextParams);
      if (startAtCountdown) {
        fresh.timeSec = -10.0;
      }
      integratorRef.current = fresh;
      fullLogRef.current = [];
      padStateRef.current = nextPadState;
      setPadState(nextPadState);

      const frame0 = stepFlightPhysics(fresh, nextParams, 0, nextPadState);
      setCurrentFrame(frame0);
      setHistory([frame0]);
      setTrail([{ downrangeKm: 0, altitudeKm: 0, regime: 'PAD' }]);
      setCallouts(buildMetCalloutList(fresh));
    },
    []
  );

  const handleArm = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
    }));
    if (padStateRef.current === 'SPLASHDOWN' || padStateRef.current === 'ABORTED') {
      resetIntegratorWithParams(
        {
          ...paramsRef.current,
          valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
        },
        'ARMED'
      );
    } else {
      padStateRef.current = 'ARMED';
      setPadState('ARMED');
    }
  }, [resetIntegratorWithParams]);

  const handleStartCountdown = useCallback(() => {
    const armedParams: SimulationParams = {
      ...paramsRef.current,
      valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
    };
    setParams(armedParams);
    paramsRef.current = armedParams;
    resetIntegratorWithParams(armedParams, 'COUNTDOWN', true);
  }, [resetIntegratorWithParams]);

  const handleIgnite = useCallback(() => {
    if (padStateRef.current === 'HOLD') {
      const nextSt: LaunchPadState = integratorRef.current.timeSec < 0 ? 'COUNTDOWN' : 'IN_FLIGHT';
      padStateRef.current = nextSt;
      setPadState(nextSt);
      return;
    }
    if (padStateRef.current === 'COUNTDOWN') {
      integratorRef.current.timeSec = 0;
      padStateRef.current = 'IN_FLIGHT';
      setPadState('IN_FLIGHT');
      return;
    }
    const armedParams: SimulationParams = {
      ...paramsRef.current,
      valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
    };
    setParams(armedParams);
    paramsRef.current = armedParams;
    resetIntegratorWithParams(armedParams, 'IN_FLIGHT', false);
  }, [resetIntegratorWithParams]);

  const handleHold = useCallback(() => {
    if (padStateRef.current === 'IN_FLIGHT' || padStateRef.current === 'COUNTDOWN') {
      padStateRef.current = 'HOLD';
      setPadState('HOLD');
    }
  }, []);

  const handleAbort = useCallback(() => {
    integratorRef.current.aborted = true;
    padStateRef.current = 'ABORTED';
    setPadState('ABORTED');
    setParams((prev) => ({
      ...prev,
      valves: { movOpen: false, mfvOpen: false, ggvOpen: false, n2Purge: true },
    }));
  }, []);

  const handleReset = useCallback(() => {
    const cleanParams: SimulationParams = {
      ...paramsRef.current,
      faultMode: 'none',
      valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
    };
    setParams(cleanParams);
    paramsRef.current = cleanParams;
    resetIntegratorWithParams(cleanParams, 'STANDBY');
  }, [resetIntegratorWithParams]);

  const handleSelectVehicle = useCallback(
    (id: WorkbenchVehicleId) => {
      const v = WORKBENCH_VEHICLES[id];
      const next: SimulationParams = {
        ...paramsRef.current,
        vehicleId: id,
        finSpanMm: v.defaultFinSpanMm,
        payloadMassKg: v.defaultPayloadKg,
        faultMode: 'none',
        valves: { movOpen: true, mfvOpen: true, ggvOpen: true, n2Purge: false },
      };
      setParams(next);
      paramsRef.current = next;
      resetIntegratorWithParams(next, 'ARMED');
    },
    [resetIntegratorWithParams]
  );

  const handleSelectRange = useCallback(
    (id: WorkbenchRangeId) => {
      const r = WORKBENCH_RANGES[id];
      const next: SimulationParams = {
        ...paramsRef.current,
        rangeId: id,
        windShearMs: r.baseWindShearMs,
      };
      setParams(next);
      paramsRef.current = next;
      if (padStateRef.current !== 'IN_FLIGHT' && padStateRef.current !== 'COUNTDOWN') {
        resetIntegratorWithParams(next, padStateRef.current);
      }
    },
    [resetIntegratorWithParams]
  );

  const handleSelectLayout = useCallback((layout: ConsoleLayoutId) => {
    setConsoleLayout(layout);
    setActiveTab('console');
    setMobileDrawerOpen(false);
  }, []);

  const handleUpdateParam = useCallback(
    <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        paramsRef.current = next;
        if (
          key === 'payloadMassKg' &&
          padStateRef.current !== 'IN_FLIGHT' &&
          padStateRef.current !== 'COUNTDOWN'
        ) {
          const v = WORKBENCH_VEHICLES[next.vehicleId];
          integratorRef.current.massKg = v.stage1WetKg + v.stage2WetKg + Number(value);
        }
        return next;
      });
    },
    []
  );

  const handleToggleValve = useCallback((key: keyof ValveStates) => {
    setParams((prev) => {
      const next: SimulationParams = {
        ...prev,
        valves: {
          ...prev.valves,
          [key]: !prev.valves[key],
        },
      };
      paramsRef.current = next;
      return next;
    });
  }, []);

  const handleInjectFault = useCallback((channel: TmrChannelId, mode: TmrFaultMode) => {
    setParams((prev) => {
      const next: SimulationParams = { ...prev, faultChannel: channel, faultMode: mode };
      paramsRef.current = next;
      return next;
    });
  }, []);

  const handleDownloadCsv = useCallback(() => {
    const framesToExport = fullLogRef.current.length > 5 ? fullLogRef.current : history;
    downloadCsvFile(
      buildFlightTelemetryCsv(framesToExport),
      `aerosense_${paramsRef.current.vehicleId}_${paramsRef.current.rangeId}_telemetry.csv`
    );
  }, [history]);

  const handleArmAndEnterFromSplash = useCallback(() => {
    setShowSplash(false);
    handleArm();
  }, [handleArm]);

  const activeVehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const activeRange = WORKBENCH_RANGES[params.rangeId];

  const layoutIcon = (id: ConsoleLayoutId) => {
    if (id === 'director') return <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />;
    if (id === 'split-map') return <Columns2 className="w-3.5 h-3.5 shrink-0" />;
    if (id === 'propulsion') return <Gauge className="w-3.5 h-3.5 shrink-0" />;
    return <Grid2x2 className="w-3.5 h-3.5 shrink-0" />;
  };

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col justify-between gap-5 p-3.5 overflow-y-auto">
      <div className="space-y-5">
        {/* Sidebar Section 1: Workbench Modules */}
        <div className="space-y-1.5">
          <p className="px-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Mission Modules
          </p>
          <div className="space-y-1">
            {WORKBENCH_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/50'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Section 2: Console Multi-Layout Switcher */}
        <div className="space-y-1.5">
          <p className="px-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Console Layouts
          </p>
          <div className="grid grid-cols-1 gap-1">
            {CONSOLE_LAYOUTS.map((l) => {
              const active = activeTab === 'console' && consoleLayout === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSelectLayout(l.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 text-orange-200 border border-orange-500/50 font-semibold'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                  }`}
                >
                  {layoutIcon(l.id)}
                  <span className="truncate">{l.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Section 3: Quick Vehicle & Range Presets */}
        <div className="space-y-2">
          <p className="px-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Quick Vehicle (4)
          </p>
          <div className="grid grid-cols-1 gap-1">
            {VEHICLE_IDS.map((id) => {
              const v = WORKBENCH_VEHICLES[id];
              const active = params.vehicleId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectVehicle(id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 bg-slate-950/60 border border-slate-800/80'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <Rocket className="w-3 h-3 shrink-0" />
                    {v.designation}
                  </span>
                  <span className="text-[10px] text-slate-500 shrink-0">{v.apogeeTargetKm}km</span>
                </button>
              );
            })}
          </div>

          <p className="px-2 pt-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            Indian Launch Ranges (3)
          </p>
          <div className="grid grid-cols-1 gap-1">
            {RANGE_IDS.map((id) => {
              const r = WORKBENCH_RANGES[id];
              const active = params.rangeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectRange(id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 text-orange-200 border border-orange-500/40 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 bg-slate-950/60 border border-slate-800/80'
                  }`}
                >
                  <span className="truncate">{r.code}</span>
                  <span className="text-[10px] text-slate-500 shrink-0">{r.azimuthDeg}° Az</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Section 4: Cloud Mission Logs (Firebase Firestore) */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-1">
              <Cloud className="w-3 h-3" />
              Cloud Mission Logs
            </span>
            {user && (
              <button
                type="button"
                onClick={() => void handleSaveCloudMission(0)}
                title="Save current flight snapshot to Firestore"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 text-[10px] font-mono hover:bg-cyan-500/30 cursor-pointer"
              >
                <Save className="w-2.5 h-2.5" />
                Save
              </button>
            )}
          </div>

          {cloudStatus && (
            <p className="px-2 text-[10px] font-mono text-emerald-300 leading-snug">{cloudStatus}</p>
          )}

          {!user ? (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 text-[11px] font-mono font-semibold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-400" />
              {authBusy ? 'Signing In...' : 'Sign in to Sync Cloud Logs'}
            </button>
          ) : cloudLogs.length === 0 ? (
            <p className="px-2 text-[11px] text-slate-500">
              No saved missions yet. Click Save to store your active mission snapshot.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {cloudLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg bg-slate-950/90 border border-slate-800 p-2 space-y-1"
                >
                  <div className="flex items-start justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectVehicle(log.vehicleId);
                        handleSelectRange(log.rangeId);
                      }}
                      className="text-left text-[11px] font-mono font-semibold text-slate-200 hover:text-cyan-300 truncate cursor-pointer"
                    >
                      {log.missionTitle}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCloudMission(log.id)}
                      title="Delete saved mission"
                      className="text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-[10px] font-mono text-slate-400 tabular-nums">
                    Apogee {log.apogeeKm} km · Q {log.maxQKpa} kPa · V&amp;V {log.vvPassedCount}/3
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070910] text-slate-100 flex flex-col">
      {/* GOOGLE MAPS CASE A DEMO KEY QUOTA-EXCEEDED STICKY BANNER */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-500 text-slate-950 px-4 py-2.5 text-xs font-medium flex flex-wrap items-center justify-between gap-3 border-b border-amber-600"
        >
          <span>
            Google Maps demo key quota limit reached for this session. Map features may be limited
            —{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noreferrer"
              className="underline font-bold"
            >
              switch to your own Google Cloud API key
            </a>{' '}
            to restore uninterrupted Maps access.
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950/15 hover:bg-slate-950/25 font-mono font-bold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Dismiss
          </button>
        </div>
      )}

      {/* MODULE 1: CINEMATIC LAUNCHPAD SPLASH SCREEN */}
      <AnimatePresence>
        {showSplash && (
          <LaunchpadSplashScreen
            key={splashKey}
            vehicleId={params.vehicleId}
            rangeId={params.rangeId}
            onSelectVehicle={handleSelectVehicle}
            onSelectRange={handleSelectRange}
            onArmAndEnter={handleArmAndEnterFromSplash}
          />
        )}
      </AnimatePresence>

      {/* NAV BAR 1: PRIMARY TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 border-b border-slate-800/80 bg-[#070910]/95 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Desktop Sidebar Collapse Toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? 'Collapse Mission Sidebar' : 'Expand Mission Sidebar'}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 cursor-pointer"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            title="Open Mission Navigation Drawer"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>

          {/* Brand Title (Clickable to Replay Splash) */}
          <button
            type="button"
            onClick={() => {
              setSplashKey((k) => k + 1);
              setShowSplash(true);
            }}
            title="Replay AEROSENSE AI Launchpad Intro"
            className="font-display text-lg font-bold tracking-wide text-slate-50 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            AEROSENSE AI
          </button>
        </div>

        {/* Center Navigation Links */}
        <nav
          aria-label="Primary Workbench Navigation"
          className="hidden md:flex items-center gap-5 overflow-x-auto"
        >
          {WORKBENCH_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 text-xs lg:text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-cyan-400 text-cyan-200'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Cloud Operator Auth + Export CSV */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono">
              <span className="text-emerald-300 max-w-[110px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign Out"
                className="text-slate-400 hover:text-rose-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={authBusy}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 font-mono text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-400" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export (.CSV)</span>
            <span className="sm:hidden">.CSV</span>
          </button>
        </div>
      </header>

      {/* MOBILE SLIDE-OVER MISSION SIDEBAR DRAWER */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-72 max-w-[85vw] bg-[#080c17] border-r border-slate-800 flex flex-col">
            <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-cyan-300">MISSION SIDEBAR</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarContent()}</div>
          </div>
          <button
            type="button"
            aria-label="Close Sidebar Backdrop"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex-1 bg-black/60 backdrop-blur-xs"
          />
        </div>
      )}

      {/* WORKSPACE BODY: COLLAPSIBLE LEFT SIDEBAR + MAIN VIEWPORT */}
      <div className="flex-1 flex min-h-0">
        {/* NAV BAR 2: COLLAPSIBLE LEFT MISSION SIDEBAR (DESKTOP) */}
        {sidebarOpen && (
          <aside
            aria-label="Mission Control Sidebar"
            className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 bg-[#080c17]/95"
          >
            <div className="sticky top-14 h-[calc(100vh-3.5rem-2.75rem)]">
              {renderSidebarContent()}
            </div>
          </aside>
        )}

        {/* MAIN WORKBENCH VIEWPORT */}
        <main className="flex-1 min-w-0 aero-grid-bg px-4 sm:px-6 lg:px-7 py-5 pb-16">
          <div className="max-w-[1600px] mx-auto">
            {activeTab === 'console' && (
              <LiveFlightConsole
                params={params}
                padState={padState}
                timeWarp={timeWarp}
                layoutMode={consoleLayout}
                currentFrame={currentFrame}
                history={history}
                trail={trail}
                nominalPath={nominalPrediction.path}
                callouts={callouts}
                dispersion={dispersion}
                onSelectLayout={handleSelectLayout}
                onArm={handleArm}
                onStartCountdown={handleStartCountdown}
                onIgnite={handleIgnite}
                onHold={handleHold}
                onAbort={handleAbort}
                onReset={handleReset}
                onSetTimeWarp={setTimeWarp}
                onSelectVehicle={handleSelectVehicle}
                onSelectRange={handleSelectRange}
                onUpdateParam={handleUpdateParam}
                onToggleValve={handleToggleValve}
                onInjectFault={handleInjectFault}
                onReseedMonteCarlo={() => setMcSeed((s) => s + 1)}
              />
            )}

            {activeTab === 'map' && (
              <IndianRangesGoogleMap
                rangeId={params.rangeId}
                vehicleId={params.vehicleId}
                currentFrame={currentFrame}
                nominalPath={nominalPrediction.path}
                dispersion={dispersion}
                onSelectRange={handleSelectRange}
              />
            )}

            {activeTab === 'stability' && (
              <StabilityPropulsionLab
                params={params}
                currentFrame={currentFrame}
                history={history}
                onUpdateParam={handleUpdateParam}
                onToggleValve={handleToggleValve}
                onInjectFault={handleInjectFault}
              />
            )}

            {activeTab === 'ai' && (
              <MissionAiHubTab params={params} currentFrame={currentFrame} />
            )}

            {activeTab === 'resources' && (
              <IndianSpaceResourcesTab
                vehicleId={params.vehicleId}
                rangeId={params.rangeId}
                currentFrame={currentFrame}
                onSelectVehicle={handleSelectVehicle}
                onSelectRange={handleSelectRange}
              />
            )}

            {activeTab === 'vv' && (
              <FlightVVSuiteTab
                params={params}
                recordedFrames={fullLogRef.current.length > 0 ? fullLogRef.current : history}
                onDownloadCsv={handleDownloadCsv}
                onSaveVvSnapshot={
                  user
                    ? (passedCount, summary) => void handleSaveCloudMission(passedCount, summary)
                    : undefined
                }
              />
            )}
          </div>
        </main>
      </div>

      {/* NAV BAR 3: STICKY BOTTOM TELEMETRY STATUS & QUICK-JUMP NAVIGATION BAR */}
      <footer className="sticky bottom-0 z-30 h-11 px-3 sm:px-5 border-t border-slate-800/90 bg-[#070910]/95 backdrop-blur-md flex items-center justify-between gap-3">
        {/* Desktop Live Telemetry Ticker */}
        <div className="hidden md:flex items-center gap-4 text-[11px] font-mono tabular-nums text-slate-300 overflow-hidden">
          <span className="font-bold text-cyan-300">{formatMetClock(currentFrame.timeSec)}</span>
          <span className="text-slate-600">|</span>
          <span className="truncate">{activeVehicle.designation}</span>
          <span className="text-slate-600">|</span>
          <span className="text-orange-300 truncate">{activeRange.code}</span>
          <span className="text-slate-600">|</span>
          <span>
            ALT <strong className="text-cyan-200">{currentFrame.altitudeKm.toFixed(1)} km</strong>
          </span>
          <span>
            MACH <strong className="text-slate-100">{currentFrame.mach.toFixed(2)}</strong>
          </span>
          <span className="hidden xl:inline">
            P_c{' '}
            <strong className="text-emerald-300">
              {currentFrame.tmr.kalmanPcBar.toFixed(1)} bar
            </strong>
          </span>
        </div>

        {/* Desktop Quick Layout Switcher Pills */}
        <div className="hidden md:flex items-center gap-1 shrink-0">
          {CONSOLE_LAYOUTS.map((l) => {
            const active = activeTab === 'console' && consoleLayout === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => handleSelectLayout(l.id)}
                className={`px-2 py-1 rounded text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {l.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Mobile Bottom Quick-Jump Tab Navigation Bar */}
        <nav
          aria-label="Mobile Quick Navigation"
          className="md:hidden w-full flex items-center justify-between gap-1 overflow-x-auto"
        >
          {WORKBENCH_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono whitespace-nowrap cursor-pointer ${
                  active ? 'bg-cyan-500/20 text-cyan-200 font-bold' : 'text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AeroSenseWorkbench />
    </ErrorBoundary>
  );
}
