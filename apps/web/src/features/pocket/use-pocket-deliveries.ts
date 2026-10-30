import { useEffect, useState } from 'react';
import { api } from '@snh/api-client';

type Mine = Awaited<ReturnType<typeof api.mine>>;
export function usePocketDeliveries(initial?: Mine) {
  const [items, setItems] = useState<Mine['items']>(initial?.items ?? []);
  const [next, setNext] = useState(initial?.nextDeliveryAt ?? null);
  function applyMine(data: Mine) {
    setItems(data.items);
    setNext(data.nextDeliveryAt ?? null);
  }
  useEffect(() => {
    if (next === null) return;
    let stopped = false,
      busy = false;
    let timer: ReturnType<typeof setTimeout>;
    function schedule(at: number) {
      clearTimeout(timer);
      timer = setTimeout(
        () => void refresh(),
        Math.min(2147483647, Math.max(1000, at - Date.now() + 100)),
      );
    }
    async function refresh() {
      if (stopped || busy) return;
      busy = true;
      try {
        const data = await api.mine();
        if (stopped) return;
        applyMine(data);
        if (data.nextDeliveryAt != null) schedule(data.nextDeliveryAt);
      } catch {
        if (!stopped) schedule(Date.now() + 30000);
      } finally {
        busy = false;
      }
    }
    function visible() {
      if (!document.hidden && Date.now() >= next!) void refresh();
    }
    schedule(next);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', visible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', visible);
    };
  }, [next]);
  return { items, setItems, applyMine };
}
