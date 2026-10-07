import { useEffect, useState } from 'react';
import { api } from '@snh/api-client';
import { sharedTagLinks, type PublicTag } from '@snh/contracts';
import { setChoiceTags } from './choices';

let catalog: PublicTag[] | undefined;
let loadedAt = 0;
let pending: Promise<void> | undefined;
const listeners = new Set<() => void>();
export function refreshTags(force = false) {
  if (pending) return pending;
  if (!force && Date.now() - loadedAt < 30000) return Promise.resolve();
  pending = api
    .tags()
    .then(({ tags }) => {
      catalog = tags;
      loadedAt = Date.now();
      setChoiceTags(tags);
      listeners.forEach((notify) => notify());
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
export function useTags() {
  const [, render] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const notify = () => {
      setError(false);
      render((n) => n + 1);
    };
    listeners.add(notify);
    void refreshTags().catch(() => setError(true));
    return () => {
      listeners.delete(notify);
    };
  }, []);
  const links = sharedTagLinks(catalog ?? []);
  return { tags: catalog, links, error };
}
