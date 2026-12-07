import { Router, type Response } from 'express';
import {
  EVENT_CATEGORIES,
  type ApiErrorResponse,
  type EventCategory,
  type UpdatePreferencesRequest,
  type UserDTO,
} from '@explora/shared';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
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
