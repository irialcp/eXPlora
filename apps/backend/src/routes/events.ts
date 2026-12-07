import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  EVENT_TIME_FILTERS,
  type ApiErrorResponse,
  type CheckInResponse,
  type EventDTO,
  type EventTimeFilter,
  type NearbyEventsResponse,
} from '@explora/shared';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { CheckInModel } from '../models/CheckIn';
import { EventModel } from '../models/Event';
import { UserModel } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { toEventDTO, type LeanEventRecord } from '../utils/mappers';

const DEFAULT_RADIUS_METERS = 5000;
const MIN_RADIUS_METERS = 100;
const MAX_RADIUS_METERS = 50000;
const MAX_CHECKIN_DISTANCE_METERS = 100;
const BASE_CHECKIN_POINTS = 50;
const FIRST_CHECKIN_BONUS_POINTS = 25;
const EARTH_RADIUS_METERS = 6371000;
const VALID_TIME_FILTER_SET = new Set<string>(EVENT_TIME_FILTERS);

const checkInBodySchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export const eventsRouter = Router();

eventsRouter.use(requireAuth);

function parseNumberParam(raw: unknown): number | null {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function buildTimeMatchFilter(timeFilter: EventTimeFilter, now: Date): Record<string, unknown> {
  if (timeFilter === 'now') {
    return {
      startAt: { $lte: now },
      endAt: { $gte: now },
    };
  }

  if (timeFilter === 'today') {
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    return {
      startAt: { $lte: endOfToday },
      endAt: { $gte: now },
    };
  }

  if (timeFilter === 'week') {
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return {
      startAt: { $lte: sevenDaysLater },
      endAt: { $gte: now },
    };
  }

  return {
    endAt: { $gte: now },
  };
}

eventsRouter.get(
  '/nearby',
  asyncHandler<AuthenticatedRequest>(
    async (req, res: Response<NearbyEventsResponse | ApiErrorResponse>) => {
      const lat = parseNumberParam(req.query.lat);
      const lng = parseNumberParam(req.query.lng);

      if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({
          error: 'Query param lat (-90..90) e lng (-180..180) validi sono obbligatori.',
          code: 'INVALID_COORDINATES',
        });
        return;
      }

      const rawTimeFilter =
        typeof req.query.timeFilter === 'string' && req.query.timeFilter.trim() !== ''
          ? req.query.timeFilter.trim()
          : 'all';

      if (!VALID_TIME_FILTER_SET.has(rawTimeFilter)) {
        res.status(400).json({
          error: `timeFilter deve essere uno tra: ${EVENT_TIME_FILTERS.join(', ')}`,
          code: 'INVALID_TIME_FILTER',
        });
        return;
      }
      const timeFilter = rawTimeFilter as EventTimeFilter;

      const parsedRadius = parseNumberParam(req.query.radiusMeters);
      const radiusMeters =
        parsedRadius === null
          ? DEFAULT_RADIUS_METERS
          : Math.min(MAX_RADIUS_METERS, Math.max(MIN_RADIUS_METERS, parsedRadius));

      const includeAll = req.query.includeAll === 'true';

      const user = await UserModel.findById(req.userId).select('preferences.categories').lean();
      if (!user) {
        res.status(404).json({ error: 'Utente non trovato.', code: 'USER_NOT_FOUND' });
        return;
      }

      const preferredCategories = user.preferences?.categories ?? [];
      // Se l'utente ha skippato l'onboarding (nessuna preferenza salvata), mostra tutti gli eventi
      const filteredByPreferences = !includeAll && preferredCategories.length > 0;

      const matchQuery: Record<string, unknown> = {
        ...buildTimeMatchFilter(timeFilter, new Date()),
      };

      if (filteredByPreferences) {
        matchQuery.category = { $in: preferredCategories };
      }

      const results = await EventModel.aggregate<LeanEventRecord>([
        {
          $geoNear: {
            near: {
              type: 'Point',
              // Ordine obbligatorio GeoJSON / 2dsphere: [longitudine, latitudine]
              coordinates: [lng, lat],
            },
            distanceField: 'distanceMeters',
            maxDistance: radiusMeters,
            spherical: true,
            query: matchQuery,
          },
        },
        { $limit: 100 },
      ]);

      const events = results.map(toEventDTO);

      res.status(200).json({
        events,
        meta: {
          count: events.length,
          radiusMeters,
          filteredByPreferences,
          timeFilter,
        },
      });
    }
  )
);

eventsRouter.get(
  '/:id',
  asyncHandler<AuthenticatedRequest>(async (req, res: Response<EventDTO | ApiErrorResponse>) => {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'ID evento non valido.', code: 'INVALID_ID' });
      return;
    }

    const event = await EventModel.findById(id).lean<LeanEventRecord>();
    if (!event) {
      res.status(404).json({ error: 'Evento non trovato.', code: 'EVENT_NOT_FOUND' });
      return;
    }

    res.status(200).json(toEventDTO(event));
  })
);

eventsRouter.post(
  '/:id/checkin',
  asyncHandler<AuthenticatedRequest>(
    async (req, res: Response<CheckInResponse | ApiErrorResponse>) => {
      const eventId = String(req.params.id);
      if (!mongoose.isValidObjectId(eventId)) {
        res.status(400).json({ error: 'ID evento non valido.', code: 'INVALID_ID' });
        return;
      }

      const parsed = checkInBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const event = await EventModel.findById(eventId).lean<LeanEventRecord>();
      if (!event) {
        res.status(404).json({ error: 'Evento non trovato.', code: 'EVENT_NOT_FOUND' });
        return;
      }

      const [eventLng, eventLat] = event.location.coordinates;
      const rawDistance = haversineDistanceMeters(
        parsed.data.lat,
        parsed.data.lng,
        eventLat,
        eventLng
      );
      const distanceMeters = Math.round(rawDistance);

      if (rawDistance > MAX_CHECKIN_DISTANCE_METERS) {
        res.status(400).json({
          error: `Sei troppo lontano (distanza: ${distanceMeters} m, massimo ${MAX_CHECKIN_DISTANCE_METERS} m).`,
          code: 'TOO_FAR',
          distanceMeters,
        });
        return;
      }

      const alreadyCheckedIn = await CheckInModel.exists({
        userId: req.userId,
        eventId,
      });
      if (alreadyCheckedIn) {
        res.status(409).json({
          error: 'Hai già fatto check-in per questo evento.',
          code: 'ALREADY_CHECKED_IN',
        });
        return;
      }

      const hasAnyCheckInOnEvent = Boolean(await CheckInModel.exists({ eventId }));
      const isFirstCheckIn = !hasAnyCheckInOnEvent;
      const pointsAwarded = isFirstCheckIn
        ? BASE_CHECKIN_POINTS + FIRST_CHECKIN_BONUS_POINTS
        : BASE_CHECKIN_POINTS;

      let createdCheckIn;
      try {
        createdCheckIn = await CheckInModel.create({
          userId: req.userId,
          eventId,
          pointsAwarded,
          isFirstCheckIn,
        });
      } catch (err) {
        if (isMongoDuplicateKeyError(err)) {
          res.status(409).json({
            error: 'Hai già fatto check-in per questo evento.',
            code: 'ALREADY_CHECKED_IN',
          });
          return;
        }
        throw err;
      }

      const updatedUser = await UserModel.findByIdAndUpdate(
        req.userId,
        { $inc: { points: pointsAwarded } },
        { new: true }
      )
        .select('points')
        .lean();

      const totalPoints = updatedUser?.points ?? pointsAwarded;

      res.status(201).json({
        checkIn: {
          id: String(createdCheckIn._id),
          eventId: String(event._id),
          eventTitle: event.title,
          eventCategory: event.category,
          pointsAwarded,
          isFirstCheckIn,
          createdAt: createdCheckIn.createdAt.toISOString(),
        },
        pointsAwarded,
        isFirstCheckIn,
        totalPoints,
      });
    }
  )
);
