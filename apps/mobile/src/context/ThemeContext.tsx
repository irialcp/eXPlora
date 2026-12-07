import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  getThemeForMode,
  resolveAdaptiveMode,
  type AdaptiveMode,
  type AppTheme,
} from '../utils/theme';

interface ThemeContextValue {
  theme: AppTheme;
  mode: AdaptiveMode;
  toggleMode: () => void;
  setMode: (mode: AdaptiveMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AdaptiveMode>(() => resolveAdaptiveMode(new Date()));

  const toggleMode = useCallback(() => {
    setMode((prev) => (prev === 'day' ? 'night' : 'day'));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: getThemeForMode(mode),
      mode,
      toggleMode,
      setMode,
    }),
    [mode, toggleMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve essere usato dentro ThemeProvider');
  }
  return ctx;
}
