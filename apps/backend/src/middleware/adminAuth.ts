import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ApiErrorResponse } from '@explora/shared';
import { env } from '../config/env';

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Protegge gli endpoint `/admin/*` verificando l'header `x-admin-key`.
 */
export function requireAdminKey(
  req: Request,
  res: Response<ApiErrorResponse>,
  next: NextFunction
): void {
  if (!env.adminApiKey) {
    res.status(503).json({
      error: 'ADMIN_API_KEY non configurata sul server.',
      code: 'ADMIN_KEY_NOT_CONFIGURED',
    });
    return;
  }

  const rawHeader = req.headers['x-admin-key'];
  const providedKey = Array.isArray(rawHeader) ? rawHeader[0]?.trim() : rawHeader?.trim();

  if (!providedKey || !safeCompare(providedKey, env.adminApiKey)) {
    res.status(401).json({
      error: 'Admin API key mancante o non valida.',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  next();
}
