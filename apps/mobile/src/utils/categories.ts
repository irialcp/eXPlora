import type { EventCategory } from '@explora/shared';

export interface CategoryMeta {
  label: string;
  color: string;
  badgeBg: string;
}

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concerti',
    color: '#7C3AED',
    badgeBg: '#EDE9FE',
  },
  nightlife: {
    label: 'Serate',
    color: '#DB2777',
    badgeBg: '#FCE7F3',
  },
  museum: {
    label: 'Musei',
    color: '#0284C7',
    badgeBg: '#E0F2FE',
  },
  venue: {
    label: 'Locali',
    color: '#D97706',
    badgeBg: '#FEF3C7',
  },
};

export function formatDistance(meters?: number): string {
  if (meters === undefined) {
    return '';
  }
  if (meters < 1000) {
    return `${meters} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatEventTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const datePart = start.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const startTime = start.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTime = end.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${startTime} - ${endTime}`;
}
