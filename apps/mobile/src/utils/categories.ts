import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { EventCategory } from '@explora/shared';
import type { AdaptiveMode } from './theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface CategoryMeta {
  label: string;
  emoji: string;
  icon: IoniconName;
  color: string;
  badgeBg: string;
}

const DAY_CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concerti',
    emoji: '🎵',
    icon: 'musical-notes',
    color: '#D9381E',
    badgeBg: 'rgba(217,56,30,0.12)',
  },
  nightlife: {
    label: 'Serate',
    emoji: '🍸',
    icon: 'sparkles',
    color: '#B83280',
    badgeBg: 'rgba(184,50,128,0.12)',
  },
  museum: {
    label: 'Musei',
    emoji: '🏛️',
    icon: 'library',
    color: '#2558B8',
    badgeBg: 'rgba(37,88,184,0.12)',
  },
  venue: {
    label: 'Locali',
    emoji: '📍',
    icon: 'wine',
    color: '#C77700',
    badgeBg: 'rgba(199,119,0,0.14)',
  },
};

const NIGHT_CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: 'Concerti',
    emoji: '🎵',
    icon: 'musical-notes',
    color: '#FFB800',
    badgeBg: 'rgba(255,184,0,0.16)',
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
    color: '#34D399',
    badgeBg: 'rgba(52,211,153,0.16)',
  },
};

export const CATEGORY_META = NIGHT_CATEGORY_META;

export function getCategoryMeta(category: EventCategory, mode: AdaptiveMode): CategoryMeta {
  return mode === 'day' ? DAY_CATEGORY_META[category] : NIGHT_CATEGORY_META[category];
}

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
