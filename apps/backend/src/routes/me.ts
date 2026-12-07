import { Router, type Response } from 'express';
import {
  EVENT_CATEGORIES,
  type ApiErrorResponse,
  type CheckInDTO,
  type EventCategory,
  type MyCheckInsResponse,
  type UpdatePreferencesRequest,
  type UserDTO,
} from '@explora/shared';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { CheckInModel } from '../models/CheckIn';
import { UserModel } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { toUserDTO } from '../utils/mappers';

const VALID_CATEGORY_SET = new Set<string>(EVENT_CATEGORIES);

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.get(
  '/',
  asyncHandler<AuthenticatedRequest>(async (req, res: Response<UserDTO | ApiErrorResponse>) => {
    const user = await UserModel.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'Utente non trovato.', code: 'USER_NOT_FOUND' });
      return;
    }
    res.status(200).json(toUserDTO(user));
  })
);

meRouter.patch(
  '/preferences',
  asyncHandler<AuthenticatedRequest>(async (req, res: Response<UserDTO | ApiErrorResponse>) => {
    const body = (req.body ?? {}) as UpdatePreferencesRequest;

    if (body.categories !== undefined) {
      if (
        !Array.isArray(body.categories) ||
        !body.categories.every((cat) => typeof cat === 'string' && VALID_CATEGORY_SET.has(cat))
      ) {
        res.status(400).json({
          error: `categories deve essere un array di valori tra: ${EVENT_CATEGORIES.join(', ')}`,
          code: 'INVALID_CATEGORIES',
        });
        return;
      }
    }

    if (body.onboardingCompleted !== undefined && typeof body.onboardingCompleted !== 'boolean') {
      res.status(400).json({
        error: 'onboardingCompleted deve essere un booleano.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const user = await UserModel.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'Utente non trovato.', code: 'USER_NOT_FOUND' });
      return;
    }

    if (body.categories !== undefined) {
      user.preferences.categories = Array.from(new Set(body.categories)) as EventCategory[];
    }
    if (body.onboardingCompleted !== undefined) {
      user.preferences.onboardingCompleted = body.onboardingCompleted;
    }

    await user.save();
    res.status(200).json(toUserDTO(user));
  })
);

interface PopulatedCheckInEvent {
  _id: unknown;
  title?: string;
  category?: EventCategory;
}

meRouter.get(
  '/checkins',
  asyncHandler<AuthenticatedRequest>(
    async (req, res: Response<MyCheckInsResponse | ApiErrorResponse>) => {
      const user = await UserModel.findById(req.userId).select('points').lean();
      if (!user) {
        res.status(404).json({ error: 'Utente non trovato.', code: 'USER_NOT_FOUND' });
        return;
      }

      const records = await CheckInModel.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate<{ eventId: PopulatedCheckInEvent | null }>('eventId', 'title category')
        .lean();

      const checkIns: CheckInDTO[] = records.map((record) => {
        const populatedEvent = record.eventId;
        const hasPopulatedObject =
          populatedEvent !== null && typeof populatedEvent === 'object' && '_id' in populatedEvent;

        const dto: CheckInDTO = {
          id: String(record._id),
          eventId: hasPopulatedObject ? String(populatedEvent._id) : String(record.eventId),
          pointsAwarded: record.pointsAwarded,
          isFirstCheckIn: record.isFirstCheckIn,
          createdAt: new Date(record.createdAt).toISOString(),
        };

        if (hasPopulatedObject && populatedEvent.title) {
          dto.eventTitle = populatedEvent.title;
        }
        if (hasPopulatedObject && populatedEvent.category) {
          dto.eventCategory = populatedEvent.category;
        }

        return dto;
      });

      res.status(200).json({
        totalPoints: user.points ?? 0,
        checkIns,
      });
    }
  )
);
