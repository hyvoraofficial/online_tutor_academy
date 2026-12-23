'use client';

import * as React from 'react';

export type UiTheme = 'scholarb' | 'ice' | 'water';

const STORAGE_KEY = 'scholarb-ui-theme-v2';
const LEGACY_STORAGE_KEY = 'scholarb-ui-theme';

interface UiThemeContextValue {
  uiTheme: UiTheme;
  setUiTheme: (theme: UiTheme) => void;
}

const UiThemeContext = React.createContext<UiThemeContextValue>({
  uiTheme: 'scholarb',
  setUiTheme: () => {},
});

export function UiThemeProvider({ children }: { children: React.ReactNode }) {
  const [uiTheme, setUiThemeState] = React.useState<UiTheme>('scholarb');

  React.useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      const saved = localStorage.getItem(STORAGE_KEY) as UiTheme | null;
      const valid: UiTheme =
        saved === 'ice' || saved === 'water' || saved === 'scholarb'
          ? saved
          : 'scholarb';
      setUiThemeState(valid);
      document.documentElement.setAttribute('data-ui-theme', valid);
    } catch {
      document.documentElement.setAttribute('data-ui-theme', 'scholarb');
    }
  }, []);

  const setUiTheme = React.useCallback((theme: UiTheme) => {
    setUiThemeState(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-ui-theme', theme);
    }
  }, []);

  return (
    <UiThemeContext.Provider value={{ uiTheme, setUiTheme }}>
      {children}
    </UiThemeContext.Provider>
  );
}

export function useUiTheme() {
  return React.useContext(UiThemeContext);
}
