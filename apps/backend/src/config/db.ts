import mongoose from 'mongoose';
import { CheckInModel } from '../models/CheckIn';
import { EventModel } from '../models/Event';
import { UserModel } from '../models/User';

export type DatabaseStatus = 'connected' | 'disconnected' | 'not_configured';

let configured = false;

/**
 * Connette Mongoose a MongoDB Atlas e allinea gli indici richiesti (incluso `2dsphere` su `events.location`).
 */
export async function connectDatabase(mongodbUri: string): Promise<void> {
  if (!mongodbUri) {
    configured = false;
    console.warn('[db] MONGODB_URI non configurata in .env: connessione al database saltata.');
    return;
  }

  configured = true;
  await mongoose.connect(mongodbUri);
  console.log('[db] Connesso a MongoDB Atlas.');

  await Promise.all([
    EventModel.createIndexes(),
    UserModel.createIndexes(),
    CheckInModel.createIndexes(),
  ]);
  console.log(
    '[db] Indici verificati/creati (incluso 2dsphere su events.location e unique su checkins).'
  );
}

export function getDatabaseStatus(): DatabaseStatus {
  if (!configured) {
    return 'not_configured';
  }
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
