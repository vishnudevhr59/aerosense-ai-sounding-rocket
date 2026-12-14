import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { Compass, Crosshair, MapPin, Navigation, Radio } from 'lucide-react';
import {
  LiveTelemetryFrame,
  MonteCarloDispersionResult,
  WORKBENCH_RANGES,
  WORKBENCH_VEHICLES,
  WorkbenchRangeId,
  WorkbenchVehicleId,
  computeLatLngFromDownrange,
} from '../engine/flightPhysicsEngine';

interface IndianRangesGoogleMapProps {
  rangeId: WorkbenchRangeId;
  vehicleId: WorkbenchVehicleId;
  currentFrame: LiveTelemetryFrame;
  nominalPath: Array<{ downrangeKm: number; altitudeKm: number; timeSec: number }>;
  dispersion: MonteCarloDispersionResult;
  onSelectRange: (id: WorkbenchRangeId) => void;
  compact?: boolean;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

const RANGE_IDS: WorkbenchRangeId[] = ['sdsc-shar', 'terls-thumba', 'kulasekarapattinam'];

interface GroundTrackOverlayProps {
  rangeId: WorkbenchRangeId;
  nominalGeoPath: Array<{ lat: number; lng: number }>;
  splashCenter: { lat: number; lng: number };
  splashRadiusM: number;
  ellipseContained: boolean;
}

/**
 * Imperatively manages Google Maps Polyline (downrange ground-track) and Circle (3-sigma splashdown zone)
 * stored strictly in useRef to avoid React re-render/leak loops.
 */
interface MapsPolyline {
  setPath: (path: Array<{ lat: number; lng: number }>) => void;
  setMap: (map: unknown | null) => void;
}

interface MapsCircle {
  setOptions: (opts: {
    center: { lat: number; lng: number };
    radius: number;
    strokeColor: string;
    fillColor: string;
  }) => void;
  setMap: (map: unknown | null) => void;
}

interface GoogleMapsRuntime {
  Polyline: new (opts: Record<string, unknown>) => MapsPolyline;
  Circle: new (opts: Record<string, unknown>) => MapsCircle;
}

const GroundTrackOverlays: React.FC<GroundTrackOverlayProps> = ({
  rangeId,
  nominalGeoPath,
  splashCenter,
  splashRadiusM,
  ellipseContained,
}) => {
  const map = useMap();
  const polyRef = useRef<MapsPolyline | null>(null);
  const circleRef = useRef<MapsCircle | null>(null);
  const lastRangeRef = useRef<WorkbenchRangeId | null>(null);

  // Smoothly pan camera when active launch range changes
  useEffect(() => {
    if (!map) return;
    if (lastRangeRef.current !== rangeId) {
      lastRangeRef.current = rangeId;
      const r = WORKBENCH_RANGES[rangeId];
      map.panTo({ lat: r.latitudeDeg, lng: r.longitudeDeg });
    }
  }, [map, rangeId]);

  useEffect(() => {
    const gMaps = (window as unknown as { google?: { maps?: GoogleMapsRuntime } }).google?.maps;
    if (!map || !gMaps) return;

    if (!polyRef.current) {
      polyRef.current = new gMaps.Polyline({
        map,
        geodesic: true,
        strokeColor: '#22d3ee',
        strokeOpacity: 0.9,
        strokeWeight: 3,
      });
    }
    polyRef.current.setPath(nominalGeoPath);

    if (!circleRef.current) {
      circleRef.current = new gMaps.Circle({
        map,
        strokeWeight: 2,
        fillOpacity: 0.18,
      });
    }
    circleRef.current.setOptions({
      center: splashCenter,
      radius: Math.max(5000, splashRadiusM),
      strokeColor: ellipseContained ? '#fb923c' : '#f43f5e',
      fillColor: ellipseContained ? '#fb923c' : '#f43f5e',
    });

    return () => {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, [map, nominalGeoPath, splashCenter, splashRadiusM, ellipseContained]);

  return null;
};

export const IndianRangesGoogleMap: React.FC<IndianRangesGoogleMapProps> = ({
  rangeId,
  vehicleId,
  currentFrame,
  nominalPath,
  dispersion,
  onSelectRange,
  compact = false,
}) => {
  const activeRange = WORKBENCH_RANGES[rangeId];
  const activeVehicle = WORKBENCH_VEHICLES[vehicleId];
  const [selectedInfoRange, setSelectedInfoRange] = useState<WorkbenchRangeId | null>(null);

  const nominalGeoPath = useMemo(() => {
    const sampled = nominalPath.filter((_, idx) => idx % 4 === 0 || idx === nominalPath.length - 1);
    return sampled.map((pt) => computeLatLngFromDownrange(activeRange, pt.downrangeKm, 0));
  }, [nominalPath, activeRange]);

  const liveVehiclePos = useMemo(
    () => computeLatLngFromDownrange(activeRange, currentFrame.downrangeKm, currentFrame.crossrangeKm),
    [activeRange, currentFrame.downrangeKm, currentFrame.crossrangeKm]
  );

  const splashCenter = useMemo(
    () => computeLatLngFromDownrange(activeRange, dispersion.meanDrKm, dispersion.meanCrKm),
    [activeRange, dispersion.meanDrKm, dispersion.meanCrKm]
  );

  const splashRadiusM = Math.max(8000, dispersion.semiMajor3SigKm * 1000);

  return (
    <section className="aero-panel rounded-xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-50 truncate">
              ISRO Indian Launch Ranges &amp; Live Ground-Track Map
            </h3>
            <p className="text-xs font-mono text-slate-400 truncate">
              {activeRange.code} ({activeRange.coordLabel}) · Az {activeRange.azimuthDeg}° → {activeRange.seaName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_IDS.map((id) => {
            const r = WORKBENCH_RANGES[id];
            const active = rangeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectRange(id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-500/20 text-orange-200 border border-orange-500/50'
                    : 'bg-slate-900/90 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {r.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Geospatial Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">ACTIVE LAUNCH SITE</span>
          <span className="text-orange-300 font-semibold">{activeRange.coordLabel}</span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">LIVE VEHICLE FIX</span>
          <span className="text-cyan-300 font-semibold">
            {liveVehiclePos.lat.toFixed(2)}°N, {liveVehiclePos.lng.toFixed(2)}°E
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">SPLASHDOWN 3σ ZONE</span>
          <span className="text-amber-300 font-semibold">
            {dispersion.meanDrKm} km DR (±{dispersion.semiMajor3SigKm} km)
          </span>
        </div>
        <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2">
          <span className="text-[10px] text-slate-400 block">CORRIDOR STATUS</span>
          <span className={dispersion.ellipseContained ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
            {dispersion.ellipseContained ? '● SEA BOX CLEAR' : '▲ BOUNDARY REVIEW'}
          </span>
        </div>
      </div>

      {/* Interactive Google Map Container with Explicit Height (CF2) */}
      <div
        className={`relative w-full ${compact ? 'h-[340px]' : 'h-[470px]'} rounded-xl overflow-hidden border border-slate-800 bg-[#060b16]`}
      >
        {MAPS_API_KEY ? (
          <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']} language="en" region="IN">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: activeRange.latitudeDeg, lng: activeRange.longitudeDeg }}
              defaultZoom={6}
              gestureHandling="greedy"
              mapTypeControl={true}
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <GroundTrackOverlays
                rangeId={rangeId}
                nominalGeoPath={nominalGeoPath}
                splashCenter={splashCenter}
                splashRadiusM={splashRadiusM}
                ellipseContained={dispersion.ellipseContained}
              />

              {/* Indian Spaceport Launchpad Markers (AdvancedMarkerElement) */}
              {RANGE_IDS.map((id) => {
                const r = WORKBENCH_RANGES[id];
                const isSelected = id === rangeId;
                return (
                  <AdvancedMarker
                    key={id}
                    position={{ lat: r.latitudeDeg, lng: r.longitudeDeg }}
                    title={`${r.code} — ${r.name}`}
                    onClick={() => {
                      onSelectRange(id);
                      setSelectedInfoRange(id);
                    }}
                  >
                    <Pin
                      background={isSelected ? '#f97316' : '#0284c7'}
                      borderColor={isSelected ? '#fed7aa' : '#7dd3fc'}
                      glyphColor="#070910"
                      scale={isSelected ? 1.2 : 0.95}
                    />
                  </AdvancedMarker>
                );
              })}

              {/* InfoWindow for Selected Indian Launch Range */}
              {selectedInfoRange && (
                <InfoWindow
                  position={{
                    lat: WORKBENCH_RANGES[selectedInfoRange].latitudeDeg,
                    lng: WORKBENCH_RANGES[selectedInfoRange].longitudeDeg,
                  }}
                  onCloseClick={() => setSelectedInfoRange(null)}
                >
                  <div className="text-slate-900 p-1 max-w-[230px] font-sans space-y-1">
                    <p className="font-bold text-xs">{WORKBENCH_RANGES[selectedInfoRange].name}</p>
                    <p className="text-[11px] font-mono text-slate-700">
                      {WORKBENCH_RANGES[selectedInfoRange].coordLabel} · Az{' '}
                      {WORKBENCH_RANGES[selectedInfoRange].azimuthDeg}°
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {WORKBENCH_RANGES[selectedInfoRange].safetyCorridorSummary}
                    </p>
                  </div>
                </InfoWindow>
              )}

              {/* Live Vehicle Ground-Track Marker */}
              <AdvancedMarker
                position={liveVehiclePos}
                title={`${activeVehicle.designation} Live Ground Track · ALT ${currentFrame.altitudeKm.toFixed(1)} km`}
              >
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#070910]/95 border border-cyan-400 text-[10px] font-mono font-bold text-cyan-200 shadow-lg whitespace-nowrap">
                  <Navigation className="w-3 h-3 text-cyan-400" />
                  <span>
                    {activeVehicle.designation} · {currentFrame.altitudeKm.toFixed(0)} km
                  </span>
                </div>
              </AdvancedMarker>

              {/* Mean Splashdown Marker */}
              <AdvancedMarker
                position={splashCenter}
                title={`3σ Splashdown Mean (${dispersion.meanDrKm} km DR · ${activeRange.seaName})`}
              >
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#070910]/90 border border-orange-400/80 text-[10px] font-mono font-semibold text-orange-200 whitespace-nowrap">
                  <Crosshair className="w-3 h-3 text-orange-400" />
                  <span>3σ Impact · {dispersion.meanDrKm} km</span>
                </div>
              </AdvancedMarker>
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MapPin className="w-8 h-8 text-cyan-400" />
            <p className="font-display text-sm font-bold text-slate-200">
              Google Maps API Key Initializing
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Reload the preview once the provisioned Google Maps key is attached in environment
              settings to view live interactive satellite ground-tracks.
            </p>
          </div>
        )}
      </div>

      {/* Bottom Range Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <span className="flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-cyan-400" />
          Click any spaceport marker (SHAR, TERLS, Kulasekarapattinam) to switch active firing azimuth.
        </span>
        <span className="tabular-nums">
          Corridor: {activeRange.safetyCorridorSummary}
        </span>
      </div>
    </section>
  );
};
