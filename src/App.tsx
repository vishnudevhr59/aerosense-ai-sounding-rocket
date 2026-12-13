import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Download } from 'lucide-react';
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
  runFastTrajectoryPrediction,
  stepFlightPhysics,
} from './engine/flightPhysicsEngine';
import { LaunchpadSplashScreen } from './components/LaunchpadSplashScreen';
import { LiveFlightConsole } from './components/LiveFlightConsole';
import { StabilityPropulsionLab } from './components/StabilityPropulsionLab';
import { IndianSpaceResourcesTab } from './components/IndianSpaceResourcesTab';
import { FlightVVSuiteTab } from './components/FlightVVSuiteTab';

type WorkbenchTabId = 'console' | 'stability' | 'resources' | 'vv';

const WORKBENCH_TABS: Array<{ id: WorkbenchTabId; label: string }> = [
  { id: 'console', label: 'Flight Console' },
  { id: 'stability', label: 'Stability & LPSC' },
  { id: 'resources', label: 'Indian Launch & Atmospheric Resources' },
  { id: 'vv', label: 'Flight V&V' },
];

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

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashKey, setSplashKey] = useState(1);
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>('console');

  const [params, setParams] = useState<SimulationParams>(() => createDefaultParams());
  const [padState, setPadState] = useState<LaunchPadState>('STANDBY');
  const [timeWarp, setTimeWarp] = useState<number>(5);
  const [mcSeed, setMcSeed] = useState<number>(1);

  // Refs synced for lock-free 60 FPS requestAnimationFrame integration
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
  const [trail, setTrail] = useState<Array<{ downrangeKm: number; altitudeKm: number; regime: string }>>([
    { downrangeKm: 0, altitudeKm: 0, regime: 'PAD' },
  ]);
  const [callouts, setCallouts] = useState<MetCalloutEvent[]>(() =>
    buildMetCalloutList(integratorRef.current)
  );

  // Real-time nominal trajectory arc & 40-run 3-sigma Monte Carlo dispersion
  // Automatically recalculates whenever vehicle, range, elevation, fin span, payload, or wind shear changes!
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

  // Continuous 60 FPS numerical flight & propulsion loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let chartThrottleCounter = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;

      const stateNow = padStateRef.current;
      const pNow = paramsRef.current;
      const simDt = stateNow === 'IN_FLIGHT' ? rawDt * timeWarpRef.current : 0;

      const nextFrame = stepFlightPhysics(integratorRef.current, pNow, simDt, stateNow);
      setCurrentFrame(nextFrame);

      // Update charts, trail, log buffer, and event callouts at ~20 Hz (smooth & lightweight while canvas runs 60 FPS)
      chartThrottleCounter += 1;
      if (chartThrottleCounter % 3 === 0 || integratorRef.current.splashdown) {
        setHistory((prev) => {
          const next = [...prev, nextFrame];
          return next.length > 260 ? next.slice(next.length - 260) : next;
        });

        if (stateNow === 'IN_FLIGHT') {
          fullLogRef.current.push(nextFrame);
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

  const resetIntegratorWithParams = useCallback((nextParams: SimulationParams, nextPadState: LaunchPadState) => {
    const fresh = createInitialIntegratorState(nextParams);
    integratorRef.current = fresh;
    fullLogRef.current = [];
    padStateRef.current = nextPadState;
    setPadState(nextPadState);

    const frame0 = stepFlightPhysics(fresh, nextParams, 0, nextPadState);
    setCurrentFrame(frame0);
    setHistory([frame0]);
    setTrail([{ downrangeKm: 0, altitudeKm: 0, regime: 'PAD' }]);
    setCallouts(buildMetCalloutList(fresh));
  }, []);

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

  const handleIgnite = useCallback(() => {
    if (padStateRef.current === 'HOLD') {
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
    resetIntegratorWithParams(armedParams, 'IN_FLIGHT');
  }, [resetIntegratorWithParams]);

  const handleHold = useCallback(() => {
    if (padStateRef.current === 'IN_FLIGHT') {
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
      if (padStateRef.current !== 'IN_FLIGHT') {
        resetIntegratorWithParams(next, padStateRef.current);
      }
    },
    [resetIntegratorWithParams]
  );

  const handleUpdateParam = useCallback(
    <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        paramsRef.current = next;
        // If changing payload mass before launch, sync pad mass cleanly
        if (key === 'payloadMassKg' && padStateRef.current !== 'IN_FLIGHT') {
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

  return (
    <div className="min-h-screen bg-[#070910] text-slate-100 flex flex-col">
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

      {/* CLEAN 3-ZONE TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-800/80 bg-[#070910]/95 backdrop-blur-md flex items-center justify-between gap-8">
        {/* Zone 1: Brand Title (Single Element, Clickable to Replay Splash) */}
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

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Workbench Modules"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {WORKBENCH_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Log (.CSV)
          </button>
        </div>
      </header>

      {/* Mobile Compact Tab Switcher */}
      <div className="md:hidden px-4 py-2 border-b border-slate-800/80 bg-[#090d17] flex items-center gap-1.5 overflow-x-auto">
        {WORKBENCH_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                : 'text-slate-400 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MAIN WORKBENCH VIEWPORT */}
      <main className="flex-1 aero-grid-bg px-4 sm:px-6 lg:px-8 py-6 max-w-[1480px] w-full mx-auto">
        {activeTab === 'console' && (
          <LiveFlightConsole
            params={params}
            padState={padState}
            timeWarp={timeWarp}
            currentFrame={currentFrame}
            history={history}
            trail={trail}
            nominalPath={nominalPrediction.path}
            callouts={callouts}
            dispersion={dispersion}
            onArm={handleArm}
            onIgnite={handleIgnite}
            onHold={handleHold}
            onAbort={handleAbort}
            onReset={handleReset}
            onSetTimeWarp={setTimeWarp}
            onSelectVehicle={handleSelectVehicle}
            onSelectRange={handleSelectRange}
            onUpdateParam={handleUpdateParam}
            onReseedMonteCarlo={() => setMcSeed((s) => s + 1)}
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
          />
        )}
      </main>
    </div>
  );
}
