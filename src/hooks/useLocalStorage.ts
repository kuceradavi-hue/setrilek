import { useCallback, useEffect, useState } from 'react';

/** useState synchronizovaný s localStorage (s verzí klíče pro bezpečné migrace). */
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

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota / private mode */
    }
  }, [key, value]);

  const reset = useCallback(() => {
    setValue(typeof initial === 'function' ? (initial as () => T)() : initial);
  }, [initial]);

  return [value, setValue, reset] as const;
}
