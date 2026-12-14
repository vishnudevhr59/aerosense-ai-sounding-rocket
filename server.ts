import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createLiveGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Curated ISRO / VSSC / LPSC / SDSC / MOSDAC Knowledge Corpus for Semantic Search
const ISRO_KNOWLEDGE_CORPUS = [
  {
    id: 'rh-300-mk2',
    category: 'VSSC Rohini',
    title: 'Rohini RH-300 Mk-II Single-Stage Sounding Rocket',
    body: 'Single-stage HTPB composite solid sounding rocket (305 mm diameter, 5.92 m length) launched from TERLS Thumba and SDSC SHAR. Reaches 115–160 km apogee with a 60–70 kg scientific payload for equatorial E-region electrojet and neutral wind sounding.',
  },
  {
    id: 'rh-560-mk3',
    category: 'VSSC Rohini',
    title: 'Rohini RH-560 Mk-III Two-Stage Upper-Atmospheric Sounding Rocket',
    body: 'ISRO flagship two-stage sounding rocket (560 mm booster + 305 mm sustainer, 9.14 m length, 1600 kg liftoff mass) reaching 470 km apogee from SDSC SHAR Sriharikota to probe thermospheric winds, equatorial spread-F plasma bubbles, and F2 ionosphere electron density.',
  },
  {
    id: 'lpsc-phta-2026',
    category: 'LPSC Propulsion',
    title: 'LPSC Semi-Cryogenic PHTA & LOX-Methane Upper-Stage Demonstrator',
    body: 'Incorporates ISRO Liquid Propulsion Systems Centre (LPSC Bengaluru / Mahendragiri) 2026 Semicryogenic Engine Power Head Test Article hot-fire telemetry: 165 bar chamber pressure, 32,400 RPM oxidizer-rich staged combustion turbopump, 338 s vacuum Isp, and triple-modular-redundant (PT-A/B/C) pressure transducers.',
  },
  {
    id: 'hlvm3-gaganyaan',
    category: 'HSFC Gaganyaan',
    title: 'HLVM3 Gaganyaan Crew-Module Re-entry & IADT-01 Parachute Recovery',
    body: 'Human-rated LVM3 orbital launch and Integrated Air Drop Test (IADT-01) parachute recovery profile featuring apex cover separation, dual drogue stabilization chutes (~18 m/s), and triple 25 m main ribbon parachutes deploying at 450 m–2.5 km AGL for Bay of Bengal sea splashdown at ~5.2–8.5 m/s.',
  },
  {
    id: 'sdsc-shar',
    category: 'Range Safety',
    title: 'SDSC SHAR Sriharikota Range Safety & Bay of Bengal Corridor',
    body: 'Satish Dhawan Space Centre (13.72° N, 80.23° E), Andhra Pradesh. Eastward 102° launch azimuth over the Bay of Bengal with S-band/C-band multi-object tracking radars (MOTR), autonomous Flight Termination System (FTS), and 3-sigma sea splashdown exclusion corridors.',
  },
  {
    id: 'terls-thumba',
    category: 'Range Safety',
    title: 'TERLS Thumba Equatorial Rocket Launching Station',
    body: 'Located at 8.53° N, 76.86° E near Thiruvananthapuram, Kerala, directly beneath the geomagnetic equator. Launches westward at 255° azimuth over the Arabian Sea for equatorial electrojet, Langmuir probe, and MOSDAC tropical middle-atmosphere campaigns.',
  },
  {
    id: 'kulasekarapattinam',
    category: 'Range Safety',
    title: 'Kulasekarapattinam SSLV Launch Complex (Tamil Nadu)',
    body: 'ISRO second spaceport at 8.39° N, 78.05° E enabling direct southward 178° azimuth polar and sun-synchronous trajectories over the Indian Ocean without dogleg maneuvers around Sri Lanka, boosting SSLV and IN-SPACe NGeP payload capacity.',
  },
  {
    id: 'tmr-mvs-kalman',
    category: 'LPSC Avionics',
    title: 'Triple Modular Redundancy (TMR) MVS Voter & 1D Kalman Diagnostics',
    body: 'Combines three redundant chamber pressure transducers (PT-A, PT-B, PT-C) through a Mid-Value Selection (MVS) voter isolating hard-over spikes, thermal drift, or drop-zero faults in under 20 ms while a 1D Kalman filter tracks true chamber pressure.',
  },
  {
    id: 'mosdac-atmosphere',
    category: 'MOSDAC Atmospheric',
    title: 'ISRO MOSDAC Tropical Reference Atmosphere & Ionosphere Layers',
    body: 'Meteorological and Oceanographic Satellite Data Archival Centre (SAC Ahmedabad) vertical reference profiles covering tropical tropopause (~16.5 km, -78°C), stratopause (~50 km), mesopause (~85 km), thermosphere, and equatorial D/E/F1/F2 ionospheric electron density peaks.',
  },
  {
    id: 'inspace-ngep',
    category: 'IN-SPACe',
    title: 'IN-SPACe NGeP Authorization & Private Launch Vehicle Benchmarks',
    body: 'Indian National Space Promotion and Authorisation Centre (IN-SPACe) Non-Governmental Entity (NGE) flight safety, telemetry link licensing, range clearance, and launch authorization framework supporting private launch vehicles alongside ISRO ranges.',
  },
];

let cachedCorpusEmbeddings: Array<{
  doc: (typeof ISRO_KNOWLEDGE_CORPUS)[number];
  vector: number[];
}> | null = null;

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'AEROSENSE AI — ISRO Rohini & LPSC Propulsion Telemetry Server',
      timestamp: new Date().toISOString(),
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.get('/api/telemetry/schema', (_req, res) => {
    res.json({
      protocol: 'AEROSENSE-ROHINI-LPSC-Telemetry-v5',
      transport: 'WebSocket & REST',
      pythonMlCompatible: true,
      vehicles: [
        'ISRO Rohini RH-300 Mk-II',
        'ISRO Rohini RH-560 Mk-III',
        'ISRO LPSC Semi-Cryogenic PHTA / LOX-Methane Demonstrator',
        'ISRO HLVM3 Gaganyaan Crew-Module / IADT-01',
      ],
      ranges: [
        'TERLS (Thumba)',
        'SDSC SHAR (Sriharikota)',
        'Kulasekarapattinam SSLV Launch Complex',
      ],
      fields: [
        'packetId',
        'timeSec',
        'stageActive',
        'atmosphereLayer',
        'altitudeKm',
        'nominalAltitudeKm',
        'machNumber',
        'dynamicPressureKpa',
        'chamberPressureBar',
        'chamberPressureKalmanBar',
        'chamberPressureEmaBar',
        'nozzleThroatTempK',
        'nozzleThroatTempKalmanK',
        'accelerationG',
        'lateralG',
        'rollRateDegS',
        'neutralDensityKgM3',
        'electronDensityCm3',
        'temperatureC',
        'pressureHpa',
        'rssiDbm',
        'snrDb',
      ],
    });
  });

  // 1. Flight Director Copilot Chat with Optional Google Search or Google Maps Grounding
  app.post('/api/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
    }

    const {
      messages,
      model = 'gemini-4-hydrogen',
      groundingMode = 'none',
      telemetryContext,
      rangeCoords,
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Provide at least one chat message.' });
    }

    const allowedModels = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    const selectedModel = allowedModels.has(String(model))
      ? String(model)
      : 'gemini-4-hydrogen';

    const contents = messages.slice(-16).map((m: { role?: string; text?: string }) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '').slice(0, 4000) }],
    }));

    const sysContext = telemetryContext
      ? `\nLive Telemetry Snapshot: ${JSON.stringify(telemetryContext)}`
      : '';

    const config: Record<string, unknown> = {
      systemInstruction:
        'You are the AEROSENSE AI Flight Director & ISRO VSSC/LPSC Propulsion Engineering Copilot. Answer concisely with accurate sounding rocket aerodynamics, LPSC propulsion diagnostics, MOSDAC atmosphere, and Indian spaceport range safety insights. Keep responses practical and educational.' +
        sysContext,
    };

    if (groundingMode === 'search') {
      config.tools = [{ googleSearch: {} }];
    } else if (groundingMode === 'maps') {
      config.tools = [{ googleMaps: {} }];
      if (
        rangeCoords &&
        typeof rangeCoords.lat === 'number' &&
        typeof rangeCoords.lng === 'number'
      ) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: rangeCoords.lat,
              longitude: rangeCoords.lng,
            },
          },
        };
      }
    }

    try {
      const response = await ai.models.generateContent({
        model: selectedModel,
        contents,
        config,
      });

      const groundingLinks: Array<{ title: string; uri: string; source: 'web' | 'maps' }> = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      for (const ch of chunks) {
        if (ch.web?.uri) {
          groundingLinks.push({
            title: ch.web.title || ch.web.uri,
            uri: ch.web.uri,
            source: 'web',
          });
        } else if (ch.maps?.uri) {
          groundingLinks.push({
            title: ch.maps.title || 'Google Maps Location',
            uri: ch.maps.uri,
            source: 'maps',
          });
        }
      }

      return res.json({
        text: response.text ?? 'No response text generated.',
        model: selectedModel,
        groundingLinks,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini chat error';
      return res.status(502).json({ error: `Flight Director chat failed: ${message}` });
    }
  });

  // 2. Document & Telemetry File Analyzer (.pdf, .csv, .json, .txt, .docx, .xlsx, .pptx)
  app.post('/api/analyze-file', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const { fileName, mimeType, base64Data, prompt } = req.body ?? {};
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: 'Missing uploaded file data or MIME type.' });
    }

    const userPrompt = String(
      prompt ||
        'Analyze this mission/telemetry document and summarize key propulsion parameters, anomalies, and flight readiness recommendations.'
    ).slice(0, 2000);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: String(mimeType),
                  data: String(base64Data),
                },
              },
              {
                text: `File: ${String(fileName || 'telemetry_upload')}\nRequest: ${userPrompt}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction:
            'You are an ISRO VSSC/LPSC Flight Readiness & Telemetry Document Analyst. Extract quantitative figures, anomalies, and actionable range safety insights clearly.',
        },
      });

      return res.json({
        analysis: response.text ?? 'No analysis returned.',
        fileName: String(fileName || 'uploaded_file'),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown file analysis error';
      return res.status(502).json({ error: `Document analysis failed: ${message}` });
    }
  });

  // 3. Semantic Search over ISRO / VSSC / LPSC / MOSDAC Corpus using gemini-embedding-2
  app.post('/api/semantic-search', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const queryText = String(req.body?.query || '').trim();
    if (!queryText) {
      return res.status(400).json({ error: 'Provide a search query.' });
    }

    try {
      if (!cachedCorpusEmbeddings) {
        const corpusRes = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: ISRO_KNOWLEDGE_CORPUS.map((d) => `${d.title}. ${d.body}`),
        });
        const vectors = corpusRes.embeddings ?? [];
        cachedCorpusEmbeddings = ISRO_KNOWLEDGE_CORPUS.map((doc, idx) => ({
          doc,
          vector: vectors[idx]?.values ?? [],
        }));
      }

      const queryRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryText,
      });
      const qVec = queryRes.embeddings?.[0]?.values ?? [];

      const ranked = cachedCorpusEmbeddings
        .map((item) => ({
          ...item.doc,
          score: Number(cosineSimilarity(qVec, item.vector).toFixed(4)),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      return res.json({
        query: queryText,
        model: 'gemini-embedding-2',
        results: ranked,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown semantic search error';
      return res.status(502).json({ error: `Semantic search failed: ${message}` });
    }
  });

  // 4. Pre-Recorded Audio Transcription via gemini-3.5-transcribe
  app.post('/api/transcribe-audio', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const { base64Data, mimeType } = req.body ?? {};
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: 'Missing audio base64Data or mimeType.' });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: String(mimeType),
                  data: String(base64Data),
                },
              },
              {
                text: 'Transcribe this mission control audio recording accurately.',
              },
            ],
          },
        ],
      });

      return res.json({
        transcript: response.text ?? '',
        model: 'gemini-3.5-transcribe',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown transcription error';
      return res.status(502).json({ error: `Audio transcription failed: ${message}` });
    }
  });

  // Existing Module 6: Structured Flight Dynamics & Propulsion Diagnostics Officer endpoint
  app.post('/api/ai/analyze', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to run the Gemini Flight Dynamics & Propulsion Diagnostics Officer.',
      });
    }

    const { missionName, vehiclePreset, launchRange, totalFrames, anomalyMode, samples } =
      req.body ?? {};
    if (!Array.isArray(samples) || samples.length < 2) {
      return res.status(400).json({
        error: 'Provide at least 2 simulated telemetry samples to run flight dynamics review.',
      });
    }

    const compactRows = samples.slice(0, 52).map((s: Record<string, unknown>) => ({
      t: s.timeSec,
      stg: s.stageActive,
      lyr: s.atmosphereLayer,
      altKm: s.altitudeKm,
      nomAltKm: s.nominalAltitudeKm,
      mach: s.machNumber,
      qKpa: s.dynamicPressureKpa,
      pcBar: s.chamberPressureBar,
      pcKal: s.chamberPressureKalmanBar,
      nomPc: s.nominalChamberPressureBar,
      ttK: s.nozzleThroatTempK,
      axG: s.accelerationG,
      latG: s.lateralG,
      roll: s.rollRateDegS,
      tempC: s.temperatureC,
      eDens: s.electronDensityCm3,
      flag: s.anomalyFlag ?? undefined,
    }));

    const vName = String(vehiclePreset?.name || 'ISRO Rohini RH-560 Mk-III');
    const rName = String(launchRange?.name || 'SDSC SHAR Sriharikota');
    const nominalApogee = Number(vehiclePreset?.apogeeTargetKm || 470);
    const nominalPc = Number(vehiclePreset?.nominalPeakPcBar || 68);
    const nominalQMax = Number(vehiclePreset?.nominalQMaxKpa || 184);
    const nominalTt = Number(vehiclePreset?.nominalPeakThroatTempK || 2940);

    const prompt = `You are the Gemini Flight Dynamics & Propulsion Diagnostics Officer reviewing a simulated educational mission for ${vName} launched from ${rName}.
Mission: "${String(missionName || vName)}"
Total recorded frames: ${Number(totalFrames) || samples.length}
Configured Fault Injection Mode: ${String(anomalyMode || 'none')}
Nominal Vehicle Envelope:
- Target Apogee: ${nominalApogee} km
- Nominal Peak Chamber Pressure (Pc): ${nominalPc} bar
- Nominal Peak Dynamic Pressure (Q_max): ${nominalQMax} kPa
- Nominal Peak Nozzle Throat Temp (Tt): ${nominalTt} K
- Specific Impulse (Isp): ${Number(vehiclePreset?.specificImpulseSec || 266)} s

Telemetry sample extract:
${JSON.stringify(compactRows)}

Evaluate flight readiness & post-flight performance strictly as an educational telemetry simulation review.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior ISRO/LPSC Flight Dynamics & Propulsion Diagnostics Officer conducting an educational post-flight telemetry review.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flightReadinessVerdict: { type: Type.STRING },
              envelopeCompliance: {
                type: Type.OBJECT,
                properties: {
                  apogeeDeviationPct: { type: Type.NUMBER },
                  qMaxPeakKpa: { type: Type.NUMBER },
                  qMaxStatus: { type: Type.STRING },
                  pcPeakBar: { type: Type.NUMBER },
                  pcStatus: { type: Type.STRING },
                  throatThermalStatus: { type: Type.STRING },
                },
                required: [
                  'apogeeDeviationPct',
                  'qMaxPeakKpa',
                  'qMaxStatus',
                  'pcPeakBar',
                  'pcStatus',
                  'throatThermalStatus',
                ],
              },
              executiveSummary: { type: Type.STRING },
              temperatureTrendAnalysis: { type: Type.STRING },
              atmosphericVariationDetection: { type: Type.STRING },
              anomalies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    altitudeContext: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    confidencePct: { type: Type.NUMBER },
                  },
                  required: [
                    'title',
                    'severity',
                    'altitudeContext',
                    'explanation',
                    'confidencePct',
                  ],
                },
              },
              patterns: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    pattern: { type: Type.STRING },
                    layer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    confidencePct: { type: Type.NUMBER },
                  },
                  required: ['pattern', 'layer', 'explanation', 'confidencePct'],
                },
              },
              dataQualityAssessment: {
                type: Type.OBJECT,
                properties: {
                  overallRating: { type: Type.STRING },
                  completenessPct: { type: Type.NUMBER },
                  calibrationStability: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
                required: [
                  'overallRating',
                  'completenessPct',
                  'calibrationStability',
                  'summary',
                ],
              },
              scientificRecommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'flightReadinessVerdict',
              'envelopeCompliance',
              'executiveSummary',
              'temperatureTrendAnalysis',
              'atmosphericVariationDetection',
              'anomalies',
              'patterns',
              'dataQualityAssessment',
              'scientificRecommendations',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Gemini returned an empty response for this flight telemetry dataset.',
        });
      }
      const parsed = JSON.parse(rawText);
      return res.json({ analysis: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      return res.status(502).json({
        error: `Gemini flight dynamics review failed: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // WebSocket Bridges for Free-Tier Live Audio Transcription & Speech Translation (v1beta)
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://localhost:${PORT}`);
    if (
      reqUrl.pathname === '/ws/live-translate' ||
      reqUrl.pathname === '/ws/live-transcribe'
    ) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const reqUrl = new URL(request.url || '/', `http://localhost:${PORT}`);
    const isTranslate = reqUrl.pathname === '/ws/live-translate';
    const targetLanguage = reqUrl.searchParams.get('targetLanguage') || 'Hindi';

    const liveAi = createLiveGeminiClient();
    if (!liveAi) {
      clientWs.send(
        JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is not configured on server.' })
      );
      clientWs.close();
      return;
    }

    const langCodeMap: Record<string, string> = {
      Hindi: 'hi-IN',
      Tamil: 'ta-IN',
      Malayalam: 'ml-IN',
      English: 'en-US',
      French: 'fr-FR',
      Japanese: 'ja-JP',
    };
    const targetLanguageCode = langCodeMap[targetLanguage] || targetLanguage || 'hi-IN';

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    try {
      session = await liveAi.live.connect({
        model: isTranslate ? 'gemini-4-live-translate' : 'gemini-3.5-transcribe-live',
        config: isTranslate
          ? {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              translationConfig: {
                targetLanguageCode,
              },
            }
          : {
              responseModalities: [Modality.TEXT],
              inputAudioTranscription: {},
            },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'ready',
                  mode: isTranslate ? 'translate' : 'transcribe',
                  targetLanguage,
                })
              );
            }
          },
          onmessage: (msg: unknown) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const m = msg as {
              serverContent?: {
                inputTranscription?: { text?: string };
                outputTranscription?: { text?: string };
                modelTurn?: {
                  parts?: Array<{
                    text?: string;
                    inlineData?: { data?: string; mimeType?: string };
                  }>;
                };
              };
            };
            const sc = m?.serverContent;
            if (sc?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ type: 'input_transcript', text: sc.inputTranscription.text })
              );
            }
            if (sc?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ type: 'output_transcript', text: sc.outputTranscription.text })
              );
            }
            const parts = sc?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.text) {
                clientWs.send(JSON.stringify({ type: 'text', text: part.text }));
              }
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: 'audio',
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                  })
                );
              }
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Live session error',
                })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect Live Gemini session';
      clientWs.send(JSON.stringify({ type: 'error', message: msg }));
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(raw.toString()) as { type?: string; data?: string };
        if (parsed.type === 'audio' && parsed.data) {
          session.sendRealtimeInput({
            audio: {
              data: parsed.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore close cleanup errors
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `AEROSENSE AI Level 5 Telemetry & Gemini Intelligence Server listening on http://0.0.0.0:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start AEROSENSE AI server:', err);
  process.exit(1);
});
