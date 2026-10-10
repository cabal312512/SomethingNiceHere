import { useEffect, useState } from 'react';
import type { SiteConfig } from '@snh/contracts/admin';
export const initialControls: SiteConfig = {
  readOnly: false,
  submissions: true,
  sameLanguagePercent: 80,
  modules: {
    borrow: { enabled: true, submissions: true },
    found: { enabled: true, submissions: true },
    patch: { enabled: true, submissions: true },
    letter: { enabled: true, submissions: true },
  },
};
export function useSiteControls() {
  const [settings, setSettings] = useState(initialControls);
  useEffect(() => {
    let controller: AbortController | undefined;
    let disposed = false;
    const refresh = async () => {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch('/api/site', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (response.ok && !disposed) setSettings(await response.json());
      } catch {
        /* Keep the last valid state; server checks still apply. */
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30000);
    window.addEventListener('focus', refresh);
    return () => {
      disposed = true;
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return settings;
}
