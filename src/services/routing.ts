import { SAFE_LANDMARKS } from '../data/kolkataData';
import { AreaReport, RouteOption, SafeLandmark, TimeOfDay, TravelMode } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
  name: string;
}

/**
 * Haversine distance in kilometers between two geographic coordinates.
 */
export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function polylineDistanceKm(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1], coords[i]);
  }
  return Math.max(0.4, Number(total.toFixed(1)));
}

function minDistanceToRouteKm(point: [number, number], route: [number, number][]): number {
  let min = Infinity;
  for (const coord of route) {
    const d = haversineKm(point, coord);
    if (d < min) min = d;
  }
  return min;
}

// Well-lit major Kolkata arterial corridor anchor junctions used to bias the Safer Context Route
const KOLKATA_ARTERIAL_ANCHORS: Array<{ name: string; coord: [number, number] }> = [
  { name: 'Park Street Arterial', coord: [22.5535, 88.3526] },
  { name: 'Gariahat Main Rd', coord: [22.5177, 88.3662] },
  { name: 'Rashbehari Avenue', coord: [22.5186, 88.3542] },
  { name: 'AJC Bose Road', coord: [22.5416, 88.3528] },
  { name: 'EM Bypass Main', coord: [22.5495, 88.4002] },
  { name: 'Salt Lake Broadway', coord: [22.5762, 88.4148] },
  { name: 'Esplanade / JL Nehru Rd', coord: [22.5646, 88.3519] },
  { name: 'Ballygunge Circular Rd', coord: [22.5318, 88.3621] },
];

function selectArterialViaPoint(
  origin: [number, number],
  destination: [number, number]
): { name: string; coord: [number, number] } {
  const directKm = haversineKm(origin, destination);
  let best = KOLKATA_ARTERIAL_ANCHORS[0];
  let bestScore = Infinity;

  for (const anchor of KOLKATA_ARTERIAL_ANCHORS) {
    const d1 = haversineKm(origin, anchor.coord);
    const d2 = haversineKm(anchor.coord, destination);
    // Avoid picking an anchor right on top of origin or destination
    if (d1 < 0.35 || d2 < 0.35) continue;
    const detourRatio = (d1 + d2) / Math.max(directKm, 0.5);
    // Prefer a gentle arterial swing (1.06x to 1.35x detour) rather than a huge loop
    const score = Math.abs(detourRatio - 1.18) + (d1 + d2) * 0.04;
    if (score < bestScore) {
      bestScore = score;
      best = anchor;
    }
  }

  // Fallback slight perpendicular offset if direct distance is very small
  if (bestScore === Infinity) {
    const midLat = (origin[0] + destination[0]) / 2 + 0.0042;
    const midLng = (origin[1] + destination[1]) / 2 - 0.0038;
    return { name: 'Primary Lit Arterial Avenue', coord: [midLat, midLng] };
  }

  return best;
}

/**
 * Generates realistic multi-segment road curves between coordinates when
 * public OSRM is unreachable or times out.
 */
function buildFallbackPath(points: [number, number][], curveOffset: number): [number, number][] {
  const result: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    const steps = 6;
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const arch = Math.sin(t * Math.PI) * curveOffset;
      const lat = start[0] + dx * t - dy * arch;
      const lng = start[1] + dy * t + dx * arch;
      result.push([Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

async function fetchOsrmRoute(
  waypoints: [number, number][],
  profile: 'driving' | 'foot'
): Promise<{ coords: [number, number][]; distanceKm: number; durationMin: number } | null> {
  const coordStr = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3200);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;

    const coords: [number, number][] = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );
    return {
      coords,
      distanceKm: Math.max(0.4, Number((route.distance / 1000).toFixed(1))),
      durationMin: Math.max(4, Math.round(route.duration / 60)),
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

function estimateKolkataDuration(
  distanceKm: number,
  mode: TravelMode,
  timeOfDay: TimeOfDay
): number {
  if (mode === 'walk-metro') {
    // Walking + Metro connection average ~9 km/h urban effective speed
    const base = (distanceKm / 8.5) * 60;
    return Math.max(6, Math.round(base + (timeOfDay === 'late-night' ? 4 : 2)));
  }
  // Kolkata cab/auto average speeds: daytime 19 km/h, evening 16 km/h, late-night 24 km/h
  const speedKmh = timeOfDay === 'evening' ? 16.5 : timeOfDay === 'late-night' ? 23.5 : 19.5;
  return Math.max(5, Math.round((distanceKm / speedKmh) * 60 + 3));
}

function findNearbyLandmarks(route: [number, number][]): SafeLandmark[] {
  return SAFE_LANDMARKS.filter((lm) => minDistanceToRouteKm([lm.lat, lm.lng], route) <= 1.35).slice(
    0,
    5
  );
}

function findNearbyCautionReports(route: [number, number][], reports: AreaReport[]): AreaReport[] {
  return reports.filter(
    (rep) =>
      rep.category !== 'well-lit-safe' &&
      minDistanceToRouteKm([rep.lat, rep.lng], route) <= 1.05
  );
}

export async function planKolkataRoutes(params: {
  origin: LatLngPoint;
  destination: LatLngPoint;
  timeOfDay: TimeOfDay;
  mode: TravelMode;
  areaReports: AreaReport[];
}): Promise<[RouteOption, RouteOption]> {
  const { origin, destination, timeOfDay, mode, areaReports } = params;
  const startCoord: [number, number] = [origin.lat, origin.lng];
  const endCoord: [number, number] = [destination.lat, destination.lng];
  const arterialVia = selectArterialViaPoint(startCoord, endCoord);
  const osrmProfile = mode === 'walk-metro' ? 'foot' : 'driving';

  const [osrmShortest, osrmSafer] = await Promise.all([
    fetchOsrmRoute([startCoord, endCoord], osrmProfile),
    fetchOsrmRoute([startCoord, arterialVia.coord, endCoord], osrmProfile),
  ]);

  const shortestCoords = osrmShortest?.coords ?? buildFallbackPath([startCoord, endCoord], -0.09);
  const saferCoords =
    osrmSafer?.coords ?? buildFallbackPath([startCoord, arterialVia.coord, endCoord], 0.08);

  const shortestDistance = osrmShortest?.distanceKm ?? Number((polylineDistanceKm(shortestCoords) * 1.18).toFixed(1));
  let saferDistance = osrmSafer?.distanceKm ?? Number((polylineDistanceKm(saferCoords) * 1.15).toFixed(1));

  // Ensure the Safer Context Route reflects realistic arterial distance relative to Shortest
  if (saferDistance <= shortestDistance) {
    saferDistance = Number((shortestDistance + Math.max(0.5, shortestDistance * 0.12)).toFixed(1));
  }

  const shortestDuration = estimateKolkataDuration(shortestDistance, mode, timeOfDay);
  const saferDuration = Math.max(
    shortestDuration + 2,
    estimateKolkataDuration(saferDistance, mode, timeOfDay)
  );

  const shortestLandmarks = findNearbyLandmarks(shortestCoords);
  const saferLandmarks = findNearbyLandmarks(saferCoords);
  const shortestReports = findNearbyCautionReports(shortestCoords, areaReports);
  const saferReports = findNearbyCautionReports(saferCoords, areaReports);

  const timeContext =
    timeOfDay === 'late-night'
      ? 'Late-night advisory: Prioritize continuous arterial lighting and confirm cab details.'
      : timeOfDay === 'evening'
        ? 'Evening commute window: Commercial frontage and Metro stations remain active.'
        : 'Daytime window: Full bus, auto, and Metro frequency along main corridors.';

  const saferOption: RouteOption = {
    id: 'safer-context',
    label: 'Route with Safety Context',
    summary: `Prioritizes well-lit arterial avenues via ${arterialVia.name} with closer access to transit hubs and 24/7 landmarks.`,
    coordinates: saferCoords,
    distanceKm: saferDistance,
    durationMin: saferDuration,
    corridors: [origin.name, arterialVia.name, destination.name],
    lightingProfile:
      timeOfDay === 'daytime'
        ? 'High visibility arterial corridor'
        : 'Continuous municipal street lighting & active storefronts',
    transitCoverage:
      saferLandmarks.length > 0
        ? `${saferLandmarks.length} safe landmarks within 1.3 km (Police / Metro / 24/7 Hospital)`
        : 'Aligned along main Kolkata bus & app-cab arterial roads',
    nearbySafeLandmarks: saferLandmarks,
    nearbyReports: saferReports,
    safetyNotes: [
      `Routed via ${arterialVia.name} to maintain main-road visibility and steady evening footfall.`,
      timeContext,
      saferReports.length > 0
        ? `${saferReports.length} sample demonstration area note(s) logged near this corridor — review pins before departing.`
        : 'No high-caution sample demonstration reports directly along this arterial path.',
    ],
    routingSource: osrmSafer ? 'osrm-osm' : 'kolkata-corridor-model',
  };

  const shortestOption: RouteOption = {
    id: 'shortest',
    label: 'Shortest Route',
    summary:
      'Minimizes distance and travel time using direct connectors and inner neighbourhood links.',
    coordinates: shortestCoords,
    distanceKm: shortestDistance,
    durationMin: shortestDuration,
    corridors: [origin.name, 'Direct Inner Connector', destination.name],
    lightingProfile:
      timeOfDay === 'daytime'
        ? 'Standard daytime visibility'
        : 'Mixed lighting — includes quieter side roads or service stretches',
    transitCoverage:
      shortestLandmarks.length > 0
        ? `${shortestLandmarks.length} landmark(s) near route`
        : 'Fewer major transit junctions along inner shortcut',
    nearbySafeLandmarks: shortestLandmarks,
    nearbyReports: shortestReports,
    safetyNotes: [
      `Saves ~${Math.max(2, saferDuration - shortestDuration)} min and ${Math.max(
        0.3,
        Number((saferDistance - shortestDistance).toFixed(1))
      )} km compared to the safety-context arterial option.`,
      shortestReports.length > 0
        ? `${shortestReports.length} sample demonstration caution report(s) located near this direct path.`
        : 'Suitable for daytime travel; consider the Safety Context arterial route after sunset.',
    ],
    routingSource: osrmShortest ? 'osrm-osm' : 'kolkata-corridor-model',
  };

  return [saferOption, shortestOption];
}
