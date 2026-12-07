import type { GeocodedLocation } from '@explora/shared';

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

interface NominatimResultItem {
  lat?: string;
  lon?: string;
  display_name?: string;
}

export async function geocodePlace(query: string): Promise<GeocodedLocation | null> {
  const trimmed = query.trim();
  if (!trimmed) {
    return null;
  }

  const params = new URLSearchParams({
    format: 'json',
    limit: '1',
    q: trimmed,
  });

  try {
    const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        'User-Agent': 'eXPlora-Backend/1.0',
        Accept: 'application/json',
        'Accept-Language': 'it',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      return null;
    }

    const items = (await response.json()) as NominatimResultItem[];
    if (!Array.isArray(items) || items.length === 0) {
      return null;
    }

    const first = items[0];
    const lat = Number(first.lat);
    const lng = Number(first.lon);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return null;
    }

    return {
      lat,
      lng,
      displayName: first.display_name?.trim() || trimmed,
    };
  } catch {
    return null;
  }
}

export async function geocodeEventVenue(
  venueName: string,
  address: string | null,
  city: string
): Promise<GeocodedLocation | null> {
  const attempts: string[] = [];

  if (address && address.trim().length > 0) {
    attempts.push(`${venueName}, ${address.trim()}, ${city}`);
  }
  attempts.push(`${venueName}, ${city}`);
  if (address && address.trim().length > 0) {
    attempts.push(`${address.trim()}, ${city}`);
  }

  for (const query of attempts) {
    const result = await geocodePlace(query);
    if (result) {
      return result;
    }
  }

  return null;
}
