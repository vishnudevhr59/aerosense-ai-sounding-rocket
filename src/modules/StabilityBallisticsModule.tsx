import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Umbrella,
} from 'lucide-react';
import {
  LAUNCH_RANGES,
  VEHICLE_PRESETS,
  computeAtmosphericProfile,
  getLaunchRange,
  getVehiclePreset,
} from '../data/atmosphereModel';
import { LaunchRangeId, VehiclePresetId } from '../types/mission';

interface StabilityBallisticsModuleProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  onSelectVehicle: (id: VehiclePresetId) => void;
  onSelectRange: (id: LaunchRangeId) => void;
}

const G0 = 9.80665;

interface AirframeBaseline {
  lengthMm: number;
  diameterMm: number;
  noseLengthMm: number;
  dryAirframeMassKg: number;
  propellantMassKg: number;
  defaultPayloadKg: number;
  defaultFinSpanMm: number;
  defaultFinSweepDeg: number;
  finRootChordMm: number;
  finTipChordMm: number;
  liftoffThrustKn: number;
  burnDurationSec: number;
  structuralQMaxLimitKpa: number;
  nominalPcBar: number;
  defaultExpansionRatio: number;
}

const AIRFRAME_BASELINES: Record<VehiclePresetId, AirframeBaseline> = {
  'rh-300-mk2': {
    lengthMm: 5900,
    diameterMm: 305,
    noseLengthMm: 1080,
    dryAirframeMassKg: 169,
    propellantMassKg: 336,
    defaultPayloadKg: 70,
    defaultFinSpanMm: 255,
    defaultFinSweepDeg: 42,
    finRootChordMm: 620,
    finTipChordMm: 240,
    liftoffThrustKn: 36.8,
    burnDurationSec: 40,
    structuralQMaxLimitKpa: 162,
    nominalPcBar: 58.5,
    defaultExpansionRatio: 11.5,
  },
  'rh-560-mk3': {
    lengthMm: 9100,
    diameterMm: 560,
    noseLengthMm: 1680,
    dryAirframeMassKg: 400,
    propellantMassKg: 1110,
    defaultPayloadKg: 100,
    defaultFinSpanMm: 455,
    defaultFinSweepDeg: 46,
    finRootChordMm: 980,
    finTipChordMm: 380,
    liftoffThrustKn: 86.4,
    burnDurationSec: 62,
    structuralQMaxLimitKpa: 215,
    nominalPcBar: 68.0,
    defaultExpansionRatio: 14.2,
  },
  'lpsc-methalox-demo': {
    lengthMm: 11800,
    diameterMm: 720,
    noseLengthMm: 2100,
    dryAirframeMassKg: 550,
    propellantMassKg: 1980,
    defaultPayloadKg: 180,
    defaultFinSpanMm: 560,
    defaultFinSweepDeg: 48,
    finRootChordMm: 1220,
    finTipChordMm: 460,
    liftoffThrustKn: 148.0,
    burnDurationSec: 108,
    structuralQMaxLimitKpa: 245,
    nominalPcBar: 82.0,
    defaultExpansionRatio: 16.5,
  },
};

/**
 * Solves supersonic isentropic area-Mach relation:
 * Ae/At = (1/Me) * [(2/(gamma+1)) * (1 + ((gamma-1)/2)*Me^2)]^((gamma+1)/(2*(gamma-1)))
 */
function solveSupersonicExitMach(expansionRatio: number, gamma: number): number {
  const target = Math.max(1.05, expansionRatio);
  const exp = (gamma + 1) / (2 * (gamma - 1));
  let low = 1.01;
  let high = 8.5;

  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    const term = (2 / (gamma + 1)) * (1 + ((gamma - 1) / 2) * mid * mid);
    const ratio = (1 / mid) * Math.pow(term, exp);
    if (ratio < target) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return Number(((low + high) / 2).toFixed(3));
}

function computeStabilityAtBurnFraction(
  base: AirframeBaseline,
  burnFrac: number,
  finSpanMm: number,
  finSweepDeg: number,
  payloadKg: number
) {
  const clampedFrac = Math.max(0, Math.min(1, burnFrac));
  const L = base.lengthMm;
  const D = base.diameterMm;
  const R = D / 2;

  // Component CG positions measured aft from nose tip (mm)
  const nosePayloadCg = base.noseLengthMm * 0.72;
  const avionicsCg = base.noseLengthMm + L * 0.14;
  const structureCg = L * 0.56;

  // Propellant burns progressively from aft booster (0.78L) forward to sustainer (0.48L)
  const remainingPropKg = base.propellantMassKg * (1 - clampedFrac);
  const propCg = L * (0.74 - 0.12 * clampedFrac);

  const avionicsMassKg = base.dryAirframeMassKg * 0.24;
  const structureMassKg = base.dryAirframeMassKg * 0.76;

  const totalMassKg = payloadKg + avionicsMassKg + structureMassKg + remainingPropKg;
  const xCgMm =
    (payloadKg * nosePayloadCg +
      avionicsMassKg * avionicsCg +
      structureMassKg * structureCg +
      remainingPropKg * propCg) /
    totalMassKg;

  // Simplified Barrowman CP estimation (Nose cone + 4 Trapezoidal Fins)
  const cnNose = 2.0;
  const xCpNose = base.noseLengthMm * 0.466; // Tangent ogive CP

  const cr = base.finRootChordMm;
  const ct = base.finTipChordMm;
  const s = finSpanMm;
  const sweepRad = (finSweepDeg * Math.PI) / 180;
  const xf = Math.tan(sweepRad) * s; // Leading-edge sweep length
  const finLeadingEdgeX = L - cr - D * 0.15;

  const midChordLen = Math.sqrt(
    Math.pow(s, 2) + Math.pow(xf + ct / 2 - cr / 2, 2)
  );
  const interferenceK = 1 + R / (s + R);
  const cnFins =
    interferenceK *
    ((4 * 4 * Math.pow(s / D, 2)) /
      (1 + Math.sqrt(1 + Math.pow((2 * midChordLen) / (cr + ct), 2))));

  const xCpFinLocal =
    (xf / 3) * ((cr + 2 * ct) / (cr + ct)) +
    (1 / 6) * (cr + ct - (cr * ct) / (cr + ct));
  const xCpFins = finLeadingEdgeX + xCpFinLocal;

  // Slight transonic/supersonic aft CP shift near mid-burn
  const machCpShift = Math.sin(clampedFrac * Math.PI) * D * 0.18;
  const xCpMm = Math.min(
    L * 0.96,
    (cnNose * xCpNose + cnFins * xCpFins) / (cnNose + cnFins) + machCpShift
  );

  const staticMarginCal = (xCpMm - xCgMm) / D;

  const liftoffTotalMassKg = payloadKg + base.dryAirframeMassKg + base.propellantMassKg;
  const liftoffTW = (base.liftoffThrustKn * 1000) / (liftoffTotalMassKg * G0);

  return {
    totalMassKg: Number(totalMassKg.toFixed(1)),
    remainingPropKg: Number(remainingPropKg.toFixed(1)),
    xCgMm: Number(xCgMm.toFixed(0)),
    xCpMm: Number(xCpMm.toFixed(0)),
    staticMarginCal: Number(staticMarginCal.toFixed(2)),
    liftoffTW: Number(liftoffTW.toFixed(2)),
    cnTotal: Number((cnNose + cnFins).toFixed(2)),
  };
}

type RecoveryRegimeId = 'boost' | 'coast' | 'drogue' | 'main';

interface RecoveryPoint {
  timeSec: number;
  altitudeKm: number;
  altitudeM: number;
  velocityMs: number;
  regime: RecoveryRegimeId;
  regimeLabel: string;
}

function generateThreePhaseRecoveryProfile(vehicleId: VehiclePresetId) {
  const v = getVehiclePreset(vehicleId);
  const boostEnd = v.sustainerBurnEndSec;
  const apogeeT = v.apogeeTimeSec;
  const apogeeM = v.apogeeTargetKm * 1000;

  // Drogue opens at apogee; accelerates then stabilizes to -18.0 m/s in denser air
  // Main parachute deploys strictly at 450 m AGL; slows to -5.2 m/s touchdown
  const mainTriggerAltM = 450;
  const drogueEndT = v.splashdownSec - 76; // 76 seconds under main canopy (~450 m / 5.2 m/s)
  const touchdownT = v.splashdownSec + 12;

  const points: RecoveryPoint[] = [];
  let mainDeployPoint: RecoveryPoint | null = null;
  let apogeePoint: RecoveryPoint | null = null;

  for (let t = 0; t <= touchdownT; t += 2) {
    let altM = 0;
    let velMs = 0;
    let regime: RecoveryRegimeId = 'boost';
    let regimeLabel = 'Boost Phase';

    if (t <= boostEnd) {
      regime = 'boost';
      regimeLabel = 'Boost Phase';
      const u = t / boostEnd;
      const peakV =
        vehicleId === 'lpsc-methalox-demo' ? 3180 : vehicleId === 'rh-560-mk3' ? 2480 : 1240;
      velMs = peakV * Math.pow(u, 1.25);
      altM = apogeeM * 0.24 * Math.pow(u, 2.1);
    } else if (t <= apogeeT) {
      regime = 'coast';
      regimeLabel = 'Unpowered Coast Phase';
      const u = (t - boostEnd) / (apogeeT - boostEnd);
      const peakV =
        vehicleId === 'lpsc-methalox-demo' ? 3180 : vehicleId === 'rh-560-mk3' ? 2480 : 1240;
      velMs = peakV * (1 - u);
      altM = apogeeM * (0.24 + 0.76 * Math.sin((u * Math.PI) / 2));
    } else if (t < drogueEndT) {
      regime = 'drogue';
      regimeLabel = 'Apogee Drogue Chute (18 m/s)';
      const u = (t - apogeeT) / (drogueEndT - apogeeT);
      // Smoothly descend from apogeeM down to 450 m AGL, converging to -18.0 m/s drogue equilibrium
      altM = mainTriggerAltM + (apogeeM - mainTriggerAltM) * Math.pow(1 - u, 1.85);
      // Initial thin-air ballistic peak on drogue settling to -18.0 m/s in lower troposphere
      const highAltSpeed =
        vehicleId === 'lpsc-methalox-demo' ? 295 : vehicleId === 'rh-560-mk3' ? 240 : 110;
      velMs = -(18.0 + highAltSpeed * Math.sin(u * Math.PI) * Math.pow(1 - u, 1.35));
    } else {
      regime = 'main';
      regimeLabel = 'Main Parachute @ 450 m AGL (5.2 m/s)';
      const dtMain = t - drogueEndT;
      // Exponential canopy inflation transition from -18.0 m/s to -5.2 m/s within ~5s
      const canopyBlend = 1 - Math.exp(-dtMain / 2.2);
      velMs = -(18.0 - (18.0 - 5.2) * canopyBlend);
      altM = Math.max(0, mainTriggerAltM - (dtMain * 5.2 + 24 * (1 - Math.exp(-dtMain / 2.2))));
      if (altM <= 0.1) {
        altM = 0;
        velMs = 0;
      }
    }

    const pt: RecoveryPoint = {
      timeSec: t,
      altitudeKm: Number((altM / 1000).toFixed(3)),
      altitudeM: Number(altM.toFixed(1)),
      velocityMs: Number(velMs.toFixed(1)),
      regime,
      regimeLabel,
    };

    if (!apogeePoint && t >= apogeeT) {
      apogeePoint = pt;
    }
    if (!mainDeployPoint && regime === 'main') {
      mainDeployPoint = pt;
    }
    points.push(pt);
  }

  // High-resolution Terminal Recovery Inset (last 110s around 450m AGL main chute deploy)
  const terminalInset: RecoveryPoint[] = [];
  const insetStart = drogueEndT - 26;
  for (let t = insetStart; t <= touchdownT; t += 1) {
    let altM = 0;
    let velMs = -18.0;
    let regime: RecoveryRegimeId = 'drogue';
    let regimeLabel = 'Drogue Chute Descent';

    if (t < drogueEndT) {
      altM = mainTriggerAltM + (drogueEndT - t) * 18.0;
      velMs = -18.0;
    } else {
      regime = 'main';
      regimeLabel = 'Main Parachute @ 450 m AGL';
      const dtMain = t - drogueEndT;
      const canopyBlend = 1 - Math.exp(-dtMain / 1.9);
      velMs = -(18.0 - (18.0 - 5.2) * canopyBlend);
      altM = Math.max(0, mainTriggerAltM - (dtMain * 5.2 + 19 * (1 - Math.exp(-dtMain / 1.9))));
      if (altM <= 0.5) {
        altM = 0;
        velMs = 0;
      }
    }
    terminalInset.push({
      timeSec: t,
      altitudeKm: Number((altM / 1000).toFixed(3)),
      altitudeM: Number(altM.toFixed(1)),
      velocityMs: Number(velMs.toFixed(1)),
      regime,
      regimeLabel,
    });
  }

  return {
    points,
    terminalInset,
    boostEnd,
    apogeeT,
    drogueEndT,
    touchdownT,
    apogeePoint: apogeePoint ?? points[Math.floor(points.length / 2)],
    mainDeployPoint: mainDeployPoint ?? points[points.length - 10],
  };
}

interface BallisticsPoint {
  timeSec: number;
  pcBar: number;
  exitMach: number;
  ispSec: number;
  dynamicPressureKpa: number;
  safetyFactor: number;
}

export const StabilityBallisticsModule: React.FC<StabilityBallisticsModuleProps> = ({
  vehiclePresetId,
  launchRangeId,
  onSelectVehicle,
  onSelectRange,
}) => {
  const vehicle = getVehiclePreset(vehiclePresetId);
  const range = getLaunchRange(launchRangeId);
  const base = AIRFRAME_BASELINES[vehiclePresetId];

  // Section 1: CG/CP & Static Stability Margin state
  const [finSpanMm, setFinSpanMm] = useState<number>(base.defaultFinSpanMm);
  const [finSweepDeg, setFinSweepDeg] = useState<number>(base.defaultFinSweepDeg);
  const [payloadMassKg, setPayloadMassKg] = useState<number>(base.defaultPayloadKg);
  const [burnTimeSec, setBurnTimeSec] = useState<number>(0);
  const [burnPlaying, setBurnPlaying] = useState<boolean>(false);

  // Sync defaults when vehicle preset changes
  useEffect(() => {
    const nextBase = AIRFRAME_BASELINES[vehiclePresetId];
    setFinSpanMm(nextBase.defaultFinSpanMm);
    setFinSweepDeg(nextBase.defaultFinSweepDeg);
    setPayloadMassKg(nextBase.defaultPayloadKg);
    setBurnTimeSec(0);
    setBurnPlaying(false);
  }, [vehiclePresetId]);

  useEffect(() => {
    if (!burnPlaying) return;
    const timer = window.setInterval(() => {
      setBurnTimeSec((prev) => {
        if (prev >= base.burnDurationSec) {
          setBurnPlaying(false);
          return base.burnDurationSec;
        }
        return Number((prev + 1).toFixed(1));
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [burnPlaying, base.burnDurationSec]);

  const burnFrac = burnTimeSec / base.burnDurationSec;
  const currentStab = useMemo(
    () => computeStabilityAtBurnFraction(base, burnFrac, finSpanMm, finSweepDeg, payloadMassKg),
    [base, burnFrac, finSpanMm, finSweepDeg, payloadMassKg]
  );

  const stabilityCurve = useMemo(() => {
    const arr = [];
    for (let t = 0; t <= base.burnDurationSec; t += 2) {
      const res = computeStabilityAtBurnFraction(
        base,
        t / base.burnDurationSec,
        finSpanMm,
        finSweepDeg,
        payloadMassKg
      );
      arr.push({
        timeSec: t,
        smCal: res.staticMarginCal,
        xCgM: Number((res.xCgMm / 1000).toFixed(2)),
        xCpM: Number((res.xCpMm / 1000).toFixed(2)),
      });
    }
    return arr;
  }, [base, finSpanMm, finSweepDeg, payloadMassKg]);

  const stabilityVerdict =
    currentStab.staticMarginCal < 1.0
      ? 'UNSTABLE'
      : currentStab.staticMarginCal > 3.0
        ? 'OVER-STABLE'
        : 'NOMINAL';
  const twCompliant = currentStab.liftoffTW >= 5.0;

  // Section 2: Three-Phase & Dual-Event Parachute Recovery state
  const recoveryData = useMemo(
    () => generateThreePhaseRecoveryProfile(vehiclePresetId),
    [vehiclePresetId]
  );
  const [selectedRegime, setSelectedRegime] = useState<RecoveryRegimeId>('main');

  // Section 3: Nozzle Expansion & Propellant Regression Ballistics Lab state
  const [motorType, setMotorType] = useState<'solid' | 'liquid'>('solid');
  const [expansionRatio, setExpansionRatio] = useState<number>(base.defaultExpansionRatio);
  const [burnRateFactor, setBurnRateFactor] = useState<number>(1.0);

  useEffect(() => {
    setExpansionRatio(AIRFRAME_BASELINES[vehiclePresetId].defaultExpansionRatio);
  }, [vehiclePresetId]);

  const ballistics = useMemo(() => {
    const gamma = motorType === 'solid' ? 1.21 : 1.24;
    const baseExitMach = solveSupersonicExitMach(expansionRatio, gamma);
    const endT = vehicle.sustainerBurnEndSec + 14;
    const points: BallisticsPoint[] = [];
    let maxQPt: BallisticsPoint | null = null;
    let minSfPt: BallisticsPoint | null = null;

    for (let t = 0; t <= endT; t += 1) {
      let pcBar = 0;
      let exitMach = 0;
      let ispSec = 0;

      const uAlt = Math.min(1, t / (vehicle.sustainerBurnEndSec + 12));
      const approxAltM = vehicle.apogeeTargetKm * 1000 * 0.28 * Math.pow(uAlt, 2.05);
      const env = computeAtmosphericProfile(approxAltM, t, launchRangeId);
      const paBar = env.pressureHpa / 1000;

      if (t <= vehicle.boosterBurnSec) {
        const u = t / vehicle.boosterBurnSec;
        const regProfile =
          motorType === 'solid'
            ? u < 0.08
              ? 0.45 + (u / 0.08) * 0.55
              : u < 0.84
                ? 1.0 - 0.14 * ((u - 0.08) / 0.76)
                : Math.max(0.08, 0.86 * (1 - (u - 0.84) / 0.16))
            : u < 0.1
              ? 0.35 + (u / 0.1) * 0.65
              : u < 0.92
                ? 0.98 // Regulated liquid pump-fed chamber pressure plateau
                : Math.max(0.05, 0.98 * (1 - (u - 0.92) / 0.08));

        pcBar = base.nominalPcBar * burnRateFactor * regProfile;
        exitMach = baseExitMach * (0.97 + 0.04 * (1 - Math.min(1, paBar)));
        const baseIsp = motorType === 'solid' ? vehicle.specificImpulseSec : vehicle.specificImpulseSec + 42;
        const expansionBonus = Math.log(expansionRatio / 8) * 18.5;
        const backpressureLoss = paBar * expansionRatio * 1.65;
        ispSec = Math.max(185, baseIsp + expansionBonus - backpressureLoss);
      } else if (t >= vehicle.sustainerIgnSec && t <= vehicle.sustainerBurnEndSec) {
        const u = (t - vehicle.sustainerIgnSec) / (vehicle.sustainerBurnEndSec - vehicle.sustainerIgnSec);
        const regProfile =
          motorType === 'solid'
            ? u < 0.08
              ? 0.48 + (u / 0.08) * 0.52
              : u < 0.86
                ? 1.0 - 0.1 * ((u - 0.08) / 0.78)
                : Math.max(0.06, 0.9 * (1 - (u - 0.86) / 0.14))
            : u < 0.92
              ? 0.96
              : Math.max(0.05, 0.96 * (1 - (u - 0.92) / 0.08));

        pcBar = vehicle.sustainerPeakPcBar * burnRateFactor * regProfile;
        exitMach = baseExitMach * 1.05;
        const baseIsp = motorType === 'solid' ? vehicle.specificImpulseSec + 14 : vehicle.specificImpulseSec + 58;
        const expansionBonus = Math.log(expansionRatio / 8) * 20;
        ispSec = baseIsp + expansionBonus - paBar * expansionRatio * 1.1;
      }

      // Dynamic pressure profile peaking around 0.82 * boosterBurnSec
      const qCenter = vehicle.boosterBurnSec * 0.82;
      const qWidth = vehicle.boosterBurnSec * 0.34;
      const qVal =
        vehicle.nominalQMaxKpa *
        Math.pow(burnRateFactor, 0.65) *
        Math.exp(-Math.pow((t - qCenter) / qWidth, 2));

      // Structural Safety Factor: Combines aerodynamic Max-Q bending & chamber hoop stress
      const aeroLoadRatio = qVal / base.structuralQMaxLimitKpa;
      const pressureLoadRatio = pcBar / (base.nominalPcBar * 1.35);
      const combinedStressIdx = Math.max(0.18, aeroLoadRatio * 0.68 + pressureLoadRatio * 0.42);
      const safetyFactor = Number(Math.min(4.2, 1.52 / combinedStressIdx).toFixed(2));

      const pt: BallisticsPoint = {
        timeSec: t,
        pcBar: Number(pcBar.toFixed(1)),
        exitMach: Number(exitMach.toFixed(2)),
        ispSec: Number(ispSec.toFixed(1)),
        dynamicPressureKpa: Number(qVal.toFixed(1)),
        safetyFactor,
      };

      if (!maxQPt || pt.dynamicPressureKpa > maxQPt.dynamicPressureKpa) {
        maxQPt = pt;
      }
      if (!minSfPt || pt.safetyFactor < minSfPt.safetyFactor) {
        minSfPt = pt;
      }
      points.push(pt);
    }

    return {
      points,
      baseExitMach,
      maxQPt: maxQPt ?? points[0],
      minSfPt: minSfPt ?? points[0],
      peakIsp: Math.max(...points.map((p) => p.ispSec)),
      peakPc: Math.max(...points.map((p) => p.pcBar)),
    };
  }, [motorType, expansionRatio, burnRateFactor, vehicle, base, launchRangeId]);

  // 2D Schematic Coordinate Mapping (Horizontal Rocket: Nose Left -> Nozzle Right)
  const svgW = 760;
  const svgH = 235;
  const rStartX = 76;
  const rLenPx = 610;
  const centerY = 112;
  const bodyHalfH =
    vehiclePresetId === 'lpsc-methalox-demo' ? 28 : vehiclePresetId === 'rh-560-mk3' ? 24 : 18;
  const mapAirframeX = (mm: number) => rStartX + (mm / base.lengthMm) * rLenPx;

  const noseTipX = rStartX;
  const noseBaseX = mapAirframeX(base.noseLengthMm);
  const aftEndX = rStartX + rLenPx;

  // Fin geometry scaled dynamically to sliders
  const finRootPx = (base.finRootChordMm / base.lengthMm) * rLenPx;
  const finTipPx = (base.finTipChordMm / base.lengthMm) * rLenPx;
  const finSpanPx = Math.min(64, Math.max(20, (finSpanMm / base.diameterMm) * bodyHalfH * 1.45));
  const finSweepPx = Math.min(
    finRootPx * 1.25,
    Math.tan((finSweepDeg * Math.PI) / 180) * finSpanPx
  );
  const finLeX = aftEndX - finRootPx - 8;

  const cgPx = mapAirframeX(currentStab.xCgMm);
  const cpPx = mapAirframeX(currentStab.xCpMm);

  // Propellant grain fill width (depletes from aft end forward as burnFrac rises)
  const grainStartX = mapAirframeX(base.lengthMm * 0.42);
  const grainFullW = aftEndX - 18 - grainStartX;
  const grainRemainingW = Math.max(0, grainFullW * (1 - burnFrac));

  return (
    <div className="space-y-6">
      {/* MODULE HEADER */}
      <div className="aero-panel rounded-xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-cyan-400 font-semibold">
              Level 3 · Launch Vehicle Stability, Dual-Event Recovery &amp; LPSC Ballistics
            </span>
            <span aria-hidden="true">·</span>
            <span>Barrowman CG/CP &amp; Compressible Nozzle Flow</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Airframe Stability, Recovery &amp; Regression Ballistics Lab
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Real-time CG/CP static margin analysis across propellant burn, 4-regime dual-event
            parachute recovery (18 m/s drogue &amp; 5.2 m/s main at 450 m AGL), and isentropic
            nozzle ballistics across Max-Q.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {(['rh-300-mk2', 'rh-560-mk3', 'lpsc-methalox-demo'] as VehiclePresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectVehicle(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  vehiclePresetId === id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {VEHICLE_PRESETS[id].designation}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {(['terls-thumba', 'sdsc-shar'] as LaunchRangeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectRange(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  launchRangeId === id
                    ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {LAUNCH_RANGES[id].code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 1: INTERACTIVE AIRFRAME CG/CP & STATIC STABILITY MARGIN ANALYZER */}
      <section className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-50">
                1. Interactive Airframe CG / CP &amp; Static Stability Margin Analyzer
              </h3>
              <p className="text-xs text-slate-400">
                Live 2D cross-section plotting X_CG and X_CP as propellant burns from T+0s to burnout (SM = (X_CP − X_CG) / D_body)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (burnTimeSec >= base.burnDurationSec) setBurnTimeSec(0);
                setBurnPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
            >
              {burnPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {burnPlaying ? 'Pause Burn' : 'Animate Burn CG Shift'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBurnPlaying(false);
                setBurnTimeSec(0);
                setFinSpanMm(base.defaultFinSpanMm);
                setFinSweepDeg(base.defaultFinSweepDeg);
                setPayloadMassKg(base.defaultPayloadKg);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-mono text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Baseline
            </button>
          </div>
        </div>

        {/* Immediate Aerodynamic Stability & T/W Warning Banners */}
        {(stabilityVerdict !== 'NOMINAL' || !twCompliant) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {stabilityVerdict === 'UNSTABLE' && (
              <div className="rounded-lg border border-rose-500/60 bg-rose-950/35 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-100">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono font-bold text-rose-300">
                    UNSTABLE AIRFRAME — SM = {currentStab.staticMarginCal.toFixed(2)} cal (&lt; 1.0 cal)
                  </p>
                  <p className="text-rose-200/90 mt-0.5">
                    Center of Pressure is too close to or ahead of Center of Gravity. Increase Fin Span,
                    increase Fin Sweep Angle, or add nose Payload Mass to restore SM ≥ 1.0 cal.
                  </p>
                </div>
              </div>
            )}

            {stabilityVerdict === 'OVER-STABLE' && (
              <div className="rounded-lg border border-amber-500/60 bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono font-bold text-amber-300">
                    OVER-STABLE WEATHERCOCKING — SM = {currentStab.staticMarginCal.toFixed(2)} cal (&gt; 3.0 cal)
                  </p>
                  <p className="text-amber-200/90 mt-0.5">
                    Excessive restoring moment causes severe wind-cocking into crosswinds at rail exit,
                    degrading apogee and expanding splashdown dispersion. Reduce Fin Span or Sweep.
                  </p>
                </div>
              </div>
            )}

            {!twCompliant && (
              <div className="rounded-lg border border-rose-500/60 bg-rose-950/35 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-100">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono font-bold text-rose-300">
                    LOW LIFTOFF T/W RATIO — {currentStab.liftoffTW.toFixed(2)}:1 (&lt; 5.0:1 Limit)
                  </p>
                  <p className="text-rose-200/90 mt-0.5">
                    Sounding rockets require T/W ≥ 5:1 for safe aerodynamic velocity leaving the launch
                    rail. Reduce Payload Mass to restore rail exit safety margin.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2D Rocket Cross-Section Schematic + Live Stability Readout Strip */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 space-y-4">
            <div className="rounded-xl bg-[#070a14] border border-slate-800/90 p-3.5 overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[580px] h-auto"
                role="img"
                aria-label="2D Rocket Cross-Section with live Center of Gravity and Center of Pressure markers"
              >
                <defs>
                  <linearGradient id="propGrainGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f97316" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#fb923c" stopOpacity="0.45" />
                  </linearGradient>
                  <linearGradient id="plumeBurnGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#fb923c" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Centerline Datum Axis */}
                <line
                  x1="34"
                  y1={centerY}
                  x2={svgW - 22}
                  y2={centerY}
                  stroke="#334155"
                  strokeDasharray="6 6"
                  strokeWidth="1"
                />

                {/* Top & Bottom Dynamic Fins (React to Fin Span & Fin Sweep sliders) */}
                <polygon
                  points={`${finLeX},${centerY - bodyHalfH} ${finLeX + finSweepPx},${centerY - bodyHalfH - finSpanPx} ${finLeX + finSweepPx + finTipPx},${centerY - bodyHalfH - finSpanPx} ${finLeX + finRootPx},${centerY - bodyHalfH}`}
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                />
                <polygon
                  points={`${finLeX},${centerY + bodyHalfH} ${finLeX + finSweepPx},${centerY + bodyHalfH + finSpanPx} ${finLeX + finSweepPx + finTipPx},${centerY + bodyHalfH + finSpanPx} ${finLeX + finRootPx},${centerY + bodyHalfH}`}
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                />

                {/* Exhaust Plume when propellant still burning */}
                {burnFrac < 0.99 && (
                  <polygon
                    points={`${aftEndX + 12},${centerY - bodyHalfH * 0.52} ${aftEndX + 62},${centerY} ${aftEndX + 12},${centerY + bodyHalfH * 0.52}`}
                    fill="url(#plumeBurnGrad)"
                  />
                )}

                {/* Nozzle Bell */}
                <polygon
                  points={`${aftEndX},${centerY - bodyHalfH * 0.55} ${aftEndX + 14},${centerY - bodyHalfH * 0.85} ${aftEndX + 14},${centerY + bodyHalfH * 0.85} ${aftEndX},${centerY + bodyHalfH * 0.55}`}
                  fill="#1e293b"
                  stroke="#fb923c"
                  strokeWidth="1.6"
                />

                {/* Airframe Cylindrical Body Cutaway */}
                <rect
                  x={noseBaseX}
                  y={centerY - bodyHalfH}
                  width={aftEndX - noseBaseX}
                  height={bodyHalfH * 2}
                  fill="#0f172a"
                  stroke="#cbd5e1"
                  strokeWidth="1.8"
                />

                {/* Tangent Ogive Nose Cone */}
                <path
                  d={`M ${noseBaseX} ${centerY - bodyHalfH} Q ${noseTipX + (noseBaseX - noseTipX) * 0.36} ${centerY - bodyHalfH * 0.86}, ${noseTipX} ${centerY} Q ${noseTipX + (noseBaseX - noseTipX) * 0.36} ${centerY + bodyHalfH * 0.86}, ${noseBaseX} ${centerY + bodyHalfH} Z`}
                  fill="#1e293b"
                  stroke="#cbd5e1"
                  strokeWidth="1.8"
                />

                {/* Internal Cutaway Bays: Payload, Avionics, Depleting Propellant Grain */}
                <rect
                  x={noseBaseX + 6}
                  y={centerY - bodyHalfH + 4}
                  width={Math.max(38, Math.min(84, (payloadMassKg / 120) * 62))}
                  height={bodyHalfH * 2 - 8}
                  rx="3"
                  fill="rgba(34, 211, 238, 0.22)"
                  stroke="#22d3ee"
                  strokeWidth="1"
                />
                <text
                  x={noseBaseX + 12}
                  y={centerY - bodyHalfH - 8}
                  fill="#67e8f9"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  PAYLOAD ({payloadMassKg} kg)
                </text>

                {/* Depleting Solid/Liquid Propellant Grain */}
                {grainRemainingW > 2 && (
                  <rect
                    x={grainStartX}
                    y={centerY - bodyHalfH + 4}
                    width={grainRemainingW}
                    height={bodyHalfH * 2 - 8}
                    rx="2"
                    fill="url(#propGrainGrad)"
                    stroke="#fb923c"
                    strokeWidth="1"
                  />
                )}
                <text
                  x={grainStartX + 4}
                  y={centerY + bodyHalfH + 16}
                  fill="#fdba74"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  PROPELLANT REMAINING: {currentStab.remainingPropKg} kg ({((1 - burnFrac) * 100).toFixed(0)}%)
                </text>

                {/* Static Margin Caliper Span between X_CG and X_CP */}
                <line
                  x1={cgPx}
                  y1={centerY + bodyHalfH + 34}
                  x2={cpPx}
                  y2={centerY + bodyHalfH + 34}
                  stroke={
                    stabilityVerdict === 'UNSTABLE'
                      ? '#f43f5e'
                      : stabilityVerdict === 'OVER-STABLE'
                        ? '#f59e0b'
                        : '#34d399'
                  }
                  strokeWidth="2.2"
                />
                <line
                  x1={cgPx}
                  y1={centerY + 12}
                  x2={cgPx}
                  y2={centerY + bodyHalfH + 40}
                  stroke="#22d3ee"
                  strokeDasharray="2 2"
                />
                <line
                  x1={cpPx}
                  y1={centerY + 12}
                  x2={cpPx}
                  y2={centerY + bodyHalfH + 40}
                  stroke="#fb923c"
                  strokeDasharray="2 2"
                />
                <text
                  x={(cgPx + cpPx) / 2}
                  y={centerY + bodyHalfH + 52}
                  textAnchor="middle"
                  fill={
                    stabilityVerdict === 'UNSTABLE'
                      ? '#fb7185'
                      : stabilityVerdict === 'OVER-STABLE'
                        ? '#fbbf24'
                        : '#34d399'
                  }
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  SM = {currentStab.staticMarginCal.toFixed(2)} cal ({currentStab.xCpMm - currentStab.xCgMm} mm)
                </text>

                {/* Live Center of Gravity (X_CG) Aerospace Quadrant Marker */}
                <g transform={`translate(${cgPx}, ${centerY})`}>
                  <circle r="10" fill="#08090f" stroke="#22d3ee" strokeWidth="2.2" />
                  <path d="M 0 0 L 10 0 A 10 10 0 0 1 0 10 Z" fill="#22d3ee" />
                  <path d="M 0 0 L -10 0 A 10 10 0 0 1 0 -10 Z" fill="#22d3ee" />
                  <text
                    x="0"
                    y="-17"
                    textAnchor="middle"
                    fill="#67e8f9"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    X_CG ({(currentStab.xCgMm / 1000).toFixed(2)}m)
                  </text>
                </g>

                {/* Live Center of Pressure (X_CP) Aerodynamic Bullseye Marker */}
                <g transform={`translate(${cpPx}, ${centerY})`}>
                  <circle r="10" fill="#08090f" stroke="#fb923c" strokeWidth="2.2" />
                  <circle r="4.2" fill="#fb923c" />
                  <text
                    x="0"
                    y="-32"
                    textAnchor="middle"
                    fill="#fdba74"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    X_CP ({(currentStab.xCpMm / 1000).toFixed(2)}m)
                  </text>
                </g>

                {/* Nose Datum 0m & Aft Length Dimension */}
                <text x={noseTipX} y="24" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  0.00 m (Nose Datum)
                </text>
                <text
                  x={aftEndX}
                  y="24"
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {(base.lengthMm / 1000).toFixed(2)} m · D_body = {base.diameterMm} mm
                </text>
              </svg>
            </div>

            {/* Burn-Time Static Margin Curve (with 1.0 - 3.0 cal Safe Corridor) */}
            <div className="rounded-xl bg-[#070a14] border border-slate-800/80 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-semibold text-slate-100">
                  Static Margin Evolution During Propellant Burn (Safe Band: 1.0 – 3.0 cal)
                </span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  MET T+{burnTimeSec.toFixed(0)}s / {base.burnDurationSec}s
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stabilityCurve} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="timeSec"
                      stroke="#64748b"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickFormatter={(v) => `T+${v}s`}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      domain={[0, 4.2]}
                      tickFormatter={(v) => `${v} cal`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090d1a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceArea y1={1.0} y2={3.0} fill="#10b981" fillOpacity={0.08} />
                    <ReferenceLine y={1.0} stroke="#f43f5e" strokeDasharray="4 4" />
                    <ReferenceLine y={3.0} stroke="#f59e0b" strokeDasharray="4 4" />
                    <ReferenceLine x={Math.round(burnTimeSec / 2) * 2} stroke="#22d3ee" strokeWidth={1.5} />
                    <Line
                      type="monotone"
                      dataKey="smCal"
                      name="Static Margin (cal)"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right Control Column: KPIs + Interactive Sliders */}
          <div className="xl:col-span-4 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
              <div
                className={`rounded-xl p-3.5 border ${
                  stabilityVerdict === 'NOMINAL'
                    ? 'bg-emerald-950/20 border-emerald-500/45'
                    : stabilityVerdict === 'OVER-STABLE'
                      ? 'bg-amber-950/25 border-amber-500/55'
                      : 'bg-rose-950/30 border-rose-500/60'
                }`}
              >
                <span className="text-[10px] text-slate-400 block">STATIC MARGIN (SM)</span>
                <p className="text-2xl font-bold text-slate-50 mt-1">
                  {currentStab.staticMarginCal.toFixed(2)}{' '}
                  <span className="text-xs text-slate-400">cal</span>
                </p>
                <span
                  className={`text-[11px] font-bold block mt-1 ${
                    stabilityVerdict === 'NOMINAL'
                      ? 'text-emerald-400'
                      : stabilityVerdict === 'OVER-STABLE'
                        ? 'text-amber-300'
                        : 'text-rose-400'
                  }`}
                >
                  {stabilityVerdict === 'NOMINAL'
                    ? '● STABLE (1.0–3.0 cal)'
                    : stabilityVerdict === 'OVER-STABLE'
                      ? '▲ WEATHERCOCKING'
                      : '✖ UNSTABLE'}
                </span>
              </div>

              <div
                className={`rounded-xl p-3.5 border ${
                  twCompliant
                    ? 'bg-slate-950/80 border-slate-800'
                    : 'bg-rose-950/30 border-rose-500/60'
                }`}
              >
                <span className="text-[10px] text-slate-400 block">LIFTOFF T/W RATIO</span>
                <p className="text-2xl font-bold text-cyan-300 mt-1">
                  {currentStab.liftoffTW.toFixed(2)}
                  <span className="text-xs text-slate-400">:1</span>
                </p>
                <span
                  className={`text-[11px] font-bold block mt-1 ${
                    twCompliant ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {twCompliant ? '● PASS (≥ 5:1 Rail)' : '✖ FAIL (< 5:1)'}
                </span>
              </div>
            </div>

            {/* Interactive Aerodynamic & Mass Sliders */}
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300 font-semibold">
                <Sliders className="w-4 h-4 text-cyan-400" />
                Live Airframe Geometry &amp; Burn Controls
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Burn Time Scrub (Propellant Mass Shift)</span>
                  <span className="text-orange-300 font-semibold">
                    T+{burnTimeSec.toFixed(0)}s / {base.burnDurationSec}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={base.burnDurationSec}
                  step={1}
                  value={burnTimeSec}
                  onChange={(e) => {
                    setBurnPlaying(false);
                    setBurnTimeSec(Number(e.target.value));
                  }}
                  className="w-full accent-orange-400 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Fin Span (Semi-Span)</span>
                  <span className="text-cyan-300 font-semibold">{finSpanMm} mm</span>
                </div>
                <input
                  type="range"
                  min={Math.round(base.diameterMm * 0.38)}
                  max={Math.round(base.diameterMm * 1.45)}
                  step={5}
                  value={finSpanMm}
                  onChange={(e) => setFinSpanMm(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Fin Leading-Edge Sweep Angle</span>
                  <span className="text-cyan-300 font-semibold">{finSweepDeg}°</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={68}
                  step={1}
                  value={finSweepDeg}
                  onChange={(e) => setFinSweepDeg(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Nose Payload Mass</span>
                  <span className="text-cyan-300 font-semibold">{payloadMassKg} kg</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={
                    vehiclePresetId === 'lpsc-methalox-demo'
                      ? 520
                      : vehiclePresetId === 'rh-560-mk3'
                        ? 420
                        : 210
                  }
                  step={5}
                  value={payloadMassKg}
                  onChange={(e) => setPayloadMassKg(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            </div>

            <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-3.5 py-2.5 text-[11px] font-mono text-slate-400 flex justify-between tabular-nums">
              <span>Live Wet Mass: {currentStab.totalMassKg} kg</span>
              <span>Normal Force C_Nα: {currentStab.cnTotal} /rad</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THREE-PHASE FLIGHT & DUAL-EVENT PARACHUTE RECOVERY SIMULATOR */}
      <section className="aero-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Umbrella className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-50">
                2. Three-Phase Flight &amp; Dual-Event Parachute Recovery Simulator
              </h3>
              <p className="text-xs text-slate-400">
                Simultaneous vertical velocity V_z(t) and barometric altitude h(t) across Boost, Coast, Apogee Drogue (18 m/s), and Main Chute @ 450 m AGL (5.2 m/s)
              </p>
            </div>
          </div>
        </div>

        {/* 4 Highlighted Flight Regimes Selector Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              {
                id: 'boost' as RecoveryRegimeId,
                index: 'REGIME 01',
                title: 'Boost Phase',
                window: `T+0s → T+${recoveryData.boostEnd}s`,
                metric: `Peak V_z +${
                  vehiclePresetId === 'lpsc-methalox-demo'
                    ? '3,180'
                    : vehiclePresetId === 'rh-560-mk3'
                      ? '2,480'
                      : '1,240'
                } m/s`,
                tone: 'border-orange-500/60 bg-orange-500/12 text-orange-200',
              },
              {
                id: 'coast' as RecoveryRegimeId,
                index: 'REGIME 02',
                title: 'Unpowered Coast Phase',
                window: `T+${recoveryData.boostEnd}s → T+${recoveryData.apogeeT}s`,
                metric: `Ballistic Apogee ${vehicle.apogeeTargetKm} km`,
                tone: 'border-cyan-500/60 bg-cyan-500/12 text-cyan-200',
              },
              {
                id: 'drogue' as RecoveryRegimeId,
                index: 'REGIME 03',
                title: 'Apogee Drogue Chute Deploy',
                window: `T+${recoveryData.apogeeT}s → T+${recoveryData.drogueEndT}s`,
                metric: 'Stabilized Descent −18.0 m/s',
                tone: 'border-amber-500/60 bg-amber-500/12 text-amber-200',
              },
              {
                id: 'main' as RecoveryRegimeId,
                index: 'REGIME 04',
                title: 'Main Parachute @ 450 m AGL',
                window: `T+${recoveryData.drogueEndT}s → T+${recoveryData.touchdownT}s`,
                metric: 'Touchdown Rate −5.2 m/s',
                tone: 'border-emerald-500/60 bg-emerald-500/12 text-emerald-200',
              },
            ]
          ).map((r) => {
            const active = selectedRegime === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRegime(r.id)}
                className={`rounded-xl p-3.5 border text-left transition-colors cursor-pointer ${
                  active
                    ? r.tone
                    : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="opacity-80">{r.index}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 opacity-80" />
                </div>
                <p className="font-display text-sm font-bold mt-1">{r.title}</p>
                <p className="font-mono text-[11px] opacity-80 mt-0.5 tabular-nums">{r.window}</p>
                <p className="font-mono text-[11px] font-semibold mt-1 tabular-nums">{r.metric}</p>
              </button>
            );
          })}
        </div>

        {/* Dual Synchronized Recovery Charts: Full Mission + Terminal 450 m AGL Main Chute Inset */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 rounded-xl bg-[#070a14] border border-slate-800/80 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-semibold text-slate-100">
                Full Flight: Barometric Altitude h(t) (km) &amp; Vertical Velocity V_z(t) (m/s)
              </span>
              <span className="font-mono text-slate-400">Cyan = h(t) · Orange = V_z(t)</span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={recoveryData.points} margin={{ top: 14, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="recAltGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="timeSec"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `T+${v}s`}
                  />
                  <YAxis
                    yAxisId="alt"
                    stroke="#22d3ee"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v} km`}
                  />
                  <YAxis
                    yAxisId="vel"
                    orientation="right"
                    stroke="#fb923c"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(l) => `MET: T+${l}s`}
                  />
                  <ReferenceLine
                    yAxisId="alt"
                    x={recoveryData.boostEnd}
                    stroke="#fb923c"
                    strokeDasharray="3 3"
                    label={{ value: 'Burnout', position: 'insideTopRight', fill: '#fdba74', fontSize: 10 }}
                  />
                  <ReferenceLine
                    yAxisId="alt"
                    x={recoveryData.apogeeT}
                    stroke="#fbbf24"
                    strokeDasharray="3 3"
                    label={{ value: 'Apogee / Drogue', position: 'insideTopRight', fill: '#fcd34d', fontSize: 10 }}
                  />
                  <ReferenceLine
                    yAxisId="alt"
                    x={recoveryData.drogueEndT}
                    stroke="#34d399"
                    strokeDasharray="3 3"
                    label={{ value: 'Main 450m', position: 'insideTopLeft', fill: '#6ee7b7', fontSize: 10 }}
                  />
                  <Area
                    yAxisId="alt"
                    type="monotone"
                    dataKey="altitudeKm"
                    name="Altitude h(t) (km)"
                    stroke="#22d3ee"
                    strokeWidth={2.2}
                    fill="url(#recAltGrad)"
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="vel"
                    type="monotone"
                    dataKey="velocityMs"
                    name="Vertical Velocity V_z (m/s)"
                    stroke="#fb923c"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Terminal Recovery Zoom Inset: 450 m AGL Main Chute Step (-18.0 m/s -> -5.2 m/s) */}
          <div className="xl:col-span-5 rounded-xl bg-[#070a14] border border-emerald-500/35 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-semibold text-emerald-300">
                Terminal Recovery Inset · 450 m AGL Barometric Trigger
              </span>
              <span className="font-mono text-slate-400">−18.0 → −5.2 m/s</span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={recoveryData.terminalInset} margin={{ top: 14, right: 12, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="timeSec"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `T+${v}s`}
                  />
                  <YAxis
                    yAxisId="altM"
                    stroke="#22d3ee"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}m`}
                  />
                  <YAxis
                    yAxisId="velM"
                    orientation="right"
                    stroke="#34d399"
                    domain={[-22, 2]}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(l) => `MET: T+${l}s`}
                  />
                  <ReferenceLine
                    yAxisId="altM"
                    y={450}
                    stroke="#34d399"
                    strokeDasharray="4 4"
                    label={{ value: '450 m AGL Main Deploy', position: 'insideTopRight', fill: '#6ee7b7', fontSize: 10 }}
                  />
                  <Line
                    yAxisId="altM"
                    type="monotone"
                    dataKey="altitudeM"
                    name="Barometric Alt (m AGL)"
                    stroke="#22d3ee"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="velM"
                    type="monotone"
                    dataKey="velocityMs"
                    name="Descent Rate V_z (m/s)"
                    stroke="#34d399"
                    strokeWidth={2.4}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: NOZZLE EXPANSION & PROPELLANT REGRESSION BALLISTICS LAB (LPSC ALIGNMENT) */}
      <section className="aero-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-orange-500/25">
          <div className="flex items-center gap-2.5">
            <Flame className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-50">
                3. Nozzle Expansion &amp; Propellant Regression Ballistics Lab (LPSC Alignment)
              </h3>
              <p className="text-xs text-slate-400">
                Solid/Liquid motor chamber pressure P_c(t), isentropic exit Mach M_e, specific impulse I_sp, and structural safety factor across Max-Q
              </p>
            </div>
          </div>

          {/* Solid vs Liquid Motor Architecture Switch */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setMotorType('solid')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                motorType === 'solid'
                  ? 'bg-orange-500/20 text-orange-200 border border-orange-500/55'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Solid HTPB/AP (Rohini)
            </button>
            <button
              type="button"
              onClick={() => setMotorType('liquid')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                motorType === 'liquid'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/55'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Liquid Bipropellant (LPSC)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Controls & Live Isentropic Telemetry */}
          <div className="xl:col-span-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3">
                <span className="text-[10px] text-slate-400 block">NOZZLE EXIT MACH (M_e)</span>
                <p className="text-2xl font-bold text-cyan-300 mt-1">
                  M {ballistics.baseExitMach.toFixed(2)}
                </p>
                <span className="text-[10px] text-slate-500">ε = {expansionRatio.toFixed(1)}:1 isentropic</span>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3">
                <span className="text-[10px] text-slate-400 block">PEAK SPECIFIC IMPULSE</span>
                <p className="text-2xl font-bold text-emerald-300 mt-1">
                  {ballistics.peakIsp.toFixed(0)} <span className="text-xs text-slate-400">s</span>
                </p>
                <span className="text-[10px] text-slate-500">Peak Pc {ballistics.peakPc.toFixed(1)} bar</span>
              </div>

              <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3">
                <span className="text-[10px] text-slate-400 block">MAX-Q PEAK LOAD</span>
                <p className="text-xl font-bold text-orange-300 mt-1">
                  {ballistics.maxQPt.dynamicPressureKpa.toFixed(1)} kPa
                </p>
                <span className="text-[10px] text-slate-500">at T+{ballistics.maxQPt.timeSec}s</span>
              </div>

              <div
                className={`rounded-lg p-3 border ${
                  ballistics.minSfPt.safetyFactor >= 1.4
                    ? 'bg-emerald-950/20 border-emerald-500/45'
                    : 'bg-rose-950/30 border-rose-500/60'
                }`}
              >
                <span className="text-[10px] text-slate-400 block">MIN SAFETY FACTOR</span>
                <p className="text-xl font-bold text-slate-50 mt-1">
                  {ballistics.minSfPt.safetyFactor.toFixed(2)}×
                </p>
                <span
                  className={`text-[10px] font-bold ${
                    ballistics.minSfPt.safetyFactor >= 1.4 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {ballistics.minSfPt.safetyFactor >= 1.4 ? '● PASS (≥ 1.40×)' : '✖ MARGIN LOW'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300 font-semibold">
                <Gauge className="w-4 h-4 text-orange-400" />
                Nozzle &amp; Regression Ballistics Controls
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Nozzle Expansion Ratio (ε = A_e / A_t)</span>
                  <span className="text-cyan-300 font-semibold">{expansionRatio.toFixed(1)}:1</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={32}
                  step={0.5}
                  value={expansionRatio}
                  onChange={(e) => setExpansionRatio(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">
                    {motorType === 'solid'
                      ? 'Propellant Regression Rate Factor (r = a·Pcⁿ)'
                      : 'Chamber Feed Pressure Throttle Factor'}
                  </span>
                  <span className="text-orange-300 font-semibold">
                    {(burnRateFactor * 100).toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.25}
                  step={0.05}
                  value={burnRateFactor}
                  onChange={(e) => setBurnRateFactor(Number(e.target.value))}
                  className="w-full accent-orange-400 cursor-pointer"
                />
              </label>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-400">
                  Specific Heat Ratio γ = {motorType === 'solid' ? '1.21' : '1.24'}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {ballistics.minSfPt.safetyFactor >= 1.4 ? 'Max-Q Qualified' : 'Reduce Throttle'}
                </span>
              </div>
            </div>
          </div>

          {/* Multi-Axis Ballistics & Structural Safety Factor Chart across Max-Q */}
          <div className="xl:col-span-8 rounded-xl bg-[#070a14] border border-slate-800/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-display font-semibold text-slate-100">
                Chamber Pressure P_c(t), Exit Mach M_e, Specific Impulse I_sp &amp; Safety Factor Across Max-Q
              </span>
              <span className="font-mono text-slate-400">
                Orange = Pc (bar) · Green = Isp (s) · Cyan = Safety Factor (×) · Sky = Exit Mach
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={ballistics.points} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="balPcGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fb923c" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#fb923c" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="timeSec"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v) => `T+${v}s`}
                  />
                  {/* Left Axis: Pc (bar) & Isp (s) */}
                  <YAxis
                    yAxisId="left"
                    stroke="#fb923c"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  {/* Right Axis: Safety Factor (x) & Exit Mach (M_e) */}
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#22d3ee"
                    domain={[0, 5]}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d1a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(l) => `MET: T+${l}s`}
                  />
                  {/* Max-Q Vertical Peak Marker */}
                  <ReferenceLine
                    yAxisId="left"
                    x={ballistics.maxQPt.timeSec}
                    stroke="#f43f5e"
                    strokeDasharray="4 4"
                    label={{
                      value: `Max-Q (${ballistics.maxQPt.dynamicPressureKpa} kPa)`,
                      position: 'insideTopRight',
                      fill: '#fb7185',
                      fontSize: 10,
                    }}
                  />
                  {/* Minimum Structural Safety Factor Threshold (1.40x) */}
                  <ReferenceLine
                    yAxisId="right"
                    y={1.4}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    label={{
                      value: 'Min SF 1.40×',
                      position: 'insideBottomRight',
                      fill: '#fbbf24',
                      fontSize: 10,
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="pcBar"
                    name="Chamber Pressure Pc (bar)"
                    stroke="#fb923c"
                    strokeWidth={2.4}
                    fill="url(#balPcGrad)"
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="ispSec"
                    name="Specific Impulse Isp (s)"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="safetyFactor"
                    name="Structural Safety Factor (×)"
                    stroke="#22d3ee"
                    strokeWidth={2.4}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="exitMach"
                    name="Nozzle Exit Mach (M_e)"
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <ReferenceDot
                    yAxisId="right"
                    x={ballistics.maxQPt.timeSec}
                    y={ballistics.maxQPt.safetyFactor}
                    r={5.5}
                    fill="#22d3ee"
                    stroke="#08090f"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
