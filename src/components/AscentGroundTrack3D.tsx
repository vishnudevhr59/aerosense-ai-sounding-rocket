import React, { useMemo, useRef, useState } from 'react';
import { Compass, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { getLaunchRange, getVehiclePreset } from '../data/atmosphereModel';
import { LaunchRangeId, TelemetryPoint, VehiclePresetId } from '../types/mission';

interface AscentGroundTrack3DProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  missionTimeSec: number;
  currentSample: TelemetryPoint;
  telemetry: TelemetryPoint[];
  onScrubTime: (timeSec: number) => void;
}

interface Vec3 {
  x: number; // Downrange (0 -> 1)
  y: number; // Altitude (0 -> 1)
  z: number; // Crossrange (-0.5 -> +0.5)
}

export const AscentGroundTrack3D: React.FC<AscentGroundTrack3DProps> = ({
  vehiclePresetId,
  launchRangeId,
  missionTimeSec,
  currentSample,
  telemetry,
  onScrubTime,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);

  const [yawDeg, setYawDeg] = useState<number>(-28);
  const [pitchDeg, setPitchDeg] = useState<number>(24);
  const [zoom, setZoom] = useState<number>(1.0);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; startYaw: number; startPitch: number }>({
    active: false,
    startX: 0,
    startY: 0,
    startYaw: -28,
    startPitch: 24,
  });

  const maxDownrangeKm =
    vehiclePresetId === 'lpsc-methalox-demo' ? 420 : vehiclePresetId === 'rh-560-mk3' ? 215 : 68;
  const maxAltKm = vehicle.apogeeTargetKm;

  const svgW = 760;
  const svgH = 380;

  // Isometric / perspective 3D projection centered on trajectory midpoint
  const project = (v: Vec3): { sx: number; sy: number; depth: number } => {
    const cx = v.x - 0.5;
    const cy = v.y - 0.16;
    const cz = v.z;

    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;

    // Rotate around Y (yaw)
    const rx = cx * Math.cos(yaw) - cz * Math.sin(yaw);
    const rz1 = cx * Math.sin(yaw) + cz * Math.cos(yaw);

    // Rotate around X (pitch)
    const ry = cy * Math.cos(pitch) - rz1 * Math.sin(pitch);
    const rz = cy * Math.sin(pitch) + rz1 * Math.cos(pitch);

    const persp = 2.6 / (2.6 + rz * 0.55);
    const scale = 470 * zoom * persp;

    return {
      sx: svgW * 0.5 + rx * scale,
      sy: svgH * 0.62 - ry * scale * 0.72,
      depth: rz,
    };
  };

  // Build nominal 3D ascent trajectory curve (60 samples)
  const { nominalArc3D, groundTrack3D, stageSepPos, apogeePos, splashPos } = useMemo(() => {
    const arc: { sx: number; sy: number; t: number; altKm: number; drKm: number }[] = [];
    const ground: { sx: number; sy: number }[] = [];
    const dur = vehicle.splashdownSec;

    const sampleAt = (t: number) => {
      const u = Math.min(1, t / dur);
      const drNorm = Math.pow(u, 0.94);
      let altNorm = 0;
      if (t <= vehicle.apogeeTimeSec) {
        const ua = t / vehicle.apogeeTimeSec;
        altNorm = 1 - Math.pow(1 - ua, 2.25);
      } else {
        const ud = Math.min(1, (t - vehicle.apogeeTimeSec) / (dur - vehicle.apogeeTimeSec));
        altNorm = 1 - Math.pow(ud, 1.85);
      }
      // Slight crossrange curvature from Earth Coriolis & equatorial trade winds
      const crNorm = Math.sin(u * Math.PI) * 0.04;
      return { drNorm, altNorm, crNorm };
    };

    for (let i = 0; i <= 64; i++) {
      const t = (i / 64) * dur;
      const { drNorm, altNorm, crNorm } = sampleAt(t);
      const p3 = project({ x: drNorm, y: altNorm * 0.68, z: crNorm });
      const g3 = project({ x: drNorm, y: 0, z: crNorm });
      arc.push({
        sx: p3.sx,
        sy: p3.sy,
        t,
        altKm: altNorm * maxAltKm,
        drKm: drNorm * maxDownrangeKm,
      });
      ground.push({ sx: g3.sx, sy: g3.sy });
    }

    const sepSample = sampleAt(vehicle.stageSepSec);
    const apoSample = sampleAt(vehicle.apogeeTimeSec);

    return {
      nominalArc3D: arc,
      groundTrack3D: ground,
      stageSepPos: project({ x: sepSample.drNorm, y: sepSample.altNorm * 0.68, z: sepSample.crNorm }),
      apogeePos: project({ x: apoSample.drNorm, y: apoSample.altNorm * 0.68, z: apoSample.crNorm }),
      splashPos: project({ x: 1.0, y: 0, z: 0 }),
    };
  }, [vehicle, yawDeg, pitchDeg, zoom, maxAltKm, maxDownrangeKm]);

  // Live traced path up to current MET
  const liveArcPath = useMemo(() => {
    const pts = telemetry.map((p) => {
      const drNorm = Math.min(1, p.downrangeKm / maxDownrangeKm);
      const altNorm = Math.min(1.08, p.altitudeKm / maxAltKm);
      const crNorm = Math.sin(drNorm * Math.PI) * 0.04;
      return project({ x: drNorm, y: altNorm * 0.68, z: crNorm });
    });
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`).join(' ');
  }, [telemetry, maxDownrangeKm, maxAltKm, yawDeg, pitchDeg, zoom]);

  // Current live rocket 3D position + velocity-tangent pitch-over attitude angle
  const liveDrNorm = Math.min(1, currentSample.downrangeKm / maxDownrangeKm);
  const liveAltNorm = Math.min(1.08, currentSample.altitudeKm / maxAltKm);
  const liveCrNorm = Math.sin(liveDrNorm * Math.PI) * 0.04;
  const rocketProj = project({ x: liveDrNorm, y: liveAltNorm * 0.68, z: liveCrNorm });
  const rocketShadowProj = project({ x: liveDrNorm, y: 0, z: liveCrNorm });

  // Compute next tangent point for exact pitch-over attitude angle on screen
  const nextDrNorm = Math.min(1, liveDrNorm + 0.03);
  const nextAltNorm =
    missionTimeSec < vehicle.apogeeTimeSec
      ? Math.min(1, liveAltNorm + Math.max(0.005, (1 - missionTimeSec / vehicle.apogeeTimeSec) * 0.06))
      : Math.max(0, liveAltNorm - 0.045);
  const nextProj = project({ x: nextDrNorm, y: nextAltNorm * 0.68, z: liveCrNorm });
  const screenPitchDeg =
    missionTimeSec <= 0.5
      ? -86
      : (Math.atan2(nextProj.sy - rocketProj.sy, nextProj.sx - rocketProj.sx) * 180) / Math.PI;

  // Pitch-over telemetry readout (85° vertical rail -> 0° horizontal at apogee -> negative descent)
  const truePitchOverDeg = useMemo(() => {
    if (missionTimeSec <= 1) return 85.0;
    if (missionTimeSec <= vehicle.apogeeTimeSec) {
      const u = missionTimeSec / vehicle.apogeeTimeSec;
      return Number((85 * Math.pow(1 - u, 1.15)).toFixed(1));
    }
    const u = Math.min(
      1,
      (missionTimeSec - vehicle.apogeeTimeSec) / (vehicle.splashdownSec - vehicle.apogeeTimeSec)
    );
    return Number((-72 * Math.pow(u, 0.85)).toFixed(1));
  }, [missionTimeSec, vehicle]);

  // 3-sigma splashdown dispersion ellipse projected onto sea surface plane (y = 0)
  const dispersionEllipsePath = useMemo(() => {
    const rx = 0.095;
    const rz = 0.062;
    const pts: string[] = [];
    for (let i = 0; i <= 32; i++) {
      const theta = (i / 32) * Math.PI * 2;
      const p = project({
        x: 1.0 + Math.cos(theta) * rx,
        y: 0,
        z: Math.sin(theta) * rz,
      });
      pts.push(`${i === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`);
    }
    return `${pts.join(' ')} Z`;
  }, [yawDeg, pitchDeg, zoom]);

  // Sea/Coastline grid plane
  const gridLines = useMemo(() => {
    const lines: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
    for (let i = 0; i <= 8; i++) {
      const x = i / 8;
      const a = project({ x, y: 0, z: -0.35 });
      const b = project({ x, y: 0, z: 0.35 });
      lines.push({ x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy, major: i === 0 || i === 8 });
    }
    for (let j = -3; j <= 3; j++) {
      const z = (j / 3) * 0.35;
      const a = project({ x: 0, y: 0, z });
      const b = project({ x: 1.12, y: 0, z });
      lines.push({ x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy, major: j === 0 });
    }
    return lines;
  }, [yawDeg, pitchDeg, zoom]);

  const coastPolygon = useMemo(() => {
    const coords: Vec3[] = [
      { x: -0.14, y: 0, z: -0.35 },
      { x: 0.09, y: 0, z: -0.35 },
      { x: 0.05, y: 0, z: -0.12 },
      { x: 0.07, y: 0, z: 0.06 },
      { x: 0.03, y: 0, z: 0.24 },
      { x: 0.08, y: 0, z: 0.35 },
      { x: -0.14, y: 0, z: 0.35 },
    ];
    return coords
      .map((c, idx) => {
        const p = project(c);
        return `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`;
      })
      .join(' ') + ' Z';
  }, [yawDeg, pitchDeg, zoom]);

  const padPos = project({ x: 0, y: 0, z: 0 });
  const stageSepActive = Math.abs(missionTimeSec - vehicle.stageSepSec) <= 14;
  const apogeeDeployActive = Math.abs(missionTimeSec - vehicle.apogeeTimeSec) <= 32;
  const isPowered =
    (missionTimeSec > 0 && missionTimeSec <= vehicle.boosterBurnSec) ||
    (missionTimeSec >= vehicle.sustainerIgnSec && missionTimeSec <= vehicle.sustainerBurnEndSec);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: yawDeg,
      startPitch: pitchDeg,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setYawDeg(Math.max(-68, Math.min(48, dragRef.current.startYaw + dx * 0.28)));
    setPitchDeg(Math.max(8, Math.min(54, dragRef.current.startPitch + dy * 0.22)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <section className="aero-panel rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-50">
              2.5D / 3D Ascent Trajectory &amp; Downrange Ground-Track Arc
            </h3>
            <p className="text-xs text-slate-400">
              {range.name} ({range.coordinates}) · Azimuth {range.launchAzimuthDeg}° → {range.recoveryZone}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onScrubTime(vehicle.stageSepSec)}
            className="px-2.5 py-1.5 rounded-lg border border-orange-500/50 bg-orange-500/15 text-xs font-mono text-orange-200 hover:bg-orange-500/25 cursor-pointer whitespace-nowrap"
          >
            Jump Stage Sep
          </button>
          <button
            type="button"
            onClick={() => onScrubTime(vehicle.apogeeTimeSec)}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 text-xs font-mono text-cyan-200 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
          >
            Jump Apogee
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.12).toFixed(2))))}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.72, Number((z - 0.12).toFixed(2))))}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setYawDeg(-28);
              setPitchDeg(24);
              setZoom(1.0);
            }}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            title="Reset 3D Camera"
            aria-label="Reset 3D Camera"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Attitude & Orbital HUD Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-xs tabular-nums">
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">LAUNCH SITE</span>
          <span className="text-orange-300 font-semibold">{range.code}</span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">PITCH-OVER ATTITUDE</span>
          <span className="text-cyan-300 font-semibold">{truePitchOverDeg}° Pitch</span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">ALTITUDE / DOWNRANGE</span>
          <span className="text-slate-100 font-semibold">
            {currentSample.altitudeKm.toFixed(1)} / {currentSample.downrangeKm.toFixed(1)} km
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">STAGE EVENT</span>
          <span className={stageSepActive ? 'text-orange-300 font-bold' : 'text-slate-200'}>
            {stageSepActive ? '★ SEP BURST ACTIVE' : currentSample.stageActive}
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">APOGEE DEPLOY</span>
          <span className={apogeeDeployActive ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
            {apogeeDeployActive ? '★ PROBE DEPLOYED' : `${vehicle.apogeeTargetKm} km Target`}
          </span>
        </div>
      </div>

      {/* Interactive 3D Projected SVG Stage */}
      <div className="relative rounded-xl bg-[#050812] border border-slate-800/90 overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto block cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="img"
          aria-label="Interactive 3D ascent trajectory and downrange ground track from Indian launch range"
        >
          <defs>
            <radialGradient id="sepBurstGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#f97316" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="apogeeDeployGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.85" />
              <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 3D Ocean Surface Coordinate Grid */}
          {gridLines.map((l, idx) => (
            <line
              key={idx}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={l.major ? '#1e3a5f' : '#11223a'}
              strokeWidth={l.major ? 1.1 : 0.75}
            />
          ))}

          {/* Indian Coastal Landmass Polygon (Kerala Coast / Sriharikota Barrier Island) */}
          <path
            d={coastPolygon}
            fill="rgba(30, 41, 59, 0.55)"
            stroke="#475569"
            strokeWidth="1.2"
          />

          {/* 3-Sigma Sea Splashdown Dispersion Ellipse on Ocean Surface */}
          <path
            d={dispersionEllipsePath}
            fill="rgba(251, 146, 60, 0.16)"
            stroke="#fb923c"
            strokeWidth="1.8"
            strokeDasharray="5 3"
          />
          <text
            x={splashPos.sx}
            y={splashPos.sy + 26}
            textAnchor="middle"
            fill="#fdba74"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            3σ Sea Dispersion ({maxDownrangeKm} km DR)
          </text>

          {/* Ground-Track Shadow Arc on Ocean Plane */}
          <path
            d={groundTrack3D
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`)
              .join(' ')}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.35"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />

          {/* Nominal Full 3D Parabolic Trajectory Arc */}
          <path
            d={nominalArc3D
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`)
              .join(' ')}
            fill="none"
            stroke="#334155"
            strokeWidth="1.8"
            strokeDasharray="4 5"
          />

          {/* Live Illuminated Flight Arc */}
          {liveArcPath && (
            <path
              d={liveArcPath}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}

          {/* Vertical Altitude Drop-Line from Rocket to Ground Track */}
          <line
            x1={rocketProj.sx}
            y1={rocketProj.sy}
            x2={rocketShadowProj.sx}
            y2={rocketShadowProj.sy}
            stroke="#22d3ee"
            strokeOpacity="0.55"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <circle cx={rocketShadowProj.sx} cy={rocketShadowProj.sy} r="3.5" fill="#38bdf8" />

          {/* Launchpad Origin Beacon */}
          <g transform={`translate(${padPos.sx}, ${padPos.sy})`}>
            <circle r="5" fill="#fb923c" stroke="#08090f" strokeWidth="1.5" />
            <text
              x="-8"
              y="18"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {range.code}
            </text>
            <text
              x="-8"
              y="30"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {range.coordinates}
            </text>
          </g>

          {/* Staging Separation Marker + Animated Pyrotechnic Burst */}
          <g transform={`translate(${stageSepPos.sx}, ${stageSepPos.sy})`}>
            {stageSepActive && (
              <>
                <circle r="24" fill="url(#sepBurstGrad)" className="animate-nozzle-glow" />
                <circle r="15" fill="none" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="3 3" />
              </>
            )}
            <circle r="4" fill="#fb923c" stroke="#08090f" strokeWidth="1.2" />
            <text
              x="10"
              y="-6"
              fill="#fdba74"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              Stage Sep (T+{vehicle.stageSepSec}s)
            </text>
          </g>

          {/* Apogee Payload Deployment Marker + Animated Telemetry Ring */}
          <g transform={`translate(${apogeePos.sx}, ${apogeePos.sy})`}>
            {apogeeDeployActive && (
              <>
                <circle r="26" fill="url(#apogeeDeployGrad)" className="animate-nozzle-glow" />
                <circle r="17" fill="none" stroke="#22d3ee" strokeWidth="1.4" strokeDasharray="4 3" />
              </>
            )}
            <circle r="4.5" fill="#22d3ee" stroke="#08090f" strokeWidth="1.4" />
            <text
              x="0"
              y="-14"
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              Apogee Payload Deploy ({vehicle.apogeeTargetKm} km)
            </text>
          </g>

          {/* Live Vehicle Silhouette Oriented Along Pitch-Over Velocity Tangent */}
          <g transform={`translate(${rocketProj.sx}, ${rocketProj.sy}) rotate(${screenPitchDeg})`}>
            {isPowered && (
              <polygon
                points="-14,-3 -32,0 -14,3"
                fill="#fb923c"
                opacity="0.92"
              />
            )}
            <polygon
              points="14,0 5,-4 -12,-4 -15,-7 -12,0 -15,7 -12,4 5,4"
              fill="#f8fafc"
              stroke="#08090f"
              strokeWidth="1"
            />
            <rect x="1" y="-3.5" width="3" height="7" fill="#f97316" />
          </g>
        </svg>

        {/* Bottom-Right Subtle Orbit Interaction Hint */}
        <div className="absolute bottom-2.5 right-3 flex items-center gap-1.5 text-[10px] font-mono text-slate-400 pointer-events-none bg-[#050812]/80 px-2 py-1 rounded border border-slate-800/80">
          <Maximize2 className="w-3 h-3 text-cyan-400" />
          Drag to orbit 3D trajectory · Yaw {yawDeg.toFixed(0)}° · Pitch {pitchDeg.toFixed(0)}°
        </div>
      </div>
    </section>
  );
};
