import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, RefreshCw } from 'lucide-react';
import {
  LiveTelemetryFrame,
  MonteCarloDispersionResult,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
  WorkbenchRangeId,
  WorkbenchVehicleId,
} from '../engine/flightPhysicsEngine';

interface TrajectoryCanvasViewProps {
  vehicleId: WorkbenchVehicleId;
  rangeId: WorkbenchRangeId;
  currentFrame: LiveTelemetryFrame;
  trail: Array<{ downrangeKm: number; altitudeKm: number; regime: string }>;
  nominalPath: Array<{ downrangeKm: number; altitudeKm: number; timeSec: number }>;
  dispersion: MonteCarloDispersionResult;
  onReseedMonteCarlo: () => void;
}

export const TrajectoryCanvasView: React.FC<TrajectoryCanvasViewProps> = ({
  vehicleId,
  rangeId,
  currentFrame,
  trail,
  nominalPath,
  dispersion,
  onReseedMonteCarlo,
}) => {
  const vehicle = WORKBENCH_VEHICLES[vehicleId];
  const range = WORKBENCH_RANGES[rangeId];

  const flightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mcCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [hoverFlight, setHoverFlight] = useState<{ drKm: number; altKm: number } | null>(null);
  const [hoverMc, setHoverMc] = useState<{ drKm: number; crKm: number } | null>(null);

  // Compute dynamic chart bounds from nominal prediction + vehicle envelope
  const maxNomAlt = Math.max(
    vehicle.apogeeTargetKm * 1.12,
    ...nominalPath.map((p) => p.altitudeKm * 1.15),
    currentFrame.altitudeKm * 1.15,
    40
  );
  const maxNomDr = Math.max(
    vehicle.corridorMaxDrKm * 0.92,
    ...nominalPath.map((p) => p.downrangeKm * 1.12),
    currentFrame.downrangeKm * 1.12,
    80
  );

  // 1. Render 60 FPS Ascent Trajectory & Dual-Event Parachute Profile Canvas
  useEffect(() => {
    const canvas = flightCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 680;
    const height = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background obsidian gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#050814');
    bg.addColorStop(0.55, '#081022');
    bg.addColorStop(1, '#0b152a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const padL = 56;
    const padR = 22;
    const padT = 22;
    const padB = 38;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const mapX = (drKm: number) => padL + (Math.max(0, drKm) / maxNomDr) * plotW;
    const mapY = (altKm: number) => padT + plotH - (Math.max(0, altKm) / maxNomAlt) * plotH;

    // Atmospheric Layer Reference Bands (MOSDAC Tropical Stratification)
    const layers = [
      { alt: 16.8, label: 'Tropopause 16.8 km', color: 'rgba(56, 189, 248, 0.28)' },
      { alt: 48.5, label: 'Stratopause 48.5 km', color: 'rgba(129, 140, 248, 0.28)' },
      { alt: 86.0, label: 'Mesopause 86 km', color: 'rgba(251, 146, 60, 0.28)' },
      { alt: 220.0, label: 'Ionosphere F-Region', color: 'rgba(34, 211, 238, 0.22)' },
    ];

    ctx.font = '10px "JetBrains Mono", monospace';
    layers.forEach((l) => {
      if (l.alt < maxNomAlt * 0.96) {
        const y = mapY(l.alt);
        ctx.strokeStyle = l.color;
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(width - padR, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText(l.label, width - padR - 122, y - 4);
      }
    });

    // Subtle vertical grid lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1;
    const xSteps = 5;
    for (let i = 0; i <= xSteps; i++) {
      const dr = (maxNomDr / xSteps) * i;
      const x = mapX(dr);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${Math.round(dr)} km`, x - 14, height - 14);
    }

    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
      const alt = (maxNomAlt / ySteps) * i;
      const y = mapY(alt);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${Math.round(alt)}`, 14, y + 3);
    }

    // Sea surface horizon
    const seaY = mapY(0);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, seaY);
    ctx.lineTo(width - padR, seaY);
    ctx.stroke();

    // Launch pad coastal marker
    ctx.fillStyle = '#f97316';
    ctx.fillRect(padL - 3, seaY - 8, 6, 8);
    ctx.fillStyle = '#fdba74';
    ctx.fillText(range.code, padL + 4, seaY - 5);

    // Nominal Predicted Ballistic Arc (dashed guide reflecting current Elevation/Fin/Payload!)
    if (nominalPath.length > 1) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      nominalPath.forEach((pt, idx) => {
        const px = mapX(pt.downrangeKm);
        const py = mapY(pt.altitudeKm);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Live Flown Trajectory Trail (color-coded by flight regime)
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1];
        const curr = trail[i];
        const isPowered =
          curr.regime === 'STAGE_1_BOOST' || curr.regime === 'STAGE_2_SUSTAINER';
        const isChute =
          curr.regime === 'DROGUE_DESCENT' || curr.regime === 'MAIN_CHUTE';

        ctx.strokeStyle = isPowered ? '#fb923c' : isChute ? '#34d399' : '#22d3ee';
        ctx.lineWidth = isPowered ? 2.8 : 2.2;
        ctx.beginPath();
        ctx.moveTo(mapX(prev.downrangeKm), mapY(prev.altitudeKm));
        ctx.lineTo(mapX(curr.downrangeKm), mapY(curr.altitudeKm));
        ctx.stroke();
      }
    }

    // Live Rocket / Parachute Vehicle Sprite
    const rx = mapX(currentFrame.downrangeKm);
    const ry = mapY(currentFrame.altitudeKm);
    const isBurning =
      currentFrame.regime === 'STAGE_1_BOOST' || currentFrame.regime === 'STAGE_2_SUSTAINER';
    const isStageSep = currentFrame.regime === 'STAGE_SEP';
    const isDrogue =
      currentFrame.regime === 'DROGUE_DESCENT' || currentFrame.regime === 'APOGEE_DEPLOY';
    const isMain = currentFrame.regime === 'MAIN_CHUTE';

    // Stage separation pyro burst ring
    if (isStageSep) {
      const pulse = 10 + (currentFrame.frameIndex % 16) * 1.4;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Parachute canopy rendering during descent regimes
    if (isDrogue || isMain) {
      const canopyR = isMain ? 16 : 9;
      ctx.strokeStyle = isMain ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - canopyR * 0.75, ry - canopyR * 1.35);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + canopyR * 0.75, ry - canopyR * 1.35);
      ctx.stroke();

      ctx.fillStyle = isMain ? 'rgba(52, 211, 153, 0.85)' : 'rgba(251, 191, 36, 0.85)';
      ctx.beginPath();
      ctx.arc(rx, ry - canopyR * 1.35, canopyR, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Oriented vehicle body
    const fpaRad = (currentFrame.flightPathAngleDeg * Math.PI) / 180;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(-fpaRad);

    // Multi-layer exhaust plume when thrusting
    if (isBurning && currentFrame.thrustKn > 0.5) {
      const flicker = 14 + Math.sin(currentFrame.frameIndex * 1.9) * 5;
      const plumeGrad = ctx.createLinearGradient(-5, 0, -5 - flicker, 0);
      plumeGrad.addColorStop(0, '#fef08a');
      plumeGrad.addColorStop(0.45, '#f97316');
      plumeGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(-6, -3.5);
      ctx.lineTo(-6 - flicker, 0);
      ctx.lineTo(-6, 3.5);
      ctx.closePath();
      ctx.fill();
    }

    // Rocket fuselage & nosecone
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(4, -3);
    ctx.lineTo(-7, -3);
    ctx.lineTo(-7, 3);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ctx.fill();

    // Orange interstage band
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-1, -3, 2.5, 6);
    ctx.restore();

    // Live altitude/Mach callout near rocket
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    const labelX = Math.min(width - 138, rx + 14);
    const labelY = Math.max(24, ry - 12);
    ctx.fillText(
      `ALT ${currentFrame.altitudeKm.toFixed(1)} km · M ${currentFrame.mach.toFixed(2)}`,
      labelX,
      labelY
    );

    // Interactive Crosshair HUD on hover
    if (hoverFlight) {
      const hx = mapX(hoverFlight.drKm);
      const hy = mapY(hoverFlight.altKm);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.moveTo(padL, hy);
      ctx.lineTo(width - padR, hy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Y-axis title
    ctx.save();
    ctx.translate(12, padT + plotH / 2 + 24);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('ALTITUDE (km)', 0, 0);
    ctx.restore();

    ctx.restore();
  }, [currentFrame, trail, nominalPath, maxNomAlt, maxNomDr, range.code, hoverFlight]);

  // 2. Render 3-Sigma Monte Carlo Splashdown Dispersion Ellipse Canvas
  useEffect(() => {
    const canvas = mcCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 420;
    const height = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Sea radar chart backdrop
    ctx.fillStyle = '#060c18';
    ctx.fillRect(0, 0, width, height);

    const padL = 46;
    const padR = 18;
    const padT = 26;
    const padB = 38;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minDr = Math.max(0, Math.min(vehicle.corridorMinDrKm - 25, dispersion.meanDrKm - dispersion.semiMajor3SigKm - 20));
    const maxDr = Math.max(vehicle.corridorMaxDrKm + 25, dispersion.meanDrKm + dispersion.semiMajor3SigKm + 20);
    const maxCr = Math.max(vehicle.corridorHalfWidthKm + 18, dispersion.semiMajor3SigKm + 18);

    const mapX = (drKm: number) => padL + ((drKm - minDr) / Math.max(1, maxDr - minDr)) * plotW;
    const mapY = (crKm: number) => padT + ((maxCr - crKm) / (2 * maxCr)) * plotH;
    const scaleX = (km: number) => (km / Math.max(1, maxDr - minDr)) * plotW;
    const scaleY = (km: number) => (km / (2 * maxCr)) * plotH;

    // Grid
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (let i = 0; i <= 4; i++) {
      const dr = minDr + ((maxDr - minDr) / 4) * i;
      const x = mapX(dr);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${Math.round(dr)}`, x - 10, height - 14);
    }

    [-maxCr, -maxCr / 2, 0, maxCr / 2, maxCr].forEach((cr) => {
      const y = mapY(cr);
      ctx.strokeStyle = cr === 0 ? 'rgba(34, 211, 238, 0.25)' : 'rgba(51, 65, 85, 0.3)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${cr > 0 ? '+' : ''}${Math.round(cr)}`, 8, y + 3);
    });

    // Sea Safety Corridor Box
    const boxX = mapX(vehicle.corridorMinDrKm);
    const boxW = mapX(vehicle.corridorMaxDrKm) - boxX;
    const boxY = mapY(vehicle.corridorHalfWidthKm);
    const boxH = mapY(-vehicle.corridorHalfWidthKm) - boxY;

    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.setLineDash([]);

    ctx.fillStyle = '#34d399';
    ctx.fillText(`${range.seaName.toUpperCase()} SAFETY CORRIDOR`, boxX + 6, boxY + 13);

    // 3-Sigma Covariance Dispersion Ellipse
    const cx = mapX(dispersion.meanDrKm);
    const cy = mapY(dispersion.meanCrKm);
    const rx = Math.max(6, scaleX(dispersion.semiMajor3SigKm));
    const ry = Math.max(6, scaleY(dispersion.semiMinor3SigKm));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-dispersion.angleDeg * Math.PI) / 180);
    ctx.fillStyle = dispersion.ellipseContained
      ? 'rgba(34, 211, 238, 0.14)'
      : 'rgba(244, 63, 94, 0.18)';
    ctx.strokeStyle = dispersion.ellipseContained ? '#22d3ee' : '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 1-Sigma inner core
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx / 3, ry / 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 40 Monte Carlo Simulated Impact Points
    dispersion.runs.forEach((run) => {
      const px = mapX(run.downrangeKm);
      const py = mapY(run.crossrangeKm);
      ctx.fillStyle = run.inCorridor ? '#38bdf8' : '#fb7185';
      ctx.beginPath();
      ctx.arc(px, py, 2.7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Mean impact crosshair
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx, cy + 7);
    ctx.stroke();

    // Live vehicle ground-track dot when in flight
    if (currentFrame.downrangeKm >= minDr && currentFrame.downrangeKm <= maxDr) {
      const vx = mapX(currentFrame.downrangeKm);
      const vy = mapY(currentFrame.crossrangeKm);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(vx, vy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#070910';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Hover crosshair
    if (hoverMc) {
      const hx = mapX(hoverMc.drKm);
      const hy = mapY(hoverMc.crKm);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, padT + plotH);
      ctx.moveTo(padL, hy);
      ctx.lineTo(width - padR, hy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#64748b';
    ctx.fillText('DOWNRANGE (km)', width / 2 - 42, height - 3);
    ctx.restore();
  }, [dispersion, vehicle, range.seaName, currentFrame.downrangeKm, currentFrame.crossrangeKm, hoverMc]);

  const handleFlightMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const padL = 56;
    const padR = 22;
    const padT = 22;
    const padB = 38;
    const drKm = Math.max(0, Math.min(maxNomDr, ((x - padL) / (rect.width - padL - padR)) * maxNomDr));
    const altKm = Math.max(0, Math.min(maxNomAlt, (1 - (y - padT) / (rect.height - padT - padB)) * maxNomAlt));
    setHoverFlight({ drKm, altKm });
  };

  const handleMcMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const padL = 46;
    const padR = 18;
    const padT = 26;
    const padB = 38;
    const minDr = Math.max(0, Math.min(vehicle.corridorMinDrKm - 25, dispersion.meanDrKm - dispersion.semiMajor3SigKm - 20));
    const maxDr = Math.max(vehicle.corridorMaxDrKm + 25, dispersion.meanDrKm + dispersion.semiMajor3SigKm + 20);
    const maxCr = Math.max(vehicle.corridorHalfWidthKm + 18, dispersion.semiMajor3SigKm + 18);
    const drKm = minDr + ((x - padL) / (rect.width - padL - padR)) * (maxDr - minDr);
    const crKm = maxCr - ((y - padT) / (rect.height - padT - padB)) * (2 * maxCr);
    setHoverMc({ drKm, crKm });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left 7 Cols: 60 FPS Ascent Trajectory & Dual-Event Parachute Profile Canvas */}
      <div className="xl:col-span-7 aero-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-100">
              Live Ascent Trajectory &amp; Dual-Event Parachute Profile
            </h3>
            <p className="text-xs font-mono text-slate-400">
              {range.code} ({range.coordLabel}) · Azimuth {range.azimuthDeg}° · {range.seaName}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
            <span className="text-orange-300">— Powered</span>
            <span className="text-cyan-300">— Coast</span>
            <span className="text-emerald-300">— Chutes</span>
          </div>
        </div>

        <div className="relative rounded-lg overflow-hidden border border-slate-800/90">
          <canvas
            ref={flightCanvasRef}
            onMouseMove={handleFlightMouseMove}
            onMouseLeave={() => setHoverFlight(null)}
            className="w-full h-[340px] block cursor-crosshair"
          />
          {hoverFlight && (
            <div className="pointer-events-none absolute top-2.5 left-16 bg-[#070910]/90 border border-cyan-500/40 rounded px-2.5 py-1 text-[11px] font-mono text-cyan-200 tabular-nums flex items-center gap-2">
              <Crosshair className="w-3 h-3 text-cyan-400" />
              <span>DR {hoverFlight.drKm.toFixed(1)} km</span>
              <span aria-hidden="true">·</span>
              <span>ALT {hoverFlight.altKm.toFixed(1)} km</span>
            </div>
          )}
        </div>
      </div>

      {/* Right 5 Cols: 3-Sigma Monte Carlo Splashdown Dispersion Ellipse Canvas */}
      <div className="xl:col-span-5 aero-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-100">
              40-Run 3σ Splashdown Dispersion Ellipse
            </h3>
            <p className="text-xs font-mono text-slate-400 tabular-nums">
              Mean {dispersion.meanDrKm} km · 3σ {dispersion.semiMajor3SigKm}×{dispersion.semiMinor3SigKm} km ·{' '}
              <span className={dispersion.ellipseContained ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {dispersion.containedCount}/40 In Corridor
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onReseedMonteCarlo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            Resample 40
          </button>
        </div>

        <div className="relative rounded-lg overflow-hidden border border-slate-800/90">
          <canvas
            ref={mcCanvasRef}
            onMouseMove={handleMcMouseMove}
            onMouseLeave={() => setHoverMc(null)}
            className="w-full h-[340px] block cursor-crosshair"
          />
          {hoverMc && (
            <div className="pointer-events-none absolute top-2.5 left-14 bg-[#070910]/90 border border-orange-500/40 rounded px-2.5 py-1 text-[11px] font-mono text-orange-200 tabular-nums">
              DR {hoverMc.drKm.toFixed(1)} km · CR {hoverMc.crKm >= 0 ? '+' : ''}
              {hoverMc.crKm.toFixed(1)} km
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
