import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health & architecture metadata endpoint (Express + Python ML / WebSocket-ready schema)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'AEROSENSE AI Mission Control Server',
      timestamp: new Date().toISOString(),
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.get('/api/telemetry/schema', (_req, res) => {
    res.json({
      protocol: 'AEROSENSE-JSON-Telemetry-v1',
      transport: 'WebSocket-ready & REST-compatible',
      pythonMlCompatible: true,
      fields: [
        'packetId',
        'timeSec',
        'phase',
        'altitudeM',
        'altitudeKm',
        'temperatureC',
        'pressureHpa',
        'humidityPct',
        'airQualityAqi',
        'pm25UgM3',
        'uvIndex',
        'accelerationG',
        'rssiDbm',
        'snrDb',
      ],
    });
  });

  // Module 6: Server-side Gemini AI Atmospheric Analysis endpoint
  app.post('/api/ai/analyze', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to run live Gemini AI interpretation.',
      });
    }

    const { missionName, totalFrames, anomalyInjected, samples } = req.body ?? {};
    if (!Array.isArray(samples) || samples.length < 2) {
      return res.status(400).json({
        error: 'Provide at least 2 simulated telemetry samples to run environmental analysis.',
      });
    }

    // Compact summary of telemetry samples for prompt efficiency
    const compactRows = samples.slice(0, 50).map((s: Record<string, unknown>) => ({
      t: s.timeSec,
      ph: s.phase,
      altKm: s.altitudeKm,
      tempC: s.temperatureC,
      pressHpa: s.pressureHpa,
      humPct: s.humidityPct,
      aqi: s.airQualityAqi,
      uv: s.uvIndex,
      accG: s.accelerationG,
      flag: s.anomalyFlag ?? undefined,
    }));

    const prompt = `Analyze this simulated educational sounding rocket environmental dataset for mission "${String(
      missionName || 'AEROSENSE-1'
    )}" (${Number(totalFrames) || samples.length} total recorded frames; simulated anomaly toggle: ${Boolean(
      anomalyInjected
    )}).

Telemetry samples (t=mission time s, ph=phase, altKm=simulated altitude km, tempC=temperature °C, pressHpa=pressure hPa, humPct=humidity %, aqi=air quality index, uv=UV index, accG=acceleration G):
${JSON.stringify(compactRows)}

Provide an objective scientific atmospheric interpretation strictly acknowledging that these are simulated educational mission measurements. Highlight temperature lapse/inversion trends, barometric decay, moisture & air quality changes, UV irradiance changes, any sensor anomalies (such as sudden temperature/humidity jumps or disabled null channels), and overall data quality with realistic confidence percentages (60-99).`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior atmospheric scientist and aerospace telemetry analyst reviewing an educational sounding rocket simulation. Write crisp, accurate, quantitative scientific prose in plain English. Never provide rocket propulsion construction details.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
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
          error: 'Gemini returned an empty response for this atmospheric dataset.',
        });
      }

      const parsed = JSON.parse(rawText);
      const validRatings = new Set(['Excellent', 'Good', 'Fair', 'Degraded']);
      const validSeverity = new Set(['Low', 'Moderate', 'High']);

      const analysis = {
        source: 'gemini' as const,
        generatedAt: new Date().toISOString(),
        modelLabel: 'Gemini AI Atmospheric Analyst (gemini-4-hydrogen)',
        executiveSummary: String(parsed.executiveSummary || ''),
        temperatureTrendAnalysis: String(parsed.temperatureTrendAnalysis || ''),
        atmosphericVariationDetection: String(parsed.atmosphericVariationDetection || ''),
        anomalies: Array.isArray(parsed.anomalies)
          ? parsed.anomalies.map((a: Record<string, unknown>) => ({
              title: String(a.title || 'Sensor Observation'),
              severity: validSeverity.has(String(a.severity))
                ? (String(a.severity) as 'Low' | 'Moderate' | 'High')
                : 'Low',
              altitudeContext: String(a.altitudeContext || 'Full flight profile'),
              explanation: String(a.explanation || ''),
              confidencePct: Math.min(99, Math.max(50, Math.round(Number(a.confidencePct) || 88))),
            }))
          : [],
        patterns: Array.isArray(parsed.patterns)
          ? parsed.patterns.map((p: Record<string, unknown>) => ({
              pattern: String(p.pattern || 'Atmospheric Pattern'),
              layer: String(p.layer || 'Atmospheric Column'),
              explanation: String(p.explanation || ''),
              confidencePct: Math.min(99, Math.max(50, Math.round(Number(p.confidencePct) || 90))),
            }))
          : [],
        dataQualityAssessment: {
          overallRating: validRatings.has(String(parsed.dataQualityAssessment?.overallRating))
            ? (String(parsed.dataQualityAssessment.overallRating) as
                | 'Excellent'
                | 'Good'
                | 'Fair'
                | 'Degraded')
            : 'Good',
          completenessPct: Math.min(
            100,
            Math.max(0, Number(parsed.dataQualityAssessment?.completenessPct) || 95)
          ),
          calibrationStability: String(
            parsed.dataQualityAssessment?.calibrationStability || 'Nominal'
          ),
          summary: String(parsed.dataQualityAssessment?.summary || ''),
        },
        scientificRecommendations: Array.isArray(parsed.scientificRecommendations)
          ? parsed.scientificRecommendations.map((r: unknown) => String(r))
          : [],
      };

      return res.json({ analysis });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      return res.status(502).json({
        error: `Gemini atmospheric analysis failed: ${message}`,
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AEROSENSE AI Mission Control server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AEROSENSE AI server:', err);
  process.exit(1);
});
