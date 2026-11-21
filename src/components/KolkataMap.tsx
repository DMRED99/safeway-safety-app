import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Layers, Shield, AlertTriangle } from 'lucide-react';
import { KOLKATA_CENTER, REPORT_CATEGORY_META, SAFE_LANDMARKS } from '../data/kolkataData';
import { AreaReport, RouteOption, SafeLandmark } from '../types';

export interface MapMarkerPoint {
  lat: number;
  lng: number;
  label: string;
}

interface KolkataMapProps {
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
  routes?: RouteOption[];
  selectedRouteId?: 'shortest' | 'safer-context';
  onSelectRoute?: (id: 'shortest' | 'safer-context') => void;
  origin?: MapMarkerPoint | null;
  destination?: MapMarkerPoint | null;
  reports?: AreaReport[];
  landmarks?: SafeLandmark[];
  showReportsDefault?: boolean;
  showLandmarksDefault?: boolean;
  pickedPoint?: { lat: number; lng: number } | null;
  onMapClick?: (lat: number, lng: number) => void;
  interactiveHint?: string;
  focusedReportId?: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createPinIcon(label: string, bg: string, ringColor: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:${bg};color:#ffffff;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #ffffff;box-shadow:0 3px 10px ${ringColor};">${escapeHtml(label)}</div>`,
  });
}

function createReportIcon(category: AreaReport['category'], isFocused: boolean): L.DivIcon {
  const meta = REPORT_CATEGORY_META[category];
  const size = isFocused ? 28 : 22;
  const symbol =
    category === 'well-lit-safe'
      ? '✓'
      : category === 'poorly-lit'
        ? 'L'
        : category === 'transport-difficulty'
          ? 'T'
          : '!';
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -12],
    html: `<div style="width:${size}px;height:${size}px;border-radius:7px;background:${meta.colorHex};color:#ffffff;font-family:'IBM Plex Mono',monospace;font-weight:600;font-size:${isFocused ? 12 : 11}px;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.22);">${symbol}</div>`,
  });
}

function createLandmarkIcon(category: SafeLandmark['category']): L.DivIcon {
  const bg =
    category === 'Police Station'
      ? '#111936'
      : category === '24/7 Hospital'
        ? '#BE123C'
        : '#5B21B6';
  const symbol = category === 'Police Station' ? 'P' : category === '24/7 Hospital' ? 'H' : 'M';
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:${bg};color:#ffffff;font-family:'Plus Jakarta Sans',sans-serif;font-weight:700;font-size:10px;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.2);">${symbol}</div>`,
  });
}

export const KolkataMap: React.FC<KolkataMapProps> = ({
  heightClass = 'h-[440px]',
  center = KOLKATA_CENTER,
  zoom = 12,
  routes = [],
  selectedRouteId = 'safer-context',
  onSelectRoute,
  origin = null,
  destination = null,
  reports = [],
  landmarks = SAFE_LANDMARKS,
  showReportsDefault = true,
  showLandmarksDefault = true,
  pickedPoint = null,
  onMapClick,
  interactiveHint,
  focusedReportId = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const reportsLayerRef = useRef<L.LayerGroup | null>(null);
  const landmarksLayerRef = useRef<L.LayerGroup | null>(null);
  const clickHandlerRef = useRef(onMapClick);

  const [tileStyle, setTileStyle] = useState<'clean' | 'osm'>('clean');
  const [showReports, setShowReports] = useState(showReportsDefault);
  const [showLandmarks, setShowLandmarks] = useState(showLandmarksDefault);

  useEffect(() => {
    clickHandlerRef.current = onMapClick;
  }, [onMapClick]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    routesLayerRef.current = L.layerGroup().addTo(map);
    landmarksLayerRef.current = L.layerGroup().addTo(map);
    reportsLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (clickHandlerRef.current) {
        clickHandlerRef.current(
          Number(e.latlng.lat.toFixed(5)),
          Number(e.latlng.lng.toFixed(5))
        );
      }
    });

    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Swap OpenStreetMap tile layer cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      tileStyle === 'clean'
        ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const attribution =
      tileStyle === 'clean'
        ? '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; CARTO'
        : '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution,
    }).addTo(map);
  }, [tileStyle]);

  // Render routes & origin/destination pins
  useEffect(() => {
    const map = mapRef.current;
    const routesLayer = routesLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !routesLayer || !markersLayer) return;

    routesLayer.clearLayers();
    markersLayer.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [];

    // Draw unselected route first so selected route renders cleanly on top
    const orderedRoutes = [...routes].sort((a, b) =>
      a.id === selectedRouteId ? 1 : b.id === selectedRouteId ? -1 : 0
    );

    orderedRoutes.forEach((route) => {
      const isSelected = route.id === selectedRouteId;
      const isSafer = route.id === 'safer-context';

      if (isSelected && isSafer) {
        L.polyline(route.coordinates, {
          color: '#DDD6FE',
          weight: 11,
          opacity: 0.75,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(routesLayer);
      }

      const polyline = L.polyline(route.coordinates, {
        color: isSafer ? (isSelected ? '#6D28D9' : '#A78BFA') : isSelected ? '#1E293B' : '#94A3B8',
        weight: isSelected ? 5 : 3.5,
        opacity: isSelected ? 0.96 : 0.72,
        dashArray: isSafer ? undefined : '8 7',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(routesLayer);

      polyline.bindTooltip(
        `<div style="font-size:12px;font-weight:600;color:#111936;">${escapeHtml(route.label)} · ${route.distanceKm} km · ${route.durationMin} min</div>`,
        { sticky: true }
      );

      if (onSelectRoute) {
        polyline.on('click', () => onSelectRoute(route.id));
      }

      route.coordinates.forEach((pt) => boundsPoints.push(pt));
    });

    if (origin) {
      L.marker([origin.lat, origin.lng], {
        icon: createPinIcon('A', '#111936', 'rgba(17,25,54,0.3)'),
        zIndexOffset: 500,
      })
        .bindPopup(
          `<div style="min-width:160px;">
            <div style="font-size:11px;color:#64748B;margin-bottom:2px;">Starting Point</div>
            <div style="font-size:13px;font-weight:700;color:#0F172A;">${escapeHtml(origin.label)}</div>
          </div>`
        )
        .addTo(markersLayer);
      boundsPoints.push([origin.lat, origin.lng]);
    }

    if (destination) {
      L.marker([destination.lat, destination.lng], {
        icon: createPinIcon('B', '#E11D48', 'rgba(225,29,72,0.32)'),
        zIndexOffset: 500,
      })
        .bindPopup(
          `<div style="min-width:160px;">
            <div style="font-size:11px;color:#64748B;margin-bottom:2px;">Destination</div>
            <div style="font-size:13px;font-weight:700;color:#0F172A;">${escapeHtml(destination.label)}</div>
          </div>`
        )
        .addTo(markersLayer);
      boundsPoints.push([destination.lat, destination.lng]);
    }

    if (pickedPoint) {
      L.marker([pickedPoint.lat, pickedPoint.lng], {
        icon: createPinIcon('+', '#6D28D9', 'rgba(109,40,217,0.35)'),
        zIndexOffset: 600,
      })
        .bindPopup(
          `<div style="font-size:12px;">
            <div style="font-weight:700;color:#111936;">Selected Map Pin</div>
            <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;color:#64748B;">${pickedPoint.lat.toFixed(4)}, ${pickedPoint.lng.toFixed(4)}</div>
          </div>`
        )
        .addTo(markersLayer);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [42, 42],
        maxZoom: 14,
      });
    }
  }, [routes, selectedRouteId, origin, destination, pickedPoint, onSelectRoute]);

  // Render Safe Landmarks
  useEffect(() => {
    const layer = landmarksLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showLandmarks) return;

    landmarks.forEach((lm) => {
      L.marker([lm.lat, lm.lng], {
        icon: createLandmarkIcon(lm.category),
      })
        .bindPopup(
          `<div style="min-width:185px;">
            <div style="font-size:11px;color:#5B21B6;font-weight:600;">${escapeHtml(lm.category)}</div>
            <div style="font-size:13px;font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(lm.name)}</div>
            <div style="font-size:12px;color:#475569;margin-top:3px;">${escapeHtml(lm.locality)} · ${escapeHtml(lm.hours)}</div>
          </div>`
        )
        .addTo(layer);
    });
  }, [landmarks, showLandmarks]);

  // Render Area Reports
  useEffect(() => {
    const map = mapRef.current;
    const layer = reportsLayerRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!showReports) return;

    reports.forEach((report) => {
      const meta = REPORT_CATEGORY_META[report.category];
      const isFocused = focusedReportId === report.id;
      const marker = L.marker([report.lat, report.lng], {
        icon: createReportIcon(report.category, isFocused),
        zIndexOffset: isFocused ? 450 : 120,
      }).addTo(layer);

      const sourceLabel = report.isSampleData
        ? 'Sample demonstration data'
        : 'User-submitted session report';

      marker.bindPopup(
        `<div style="min-width:210px;max-width:250px;">
          <div style="font-size:11px;color:#64748B;">${escapeHtml(meta.label)} · ${escapeHtml(report.severity)} priority</div>
          <div style="font-size:13px;font-weight:700;color:#0F172A;margin-top:3px;">${escapeHtml(report.title)}</div>
          <p style="font-size:12px;color:#475569;margin:6px 0 6px 0;">${escapeHtml(report.description)}</p>
          <div style="font-size:11px;color:#64748B;border-top:1px solid #E2E8F0;padding-top:6px;">
            ${escapeHtml(report.locality)} · ${escapeHtml(report.observedWindow)}<br/>
            <span style="color:#5B21B6;font-weight:500;">${escapeHtml(sourceLabel)}</span>
          </div>
        </div>`
      );

      if (isFocused) {
        map.flyTo([report.lat, report.lng], 14, { duration: 0.6 });
        marker.openPopup();
      }
    });
  }, [reports, showReports, focusedReportId]);

  const handleRecenter = () => {
    mapRef.current?.flyTo(KOLKATA_CENTER, 12, { duration: 0.5 });
  };

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {/* Top-Left Layer Controls */}
      <div className="absolute top-3 left-3 z-[400] flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowLandmarks((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showLandmarks
              ? 'bg-[#111936] text-white border-[#111936]'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          Landmarks ({landmarks.length})
        </button>

        {reports.length > 0 && (
          <button
            type="button"
            onClick={() => setShowReports((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showReports
                ? 'bg-violet-700 text-white border-violet-700'
                : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Area Reports ({reports.length})
          </button>
        )}
      </div>

      {/* Top-Right OSM Tile Switch & Recenter */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTileStyle((prev) => (prev === 'clean' ? 'osm' : 'clean'))}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/95 text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Switch OpenStreetMap map style"
        >
          <Layers className="w-3.5 h-3.5 text-violet-700" />
          {tileStyle === 'clean' ? 'OSM Street' : 'Clean Light'}
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/95 text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          title="Recenter on Kolkata"
          aria-label="Recenter map on Kolkata"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Optional Interactive Pick Hint */}
      {interactiveHint && (
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 shadow-sm max-w-[78%]">
          {interactiveHint}
        </div>
      )}
    </div>
  );
};
