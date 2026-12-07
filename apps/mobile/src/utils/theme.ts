import type { ViewStyle } from 'react-native';

export type AdaptiveMode = 'day' | 'night';

export interface AppTheme {
  mode: AdaptiveMode;
  colors: {
    canvas: string;
    surface: string;
    surfaceElevated: string;
    inputBg: string;
    overlaySurface: string;
    tabBarBg: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    border: string;
    borderFocus: string;
    accentLive: string;
    accentLiveText: string;
    accentSoon: string;
    accentStatic: string;
    accentCheckin: string;
    accentCheckinSoft: string;
    accentCheckinText: string;
    danger: string;
    dangerSoft: string;
    dangerText: string;
  };
  density: {
    cardDescriptionLines: number;
    carouselCardHeight: number;
    staticPinSize: number;
  };
  map: {
    appleMapType: 'mutedStandard';
    userInterfaceStyle: 'light' | 'dark';
  };
  typography: {
    display: { fontSize: number; fontWeight: '800'; lineHeight: number };
    title: { fontSize: number; fontWeight: '800'; lineHeight: number };
    heading: { fontSize: number; fontWeight: '700'; lineHeight: number };
    body: { fontSize: number; fontWeight: '400'; lineHeight: number };
    caption: { fontSize: number; fontWeight: '600'; lineHeight: number };
    micro: { fontSize: number; fontWeight: '700'; letterSpacing: number };
  };
  radii: {
    card: number;
    input: number;
    pill: number;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  shadows: {
    card: ViewStyle;
    floating: ViewStyle;
  };
}

const SHARED_TYPOGRAPHY: AppTheme['typography'] = {
  display: { fontSize: 32, fontWeight: '800', lineHeight: 38 },
  title: { fontSize: 26, fontWeight: '800', lineHeight: 32 },
  heading: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
};

const SHARED_RADII: AppTheme['radii'] = {
  card: 16,
  input: 12,
  pill: 999,
};

const SHARED_SPACING: AppTheme['spacing'] = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

/**
 * Solar Editorial (Giorno): palette calda editoriale ad alta leggibilità sotto luce solare.
 */
export const dayTheme: AppTheme = {
  mode: 'day',
  colors: {
    canvas: '#F7F5F0',
    surface: '#FFFFFF',
    surfaceElevated: '#EDEAE2',
    inputBg: '#F4F1EA',
    overlaySurface: 'rgba(255,255,255,0.95)',
    tabBarBg: '#FFFFFF',
    textPrimary: '#17181A',
    textSecondary: '#5F6368',
    textMuted: '#7B8088',
    border: '#DFDBD0',
    borderFocus: '#D9381E',
    accentLive: '#D9381E',
    accentLiveText: '#FFFFFF',
    accentSoon: '#C77700',
    accentStatic: '#2558B8',
    accentCheckin: '#15803D',
    accentCheckinSoft: 'rgba(21,128,61,0.12)',
    accentCheckinText: '#15803D',
    danger: '#C81E1E',
    dangerSoft: 'rgba(200,30,30,0.10)',
    dangerText: '#B91C1C',
  },
  density: {
    cardDescriptionLines: 2,
    carouselCardHeight: 152,
    staticPinSize: 26,
  },
  map: {
    appleMapType: 'mutedStandard',
    userInterfaceStyle: 'light',
  },
  typography: SHARED_TYPOGRAPHY,
  radii: SHARED_RADII,
  spacing: SHARED_SPACING,
  shadows: {
    card: {
      shadowColor: '#17181A',
      shadowOpacity: 0.07,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    },
    floating: {
      shadowColor: '#17181A',
      shadowOpacity: 0.12,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 5,
    },
  },
};

/**
 * Nocturnal Urban Radar (Notte): alto contrasto OLED, zero ombre, bordi nitidi e focus ambra.
 */
export const nightTheme: AppTheme = {
  mode: 'night',
  colors: {
    canvas: '#0B0D10',
    surface: '#16191F',
    surfaceElevated: '#222730',
    inputBg: '#101318',
    overlaySurface: 'rgba(22,25,31,0.95)',
    tabBarBg: '#12151B',
    textPrimary: '#F5F7FA',
    textSecondary: '#9AA3B0',
    textMuted: '#6C7585',
    border: '#2B313C',
    borderFocus: '#FFB800',
    accentLive: '#FFB800',
    accentLiveText: '#0B0D10',
    accentSoon: '#38BDF8',
    accentStatic: '#64748B',
    accentCheckin: '#34D399',
    accentCheckinSoft: 'rgba(52,211,153,0.15)',
    accentCheckinText: '#34D399',
    danger: '#F43F5E',
    dangerSoft: 'rgba(244,63,94,0.14)',
    dangerText: '#FDA4AF',
  },
  density: {
    cardDescriptionLines: 0,
    carouselCardHeight: 118,
    staticPinSize: 16,
  },
  map: {
    appleMapType: 'mutedStandard',
    userInterfaceStyle: 'dark',
  },
  typography: SHARED_TYPOGRAPHY,
  radii: SHARED_RADII,
  spacing: SHARED_SPACING,
  shadows: {
    card: {
      shadowColor: 'transparent',
      shadowOpacity: 0,
      shadowRadius: 0,
      shadowOffset: { width: 0, height: 0 },
      elevation: 0,
    },
    floating: {
      shadowColor: 'transparent',
      shadowOpacity: 0,
      shadowRadius: 0,
      shadowOffset: { width: 0, height: 0 },
      elevation: 0,
    },
  },
};

/**
 * Passa alla modalità notte solo dopo le 19:00 o prima delle 06:30,
 * evitando cambi troppo precoci durante i mesi invernali.
 */
export function resolveAdaptiveMode(now: Date = new Date()): AdaptiveMode {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  if (hours >= 19 || hours < 6 || (hours === 6 && minutes < 30)) {
    return 'night';
  }
  return 'day';
}

export function getThemeForMode(mode: AdaptiveMode): AppTheme {
  return mode === 'night' ? nightTheme : dayTheme;
}
