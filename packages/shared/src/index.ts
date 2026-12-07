/**
 * Tipi e costanti condivisi tra Backend e App Mobile (MVP v1).
 * Zero dipendenze runtime per garantire compatibilità immediata con Metro / Expo Go.
 */

export const EVENT_CATEGORIES = ['concert', 'nightlife', 'museum', 'venue'] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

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
  location: GeoPoint;
  startAt: string;
  endAt: string;
  distanceMeters?: number;
}

export interface NearbyEventsQuery {
  lat: number;
  lng: number;
  radiusMeters?: number;
  includeAll?: boolean;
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
  };
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
}
