import { Schema, model, type Document } from 'mongoose';
import {
  EVENT_CATEGORIES,
  EVENT_SOURCES,
  type EventCategory,
  type EventSource,
  type GeoPoint,
} from '@explora/shared';

export interface EventDocument extends Document {
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  address?: string;
  openingHours?: string;
  website?: string;
  location: GeoPoint;
  startAt: Date;
  endAt: Date;
  source: EventSource;
  externalId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const geoPointSchema = new Schema<GeoPoint>(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords: number[]) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90,
        message: 'location.coordinates deve essere [longitudine, latitudine] validi.',
      },
    },
  },
  { _id: false }
);

const eventSchema = new Schema<EventDocument>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: true,
    },
    venueName: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    openingHours: { type: String, trim: true },
    website: { type: String, trim: true },
    location: {
      type: geoPointSchema,
      required: true,
    },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    source: {
      type: String,
      enum: EVENT_SOURCES,
      default: 'manual',
    },
    externalId: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indice geospaziale obbligatorio per query $nearSphere / $geoNear
eventSchema.index({ location: '2dsphere' });
// Indice di supporto per filtri su categoria + finestra temporale
eventSchema.index({ category: 1, startAt: 1 });
// Indice unico parziale per deduplicazione sync da sorgenti esterne (OSM, Ticketmaster, ecc.)
eventSchema.index(
  { source: 1, externalId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalId: { $type: 'string' } },
  }
);

export const EventModel = model<EventDocument>('Event', eventSchema);
