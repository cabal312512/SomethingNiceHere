import { useSyncExternalStore } from 'react';

export const pageCompanionStorageKey = 'snh:page-companions:blocked';
const changeEvent = 'snh:page-companions-preference';
let blocked = false;
let sessionOnly = false;

export function arePageCompanionsBlocked() {
  if (sessionOnly) return blocked;
  try {
    blocked = localStorage.getItem(pageCompanionStorageKey) === 'true';
  } catch {
    // Keep the setting for this session when persistent storage is unavailable.
  }
  return blocked;
}
function subscribe(listener: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === pageCompanionStorageKey || event.key === null) listener();
  };
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener('storage', storage);
  };
}
export function setPageCompanionsBlocked(value: boolean) {
  blocked = value;
  try {
    localStorage.setItem(pageCompanionStorageKey, String(value));
  } catch {
    // The in-memory value still takes effect immediately.
    sessionOnly = true;
  }
  window.dispatchEvent(new Event(changeEvent));
}
export function usePageCompanionsBlocked() {
  return useSyncExternalStore(subscribe, arePageCompanionsBlocked, () => false);
}
