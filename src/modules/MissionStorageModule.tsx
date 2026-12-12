import React, { useState } from 'react';
import { Database, Download, Eye, FolderOpen, Save, Trash2 } from 'lucide-react';
import { MissionRecord, TelemetryPoint } from '../types/mission';

interface MissionStorageModuleProps {
  missions: MissionRecord[];
  activeMissionId: string | null;
  currentMissionName: string;
  onSaveCurrentMission: (customName?: string) => void;
  onLoadMission: (mission: MissionRecord) => void;
  onDeleteMission: (id: string) => void;
  onExportMissionJson: (mission: MissionRecord) => void;
  onExportMissionCsv: (mission: MissionRecord) => void;
}

export const MissionStorageModule: React.FC<MissionStorageModuleProps> = ({
  missions,
  activeMissionId,
  currentMissionName,
  onSaveCurrentMission,
  onLoadMission,
  onDeleteMission,
  onExportMissionJson,
  onExportMissionCsv,
}) => {
  const [customTitle, setCustomTitle] = useState('');
  const [inspectMissionId, setInspectMissionId] = useState<string | null>(
    missions[0]?.id ?? null
  );

  const inspectedMission = missions.find((m) => m.id === inspectMissionId) ?? missions[0] ?? null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrentMission(customTitle.trim() || undefined);
    setCustomTitle('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Module 09 · Persistent Simulation Archive & Dataset Explorer
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
            Mission Data Storage
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl">
            Save completed simulation runs with full sensor datasets, reload archived flights into
            analysis and reporting modules, or export structured JSON and CSV telemetry files.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400 tabular-nums">
          Stored Missions: <span className="text-cyan-300 font-semibold">{missions.length}</span> ·
          Persistent Local Archive
        </div>
      </div>

      {/* Save Current Simulation Bar */}
      <form
        onSubmit={handleSave}
        className="aero-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex-1">
          <label className="block text-xs text-slate-400 mb-1">
            Archive Active Simulation Snapshot
          </label>
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={`Default: ${currentMissionName}`}
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <button
          type="submit"
          className="sm:mt-5 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Save className="w-4 h-4" />
          Save Mission Record
        </button>
      </form>

      {/* Saved Missions Table */}
      <div className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Archived Mission Records
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Click Load to inspect any mission across Charts, AI Analysis & Reports
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="text-left py-2.5 pr-3">Mission ID & Name</th>
                <th className="text-left py-2.5 px-2">Date</th>
                <th className="text-right py-2.5 px-2">Duration</th>
                <th className="text-right py-2.5 px-2">Max Alt (Sim)</th>
                <th className="text-right py-2.5 px-2">Min Temp / Press</th>
                <th className="text-left py-2.5 px-2">Data Collection</th>
                <th className="text-left py-2.5 px-2">Completion</th>
                <th className="text-right py-2.5 pl-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {missions.map((m) => {
                const isActive = m.id === activeMissionId;
                return (
                  <tr
                    key={m.id}
                    className={`transition-colors ${
                      isActive ? 'bg-cyan-500/8' : 'hover:bg-slate-900/60'
                    }`}
                  >
                    <td className="py-3 pr-3">
                      <div className="font-mono text-cyan-300 font-semibold">{m.id}</div>
                      <div className="text-slate-100 font-medium mt-0.5">{m.missionName}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {m.packetsReceived} packets · {m.activeSensorCount}/{m.totalSensorCount}{' '}
                        sensors
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                      {new Date(m.dateIso).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {m.durationSec} s
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-cyan-200 tabular-nums whitespace-nowrap">
                      {(m.maxAltitudeM / 1000).toFixed(2)} km
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {Number.isFinite(m.minTemperatureC) && m.minTemperatureC < 500
                        ? `${m.minTemperatureC.toFixed(1)} °C`
                        : '—'}{' '}
                      /{' '}
                      {Number.isFinite(m.minPressureHpa) && m.minPressureHpa < 5000
                        ? `${m.minPressureHpa.toFixed(1)} hPa`
                        : '—'}
                    </td>
                    <td className="py-3 px-2 font-mono whitespace-nowrap">
                      <span
                        className={
                          m.dataCollectionStatus === 'Complete'
                            ? 'text-emerald-400'
                            : 'text-orange-300'
                        }
                      >
                        {m.dataCollectionStatus}
                      </span>
                    </td>
                    <td className="py-3 px-2 font-mono whitespace-nowrap">
                      <span className="text-slate-200">{m.completionStatus}</span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLoadMission(m)}
                          title="Load into workspace"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectMissionId(m.id)}
                          title="Inspect telemetry table"
                          className="p-1.5 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportMissionCsv(m)}
                          title="Export CSV"
                          className="p-1.5 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-cyan-300 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {missions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteMission(m.id)}
                            title="Delete mission"
                            className="p-1.5 rounded-md border border-slate-800 bg-slate-950 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stored Sensor Readings Inspector */}
      {inspectedMission && (
        <div className="aero-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <p className="text-xs font-mono text-cyan-400">
                Dataset Preview · {inspectedMission.id}
              </p>
              <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
                {inspectedMission.missionName} — Recorded Sensor Readings
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onExportMissionJson(inspectedMission)}
                className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
              >
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => onExportMissionCsv(inspectedMission)}
                className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#050811]">
            <table className="w-full text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-950 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="text-left py-2 px-3">MET (s)</th>
                  <th className="text-left py-2 px-2">Phase</th>
                  <th className="text-right py-2 px-2">Alt (km)</th>
                  <th className="text-right py-2 px-2">Temp (°C)</th>
                  <th className="text-right py-2 px-2">Press (hPa)</th>
                  <th className="text-right py-2 px-2">Hum (%)</th>
                  <th className="text-right py-2 px-2">AQI</th>
                  <th className="text-right py-2 px-2">UV</th>
                  <th className="text-right py-2 px-3">Accel (G)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {inspectedMission.telemetry
                  .filter((_, idx) => idx % Math.max(1, Math.floor(inspectedMission.telemetry.length / 40)) === 0)
                  .map((pt: TelemetryPoint) => (
                    <tr key={pt.packetId} className="hover:bg-slate-900/50">
                      <td className="py-1.5 px-3 text-cyan-300">{pt.timeSec.toFixed(1)}</td>
                      <td className="py-1.5 px-2 text-slate-400">{pt.phase}</td>
                      <td className="py-1.5 px-2 text-right">{pt.altitudeKm.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">
                        {pt.temperatureC !== null ? pt.temperatureC.toFixed(1) : '—'}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {pt.pressureHpa !== null ? pt.pressureHpa.toFixed(1) : '—'}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {pt.humidityPct !== null ? pt.humidityPct.toFixed(1) : '—'}
                      </td>
                      <td className="py-1.5 px-2 text-right">{pt.airQualityAqi ?? '—'}</td>
                      <td className="py-1.5 px-2 text-right">
                        {pt.uvIndex !== null ? pt.uvIndex.toFixed(1) : '—'}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        {pt.accelerationG !== null ? pt.accelerationG.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
