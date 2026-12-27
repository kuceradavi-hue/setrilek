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

const LIGHT_THEME_COLOR = '#f9f7f2';
const DARK_THEME_COLOR = '#101411';
const LIGHT_DIMMED_THEME_COLOR = '#706f6d'; // #f9f7f2 ztmavená vrstvou rgba(0, 0, 0, 0.55)
const DARK_DIMMED_THEME_COLOR = '#070908'; // #101411 ztmavená vrstvou rgba(0, 0, 0, 0.55)

let dimmedModalCount = 0;

function applyThemeColorMeta(resolved: 'light' | 'dark') {
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (!themeColor) return;
  const dimmed = dimmedModalCount > 0;
  themeColor.setAttribute(
    'content',
    resolved === 'dark'
      ? dimmed
        ? DARK_DIMMED_THEME_COLOR
        : DARK_THEME_COLOR
      : dimmed
        ? LIGHT_DIMMED_THEME_COLOR
        : LIGHT_THEME_COLOR,
  );
}

/** Ztmaví horní systémovou lištu (kolem foťáku/výřezu na mobilu), když je otevřený ztmavený modal. */
export function setModalBackdropDimmed(active: boolean) {
  if (typeof document === 'undefined') return;
  dimmedModalCount = Math.max(0, dimmedModalCount + (active ? 1 : -1));
  const resolved: 'light' | 'dark' = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  applyThemeColorMeta(resolved);
}

function syncThemeDom(mode: ThemeMode, systemDark: boolean) {
  const resolved: 'light' | 'dark' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode === 'system' ? 'light dark' : mode);
  }

  document.documentElement.dataset.theme = resolved;
  applyThemeColorMeta(resolved);
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemIsDark);

  useEffect(() => {
    syncThemeDom(mode, systemDark);
  }, [mode, systemDark]);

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
        syncThemeDom(next, getSystemIsDark());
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
    syncThemeDom(next, getSystemIsDark());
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
    toggleComfort,
  };
}
