import { useSyncExternalStore } from 'react';

/** Persistent browser preference with a session fallback and cross-tab updates. */
export function booleanPreference(key: string, defaultValue = false) {
  const eventName = `${key}:change`;
  let current = defaultValue;
  let sessionOnly = false;
  const get = () => {
    if (!sessionOnly) {
      try {
        const stored = localStorage.getItem(key);
        current =
          stored === 'true' ? true : stored === 'false' ? false : defaultValue;
      } catch {
        /* Server or private storage. */
      }
    }
    return current;
  };
  const subscribe = (listener: () => void) => {
    const storage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener();
    };
    window.addEventListener(eventName, listener);
    window.addEventListener('storage', storage);
    return () => {
      window.removeEventListener(eventName, listener);
      window.removeEventListener('storage', storage);
    };
  };
  return {
    get,
    set(value: boolean) {
      current = value;
      try {
        localStorage.setItem(key, String(value));
      } catch {
        sessionOnly = true;
      }
      window.dispatchEvent(new Event(eventName));
    },
    use: () => useSyncExternalStore(subscribe, get, () => defaultValue),
  };
}
