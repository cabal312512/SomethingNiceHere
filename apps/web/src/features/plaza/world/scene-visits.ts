import type { CoreScene } from './scenes';

export const introductoryVisits = 3;
export const visitCountKey = 'snh:plaza-visits:v1';
export const currentVisitKey = 'snh:plaza-current-visit:v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function positiveInteger(value: string | null) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

/** A document navigation starts a visit; reload reuses this tab's visit. */
export function registerPlazaVisit(
  local: Store,
  session: Store,
  reload: boolean,
) {
  const count = positiveInteger(local.getItem(visitCountKey));
  const previous = positiveInteger(session.getItem(currentVisitKey));
  if (reload && previous && previous <= count) return previous;
  const next = Math.min(count + 1, Number.MAX_SAFE_INTEGER);
  local.setItem(visitCountKey, String(next));
  session.setItem(currentVisitKey, String(next));
  return next;
}

let documentVisit: number | undefined;
export function initialPlazaScene(): CoreScene | undefined {
  if (documentVisit === undefined) {
    try {
      const navigation = performance.getEntriesByType('navigation')[0] as
        PerformanceNavigationTiming | undefined;
      documentVisit = registerPlazaVisit(
        localStorage,
        sessionStorage,
        navigation?.type === 'reload',
      );
    } catch {
      // Storage restrictions still allow the introductory scene and manual switching.
      documentVisit = 1;
    }
  }
  return documentVisit <= introductoryVisits ? 'meadow' : undefined;
}
