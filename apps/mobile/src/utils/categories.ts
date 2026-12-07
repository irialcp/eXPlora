import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { EventCategory } from '@explora/shared';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface CategoryMeta {
  label: string;
  emoji: string;
  icon: IoniconName;
  color: string;
  badgeBg: string;
}

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concerti',
    emoji: '🎵',
    icon: 'musical-notes',
    color: '#A78BFA',
    badgeBg: 'rgba(167,139,250,0.16)',
  },
  nightlife: {
    label: 'Serate',
    emoji: '🍸',
    icon: 'sparkles',
    color: '#F472B6',
    badgeBg: 'rgba(244,114,182,0.16)',
  },
  museum: {
    label: 'Musei',
    emoji: '🏛️',
    icon: 'library',
    color: '#38BDF8',
    badgeBg: 'rgba(56,189,248,0.16)',
  },
  venue: {
    label: 'Locali',
    emoji: '📍',
    icon: 'wine',
    color: '#FBBF24',
    badgeBg: 'rgba(251,191,36,0.16)',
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

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDayLabel(target: Date, now: Date): string {
  if (isSameCalendarDay(target, now)) {
    return target.getHours() >= 18 ? 'Stasera' : 'Oggi';
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (isSameCalendarDay(target, tomorrow)) {
    return 'Domani';
  }

  const raw = target.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatEventTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const dayLabel = formatDayLabel(start, new Date());

  const startTime = start.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endTime = end.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${dayLabel} · ${startTime} - ${endTime}`;
}

export function formatEventStartShort(startIso: string): string {
  const start = new Date(startIso);
  const dayLabel = formatDayLabel(start, new Date());
  const startTime = start.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dayLabel} · ${startTime}`;
}
