import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BookmarkCheck,
  Check,
  Copy,
  Info,
  Loader2,
  MapPin,
  Shield,
} from 'lucide-react';
import { KOLKATA_LOCATIONS } from '../data/kolkataData';
import { LatLngPoint, planKolkataRoutes } from '../services/routing';
import { AreaReport, RouteOption, SavedJourney, TimeOfDay, TravelMode } from '../types';
import { KolkataMap } from './KolkataMap';

interface JourneyPlannerViewProps {
  initialOriginId?: string;
  initialDestinationId?: string;
  areaReports: AreaReport[];
  onSaveJourney: (journey: SavedJourney) => void;
}

const POPULAR_PRESETS = [
  { label: 'Sector V → Ballygunge', from: 'loc_sec5', to: 'loc_ballygunge' },
  { label: 'Jadavpur Univ → Gariahat', from: 'loc_ju', to: 'loc_gariahat' },
  { label: 'Presidency → Esplanade', from: 'loc_presidency', to: 'loc_esplanade' },
  { label: 'New Town → Park Street', from: 'loc_newtown', to: 'loc_parkst' },
];

export const JourneyPlannerView: React.FC<JourneyPlannerViewProps> = ({
  initialOriginId = 'loc_sec5',
  initialDestinationId = 'loc_ballygunge',
  areaReports,
  onSaveJourney,
}) => {
  const [originId, setOriginId] = useState(initialOriginId);
  const [destinationId, setDestinationId] = useState(initialDestinationId);
  const [customOrigin, setCustomOrigin] = useState<LatLngPoint | null>(null);
  const [customDestination, setCustomDestination] = useState<LatLngPoint | null>(null);
  const [pickTarget, setPickTarget] = useState<'none' | 'origin' | 'destination'>('none');

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('evening');
  const [travelMode, setTravelMode] = useState<TravelMode>('cab-auto');
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<'safer-context' | 'shortest'>(
    'safer-context'
  );
  const [loading, setLoading] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  useEffect(() => {
    setOriginId(initialOriginId);
    setDestinationId(initialDestinationId);
    setCustomOrigin(null);
    setCustomDestination(null);
  }, [initialOriginId, initialDestinationId]);

  const resolvedOrigin: LatLngPoint = useMemo(() => {
    if (customOrigin) return customOrigin;
    const loc = KOLKATA_LOCATIONS.find((l) => l.id === originId) ?? KOLKATA_LOCATIONS[0];
    return { lat: loc.lat, lng: loc.lng, name: loc.name };
  }, [originId, customOrigin]);

  const resolvedDestination: LatLngPoint = useMemo(() => {
    if (customDestination) return customDestination;
    const loc = KOLKATA_LOCATIONS.find((l) => l.id === destinationId) ?? KOLKATA_LOCATIONS[5];
    return { lat: loc.lat, lng: loc.lng, name: loc.name };
  }, [destinationId, customDestination]);

  const samePoint =
    Math.abs(resolvedOrigin.lat - resolvedDestination.lat) < 0.0002 &&
    Math.abs(resolvedOrigin.lng - resolvedDestination.lng) < 0.0002;

  useEffect(() => {
    if (samePoint) {
      setRoutes([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSavedFeedback(false);

    planKolkataRoutes({
      origin: resolvedOrigin,
      destination: resolvedDestination,
      timeOfDay,
      mode: travelMode,
      areaReports,
    }).then((computed) => {
      if (!cancelled) {
        setRoutes(computed);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [resolvedOrigin, resolvedDestination, timeOfDay, travelMode, areaReports, samePoint]);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null;

  const handleSwap = () => {
    if (customOrigin || customDestination) {
      const prevOrig = customOrigin;
      const prevDest = customDestination;
      setCustomOrigin(prevDest);
      setCustomDestination(prevOrig);
    }
    setOriginId(destinationId);
    setDestinationId(originId);
  };

  const handleMapClick = (lat: number, lng: number) => {
    if (pickTarget === 'origin') {
      setCustomOrigin({
        lat,
        lng,
        name: `Pinned Start (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      });
      setPickTarget('none');
    } else if (pickTarget === 'destination') {
      setCustomDestination({
        lat,
        lng,
        name: `Pinned Destination (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      });
      setPickTarget('none');
    }
  };

  const handleSave = () => {
    if (!selectedRoute) return;
    const newJourney: SavedJourney = {
      id: `jrn_${Date.now()}`,
      originName: resolvedOrigin.name,
      destinationName: resolvedDestination.name,
      originId: customOrigin ? undefined : originId,
      destinationId: customDestination ? undefined : destinationId,
      distanceKm: selectedRoute.distanceKm,
      durationMin: selectedRoute.durationMin,
      routeType:
        selectedRoute.id === 'safer-context' ? 'Safer Context Route' : 'Shortest Route',
      timeOfDay,
      savedAt: 'Just now',
      status: 'Planned',
    };
    onSaveJourney(newJourney);
    setSavedFeedback(true);
  };

  const handleCopySummary = async () => {
    if (!selectedRoute) return;
    const text = `SAFEWAY Trip Check-in (Kolkata)\nFrom: ${resolvedOrigin.name}\nTo: ${resolvedDestination.name}\nRoute: ${selectedRoute.label} (${selectedRoute.distanceKm} km, ~${selectedRoute.durationMin} min)\nCorridor: ${selectedRoute.corridors.join(' → ')}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback gracefully if clipboard API is restricted
    }
    setCopiedFeedback(true);
    window.setTimeout(() => setCopiedFeedback(false), 2400);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111936] tracking-tight">
          Kolkata Journey Planner
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare the direct shortest path against an arterial route annotated with street lighting
          context, 24/7 safe landmarks, and sample area observations.
        </p>
      </div>

      {/* Popular Kolkata Commuter Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 mr-1">Popular Kolkata routes:</span>
        {POPULAR_PRESETS.map((preset) => {
          const isActive =
            !customOrigin &&
            !customDestination &&
            originId === preset.from &&
            destinationId === preset.to;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setCustomOrigin(null);
                setCustomDestination(null);
                setOriginId(preset.from);
                setDestinationId(preset.to);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#111936] text-white border-[#111936]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Planning & Route Comparison Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* Route Inputs Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="planner-origin" className="text-xs font-semibold text-slate-700">
                    Starting Point (A)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPickTarget((prev) => (prev === 'origin' ? 'none' : 'origin'))
                    }
                    className={`text-xs font-medium cursor-pointer ${
                      pickTarget === 'origin'
                        ? 'text-violet-700 underline'
                        : 'text-slate-500 hover:text-violet-700'
                    }`}
                  >
                    {pickTarget === 'origin' ? 'Click map now...' : 'Pick on map'}
                  </button>
                </div>
                {customOrigin ? (
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-violet-300 bg-violet-50/50 text-xs text-slate-800">
                    <span className="truncate font-medium">{customOrigin.name}</span>
                    <button
                      type="button"
                      onClick={() => setCustomOrigin(null)}
                      className="text-violet-700 font-semibold ml-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                ) : (
                  <select
                    id="planner-origin"
                    value={originId}
                    onChange={(e) => setOriginId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                  >
                    {KOLKATA_LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} — {loc.locality}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSwap}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-[#111936] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Swap Origin &amp; Destination
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="planner-dest" className="text-xs font-semibold text-slate-700">
                    Destination (B)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPickTarget((prev) => (prev === 'destination' ? 'none' : 'destination'))
                    }
                    className={`text-xs font-medium cursor-pointer ${
                      pickTarget === 'destination'
                        ? 'text-violet-700 underline'
                        : 'text-slate-500 hover:text-violet-700'
                    }`}
                  >
                    {pickTarget === 'destination' ? 'Click map now...' : 'Pick on map'}
                  </button>
                </div>
                {customDestination ? (
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-rose-300 bg-rose-50/50 text-xs text-slate-800">
                    <span className="truncate font-medium">{customDestination.name}</span>
                    <button
                      type="button"
                      onClick={() => setCustomDestination(null)}
                      className="text-rose-700 font-semibold ml-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                ) : (
                  <select
                    id="planner-dest"
                    value={destinationId}
                    onChange={(e) => setDestinationId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                  >
                    {KOLKATA_LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} — {loc.locality}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Travel Mode & Time Window Segmented Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Commute Window</p>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'daytime', label: 'Day' },
                      { id: 'evening', label: 'Evening' },
                      { id: 'late-night', label: 'Night' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTimeOfDay(item.id)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        timeOfDay === item.id
                          ? 'bg-white text-[#111936] shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-[#111936]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Travel Mode</p>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTravelMode('cab-auto')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      travelMode === 'cab-auto'
                        ? 'bg-white text-[#111936] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-[#111936]'
                    }`}
                  >
                    Cab / Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setTravelMode('walk-metro')}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      travelMode === 'walk-metro'
                        ? 'bg-white text-[#111936] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-[#111936]'
                    }`}
                  >
                    Walk / Metro
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Route Comparison Options */}
          {samePoint ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-600">
              Select two distinct Kolkata locations to compare routes.
            </div>
          ) : loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 flex items-center justify-center gap-3 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-violet-700" />
              Calculating shortest &amp; safety-context routes across Kolkata...
            </div>
          ) : (
            <div className="space-y-3.5">
              {routes.map((route) => {
                const isSelected = route.id === selectedRouteId;
                const isSafer = route.id === 'safer-context';

                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => setSelectedRouteId(route.id)}
                    className={`w-full text-left rounded-xl border p-5 transition-all cursor-pointer ${
                      isSelected
                        ? isSafer
                          ? 'bg-white border-violet-600 ring-2 ring-violet-600/15'
                          : 'bg-white border-[#111936] ring-2 ring-[#111936]/10'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`inline-block w-5 h-1 rounded-full ${
                              isSafer ? 'bg-violet-700' : 'border-t-2 border-dashed border-slate-600'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={
                              isSafer
                                ? 'font-semibold text-violet-700'
                                : 'font-semibold text-slate-600'
                            }
                          >
                            {isSafer ? 'Additional Safety Context' : 'Direct Distance Priority'}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-[#111936]">
                          {route.label}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-lg font-semibold text-[#111936]">
                          {route.durationMin} min
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-500">
                          {route.distanceKm.toFixed(1)} km
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{route.summary}</p>

                    <div className="mt-3.5 pt-3 border-t border-slate-100 grid grid-cols-1 gap-1.5 text-xs text-slate-600">
                      <div className="flex items-start gap-2">
                        <Shield className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
                        <span>{route.lightingProfile}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                        <span>{route.transitCoverage}</span>
                      </div>
                      {route.nearbyReports.length > 0 && (
                        <div className="flex items-start gap-2 text-amber-800">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            {route.nearbyReports.length} sample demonstration caution report(s)
                            near this path
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Route Actions */}
          {selectedRoute && !loading && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {savedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      Saved to Activity
                    </>
                  ) : (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      Save Journey
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-[#111936] border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedFeedback ? (
                    <>
                      <Check className="w-4 h-4 text-teal-600" />
                      Copied Check-In
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" />
                      Copy Summary
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  Route context combines OpenStreetMap road geometry with SAFEWAY Kolkata landmark
                  mapping and sample demonstration reports. Always exercise personal judgement on
                  the ground.
                </span>
              </p>
            </div>
          )}
        </div>

        {/* Right Interactive OpenStreetMap + Detailed Corridor Notes */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-2 font-medium text-[#111936]">
                  <span className="w-5 h-1 rounded-full bg-violet-700" aria-hidden="true" />
                  Route with Safety Context
                </span>
                <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                  <span
                    className="w-5 h-0 border-t-2 border-dashed border-slate-600"
                    aria-hidden="true"
                  />
                  Shortest Route
                </span>
              </div>
              <span className="text-slate-500">Click either line on map to switch focus</span>
            </div>

            <KolkataMap
              heightClass="h-[440px] lg:h-[510px]"
              routes={routes}
              selectedRouteId={selectedRouteId}
              onSelectRoute={(id) => setSelectedRouteId(id)}
              origin={
                !samePoint
                  ? {
                      lat: resolvedOrigin.lat,
                      lng: resolvedOrigin.lng,
                      label: resolvedOrigin.name,
                    }
                  : null
              }
              destination={
                !samePoint
                  ? {
                      lat: resolvedDestination.lat,
                      lng: resolvedDestination.lng,
                      label: resolvedDestination.name,
                    }
                  : null
              }
              reports={areaReports}
              onMapClick={pickTarget !== 'none' ? handleMapClick : undefined}
              interactiveHint={
                pickTarget === 'origin'
                  ? 'Click anywhere on the Kolkata map to place your Starting Point (A).'
                  : pickTarget === 'destination'
                    ? 'Click anywhere on the Kolkata map to place your Destination (B).'
                    : undefined
              }
            />
          </div>

          {/* Selected Route Corridor Breakdown */}
          {selectedRoute && (
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-base font-bold text-[#111936]">
                    {selectedRoute.label} — Corridor Breakdown
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedRoute.corridors.join(' → ')}
                  </p>
                </div>
                <div className="font-mono tabular-nums text-xs text-slate-600">
                  {selectedRoute.distanceKm.toFixed(1)} km · ~{selectedRoute.durationMin} min
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">
                    Contextual Safety Notes
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    {selectedRoute.safetyNotes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-violet-700 font-semibold">
                          0{idx + 1}.
                        </span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-700 mb-2">
                    Nearby Safe Landmarks (within 1.3 km)
                  </h3>
                  {selectedRoute.nearbySafeLandmarks.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Main municipal arterial corridor. Toggle Landmarks on the map to inspect
                      adjacent police stations and hospitals.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {selectedRoute.nearbySafeLandmarks.map((lm) => (
                        <li key={lm.id} className="py-1.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111936] truncate">
                              {lm.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {lm.category} · {lm.locality}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                            {lm.hours}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
