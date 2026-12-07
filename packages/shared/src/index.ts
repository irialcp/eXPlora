/**
 * Tipi e costanti condivisi tra Backend e App Mobile (MVP v1).
 * Zero dipendenze runtime per garantire compatibilità immediata con Metro / Expo Go.
 */

export const EVENT_CATEGORIES = ['concert', 'nightlife', 'museum', 'venue'] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_SOURCES = [
  'seed',
  'osm',
  'geoapify',
  'instagram_ai',
  'ticketmaster',
  'manual',
] as const;

export type EventSource = (typeof EVENT_SOURCES)[number];

export const EVENT_TIME_FILTERS = ['all', 'now', 'today', 'week'] as const;

export type EventTimeFilter = (typeof EVENT_TIME_FILTERS)[number];

/**
 * Formato GeoJSON Point richiesto da MongoDB per gli indici `2dsphere`.
 * Ordine obbligatorio: [longitudine, latitudine].
 */
export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number];
}

export interface UserPreferences {
  categories: EventCategory[];
  onboardingCompleted: boolean;
}

export interface UserDTO {
  id: string;
  email: string;
  points: number;
  preferences: UserPreferences;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export interface EventDTO {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  address?: string;
  openingHours?: string;
  website?: string;
  location: GeoPoint;
  startAt: string;
  endAt: string;
  source?: EventSource;
  externalId?: string;
  distanceMeters?: number;
}

export interface NearbyEventsQuery {
  lat: number;
  lng: number;
  radiusMeters?: number;
  includeAll?: boolean;
  timeFilter?: EventTimeFilter;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdatePreferencesRequest {
  categories?: EventCategory[];
  onboardingCompleted?: boolean;
}

export interface NearbyEventsResponse {
  events: EventDTO[];
  meta: {
    count: number;
    radiusMeters: number;
    filteredByPreferences: boolean;
    timeFilter?: EventTimeFilter;
  };
}

export interface AdminUpsertEventRequest {
  title: string;
  description: string;
  category: EventCategory;
  venueName?: string;
  lat: number;
  lng: number;
  startTime: string;
  endTime: string;
  source?: EventSource;
  externalId?: string;
}

export interface AdminSyncOsmRequest {
  lat?: number;
  lng?: number;
  radiusMeters?: number;
}

export interface AdminSyncOsmResponse {
  fetched: number;
  upserted: number;
  modified: number;
}

export interface AdminSyncGeoapifyRequest {
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  limit?: number;
}

export type AdminSyncGeoapifyResponse = AdminSyncOsmResponse;

export interface AdminDeleteSeedResponse {
  deletedCount: number;
}

export interface ExtractedAiEvent {
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  address: string | null;
  city: string;
  startTimeIso: string;
  endTimeIso: string;
}

export interface GeocodedLocation {
  lat: number;
  lng: number;
  displayName: string;
}

export interface AdminIngestAiRequest {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  sourceUrl?: string;
  cityHint?: string;
  dryRun?: boolean;
}

export type AdminIngestAiResponse =
  | {
      dryRun: true;
      extracted: ExtractedAiEvent;
      geocoded: GeocodedLocation;
    }
  | {
      event: EventDTO;
      extracted: ExtractedAiEvent;
      geocoded: GeocodedLocation;
    };

export interface CheckInDTO {
  id: string;
  eventId: string;
  eventTitle?: string;
  eventCategory?: EventCategory;
  pointsAwarded: number;
  isFirstCheckIn: boolean;
  createdAt: string;
}

export interface CheckInRequest {
  lat: number;
  lng: number;
}

export interface CheckInResponse {
  checkIn: CheckInDTO;
  pointsAwarded: number;
  isFirstCheckIn: boolean;
  totalPoints: number;
}

export interface MyCheckInsResponse {
  totalPoints: number;
  checkIns: CheckInDTO[];
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  distanceMeters?: number;
}
