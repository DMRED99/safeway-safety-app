export type AppView =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'planner'
  | 'sos'
  | 'reports'
  | 'safety'
  | 'profile';

export type CommuterRole = 'College Student' | 'Working Professional' | 'Researcher / Postgraduate' | 'Other';

export interface UserPreferences {
  preferWellLitArterials: boolean;
  prioritizeMetroCorridors: boolean;
  eveningAlertThreshold: string;
  shareTripDraftAutomatically: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: CommuterRole;
  institutionOrWorkplace: string;
  primaryHub: string;
  homeNeighborhood: string;
  avatarUrl?: string;
  joinedDate: string;
  emailVerified?: boolean;
  isDemoAccount?: boolean;
  preferences: UserPreferences;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  notifyInDemoSos: boolean;
  isPrimary?: boolean;
}

export type LocationType = 'Campus' | 'Tech Hub' | 'Metro' | 'Transit' | 'Commercial' | 'Residential';

export interface KolkataLocation {
  id: string;
  name: string;
  locality: string;
  lat: number;
  lng: number;
  type: LocationType;
  metroNearby?: string;
}

export type TimeOfDay = 'daytime' | 'evening' | 'late-night';
export type TravelMode = 'cab-auto' | 'walk-metro';

export type ReportCategory =
  | 'poorly-lit'
  | 'isolated-area'
  | 'transport-difficulty'
  | 'unsafe-stop'
  | 'well-lit-safe';

export type ReportSeverity = 'Low' | 'Moderate' | 'High';

export interface AreaReport {
  id: string;
  title: string;
  locality: string;
  lat: number;
  lng: number;
  category: ReportCategory;
  severity: ReportSeverity;
  description: string;
  observedWindow: string;
  reportedAt: string;
  reportedBy: string;
  isSampleData: boolean;
}

export interface SafeLandmark {
  id: string;
  name: string;
  category: 'Police Station' | 'Metro Station' | '24/7 Hospital';
  locality: string;
  lat: number;
  lng: number;
  hours: string;
}

export interface RouteOption {
  id: 'shortest' | 'safer-context';
  label: string;
  summary: string;
  coordinates: [number, number][];
  distanceKm: number;
  durationMin: number;
  corridors: string[];
  lightingProfile: string;
  transitCoverage: string;
  nearbySafeLandmarks: SafeLandmark[];
  nearbyReports: AreaReport[];
  safetyNotes: string[];
  routingSource: 'osrm-osm' | 'kolkata-corridor-model';
}

export interface SavedJourney {
  id: string;
  originName: string;
  destinationName: string;
  originId?: string;
  destinationId?: string;
  distanceKm: number;
  durationMin: number;
  routeType: 'Safer Context Route' | 'Shortest Route';
  timeOfDay: TimeOfDay;
  savedAt: string;
  status: 'Planned' | 'Completed';
}

export interface EmergencyResource {
  id: string;
  number: string;
  title: string;
  scope: 'National (India)' | 'West Bengal / Kolkata';
  availability: string;
  description: string;
  category: 'Emergency' | 'Women Safety' | 'Transit' | 'Cyber & Legal';
}

export interface SafetyGuide {
  id: string;
  title: string;
  category: 'Evening Commute' | 'Cabs & Autos' | 'Campus & Office' | 'Legal & Digital';
  summary: string;
  steps: string[];
}
