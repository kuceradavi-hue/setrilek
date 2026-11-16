import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'setrilek:color-scheme';

function readStoredMode(): ThemeMode {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

function getSystemIsDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function syncMeta(mode: ThemeMode) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  meta.setAttribute('content', mode === 'system' ? 'light dark' : mode);
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemIsDark);

  useEffect(() => {
    syncMeta(mode);
  }, [mode]);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => {
      setSystemDark(e.matches);
    };
    mql.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setModeState(next);
        syncMeta(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mql.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      if (next === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // ignore storage errors
    }
    syncMeta(next);
  }, []);

  const resolvedTheme: 'light' | 'dark' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  /** Dvoustavové rychlé přepnutí (vrátí se na 'system' pokud cíl odpovídá OS). */
  const toggleComfort = useCallback(() => {
    const target: 'light' | 'dark' = resolvedTheme === 'dark' ? 'light' : 'dark';
    const currentSystem = getSystemIsDark() ? 'dark' : 'light';
    setMode(target === currentSystem ? 'system' : target);
  }, [resolvedTheme, setMode]);

  return {
    mode,
    setMode,
    resolvedTheme,
    systemTheme: (systemDark ? 'dark' : 'light') as 'light' | 'dark',
    toggleComfort,
  };
}
