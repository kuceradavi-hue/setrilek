import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_DEBOUNCE_MS = 250;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Bezpečný JSON.parse s ochranou proti prototype pollution a validací struktury
 * vůči očekávanému výchozímu typu (pole, boolean, číslo, objekt).
 */
export function safeParseStoredValue<T>(raw: string, fallback: T): T {
  const parsed: unknown = JSON.parse(raw, (k, v) => (FORBIDDEN_KEYS.has(k) ? undefined : v));
  if (parsed === null || parsed === undefined) return fallback;

  if (Array.isArray(fallback)) {
    return (Array.isArray(parsed) ? parsed : fallback) as T;
  }
  if (typeof fallback === 'boolean') {
    return (typeof parsed === 'boolean' ? parsed : fallback) as T;
  }
  if (typeof fallback === 'number') {
    return (typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback) as T;
  }
  if (typeof fallback === 'string') {
    return (typeof parsed === 'string' ? parsed : fallback) as T;
  }
  if (typeof fallback === 'object' && fallback !== null) {
    if (typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    return { ...(fallback as Record<string, unknown>), ...(parsed as Record<string, unknown>) } as T;
  }
  return parsed as T;
}

/**
 * useState synchronizovaný s localStorage (s verzí klíče a 250ms debounce zápisu,
 * aby rychlé klikání na mobilu neblokovalo hlavní vlákno serializací velkých objektů).
 */
export function useLocalStorage<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) return safeParseStoredValue(raw, fallback);
    } catch {
      /* poškozená data – použij výchozí */
    }
    return fallback;
  });

  const latestRef = useRef(value);
  latestRef.current = value;
  const isFirstMountRef = useRef(true);
  const hasPendingWriteRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!hasPendingWriteRef.current) return;
    hasPendingWriteRef.current = false;
    try {
      localStorage.setItem(key, JSON.stringify(latestRef.current));
    } catch {
      /* quota / private mode */
    }
  }, [key]);

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      try {
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, JSON.stringify(value));
        }
      } catch {
        /* quota / private mode */
      }
      return;
    }

    hasPendingWriteRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(flush, STORAGE_DEBOUNCE_MS);
  }, [key, value, flush]);

  useEffect(() => {
    const handlePageHide = () => flush();
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      flush();
    };
  }, [flush]);

  const reset = useCallback(() => {
    setValue(typeof initial === 'function' ? (initial as () => T)() : initial);
  }, [initial]);

  return [value, setValue, reset] as const;
}
