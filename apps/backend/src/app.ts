import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { ApiErrorResponse } from '@explora/shared';
import { getDatabaseStatus } from './config/db';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { eventsRouter } from './routes/events';
import { meRouter } from './routes/me';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'explora-backend',
      db: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/auth', authRouter);
  app.use('/me', meRouter);
  app.use('/users/me', meRouter);
  app.use('/events', eventsRouter);
  app.use('/admin', adminRouter);

  app.use((_req: Request, res: Response<ApiErrorResponse>) => {
    res.status(404).json({ error: 'Endpoint non trovato', code: 'NOT_FOUND' });
  });

  app.use((err: Error, _req: Request, res: Response<ApiErrorResponse>, _next: NextFunction) => {
    console.error('[http] Errore non gestito:', err);
    res.status(500).json({ error: 'Errore interno del server', code: 'INTERNAL_ERROR' });
  });

  return app;
}
