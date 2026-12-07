import type { EventCategory, EventDTO, GeoPoint, UserDTO } from '@explora/shared';
import type { EventDocument } from '../models/Event';
import type { UserDocument } from '../models/User';

export interface LeanEventRecord {
  _id: unknown;
  title: string;
  description: string;
  category: EventCategory;
  venueName: string;
  location: GeoPoint;
  startAt: Date | string;
  endAt: Date | string;
  distanceMeters?: number;
}

export function toUserDTO(user: UserDocument): UserDTO {
  return {
    id: String(user._id),
    email: user.email,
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

  if ('distanceMeters' in event && typeof event.distanceMeters === 'number') {
    dto.distanceMeters = Math.round(event.distanceMeters);
  }

  return dto;
}
