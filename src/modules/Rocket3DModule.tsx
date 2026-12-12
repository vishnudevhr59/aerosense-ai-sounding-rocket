import React, { useState } from 'react';
import { CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { Rocket3DViewport } from '../components/Rocket3DViewport';
import { getVehiclePreset } from '../data/atmosphereModel';
import { ROCKET_COMPONENTS, SENSOR_SPECS } from '../data/rocketComponents';
import {
  FlightPhaseId,
  RocketComponentId,
  SensorId,
  SensorRuntimeConfig,
  VehiclePresetId,
} from '../types/mission';

interface Rocket3DModuleProps {
  vehiclePresetId: VehiclePresetId;
  missionTimeSec: number;
  currentAltitudeKm: number;
  currentPhase: FlightPhaseId;
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  isSimRunning: boolean;
  onStartSim: () => void;
  onPauseSim: () => void;
  onResetSim: () => void;
}

export const Rocket3DModule: React.FC<Rocket3DModuleProps> = ({
  vehiclePresetId,
  missionTimeSec,
  currentAltitudeKm,
  currentPhase,
  sensorConfigs,
  isSimRunning,
  onStartSim,
  onPauseSim,
  onResetSim,
}) => {
  const [selectedComponent, setSelectedComponent] = useState<RocketComponentId>('payloadCompartment');
  const vehicle = getVehiclePreset(vehiclePresetId);

  const comp =
    ROCKET_COMPONENTS.find((c) => c.id === selectedComponent) ?? ROCKET_COMPONENTS[1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 02 · Interactive Three.js Structural & Payload Model ({vehicle.designation})
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            3D {vehicle.designation} Sounding Rocket Visualization
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Inspect the conceptual two-stage sounding rocket structure ({vehicle.lengthM} m length ·
            Ø {vehicle.diameterMm} mm · {vehicle.apogeeTargetKm} km target apogee), explore the
            payload cutaway, or animate the sub-orbital 3D flight corridor.
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-orange-400 shrink-0" />
          <span>Educational conceptual visualization only — no operational propulsion schematics</span>
        </div>
      </div>

      {/* Main 3D Viewport */}
      <Rocket3DViewport
        vehicleDesignation={vehicle.designation}
        missionDurationSec={vehicle.missionDurationSec}
        selectedComponent={selectedComponent}
        onSelectComponent={setSelectedComponent}
        missionTimeSec={missionTimeSec}
        currentAltitudeKm={currentAltitudeKm}
        currentPhase={currentPhase}
        sensorConfigs={sensorConfigs}
        isSimRunning={isSimRunning}
        onStartSim={onStartSim}
        onPauseSim={onPauseSim}
        onResetSim={onResetSim}
      />

      {/* Selected Component Engineering Breakdown below viewport (zero occlusion) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 aero-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <p className="text-xs font-mono text-cyan-400">{comp.zoneLabel}</p>
              <h3 className="font-display text-xl font-semibold text-slate-50 mt-0.5">
                {comp.name}
              </h3>
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              Est. Mass: <span className="text-slate-100">{comp.massEstimateKg.toFixed(2)} kg</span>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">{comp.educationalRole}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <p className="text-xs text-slate-400">Conceptual Material</p>
              <p className="text-sm font-medium text-slate-100 mt-0.5">{comp.material}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Envelope Dimensions</p>
              <p className="text-sm font-mono text-slate-100 mt-0.5">{comp.dimensions}</p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80">
            <p className="text-xs font-medium text-slate-300 mb-2">Key Conceptual Design Highlights</p>
            <ul className="space-y-1.5">
              {comp.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sensor Placement Reference Panel */}
        <div className="aero-panel rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-100">
              Payload Sensor Placement Map
            </h3>
            <Info className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-xs text-slate-400">
            Color-coded nodes inside the translucent Payload Compartment correspond to active
            simulated probes:
          </p>
          <div className="space-y-2 pt-1">
            {SENSOR_SPECS.map((sensor) => {
              const enabled = sensorConfigs[sensor.id]?.enabled ?? true;
              return (
                <div
                  key={sensor.id}
                  className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-800/60 last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{
                        backgroundColor: enabled ? sensor.accentColor : '#334155',
                      }}
                    />
                    <div className="truncate">
                      <p className="text-slate-200 font-medium truncate">{sensor.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{sensor.bayPosition}</p>
                    </div>
                  </div>
                  <span
                    className={`font-mono shrink-0 ${
                      enabled ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                  >
                    {enabled ? 'Active' : 'Off'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
