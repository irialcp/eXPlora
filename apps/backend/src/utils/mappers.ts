import type { EventCategory, EventDTO, EventSource, GeoPoint, UserDTO } from '@explora/shared';
import type { EventDocument } from '../models/Event';
import type { UserDocument } from '../models/User';

export interface LeanEventRecord {
  _id: unknown;
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  address?: string;
  openingHours?: string;
  website?: string;
  location: GeoPoint;
  startAt: Date | string;
  endAt: Date | string;
  source?: EventSource;
  externalId?: string;
  distanceMeters?: number;
}

export function toUserDTO(user: UserDocument): UserDTO {
  return {
    id: String(user._id),
    email: user.email,
    points: user.points ?? 0,
    preferences: {
      categories: [...user.preferences.categories],
      onboardingCompleted: user.preferences.onboardingCompleted,
    },
    createdAt: user.createdAt.toISOString(),
  };
}

export function toEventDTO(event: EventDocument | LeanEventRecord): EventDTO {
  const dto: EventDTO = {
    id: String(event._id),
    title: event.title,
    description: event.description,
    category: event.category,
    venueName: event.venueName,
    location: {
      type: event.location.type,
      coordinates: [event.location.coordinates[0], event.location.coordinates[1]],
    },
    startAt: new Date(event.startAt).toISOString(),
    endAt: new Date(event.endAt).toISOString(),
  };

  if (event.address) {
    dto.address = event.address;
  }
  if (event.openingHours) {
    dto.openingHours = event.openingHours;
  }
  if (event.website) {
    dto.website = event.website;
  }
  if (event.source) {
    dto.source = event.source;
  }
  if (event.externalId) {
    dto.externalId = event.externalId;
  }
  if ('distanceMeters' in event && typeof event.distanceMeters === 'number') {
    dto.distanceMeters = Math.round(event.distanceMeters);
  }

  return dto;
}
