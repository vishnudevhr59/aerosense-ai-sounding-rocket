import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, HelpCircle, Sliders } from 'lucide-react';
import { computeAtmosphericProfile } from '../data/atmosphereModel';
import { KNOWLEDGE_QUIZ, KNOWLEDGE_TOPICS, KnowledgeTopic } from '../data/rocketComponents';

export const KnowledgeCenterModule: React.FC = () => {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(KNOWLEDGE_TOPICS[0].id);
  const [probeAltKm, setProbeAltKm] = useState<number>(14);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const topic: KnowledgeTopic =
    KNOWLEDGE_TOPICS.find((t) => t.id === selectedTopicId) ?? KNOWLEDGE_TOPICS[0];

  const liveLayerSample = useMemo(
    () => computeAtmosphericProfile(probeAltKm * 1000, 40),
    [probeAltKm]
  );

  const atmosphericLayerName =
    probeAltKm < 11
      ? 'Troposphere (Weather & Convective Cooling Layer)'
      : probeAltKm < 20
        ? 'Tropopause (Cold Thermal Transition Boundary)'
        : probeAltKm < 47
          ? 'Stratosphere (Ozone UV Absorption & Warming)'
          : 'Stratopause (Upper Stratospheric Boundary)';

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = KNOWLEDGE_QUIZ.filter(
    (q) => quizAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono text-cyan-400">
          Module 11 · Interactive Aerospace & Atmospheric Science Curriculum
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1">
          Educational Knowledge Center
        </h2>
        <p className="text-sm text-slate-400 mt-1 max-w-3xl">
          Explore foundational concepts behind sounding rockets, modular environmental payloads,
          atmospheric sensor physics, radio telemetry, vertical profiling, and scientific data
          collection.
        </p>
      </div>

      {/* Topic Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {KNOWLEDGE_TOPICS.map((t, index) => {
          const active = t.id === topic.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTopicId(t.id)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-cyan-500/15 border-cyan-500/60'
                  : 'aero-panel hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className={active ? 'text-cyan-300' : 'text-slate-400'}>
                  0{index + 1}. Concept Guide
                </span>
                <span className="text-slate-500">{t.readingTime}</span>
              </div>
              <p
                className={`font-display text-sm font-semibold mt-1 ${
                  active ? 'text-white' : 'text-slate-200'
                }`}
              >
                {t.title}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Topic Deep-Dive Article + Custom Conceptual Diagram */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 aero-panel rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{topic.subtitle}</span>
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-50 mt-1">{topic.title}</h3>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{topic.summary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topic.keyPoints.map((kp, i) => (
              <div
                key={i}
                className="p-4 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5"
              >
                <h4 className="font-display text-sm font-semibold text-cyan-300">{kp.heading}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{kp.detail}</p>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-lg bg-cyan-950/25 border border-cyan-500/35 space-y-1">
            <p className="font-display text-sm font-semibold text-cyan-200">{topic.calloutTitle}</p>
            <p className="text-xs text-slate-300 leading-relaxed">{topic.calloutText}</p>
          </div>
        </div>

        {/* Interactive Atmospheric Altitude Explorer (Always Accessible Right Panel) */}
        <div className="aero-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Interactive Atmospheric Layer Probe
              </h3>
              <p className="text-xs text-slate-400">
                Slide altitude to inspect live ISA conditions
              </p>
            </div>
            <Sliders className="w-4 h-4 text-cyan-400" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Probe Altitude</span>
              <span className="text-cyan-300 text-base font-bold tabular-nums">
                {probeAltKm.toFixed(1)} km
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={0.5}
              value={probeAltKm}
              onChange={(e) => setProbeAltKm(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>0 km Surface</span>
              <span>11 km Tropo</span>
              <span>25 km Ozone</span>
              <span>50 km Apogee</span>
            </div>
          </div>

          {/* Visual Vertical Column SVG */}
          <div className="rounded-lg bg-[#050914] border border-slate-800 p-3">
            <svg viewBox="0 0 260 155" className="w-full h-auto block">
              <rect x="16" y="10" width="228" height="32" fill="rgba(249,115,22,0.12)" />
              <rect x="16" y="42" width="228" height="52" fill="rgba(6,182,212,0.12)" />
              <rect x="16" y="94" width="228" height="24" fill="rgba(56,189,248,0.14)" />
              <rect x="16" y="118" width="228" height="28" fill="rgba(16,185,129,0.12)" />

              <text x="24" y="29" fill="#fdba74" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Stratopause (47–50 km)
              </text>
              <text x="24" y="71" fill="#67e8f9" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Stratosphere & Ozone (20–47 km)
              </text>
              <text x="24" y="109" fill="#7dd3fc" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Tropopause (11–20 km)
              </text>
              <text x="24" y="135" fill="#6ee7b7" fontSize="9" fontFamily="JetBrains Mono, monospace">
                Troposphere (0–11 km)
              </text>

              {/* Dynamic Altitude Pointer Line */}
              <line
                x1="12"
                x2="248"
                y1={144 - (probeAltKm / 50) * 130}
                y2={144 - (probeAltKm / 50) * 130}
                stroke="#f97316"
                strokeWidth="2"
              />
              <circle
                cx="236"
                cy={144 - (probeAltKm / 50) * 130}
                r="4.5"
                fill="#fb923c"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          <p className="text-xs font-medium text-cyan-200">{atmosphericLayerName}</p>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-sans">Temperature</div>
              <div className="text-sm font-bold text-cyan-300 mt-0.5">
                {liveLayerSample.temperatureC.toFixed(1)} °C
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-sans">Pressure</div>
              <div className="text-sm font-bold text-sky-300 mt-0.5">
                {liveLayerSample.pressureHpa.toFixed(1)} hPa
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-sans">Humidity</div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5">
                {liveLayerSample.humidityPct.toFixed(1)} % RH
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-[11px] text-slate-400 font-sans">UV Index</div>
              <div className="text-sm font-bold text-orange-300 mt-0.5">
                {liveLayerSample.uvIndex.toFixed(1)} UV
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Knowledge Check Quiz */}
      <div className="aero-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-cyan-400" />
            <h3 className="font-display text-lg font-semibold text-slate-100">
              Interactive Aerospace Knowledge Check
            </h3>
          </div>
          <span className="font-mono text-xs text-cyan-300 tabular-nums">
            Score: {correctCount} / {KNOWLEDGE_QUIZ.length} ({answeredCount} answered)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {KNOWLEDGE_QUIZ.map((q, qIdx) => {
            const chosen = quizAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3"
              >
                <p className="text-sm font-medium text-slate-100">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    let btnStyle =
                      'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600';
                    if (isAnswered && optIdx === q.correctIndex) {
                      btnStyle = 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200';
                    } else if (selected && !isCorrect) {
                      btnStyle = 'bg-rose-500/15 border-rose-500/50 text-rose-200';
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${btnStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <div className="flex items-start gap-2 text-xs text-slate-300 pt-1">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isCorrect ? 'text-emerald-400' : 'text-orange-400'
                      }`}
                    />
                    <span>{q.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
