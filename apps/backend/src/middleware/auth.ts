import type { NextFunction, Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { ApiErrorResponse } from '@explora/shared';
import { env, requireJwtSecret } from '../config/env';

export interface AuthenticatedRequest extends Request {
  userId: string;
}

interface AuthTokenPayload extends JwtPayload {
  sub: string;
  email: string;
}

export function signAuthToken(userId: string, email: string): string {
  return jwt.sign({ sub: userId, email }, requireJwtSecret(), {
    expiresIn: env.jwtExpiresIn,
  });
}

export function requireAuth(
  req: Request,
  res: Response<ApiErrorResponse>,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token di autenticazione mancante', code: 'UNAUTHORIZED' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token di autenticazione vuoto', code: 'UNAUTHORIZED' });
    return;
  }

  try {
    const decoded = jwt.verify(token, requireJwtSecret()) as AuthTokenPayload;
    if (!decoded.sub) {
      res.status(401).json({ error: 'Token non valido', code: 'UNAUTHORIZED' });
      return;
    }
    (req as AuthenticatedRequest).userId = decoded.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Token non valido o scaduto', code: 'UNAUTHORIZED' });
  }
}
