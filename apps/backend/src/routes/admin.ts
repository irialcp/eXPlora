import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  EVENT_CATEGORIES,
  EVENT_SOURCES,
  type AdminDeleteSeedResponse,
  type AdminIngestAiResponse,
  type AdminSyncGeoapifyResponse,
  type AdminSyncOsmResponse,
  type ApiErrorResponse,
  type EventCategory,
  type EventDTO,
  type EventSource,
  type ExtractedAiEvent,
} from '@explora/shared';
import { env } from '../config/env';
import { requireAdminKey } from '../middleware/adminAuth';
import { EventModel } from '../models/Event';
import { extractEventFromPost } from '../services/aiEventExtractor';
import { geocodeEventVenue } from '../services/geocoder';
import { asyncHandler } from '../utils/asyncHandler';
import { toEventDTO } from '../utils/mappers';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
] as const;
const GEOAPIFY_PLACES_URL = 'https://api.geoapify.com/v2/places';
const GEOAPIFY_CATEGORIES =
  'entertainment.museum,entertainment.culture.theatre,adult.nightclub,entertainment.culture.arts_centre,catering.bar,catering.pub';
const DEFAULT_CATANIA_LAT = 37.5079;
const DEFAULT_CATANIA_LNG = 15.083;
const DEFAULT_SYNC_RADIUS_METERS = 5000;
const DEFAULT_GEOAPIFY_LIMIT = 40;
const SYNC_ACTIVE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const upsertEventSchema = z
  .object({
    title: z.string().trim().min(1, 'title è obbligatorio'),
    description: z.string().trim().min(1, 'description è obbligatorio'),
    category: z.enum(EVENT_CATEGORIES),
    venueName: z.string().trim().min(1).optional(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
    source: z.enum(EVENT_SOURCES).optional().default('manual'),
    externalId: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.endTime.getTime() > data.startTime.getTime(), {
    message: 'endTime deve essere successivo a startTime',
    path: ['endTime'],
  });

const syncOsmSchema = z.object({
  lat: z.number().min(-90).max(90).default(DEFAULT_CATANIA_LAT),
  lng: z.number().min(-180).max(180).default(DEFAULT_CATANIA_LNG),
  radiusMeters: z.number().min(100).max(25000).default(DEFAULT_SYNC_RADIUS_METERS),
});

const syncGeoapifySchema = z.object({
  lat: z.number().min(-90).max(90).default(DEFAULT_CATANIA_LAT),
  lng: z.number().min(-180).max(180).default(DEFAULT_CATANIA_LNG),
  radiusMeters: z.number().min(100).max(50000).default(DEFAULT_SYNC_RADIUS_METERS),
  limit: z.number().int().min(1).max(100).default(DEFAULT_GEOAPIFY_LIMIT),
});

interface SyncedEventInput {
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  address?: string;
  openingHours?: string;
  website?: string;
  coordinates: [number, number];
  startAt: Date;
  endAt: Date;
  source: EventSource;
  externalId: string;
}

async function upsertSyncedEvents(items: SyncedEventInput[]): Promise<AdminSyncOsmResponse> {
  const seenExternalIds = new Set<string>();
  const operations = [];

  for (const item of items) {
    if (seenExternalIds.has(item.externalId)) {
      continue;
    }
    seenExternalIds.add(item.externalId);

    const setFields: Record<string, unknown> = {
      title: item.title,
      description: item.description,
      category: item.category,
      venueName: item.venueName,
      location: {
        type: 'Point' as const,
        coordinates: item.coordinates,
      },
      startAt: item.startAt,
      endAt: item.endAt,
      source: item.source,
      externalId: item.externalId,
    };

    const unsetFields: Record<string, ''> = {};
    if (item.address) {
      setFields.address = item.address;
    } else {
      unsetFields.address = '';
    }
    if (item.openingHours) {
      setFields.openingHours = item.openingHours;
    } else {
      unsetFields.openingHours = '';
    }
    if (item.website) {
      setFields.website = item.website;
    } else {
      unsetFields.website = '';
    }

    const updateDoc: Record<string, unknown> = { $set: setFields };
    if (Object.keys(unsetFields).length > 0) {
      updateDoc.$unset = unsetFields;
    }

    operations.push({
      updateOne: {
        filter: { source: item.source, externalId: item.externalId },
        update: updateDoc,
        upsert: true,
      },
    });
  }

  if (operations.length === 0) {
    return { fetched: 0, upserted: 0, modified: 0 };
  }

  const bulkResult = await EventModel.bulkWrite(operations, { ordered: false });
  return {
    fetched: operations.length,
    upserted: bulkResult.upsertedCount,
    modified: bulkResult.modifiedCount,
  };
}

interface GeoapifyFeature {
  geometry?: {
    type?: string;
    coordinates?: [number, number];
  };
  properties?: {
    place_id?: string;
    name?: string;
    categories?: string[];
    formatted?: string;
    address_line2?: string;
    lat?: number;
    lon?: number;
  };
}

interface GeoapifyResponse {
  features?: GeoapifyFeature[];
}

function mapGeoapifyCategoriesToCategory(categories: string[] = []): EventCategory {
  if (categories.some((c) => c.includes('museum'))) {
    return 'museum';
  }
  if (
    categories.some(
      (c) => c.includes('nightclub') || c.endsWith('.bar') || c.endsWith('.pub') || c === 'bar' || c === 'pub'
    )
  ) {
    return 'nightlife';
  }
  if (categories.some((c) => c.includes('theatre'))) {
    return 'concert';
  }
  return 'venue';
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const EARTH_METERS_PER_DEGREE_LAT = 111320;

function computeBoundingBox(lat: number, lng: number, radiusMeters: number): string {
  const latDelta = radiusMeters / EARTH_METERS_PER_DEGREE_LAT;
  const cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
  const lngDelta = radiusMeters / (EARTH_METERS_PER_DEGREE_LAT * cosLat);

  const south = Math.max(-90, lat - latDelta);
  const north = Math.min(90, lat + latDelta);
  const west = Math.max(-180, lng - lngDelta);
  const east = Math.min(180, lng + lngDelta);

  return `${south.toFixed(6)},${west.toFixed(6)},${north.toFixed(6)},${east.toFixed(6)}`;
}

async function fetchFromOverpassWithFallback(overpassQuery: string): Promise<OverpassResponse> {
  const body = new URLSearchParams({ data: overpassQuery }).toString();
  const attemptErrors: string[] = [];

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'eXPloraApp/1.0',
        },
        body,
        signal: AbortSignal.timeout(25000),
      });

      if (response.status >= 429 || !response.ok) {
        const reason = `HTTP ${response.status}`;
        console.warn(`[osm] Mirror ${endpoint} fallito (${reason}), provo il successivo...`);
        attemptErrors.push(`${endpoint}: ${reason}`);
        continue;
      }

      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
      if (!contentType.includes('json')) {
        const reason = `content-type non JSON (${contentType || 'assente'})`;
        console.warn(`[osm] Mirror ${endpoint} fallito (${reason}), provo il successivo...`);
        attemptErrors.push(`${endpoint}: ${reason}`);
        continue;
      }

      const data = (await response.json()) as OverpassResponse;
      return data;
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      const reason = isTimeout ? 'timeout' : err instanceof Error ? err.message : 'errore di rete';
      console.warn(`[osm] Mirror ${endpoint} fallito (${reason}), provo il successivo...`);
      attemptErrors.push(`${endpoint}: ${reason}`);
    }
  }

  throw new Error(`Tutti i mirror Overpass hanno fallito: ${attemptErrors.join(' | ')}`);
}

function mapOsmTagsToCategory(tags: Record<string, string>): EventCategory {
  if (tags.tourism === 'museum') {
    return 'museum';
  }
  if (tags.amenity === 'nightclub') {
    return 'nightlife';
  }
  if (tags.amenity === 'music_venue' || tags.amenity === 'theatre') {
    return 'concert';
  }
  return 'venue';
}

function buildOsmAddress(tags: Record<string, string>): string | undefined {
  const street = tags['addr:street']?.trim();
  const houseNumber = tags['addr:housenumber']?.trim();
  const city = tags['addr:city']?.trim();

  const streetLine = street ? (houseNumber ? `${street} ${houseNumber}` : street) : undefined;
  const parts = [streetLine, city].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(', ') : undefined;
}

function extractOsmWebsite(tags: Record<string, string>): string | undefined {
  const raw = tags.website?.trim() || tags['contact:website']?.trim();
  if (!raw) {
    return undefined;
  }
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  return `https://${raw}`;
}

function buildOsmDescription(tags: Record<string, string>, address?: string): string {
  const explicitDescription = tags['description:it']?.trim() || tags.description?.trim();
  if (explicitDescription) {
    return explicitDescription;
  }

  const kindLabelMap: Record<string, string> = {
    museum: 'Museo',
    theatre: 'Teatro',
    nightclub: 'Locale notturno',
    arts_centre: 'Centro culturale',
    music_venue: 'Locale di musica dal vivo',
  };

  const tagKey = tags.tourism === 'museum' ? 'museum' : tags.amenity ?? '';
  const kindLabel = kindLabelMap[tagKey] || 'Luogo di interesse';
  const city = tags['addr:city']?.trim() || 'Catania';

  return address ? `${kindLabel} a ${city}. Indirizzo: ${address}.` : `${kindLabel} a ${city}.`;
}

export const adminRouter = Router();

adminRouter.use(requireAdminKey);

adminRouter.post(
  '/events',
  asyncHandler(async (req: Request, res: Response<EventDTO | ApiErrorResponse>) => {
    const parsed = upsertEventSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const input = parsed.data;
    const eventPayload = {
      title: input.title,
      description: input.description,
      category: input.category,
      venueName: input.venueName ?? input.title,
      location: {
        type: 'Point' as const,
        coordinates: [input.lng, input.lat] as [number, number],
      },
      startAt: input.startTime,
      endAt: input.endTime,
      source: input.source,
      ...(input.externalId ? { externalId: input.externalId } : {}),
    };

    if (input.externalId) {
      const existing = await EventModel.findOne({
        source: input.source,
        externalId: input.externalId,
      })
        .select('_id')
        .lean();

      const saved = await EventModel.findOneAndUpdate(
        { source: input.source, externalId: input.externalId },
        { $set: eventPayload },
        { upsert: true, new: true, runValidators: true }
      );

      res.status(existing ? 200 : 201).json(toEventDTO(saved));
      return;
    }

    const created = await EventModel.create(eventPayload);
    res.status(201).json(toEventDTO(created));
  })
);

adminRouter.delete(
  '/events/seed',
  asyncHandler(async (_req: Request, res: Response<AdminDeleteSeedResponse>) => {
    const result = await EventModel.deleteMany({
      $or: [
        { source: 'seed' },
        { externalId: { $exists: false } },
        { externalId: null },
        { externalId: '' },
      ],
    });
    res.status(200).json({ deletedCount: result.deletedCount });
  })
);

adminRouter.post(
  '/sync/osm',
  asyncHandler(async (req: Request, res: Response<AdminSyncOsmResponse | ApiErrorResponse>) => {
    const parsed = syncOsmSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const { lat, lng, radiusMeters } = parsed.data;
    const bbox = computeBoundingBox(lat, lng, radiusMeters);

    const overpassQuery = `[out:json][timeout:25];(nwr["tourism"="museum"](${bbox});nwr["amenity"~"^(theatre|nightclub|arts_centre|music_venue)$"](${bbox}););out center tags;`;

    let rawData: OverpassResponse;
    try {
      rawData = await fetchFromOverpassWithFallback(overpassQuery);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Errore nella chiamata ai mirror OpenStreetMap Overpass API.',
        code: 'OSM_OVERPASS_ERROR',
      });
      return;
    }

    const elements = Array.isArray(rawData.elements) ? rawData.elements : [];
    const now = new Date();
    const activeEnd = new Date(now.getTime() + SYNC_ACTIVE_WINDOW_MS);

    const syncedItems: SyncedEventInput[] = [];

    for (const el of elements) {
      const name = el.tags?.name?.trim();
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;

      if (
        !name ||
        typeof elLat !== 'number' ||
        typeof elLng !== 'number' ||
        !Number.isFinite(elLat) ||
        !Number.isFinite(elLng)
      ) {
        continue;
      }

      const tags = el.tags ?? {};
      const address = buildOsmAddress(tags);
      const openingHours = tags.opening_hours?.trim() || undefined;
      const website = extractOsmWebsite(tags);

      syncedItems.push({
        title: name,
        description: buildOsmDescription(tags, address),
        category: mapOsmTagsToCategory(tags),
        venueName: name,
        address,
        openingHours,
        website,
        coordinates: [elLng, elLat],
        startAt: now,
        endAt: activeEnd,
        source: 'osm',
        externalId: `osm:${el.type}:${el.id}`,
      });
    }

    const result = await upsertSyncedEvents(syncedItems);
    res.status(200).json(result);
  })
);

adminRouter.post(
  '/sync/geoapify',
  asyncHandler(
    async (req: Request, res: Response<AdminSyncGeoapifyResponse | ApiErrorResponse>) => {
      if (!env.geoapifyApiKey) {
        res.status(500).json({
          error: 'GEOAPIFY_API_KEY non configurata in apps/backend/.env.',
          code: 'GEOAPIFY_KEY_MISSING',
        });
        return;
      }

      const parsed = syncGeoapifySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const { lat, lng, radiusMeters, limit } = parsed.data;
      const params = new URLSearchParams({
        categories: GEOAPIFY_CATEGORIES,
        filter: `circle:${lng},${lat},${radiusMeters}`,
        limit: String(limit),
        lang: 'it',
        apiKey: env.geoapifyApiKey,
      });

      let rawData: GeoapifyResponse;
      try {
        const response = await fetch(`${GEOAPIFY_PLACES_URL}?${params.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(20000),
        });

        if (!response.ok) {
          res.status(502).json({
            error: `Geoapify API ha risposto con status ${response.status}.`,
            code: 'GEOAPIFY_ERROR',
          });
          return;
        }

        rawData = (await response.json()) as GeoapifyResponse;
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === 'TimeoutError';
        res.status(502).json({
          error: isTimeout
            ? 'Timeout nella chiamata a Geoapify Places API.'
            : 'Errore di rete durante la chiamata a Geoapify Places API.',
          code: 'GEOAPIFY_ERROR',
        });
        return;
      }

      const features = Array.isArray(rawData.features) ? rawData.features : [];
      const now = new Date();
      const activeEnd = new Date(now.getTime() + SYNC_ACTIVE_WINDOW_MS);

      const syncedItems: SyncedEventInput[] = [];

      for (const feature of features) {
        const props = feature.properties;
        const name = props?.name?.trim();
        const placeId = props?.place_id?.trim();

        const geomCoords = feature.geometry?.coordinates;
        const featLng =
          Array.isArray(geomCoords) && geomCoords.length >= 2 ? geomCoords[0] : props?.lon;
        const featLat =
          Array.isArray(geomCoords) && geomCoords.length >= 2 ? geomCoords[1] : props?.lat;

        if (
          !name ||
          !placeId ||
          typeof featLat !== 'number' ||
          typeof featLng !== 'number' ||
          !Number.isFinite(featLat) ||
          !Number.isFinite(featLng) ||
          featLat < -90 ||
          featLat > 90 ||
          featLng < -180 ||
          featLng > 180
        ) {
          continue;
        }

        const addressDetails = props?.formatted?.trim() || props?.address_line2?.trim();
        const description = addressDetails
          ? `${name} — ${addressDetails}.`
          : `Luogo di interesse a Catania: ${name}.`;

        syncedItems.push({
          title: name,
          description,
          category: mapGeoapifyCategoriesToCategory(props?.categories),
          venueName: name,
          coordinates: [featLng, featLat],
          startAt: now,
          endAt: activeEnd,
          source: 'geoapify',
          externalId: `geoapify:${placeId}`,
        });
      }

      const result = await upsertSyncedEvents(syncedItems);
      res.status(200).json(result);
    }
  )
);

const ingestAiSchema = z
  .object({
    text: z.string().trim().min(1).optional(),
    imageBase64: z.string().trim().min(1).optional(),
    imageMimeType: z.string().trim().min(1).optional(),
    sourceUrl: z.string().trim().url('sourceUrl deve essere un URL valido').optional(),
    cityHint: z.string().trim().min(1).optional(),
    dryRun: z.boolean().optional().default(false),
  })
  .refine((data) => Boolean(data.text || data.imageBase64), {
    message: 'Fornisci almeno uno tra text e imageBase64.',
  });

function buildInstagramExternalId(extracted: ExtractedAiEvent, sourceUrl?: string): string {
  if (sourceUrl) {
    const normalizedUrl = sourceUrl.trim().replace(/\/+$/, '');
    return `ig:url:${normalizedUrl}`;
  }
  const fingerprint = `${extracted.title.toLowerCase()}|${extracted.startTimeIso}|${extracted.venueName.toLowerCase()}`;
  const hash = crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 24);
  return `ig:hash:${hash}`;
}

adminRouter.post(
  '/ingest/ai',
  asyncHandler(
    async (
      req: Request,
      res: Response<
        AdminIngestAiResponse | (ApiErrorResponse & { extracted?: ExtractedAiEvent })
      >
    ) => {
      if (!env.geminiApiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY non configurata in apps/backend/.env.',
          code: 'GEMINI_KEY_MISSING',
        });
        return;
      }

      const parsed = ingestAiSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const { text, imageBase64, imageMimeType, sourceUrl, cityHint, dryRun } = parsed.data;

      let extracted: ExtractedAiEvent;
      try {
        extracted = await extractEventFromPost({
          text,
          imageBase64,
          imageMimeType,
          cityHint,
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Errore durante l\'estrazione dell\'evento con Gemini.',
          code: 'AI_EXTRACTION_ERROR',
        });
        return;
      }

      const geocoded = await geocodeEventVenue(
        extracted.venueName,
        extracted.address,
        extracted.city
      );

      if (!geocoded) {
        res.status(422).json({
          error: `Impossibile geocodificare il luogo "${extracted.venueName}" (${extracted.city}).`,
          code: 'GEOCODING_FAILED',
          extracted,
        });
        return;
      }

      if (dryRun) {
        res.status(200).json({
          dryRun: true,
          extracted,
          geocoded,
        });
        return;
      }

      const externalId = buildInstagramExternalId(extracted, sourceUrl);
      const saved = await EventModel.findOneAndUpdate(
        { source: 'instagram_ai', externalId },
        {
          $set: {
            title: extracted.title,
            description: extracted.description,
            category: extracted.category,
            venueName: extracted.venueName,
            address: extracted.address ?? geocoded.displayName,
            ...(sourceUrl ? { website: sourceUrl } : {}),
            location: {
              type: 'Point' as const,
              coordinates: [geocoded.lng, geocoded.lat] as [number, number],
            },
            startAt: new Date(extracted.startTimeIso),
            endAt: new Date(extracted.endTimeIso),
            source: 'instagram_ai' as const,
            externalId,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );

      res.status(201).json({
        event: toEventDTO(saved),
        extracted,
        geocoded,
      });
    }
  )
);
