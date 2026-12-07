import mongoose from 'mongoose';
import type { EventCategory } from '@explora/shared';
import { connectDatabase } from '../config/db';
import { env } from '../config/env';
import { EventModel } from '../models/Event';

interface SeedEventInput {
  slug: string;
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  coordinates: [number, number]; // [lng, lat]
  startsInHours: number;
  durationHours: number;
}

const CATANIA_EVENTS: SeedEventInput[] = [
  // --- CONCERT (3) ---
  {
    slug: 'bellini-sinfonico',
    title: 'Concerto Sinfonico di Sera',
    description: 'Omaggio a Vincenzo Bellini con orchestra dal vivo nella sala principale.',
    category: 'concert',
    venueName: 'Teatro Massimo Bellini',
    coordinates: [15.0906, 37.5044],
    startsInHours: 2,
    durationHours: 3,
  },
  {
    slug: 'zo-indie-live',
    title: 'Indie Live Set alle Ciminiere',
    description: 'Band indipendenti siciliane sul palco estivo tra musica elettronica e rock.',
    category: 'concert',
    venueName: 'ZO Centro Culture Contemporanee',
    coordinates: [15.1003, 37.5089],
    startsInHours: 5,
    durationHours: 4,
  },
  {
    slug: 'villa-bellini-acoustic',
    title: 'Acoustic Sunset a Villa Bellini',
    description: 'Sessione acustica al tramonto nel giardino storico lungo Via Etnea.',
    category: 'concert',
    venueName: 'Giardino Bellini',
    coordinates: [15.0846, 37.5112],
    startsInHours: 24,
    durationHours: 3,
  },

  // --- NIGHTLIFE (3) ---
  {
    slug: 'santa-filomena-vinyl',
    title: 'Vinyl & Cocktail Night in Centro',
    description: 'Selezione house e disco su vinile tra i vicoli della movida catanese.',
    category: 'nightlife',
    venueName: 'Via Santa Filomena',
    coordinates: [15.0897, 37.5047],
    startsInHours: 3,
    durationHours: 5,
  },
  {
    slug: 'vecchia-dogana-electronic',
    title: 'Electronic Harbour Session',
    description: 'DJ set elettronico vista mare negli spazi del porto vecchio.',
    category: 'nightlife',
    venueName: 'Vecchia Dogana — Porto di Catania',
    coordinates: [15.0928, 37.4998],
    startsInHours: 6,
    durationHours: 6,
  },
  {
    slug: 'federico-svevia-funk',
    title: 'Late Night Funk & Aperitivo',
    description: 'Groove funk e soul sotto le mura medievali di Piazza Federico di Svevia.',
    category: 'nightlife',
    venueName: 'Piazza Federico di Svevia',
    coordinates: [15.0842, 37.4989],
    startsInHours: 28,
    durationHours: 4,
  },

  // --- MUSEUM (3) ---
  {
    slug: 'castello-ursino-serale',
    title: 'Visita Serale al Castello Ursino',
    description: 'Apertura straordinaria della fortezza federiciana con percorso guidato.',
    category: 'museum',
    venueName: 'Museo Civico Castello Ursino',
    coordinates: [15.0847, 37.4989],
    startsInHours: 1,
    durationHours: 4,
  },
  {
    slug: 'monastero-benedettini',
    title: 'Percorso Sotterraneo al Monastero',
    description: 'Esplorazione tra chiostri barocchi, cucina settecentesca e resti romani.',
    category: 'museum',
    venueName: 'Monastero dei Benedettini',
    coordinates: [15.0806, 37.5037],
    startsInHours: 18,
    durationHours: 3,
  },
  {
    slug: 'museo-diocesano-terme',
    title: 'Notte alle Terme Achilliane',
    description: 'Ingresso combinato al Museo Diocesano e al percorso archeologico sotterraneo.',
    category: 'museum',
    venueName: 'Museo Diocesano — Piazza Duomo',
    coordinates: [15.0867, 37.5021],
    startsInHours: 20,
    durationHours: 4,
  },

  // --- VENUE (3) ---
  {
    slug: 'terrazza-via-etnea',
    title: 'Rooftop Tasting Vista Etna',
    description: 'Degustazione di vini vulcanici DOC e prodotti locali su terrazza panoramica.',
    category: 'venue',
    venueName: 'Terrazza Via Etnea — Piazza Duomo',
    coordinates: [15.0863, 37.5034],
    startsInHours: 4,
    durationHours: 4,
  },
  {
    slug: 'pescheria-street-food',
    title: 'Street Food & Mercato Storico',
    description: 'Serata gastronomica tra i banchi storici della Pescheria e Piazza Duomo.',
    category: 'venue',
    venueName: 'Antica Pescheria di Catania',
    coordinates: [15.0864, 37.5015],
    startsInHours: 22,
    durationHours: 5,
  },
  {
    slug: 'ognina-craft-beer',
    title: 'Tramonto & Craft Beer a Ognina',
    description: 'Birre artigianali siciliane e musica chill sul lungomare roccioso di Ognina.',
    category: 'venue',
    venueName: 'Lungomare di Ognina — Piazza Nettuno',
    coordinates: [15.1112, 37.5228],
    startsInHours: 26,
    durationHours: 5,
  },
];

async function runSeed(): Promise<void> {
  if (!env.mongodbUri) {
    console.error('[seed] Errore: MONGODB_URI non impostata in apps/backend/.env');
    process.exit(1);
  }

  await connectDatabase(env.mongodbUri);

  const now = Date.now();
  const operations = CATANIA_EVENTS.map((item) => {
    const startAt = new Date(now + item.startsInHours * 3600 * 1000);
    const endAt = new Date(startAt.getTime() + item.durationHours * 3600 * 1000);
    const externalId = `seed:catania:${item.slug}`;

    return {
      updateOne: {
        filter: { source: 'seed' as const, externalId },
        update: {
          $set: {
            title: item.title,
            description: item.description,
            category: item.category,
            venueName: item.venueName,
            location: {
              type: 'Point' as const,
              coordinates: item.coordinates,
            },
            startAt,
            endAt,
            source: 'seed' as const,
            externalId,
          },
        },
        upsert: true,
      },
    };
  });

  const result = await EventModel.bulkWrite(operations, { ordered: false });

  console.log(
    `[seed] Seed Catania completato (upserted: ${result.upsertedCount}, updated: ${result.modifiedCount}).`
  );

  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error('[seed] Errore durante il seed:', err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
