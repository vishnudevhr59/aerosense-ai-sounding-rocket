import React, { useRef, useState } from 'react';
import {
  AudioLines,
  Bot,
  ExternalLink,
  FileSearch,
  Globe,
  Languages,
  MapPin,
  Mic,
  MicOff,
  Search,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  LiveTelemetryFrame,
  SimulationParams,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
} from '../engine/flightPhysicsEngine';

interface MissionAiHubTabProps {
  params: SimulationParams;
  currentFrame: LiveTelemetryFrame;
}

type AiSubPanel = 'chat' | 'documents' | 'semantic' | 'voice';
type GroundingMode = 'none' | 'search' | 'maps';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  groundingLinks?: Array<{ title: string; uri: string; source: 'web' | 'maps' }>;
}

interface SemanticMatch {
  id: string;
  category: string;
  title: string;
  body: string;
  score: number;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function float32ToPcm16Base64(input: Float32Array): string {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return arrayBufferToBase64(buf);
}

function playPcm24kAudio(base64Data: string, audioCtx: AudioContext) {
  const bin = atob(base64Data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) float32[i] = pcm16[i] / 32768;

  const buffer = audioCtx.createBuffer(1, float32.length, 24000);
  buffer.getChannelData(0).set(float32);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.connect(audioCtx.destination);
  src.start();
}

export const MissionAiHubTab: React.FC<MissionAiHubTabProps> = ({ params, currentFrame }) => {
  const vehicle = WORKBENCH_VEHICLES[params.vehicleId];
  const range = WORKBENCH_RANGES[params.rangeId];

  const [subPanel, setSubPanel] = useState<AiSubPanel>('chat');

  // 1. Flight Director Chat State
  const [chatModel, setChatModel] = useState<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'>(
    'gemini-4-hydrogen'
  );
  const [groundingMode, setGroundingMode] = useState<GroundingMode>('none');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: `Flight Director Copilot online for ${vehicle.designation} at ${range.code}. Ask about live Max-Q margins, LPSC TMR transducer diagnostics, MOSDAC upper-atmosphere conditions, or enable Google Search / Google Maps grounding.`,
    },
  ]);

  // 2. Document Analyzer State
  const [docPrompt, setDocPrompt] = useState(
    'Extract propulsion chamber pressure limits, trajectory apogee/Max-Q margins, and flag any anomalies or range safety concerns.'
  );
  const [docFileName, setDocFileName] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docResult, setDocResult] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // 3. Semantic Search State
  const [semQuery, setSemQuery] = useState('LPSC turbopump 165 bar TMR voter latency');
  const [semLoading, setSemLoading] = useState(false);
  const [semResults, setSemResults] = useState<SemanticMatch[]>([]);
  const [semError, setSemError] = useState<string | null>(null);

  // 4. Audio Transcription & Live Comms Voice Loop State
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioTranscript, setAudioTranscript] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [liveMode, setLiveMode] = useState<'transcribe' | 'translate'>('translate');
  const [targetLang, setTargetLang] = useState('Hindi');
  const [liveActive, setLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Idle — click Start Live Comms Loop');
  const [liveInputLog, setLiveInputLog] = useState<string[]>([]);
  const [liveOutputLog, setLiveOutputLog] = useState<string[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const handleSendChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const updated: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(updated);
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: chatModel,
          groundingMode,
          messages: updated.map((m) => ({ role: m.role, text: m.text })),
          rangeCoords: { lat: range.latitudeDeg, lng: range.longitudeDeg },
          telemetryContext: {
            vehicle: vehicle.fullName,
            range: range.name,
            metSec: currentFrame.timeSec,
            altitudeKm: currentFrame.altitudeKm,
            mach: currentFrame.mach,
            dynamicPressureKpa: currentFrame.dynamicPressureKpa,
            kalmanPcBar: currentFrame.tmr.kalmanPcBar,
            staticMarginCal: currentFrame.stability.staticMarginCal,
            isolatedChannel: currentFrame.tmr.isolatedChannel,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Chat request failed');
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: data.text,
          groundingLinks: data.groundingLinks || [],
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach Flight Director Copilot.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocFileName(file.name);
    setDocError(null);
    setDocResult(null);
    setDocLoading(true);

    try {
      const buf = await file.arrayBuffer();
      const base64Data = arrayBufferToBase64(buf);
      const mimeType = file.type || 'text/plain';

      const res = await fetch('/api/analyze-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType,
          base64Data,
          prompt: docPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document analysis failed');
      setDocResult(data.analysis);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'File analysis failed.');
    } finally {
      setDocLoading(false);
    }
  };

  const handleSemanticSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!semQuery.trim() || semLoading) return;
    setSemLoading(true);
    setSemError(null);
    try {
      const res = await fetch('/api/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: semQuery }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Semantic search failed');
      setSemResults(data.results || []);
    } catch (err) {
      setSemError(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setSemLoading(false);
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioError(null);
    setAudioTranscript(null);
    setAudioLoading(true);
    try {
      const buf = await file.arrayBuffer();
      const base64Data = arrayBufferToBase64(buf);
      const res = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data,
          mimeType: file.type || 'audio/wav',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transcription failed');
      setAudioTranscript(data.transcript || '(Empty transcript)');
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Transcription error.');
    } finally {
      setAudioLoading(false);
    }
  };

  const stopLiveVoice = () => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    setLiveActive(false);
    setLiveStatus('Disconnected');
  };

  const startLiveVoice = async () => {
    stopLiveVoice();
    setLiveInputLog([]);
    setLiveOutputLog([]);
    setLiveStatus('Connecting live audio bridge...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const endpoint =
        liveMode === 'translate'
          ? `${proto}://${window.location.host}/ws/live-translate?targetLanguage=${encodeURIComponent(targetLang)}`
          : `${proto}://${window.location.host}/ws/live-transcribe`;

      const ws = new WebSocket(endpoint);
      wsRef.current = ws;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const playCtx = new AudioContext({ sampleRate: 24000 });

      ws.onopen = () => {
        setLiveActive(true);
        setLiveStatus(
          liveMode === 'translate'
            ? `LIVE · Translating Mission Comms → ${targetLang}`
            : 'LIVE · Streaming Mic Transcription (gemini-3.5-transcribe-live)'
        );

        const source = audioCtx.createMediaStreamSource(stream);
        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const samples = ev.inputBuffer.getChannelData(0);
          ws.send(JSON.stringify({ type: 'audio', data: float32ToPcm16Base64(samples) }));
        };

        source.connect(processor);
        processor.connect(audioCtx.destination);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            text?: string;
            data?: string;
            message?: string;
          };
          if (msg.type === 'input_transcript' && msg.text) {
            setLiveInputLog((prev) => [...prev.slice(-15), msg.text!]);
          } else if ((msg.type === 'output_transcript' || msg.type === 'text') && msg.text) {
            setLiveOutputLog((prev) => [...prev.slice(-15), msg.text!]);
          } else if (msg.type === 'audio' && msg.data) {
            playPcm24kAudio(msg.data, playCtx);
          } else if (msg.type === 'error' && msg.message) {
            setLiveStatus(`Error: ${msg.message}`);
          }
        } catch {
          // Ignore invalid JSON frames
        }
      };

      ws.onerror = () => {
        setLiveStatus('WebSocket audio error — check server connection.');
      };

      ws.onclose = () => {
        setLiveActive(false);
      };
    } catch (err) {
      setLiveStatus(
        err instanceof Error ? `Mic unavailable: ${err.message}` : 'Microphone permission denied.'
      );
      stopLiveVoice();
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER + SUB-TOOL NAVIGATION BAR */}
      <section className="aero-panel rounded-xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Mission Intelligence Hub · Grounded Flight Director AI</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Flight Director Copilot, Document Analyzer &amp; Comms Voice Loop
          </h2>
          <p className="text-xs text-slate-400">
            Live context synced to {vehicle.designation} · {range.code} · Alt{' '}
            {currentFrame.altitudeKm.toFixed(1)} km · P_c {currentFrame.tmr.kalmanPcBar.toFixed(1)} bar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'chat', label: 'Flight Copilot', icon: Bot },
              { id: 'documents', label: 'Doc & CSV Analyzer', icon: FileSearch },
              { id: 'semantic', label: 'ISRO Semantic Search', icon: Search },
              { id: 'voice', label: 'Audio & Live Comms', icon: AudioLines },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subPanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubPanel(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                    : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* PANEL 1: FLIGHT DIRECTOR CHAT + GOOGLE SEARCH & GOOGLE MAPS GROUNDING */}
      {subPanel === 'chat' && (
        <section className="aero-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-slate-400">ENGINE:</span>
              {(
                [
                  { id: 'gemini-4-hydrogen', label: 'High-Reasoning (Hydrogen)' },
                  { id: 'gemini-3.5-flash-lite', label: 'Low-Latency (Flash-Lite)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChatModel(m.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold cursor-pointer ${
                    chatModel === m.id
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-400 mr-1">GROUNDING:</span>
              <button
                type="button"
                onClick={() => setGroundingMode('none')}
                className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                  groundingMode === 'none'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                Telemetry Only
              </button>
              <button
                type="button"
                onClick={() => setGroundingMode('search')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                  groundingMode === 'search'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/50'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                <Globe className="w-3 h-3" />
                Google Search
              </button>
              <button
                type="button"
                onClick={() => setGroundingMode('maps')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                  groundingMode === 'maps'
                    ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                <MapPin className="w-3 h-3" />
                Google Maps ({range.code})
              </button>
            </div>
          </div>

          <div className="h-[360px] overflow-y-auto space-y-3 pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-cyan-500/15 border border-cyan-500/40 text-slate-100 ml-8'
                    : 'bg-slate-950/90 border border-slate-800 text-slate-200 mr-8'
                }`}
              >
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                  {m.role === 'user' ? 'Flight Director' : 'AEROSENSE Copilot'}
                </p>
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.groundingLinks && m.groundingLinks.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                    {m.groundingLinks.map((link, lIdx) => (
                      <a
                        key={lIdx}
                        href={link.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-cyan-300 hover:border-cyan-400"
                      >
                        {link.source === 'maps' ? (
                          <MapPin className="w-3 h-3 text-orange-400" />
                        ) : (
                          <Globe className="w-3 h-3 text-emerald-400" />
                        )}
                        <span className="max-w-[200px] truncate">{link.title}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs font-mono text-cyan-300 animate-pulse px-2">
                Analyzing live telemetry stream...
              </div>
            )}
          </div>

          {chatError && (
            <p className="text-xs font-mono text-rose-400 bg-rose-500/10 border border-rose-500/40 rounded-lg px-3 py-2">
              {chatError}
            </p>
          )}

          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Ask about ${vehicle.designation} stability, LPSC P_c, or ${range.code} corridor...`}
              className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-mono font-bold text-xs hover:bg-cyan-400 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </section>
      )}

      {/* PANEL 2: DOCUMENT & TELEMETRY CSV/PDF ANALYZER */}
      {subPanel === 'documents' && (
        <section className="aero-panel rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-slate-100">
              Mission Telemetry &amp; Flight Readiness Document Analyzer
            </h3>
            <p className="text-xs text-slate-400">
              Upload an exported AEROSENSE <code>.CSV</code> telemetry log, <code>.JSON</code> V&amp;V
              report, <code>.PDF</code> mission brief, or Office document for automated engineering review.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono text-slate-400 block">Analysis Prompt</label>
            <textarea
              rows={2}
              value={docPrompt}
              onChange={(e) => setDocPrompt(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 p-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/40 bg-slate-950/70 p-6 cursor-pointer hover:border-cyan-400 transition-colors">
            <Upload className="w-6 h-6 text-cyan-400" />
            <span className="text-sm font-semibold text-slate-200">
              {docLoading
                ? `Analyzing ${docFileName}...`
                : docFileName
                  ? `Selected: ${docFileName} (click to analyze another file)`
                  : 'Click to upload .CSV, .JSON, .PDF, .TXT, .DOCX, or .XLSX'}
            </span>
            <input
              type="file"
              accept=".pdf,.csv,.json,.txt,.docx,.xlsx,.pptx"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {docError && (
            <p className="text-xs font-mono text-rose-400 bg-rose-500/10 border border-rose-500/40 rounded-lg px-3 py-2">
              {docError}
            </p>
          )}

          {docResult && (
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <p className="text-xs font-mono text-emerald-400 font-semibold">
                ANALYSIS REPORT · {docFileName}
              </p>
              <div className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                {docResult}
              </div>
            </div>
          )}
        </section>
      )}

      {/* PANEL 3: ISRO SEMANTIC KNOWLEDGE SEARCH (gemini-embedding-2) */}
      {subPanel === 'semantic' && (
        <section className="aero-panel rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-slate-100">
              ISRO VSSC / LPSC / MOSDAC Semantic Knowledge Search
            </h3>
            <p className="text-xs text-slate-400">
              Vector similarity search powered by <code>gemini-embedding-2</code> across Indian
              sounding rockets, semi-cryogenic propulsion, range corridors, and IN-SPACe protocols.
            </p>
          </div>

          <form onSubmit={handleSemanticSearch} className="flex items-center gap-2">
            <input
              type="text"
              value={semQuery}
              onChange={(e) => setSemQuery(e.target.value)}
              placeholder="Search e.g. 'direct southward polar launch azimuth' or 'equatorial electrojet'..."
              className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={semLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-mono font-bold text-xs hover:bg-cyan-400 cursor-pointer disabled:opacity-40"
            >
              <Search className="w-3.5 h-3.5" />
              {semLoading ? 'Searching...' : 'Match Vectors'}
            </button>
          </form>

          {semError && (
            <p className="text-xs font-mono text-rose-400 bg-rose-500/10 border border-rose-500/40 rounded-lg px-3 py-2">
              {semError}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {semResults.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-slate-950/90 border border-slate-800 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-cyan-300 font-semibold">{item.category}</span>
                  <span className="text-emerald-400 tabular-nums">
                    Cosine {(item.score * 100).toFixed(1)}%
                  </span>
                </div>
                <h4 className="font-display text-sm font-bold text-slate-100">{item.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* PANEL 4: PRE-RECORDED AUDIO TRANSCRIPTION & LIVE MISSION COMMS VOICE LOOP */}
      {subPanel === 'voice' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Left: Live Bidirectional Audio Comms & Translation */}
          <section className="aero-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-cyan-400" />
                <h3 className="font-display text-base font-bold text-slate-100">
                  Live Range Comms Voice Interpreter &amp; Transcriber
                </h3>
              </div>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  liveActive ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {liveActive ? '● LIVE' : 'STANDBY'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLiveMode('translate')}
                disabled={liveActive}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  liveMode === 'translate'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                Live Speech Translation
              </button>
              <button
                type="button"
                onClick={() => setLiveMode('transcribe')}
                disabled={liveActive}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  liveMode === 'transcribe'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                Live Comms Transcription
              </button>

              {liveMode === 'translate' && (
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  disabled={liveActive}
                  className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-200"
                >
                  {['Hindi', 'Tamil', 'Malayalam', 'English', 'French', 'Japanese'].map((lang) => (
                    <option key={lang} value={lang}>
                      Target: {lang}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-3">
              {!liveActive ? (
                <button
                  type="button"
                  onClick={startLiveVoice}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-500 text-slate-950 font-mono font-bold text-xs hover:bg-orange-400 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  Start Live Comms Loop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopLiveVoice}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-500 text-slate-950 font-mono font-bold text-xs hover:bg-rose-400 cursor-pointer"
                >
                  <MicOff className="w-4 h-4" />
                  Stop Comms Loop
                </button>
              )}
              <span className="text-xs font-mono text-slate-400 truncate">{liveStatus}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 min-h-[120px]">
                <p className="text-[10px] text-slate-500 mb-1.5">INPUT AUDIO TRANSCRIPT</p>
                <p className="text-slate-200 leading-relaxed">
                  {liveInputLog.length > 0 ? liveInputLog.join(' ') : 'Speak into microphone...'}
                </p>
              </div>
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 min-h-[120px]">
                <p className="text-[10px] text-cyan-400 mb-1.5">
                  {liveMode === 'translate' ? `TRANSLATED (${targetLang.toUpperCase()})` : 'OUTPUT STREAM'}
                </p>
                <p className="text-cyan-200 leading-relaxed">
                  {liveOutputLog.length > 0 ? liveOutputLog.join(' ') : 'Awaiting live audio...'}
                </p>
              </div>
            </div>
          </section>

          {/* Right: Pre-Recorded Mission Audio Transcription */}
          <section className="aero-panel rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-slate-100">
                Pre-Recorded Mission Audio Log Transcriber
              </h3>
              <p className="text-xs text-slate-400">
                Upload a recorded countdown loop or post-flight debrief audio clip (`.wav`, `.mp3`,
                `.webm`, `.m4a`) for transcription via <code>gemini-3.5-transcribe</code>.
              </p>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-orange-500/40 bg-slate-950/70 p-6 cursor-pointer hover:border-orange-400 transition-colors">
              <AudioLines className="w-6 h-6 text-orange-400" />
              <span className="text-xs font-mono text-slate-200">
                {audioLoading ? 'Transcribing audio file...' : 'Click to upload audio recording'}
              </span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioFileUpload}
                className="hidden"
              />
            </label>

            {audioError && (
              <p className="text-xs font-mono text-rose-400 bg-rose-500/10 border border-rose-500/40 rounded-lg px-3 py-2">
                {audioError}
              </p>
            )}

            {audioTranscript && (
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-4 space-y-1.5">
                <p className="text-[10px] font-mono text-emerald-400">TRANSCRIPT OUTPUT</p>
                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {audioTranscript}
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
