import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { LaunchRangeId, VehiclePresetId } from '../types/mission';

const HERO_LAUNCHPAD_IMAGE = '/src/assets/images/rohini_launchpad_dusk_1797080467042.jpg';

interface LaunchpadSplashScreenProps {
  vehiclePresetId: VehiclePresetId;
  launchRangeId: LaunchRangeId;
  onSelectVehicle: (id: VehiclePresetId) => void;
  onSelectRange: (id: LaunchRangeId) => void;
  onEnterConsole: () => void;
}

const READINESS_STEPS = [
  {
    code: '[1/4]',
    label: 'Pressurizing Propellant Feedlines...',
    doneLabel: 'Propellant Feedlines Pressurized (68.0 bar N2O4/HTPB Nom.)',
    atMs: 580,
  },
  {
    code: '[2/4]',
    label: 'Zeroing Chamber Pressure & Thermocouple Transducers...',
    doneLabel: 'LPSC Pc & Nozzle Throat Tt Transducers Zeroed',
    atMs: 1200,
  },
  {
    code: '[3/4]',
    label: 'Arming Pyrotechnic Stage Separation...',
    doneLabel: 'Interstage Pyrotechnic Separation Circuit Armed',
    atMs: 1850,
  },
  {
    code: '[4/4]',
    label: 'Range Green — TERLS / SDSC SHAR',
    doneLabel: 'Range Green — TERLS / SDSC SHAR Clear for Launch',
    atMs: 2480,
  },
];

const ALTITUDE_BANDS = [
  { alt: '470 km', label: 'Thermosphere · F2 Peak', topPct: 11 },
  { alt: '116 km', label: 'RH-300 Apogee · E-Region', topPct: 29 },
  { alt: '85 km', label: 'Mesopause', topPct: 47 },
  { alt: '50 km', label: 'Stratopause', topPct: 65 },
  { alt: '12 km', label: 'Tropopause · Max-Q', topPct: 81 },
];

const EMBER_PARTICLES = [
  { id: 1, left: '62%', bottom: '18%', size: 4, dx: '-22px', dur: '3.6s', delay: '0s', color: '#fb923c' },
  { id: 2, left: '64%', bottom: '17%', size: 3, dx: '16px', dur: '4.2s', delay: '0.5s', color: '#f97316' },
  { id: 3, left: '65.5%', bottom: '19%', size: 5, dx: '-10px', dur: '3.9s', delay: '1.1s', color: '#fdba74' },
  { id: 4, left: '61%', bottom: '16%', size: 3, dx: '-34px', dur: '4.8s', delay: '1.6s', color: '#fb923c' },
  { id: 5, left: '66.5%', bottom: '18%', size: 4, dx: '26px', dur: '3.4s', delay: '0.8s', color: '#f97316' },
  { id: 6, left: '63.2%', bottom: '16%', size: 2.5, dx: '8px', dur: '5.1s', delay: '2.0s', color: '#fde68a' },
  { id: 7, left: '64.8%', bottom: '17%', size: 3.5, dx: '-16px', dur: '4.4s', delay: '2.4s', color: '#fb923c' },
  { id: 8, left: '60%', bottom: '15%', size: 3, dx: '-28px', dur: '4.6s', delay: '0.3s', color: '#22d3ee' },
  { id: 9, left: '67.5%', bottom: '16%', size: 2.5, dx: '32px', dur: '5.0s', delay: '1.4s', color: '#22d3ee' },
  { id: 10, left: '63.8%', bottom: '18%', size: 4.5, dx: '-6px', dur: '3.7s', delay: '1.9s', color: '#f97316' },
];

export const LaunchpadSplashScreen: React.FC<LaunchpadSplashScreenProps> = ({
  vehiclePresetId,
  launchRangeId,
  onSelectVehicle,
  onSelectRange,
  onEnterConsole,
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const next = Math.min(2550, now - start);
      setElapsedMs(next);
      if (next < 2550) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  const progressPct = Math.min(100, (elapsedMs / 2500) * 100);
  const isRangeGreen = elapsedMs >= 2480;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 bg-[#08090F] text-slate-100 overflow-y-auto overflow-x-hidden flex flex-col justify-between"
      role="dialog"
      aria-modal="true"
      aria-label="AEROSENSE AI Pre-Launch Readiness Intro"
    >
      {/* Background Layer 1: Generated Coastal Launchpad Dusk Artwork + Resilient Fallback */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
        {!imgFailed ? (
          <img
            src={HERO_LAUNCHPAD_IMAGE}
            alt="Two-stage Rohini sounding rocket poised on an Indian coastal launchpad at dusk with glowing ignition exhaust light"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center opacity-85 scale-[1.01]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#08090F] via-[#0d1424] to-[#1a1210]" />
        )}

        {/* Measured Dark-Glass Contrast Scrim (Preserves Rocket Visibility on Right, Crisp Legibility on Left) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(8,9,15,0.96) 0%, rgba(8,9,15,0.88) 42%, rgba(8,9,15,0.48) 68%, rgba(8,9,15,0.78) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,9,15,0.72) 0%, rgba(8,9,15,0.08) 32%, rgba(8,9,15,0.22) 72%, rgba(8,9,15,0.94) 100%)',
          }}
        />

        {/* Background Layer 2: Glowing Exhaust Plume Telemetry Arcs & Atmospheric Layer Bands */}
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-90"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="splashPlumeArc" x1="0%" y1="100%" x2="85%" y2="0%">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#fb923c" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id="splashCyanArc" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
              <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.05" />
            </linearGradient>
            <radialGradient id="padHeatGlow" cx="64%" cy="76%" r="24%">
              <stop offset="0%" stopColor="#fb923c" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#f97316" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#08090F" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Atmospheric Layer Horizontal Reference Bands */}
          {[115, 270, 425, 585, 730].map((y, idx) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="1440"
              y2={y}
              stroke={idx === 0 ? '#22d3ee' : '#334155'}
              strokeOpacity={idx === 0 ? 0.22 : 0.22}
              strokeDasharray="4 10"
              strokeWidth="1"
            />
          ))}

          {/* Pad Warm Exhaust Bloom */}
          <rect x="0" y="0" width="1440" height="900" fill="url(#padHeatGlow)" />

          {/* Glowing Exhaust-Plume Ascent Telemetry Arc (Primary RH-560 Corridor) */}
          <path
            d="M 922 695 C 930 470, 995 250, 1295 75"
            fill="none"
            stroke="url(#splashPlumeArc)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M 922 695 C 930 470, 995 250, 1295 75"
            fill="none"
            stroke="#fb923c"
            strokeWidth="1.5"
            strokeDasharray="8 8"
            className="animate-telemetry-arc"
            opacity="0.85"
          />

          {/* Secondary Upper-Atmosphere Nominal Envelope Arc */}
          <path
            d="M 922 695 C 948 515, 1055 315, 1385 165"
            fill="none"
            stroke="url(#splashCyanArc)"
            strokeWidth="1.8"
            strokeDasharray="6 10"
            className="animate-telemetry-arc"
          />

          {/* Trajectory Milestone Nodes along Telemetry Arc */}
          {[
            { cx: 954, cy: 486, label: 'MAX-Q · 184 kPa' },
            { cx: 1018, cy: 332, label: 'STAGE SEP · T+31s' },
            { cx: 1152, cy: 162, label: 'APOGEE · 470 km' },
          ].map((pt) => (
            <g key={pt.label}>
              <circle cx={pt.cx} cy={pt.cy} r="4.5" fill="#08090F" stroke="#22d3ee" strokeWidth="2" />
              <line
                x1={pt.cx + 7}
                y1={pt.cy}
                x2={pt.cx + 24}
                y2={pt.cy}
                stroke="#22d3ee"
                strokeOpacity="0.6"
                strokeWidth="1"
              />
              <text
                x={pt.cx + 30}
                y={pt.cy + 4}
                fill="#cbd5e1"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="0.06em"
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>

        {/* Background Layer 3: Subtle Animated Rocket-Plume Ember Particles */}
        {EMBER_PARTICLES.map((p) => (
          <span
            key={p.id}
            className="absolute rounded-full animate-ember"
            style={
              {
                left: p.left,
                bottom: p.bottom,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
                '--ember-dx': p.dx,
                '--ember-dur': p.dur,
                '--ember-delay': p.delay,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Background Layer 4: Right-Edge Atmospheric Altitude Tick Marks */}
        <div className="hidden lg:block fixed right-6 top-0 bottom-0 w-44 pointer-events-none">
          <div className="absolute right-0 top-14 bottom-14 w-px bg-slate-700/60" />
          {ALTITUDE_BANDS.map((band) => (
            <div
              key={band.alt}
              className="absolute right-0 flex items-center gap-2.5"
              style={{ top: `${band.topPct}%` }}
            >
              <div className="text-right">
                <p className="font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                  {band.alt}
                </p>
                <p className="font-mono text-[10px] text-slate-400">{band.label}</p>
              </div>
              <span className="w-3 h-px bg-cyan-400/75" />
            </div>
          ))}
        </div>
      </div>

      {/* Top Subtle Telemetry Bar */}
      <div className="relative z-10 px-6 sm:px-10 pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
          <span className="text-orange-400 font-semibold">VSSC / LPSC</span>
          <span aria-hidden="true">·</span>
          <span>Rohini Sounding Rocket Telemetry</span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-cyan-300">
            {launchRangeId === 'sdsc-shar' ? 'SDSC SHAR · 13.72°N' : 'TERLS THUMBA · 8.53°N'}
          </span>
        </div>

        <button
          type="button"
          onClick={onEnterConsole}
          className="text-xs font-mono text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip Intro →
        </button>
      </div>

      {/* Centerpiece Dark-Glass Boot Reveal Card (Positioned Left-Center for Balanced Split Against Rocket) */}
      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-10 lg:px-16 py-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-2xl rounded-2xl bg-[#0b0e18]/82 border border-slate-700/55 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-6"
        >
          {/* Mission Patch + Brand Title Lockup */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Custom Animated Vector Thrust-Nozzle Mission Patch */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="w-20 h-20 sm:w-24 sm:h-24 shrink-0"
            >
              <svg
                viewBox="0 0 120 120"
                className="w-full h-full drop-shadow-[0_0_24px_rgba(34,211,238,0.28)]"
                aria-label="AEROSENSE AI Vector Thrust-Nozzle Mission Patch"
              >
                <defs>
                  <linearGradient id="patchRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="55%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                  <linearGradient id="nozzleFlame" x1="0.5" y1="0" x2="0.5" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="45%" stopColor="#fb923c" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Octagonal Mission Patch Shield */}
                <polygon
                  points="36,6 84,6 114,36 114,84 84,114 36,114 6,84 6,36"
                  fill="#0b1222"
                  stroke="url(#patchRing)"
                  strokeWidth="2.5"
                />
                <polygon
                  points="40,13 80,13 107,40 107,80 80,107 40,107 13,80 13,40"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {/* Orbital Telemetry Sweep */}
                <ellipse
                  cx="60"
                  cy="62"
                  rx="38"
                  ry="14"
                  transform="rotate(-24 60 62)"
                  fill="none"
                  stroke="#22d3ee"
                  strokeOpacity="0.65"
                  strokeWidth="1.5"
                />
                {/* Two-Stage Rohini Vector Silhouette */}
                <path
                  d="M60 19 L66 33 L66 64 L71 74 L49 74 L54 64 L54 33 Z"
                  fill="#e2e8f0"
                />
                {/* Stage Separation Band */}
                <rect x="54" y="45" width="12" height="4" fill="#f97316" />
                {/* Stabilizer Fins */}
                <path d="M54 60 L44 72 L51 72 Z" fill="#94a3b8" />
                <path d="M66 60 L76 72 L69 72 Z" fill="#94a3b8" />
                {/* Vector Thrust-Nozzle Bell */}
                <path
                  d="M54 74 L66 74 L70 84 L50 84 Z"
                  fill="#1e293b"
                  stroke="#fb923c"
                  strokeWidth="1.4"
                />
                {/* Glowing Thrust Exhaust Plume */}
                <path
                  d="M53 84 L67 84 L60 106 Z"
                  fill="url(#nozzleFlame)"
                  className="animate-nozzle-glow"
                />
              </svg>
            </motion.div>

            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-mono text-cyan-400 tracking-wide">
                Mission Readiness Boot Sequence · Simulated Flight Console
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-none">
                AEROSENSE <span className="text-cyan-400">AI</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 font-medium">
                ISRO VSSC / LPSC Sounding Rocket &amp; Propulsion Telemetry Workbench
              </p>
            </div>
          </div>

          {/* Quick Vehicle & Range Pre-Arm Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
              {(
                [
                  { id: 'rh-560-mk3', label: 'RH-560 Mk-III · 470 km' },
                  { id: 'rh-300-mk2', label: 'RH-300 Mk-II · 116 km' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVehicle(v.id)}
                  className={`flex-1 px-2.5 py-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    vehiclePresetId === v.id
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
              {(
                [
                  { id: 'sdsc-shar', label: 'SDSC SHAR' },
                  { id: 'terls-thumba', label: 'TERLS Thumba' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRange(r.id)}
                  className={`flex-1 px-2.5 py-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    launchRangeId === r.id
                      ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2.5-Second Pre-Launch Readiness Check Panel */}
          <div className="rounded-xl bg-[#070911]/90 border border-slate-800/90 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 font-semibold flex items-center gap-2">
                <ShieldCheck
                  className={`w-4 h-4 ${isRangeGreen ? 'text-emerald-400' : 'text-orange-400'}`}
                />
                Pre-Launch Readiness Check
              </span>
              <span
                className={`tabular-nums font-semibold ${
                  isRangeGreen ? 'text-emerald-400' : 'text-cyan-300'
                }`}
              >
                {isRangeGreen ? 'RANGE GREEN · READY' : `${progressPct.toFixed(0)}%`}
              </span>
            </div>

            {/* Smooth Progress Rail */}
            <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-cyan-400 transition-[width] duration-75"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* 4 Step Telemetry Checklist */}
            <div className="space-y-2 pt-1 font-mono text-xs">
              {READINESS_STEPS.map((step, index) => {
                const completed = elapsedMs >= step.atMs;
                const prevTime = index === 0 ? 0 : READINESS_STEPS[index - 1].atMs;
                const active = !completed && elapsedMs >= prevTime;
                return (
                  <div
                    key={step.code}
                    className={`flex items-center justify-between gap-3 transition-opacity duration-200 ${
                      completed
                        ? 'text-slate-100 opacity-100'
                        : active
                          ? 'text-cyan-200 opacity-100'
                          : 'text-slate-500 opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`shrink-0 font-semibold ${
                          completed
                            ? 'text-emerald-400'
                            : active
                              ? 'text-orange-400'
                              : 'text-slate-600'
                        }`}
                      >
                        {step.code}
                      </span>
                      <span className="truncate">
                        {completed ? step.doneLabel : step.label}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px]">
                      {completed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                          <Check className="w-3.5 h-3.5" /> OK
                        </span>
                      ) : active ? (
                        <span className="text-orange-300">CHECKING</span>
                      ) : (
                        <span className="text-slate-600">WAIT</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Glowing ARM & LAUNCH CONSOLE CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={onEnterConsole}
              className={`group inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl font-display font-bold text-sm sm:text-base tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${
                isRangeGreen
                  ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-cyan-400 text-slate-950 shadow-[0_0_32px_rgba(251,146,60,0.45)] hover:shadow-[0_0_44px_rgba(34,211,238,0.6)] hover:scale-[1.01]'
                  : 'bg-cyan-500/90 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.3)] hover:bg-cyan-400'
              }`}
            >
              <span>ARM &amp; LAUNCH CONSOLE</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            <p className="text-xs font-mono text-slate-400 leading-relaxed">
              Click the <span className="text-slate-200">AEROSENSE AI</span> logo anytime to replay
              this launchpad sequence.
            </p>
          </div>
        </motion.div>
      </div>

      {/* Subtle Bottom Range Coordinate Caption */}
      <div className="relative z-10 px-6 sm:px-10 pb-5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <span>Educational Aerospace Telemetry Simulation · No Operational Propulsion Control</span>
        <span className="tabular-nums">
          RH-300 Mk-II (116 km) · RH-560 Mk-III (470 km) · 1D Kalman Signal Conditioning
        </span>
      </div>
    </motion.div>
  );
};
