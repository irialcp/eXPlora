import { createApp } from './app';
import { connectDatabase } from './config/db';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  await connectDatabase(env.mongodbUri);

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[server] eXPlora backend in ascolto su http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[server] Avvio fallito:', err);
  process.exit(1);
});
