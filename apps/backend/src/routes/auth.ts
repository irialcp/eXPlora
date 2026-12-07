import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import type {
  ApiErrorResponse,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
} from '@explora/shared';
import { signAuthToken } from '../middleware/auth';
import { UserModel } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { toUserDTO } from '../utils/mappers';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const BCRYPT_ROUNDS = 10;

export const authRouter = Router();

function normalizeCredentials(body: Partial<RegisterRequest & LoginRequest>): {
  email: string;
  password: string;
} | null {
  if (typeof body.email !== 'string' || typeof body.password !== 'string') {
    return null;
  }
  const email = body.email.trim().toLowerCase();
  const password = body.password;
  if (!EMAIL_REGEX.test(email) || password.length < MIN_PASSWORD_LENGTH) {
    return null;
  }
  return { email, password };
}

authRouter.post(
  '/register',
  asyncHandler(async (req: Request, res: Response<AuthResponse | ApiErrorResponse>) => {
    const creds = normalizeCredentials(req.body ?? {});
    if (!creds) {
      res.status(400).json({
        error: `Email valida e password di almeno ${MIN_PASSWORD_LENGTH} caratteri richieste.`,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const existing = await UserModel.findOne({ email: creds.email }).select('_id').lean();
    if (existing) {
      res.status(409).json({ error: 'Email già registrata.', code: 'EMAIL_EXISTS' });
      return;
    }

    const passwordHash = await bcrypt.hash(creds.password, BCRYPT_ROUNDS);
    const user = await UserModel.create({
      email: creds.email,
      passwordHash,
      preferences: {
        categories: [],
        onboardingCompleted: false,
      },
    });

    const token = signAuthToken(String(user._id), user.email);
    res.status(201).json({
      token,
      user: toUserDTO(user),
    });
  })
);

authRouter.post(
  '/login',
  asyncHandler(async (req: Request, res: Response<AuthResponse | ApiErrorResponse>) => {
    const creds = normalizeCredentials(req.body ?? {});
    if (!creds) {
      res.status(400).json({
        error: 'Email e password valide sono richieste.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const user = await UserModel.findOne({ email: creds.email });
    if (!user) {
      res.status(401).json({ error: 'Credenziali non valide.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    const isPasswordValid = await bcrypt.compare(creds.password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Credenziali non valide.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    const token = signAuthToken(String(user._id), user.email);
    res.status(200).json({
      token,
      user: toUserDTO(user),
    });
  })
);
