import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_DEBOUNCE_MS = 250;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function mergeSafeObject(
  fallbackObj: Record<string, unknown>,
  parsedObj: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...fallbackObj };
  for (const [key, val] of Object.entries(parsedObj)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    const expected = fallbackObj[key];
    if (expected === undefined) {
      result[key] = val;
    } else if (Array.isArray(expected)) {
      if (Array.isArray(val)) result[key] = val;
    } else if (typeof expected === 'boolean') {
      if (typeof val === 'boolean') result[key] = val;
    } else if (typeof expected === 'number') {
      if (typeof val === 'number' && Number.isFinite(val)) result[key] = val;
    } else if (typeof expected === 'string') {
      if (typeof val === 'string') result[key] = val;
    } else if (isPlainObject(expected)) {
      if (isPlainObject(val)) result[key] = mergeSafeObject(expected, val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

/**
 * Bezpečný JSON.parse s ochranou proti prototype pollution a validací struktury.
 * Pokud je `fallback` funkce, vyhodnotí se líně jen když data chybí nebo neprojdou kontrolou.
 */
export function safeParseStoredValue<T>(
  raw: string,
  fallback: T | (() => T),
  validate?: (value: unknown) => value is T,
  sanitize?: (value: T) => T,
): T {
  const parsed: unknown = JSON.parse(raw, (k, v) => (FORBIDDEN_KEYS.has(k) ? undefined : v));
  const finish = (val: T): T => (sanitize ? sanitize(val) : val);
  const resolveFallback = () =>
    finish(typeof fallback === 'function' ? (fallback as () => T)() : fallback);

  if (parsed === null || parsed === undefined) return resolveFallback();

  if (validate) {
    return validate(parsed) ? finish(parsed) : resolveFallback();
  }

  if (typeof fallback === 'function') {
    return finish(parsed as T);
  }

  if (Array.isArray(fallback)) {
    return finish((Array.isArray(parsed) ? parsed : fallback) as T);
  }
  if (typeof fallback === 'boolean') {
    return finish((typeof parsed === 'boolean' ? parsed : fallback) as T);
  }
  if (typeof fallback === 'number') {
    return finish((typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback) as T);
  }
  if (typeof fallback === 'string') {
    return finish((typeof parsed === 'string' ? parsed : fallback) as T);
  }
  if (isPlainObject(fallback)) {
    if (!isPlainObject(parsed)) return finish(fallback);
    return finish(mergeSafeObject(fallback, parsed) as T);
  }
  return finish(parsed as T);
}

/**
 * useState synchronizovaný s localStorage (s verzí klíče a 250ms debounce zápisu,
 * aby rychlé klikání na mobilu neblokovalo hlavní vlákno serializací velkých objektů).
 */
export function useLocalStorage<T>(
  key: string,
  initial: T | (() => T),
  validate?: (value: unknown) => value is T,
  sanitize?: (value: T) => T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) return safeParseStoredValue(raw, initial, validate, sanitize);
    } catch {
      /* poškozená data – použij výchozí */
    }
    const base = typeof initial === 'function' ? (initial as () => T)() : initial;
    return sanitize ? sanitize(base) : base;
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
