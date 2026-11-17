import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_DEBOUNCE_MS = 250;

/**
 * useState synchronizovaný s localStorage (s verzí klíče a 250ms debounce zápisu,
 * aby rychlé klikání na mobilu neblokovalo hlavní vlákno serializací velkých objektů).
 */
export function useLocalStorage<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) return JSON.parse(raw) as T;
    } catch {
      /* poškozená data – použij výchozí */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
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
