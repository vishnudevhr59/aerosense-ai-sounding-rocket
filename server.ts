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
      protocol: 'AEROSENSE-ROHINI-LPSC-Telemetry-v2',
      transport: 'WebSocket-ready & REST-compatible',
      pythonMlCompatible: true,
      vehicles: ['ISRO Rohini RH-300 Mk-II', 'ISRO Rohini RH-560 Mk-III'],
      ranges: ['TERLS (Thumba)', 'SDSC SHAR (Sriharikota)'],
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

  // Module 6: Gemini Flight Dynamics & Propulsion Diagnostics Officer endpoint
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

Telemetry sample extract (t=MET s, stg=active stage, lyr=atmosphere layer, altKm=actual alt, nomAltKm=nominal alt, mach=Mach, qKpa=dynamic pressure kPa, pcBar=raw Pc bar, pcKal=Kalman Pc bar, nomPc=nominal Pc bar, ttK=throat temp K, axG=axial G, latG=lateral G, roll=roll deg/s, tempC=ambient temp °C, eDens=electron density e-/cm³):
${JSON.stringify(compactRows)}

Evaluate flight readiness & post-flight performance strictly as an educational telemetry simulation review:
1. Assign flightReadinessVerdict as exactly one of: "GO — Nominal Envelope", "CAUTION — Minor Deviation", or "NO-GO / Review Required".
2. Compute envelopeCompliance metrics (apogeeDeviationPct, qMaxPeakKpa, qMaxStatus ["Nominal"|"Elevated"|"Exceeded"], pcPeakBar, pcStatus ["Nominal"|"Oscillation Detected"|"Under-Pressure"], throatThermalStatus ["Nominal"|"Drift Detected"|"Thermal Margin Low"]).
3. Flag any Pc chamber pressure oscillations, nozzle throat thermocouple drift, fin-cant roll coupling / lateral G spikes, or Q_max excursions with altitude/MET context and confidence (60-99).
4. Summarize upper-atmosphere findings across Troposphere, Stratosphere, Mesosphere, and Thermosphere (neutral density & ionospheric E/F-region electron density).`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior ISRO/LPSC Flight Dynamics & Propulsion Diagnostics Officer conducting an educational post-flight telemetry review. Deliver concise, quantitative engineering diagnostics based strictly on the provided simulated telemetry. Never provide propulsion manufacturing or weaponization instructions.',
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
      const validRatings = new Set(['Excellent', 'Good', 'Fair', 'Degraded']);
      const validSeverity = new Set(['Low', 'Moderate', 'High']);
      const validVerdicts = new Set([
        'GO — Nominal Envelope',
        'CAUTION — Minor Deviation',
        'NO-GO / Review Required',
      ]);
      const validQMax = new Set(['Nominal', 'Elevated', 'Exceeded']);
      const validPc = new Set(['Nominal', 'Oscillation Detected', 'Under-Pressure']);
      const validTt = new Set(['Nominal', 'Drift Detected', 'Thermal Margin Low']);

      const analysis = {
        source: 'gemini' as const,
        generatedAt: new Date().toISOString(),
        modelLabel: 'Gemini Flight Dynamics & Propulsion Diagnostics Officer (gemini-4-hydrogen)',
        flightReadinessVerdict: validVerdicts.has(String(parsed.flightReadinessVerdict))
          ? parsed.flightReadinessVerdict
          : 'CAUTION — Minor Deviation',
        envelopeCompliance: {
          apogeeDeviationPct: Number(parsed.envelopeCompliance?.apogeeDeviationPct ?? 0),
          qMaxPeakKpa: Number(parsed.envelopeCompliance?.qMaxPeakKpa ?? nominalQMax),
          qMaxStatus: validQMax.has(String(parsed.envelopeCompliance?.qMaxStatus))
            ? parsed.envelopeCompliance.qMaxStatus
            : 'Nominal',
          pcPeakBar: Number(parsed.envelopeCompliance?.pcPeakBar ?? nominalPc),
          pcStatus: validPc.has(String(parsed.envelopeCompliance?.pcStatus))
            ? parsed.envelopeCompliance.pcStatus
            : 'Nominal',
          throatThermalStatus: validTt.has(String(parsed.envelopeCompliance?.throatThermalStatus))
            ? parsed.envelopeCompliance.throatThermalStatus
            : 'Nominal',
        },
        executiveSummary: String(parsed.executiveSummary || ''),
        temperatureTrendAnalysis: String(parsed.temperatureTrendAnalysis || ''),
        atmosphericVariationDetection: String(parsed.atmosphericVariationDetection || ''),
        anomalies: Array.isArray(parsed.anomalies)
          ? parsed.anomalies.map((a: Record<string, unknown>) => ({
              title: String(a.title || 'Diagnostics Finding'),
              severity: validSeverity.has(String(a.severity))
                ? (String(a.severity) as 'Low' | 'Moderate' | 'High')
                : 'Low',
              altitudeContext: String(a.altitudeContext || 'Full flight envelope'),
              explanation: String(a.explanation || ''),
              confidencePct: Math.min(99, Math.max(50, Math.round(Number(a.confidencePct) || 90))),
            }))
          : [],
        patterns: Array.isArray(parsed.patterns)
          ? parsed.patterns.map((p: Record<string, unknown>) => ({
              pattern: String(p.pattern || 'Flight Dynamics Pattern'),
              layer: String(p.layer || 'Upper Atmosphere'),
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
            Math.max(0, Number(parsed.dataQualityAssessment?.completenessPct) || 96)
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AEROSENSE AI Rohini/LPSC Telemetry Workbench listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AEROSENSE AI server:', err);
  process.exit(1);
});
