import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import type { ApiErrorResponse, EventDTO, NearbyEventsResponse } from '@explora/shared';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { EventModel } from '../models/Event';
import { UserModel } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { toEventDTO, type LeanEventRecord } from '../utils/mappers';

const DEFAULT_RADIUS_METERS = 5000;
const MIN_RADIUS_METERS = 100;
const MAX_RADIUS_METERS = 50000;

export const eventsRouter = Router();

eventsRouter.use(requireAuth);

function parseNumberParam(raw: unknown): number | null {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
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
        endAt: { $gte: new Date() },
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
