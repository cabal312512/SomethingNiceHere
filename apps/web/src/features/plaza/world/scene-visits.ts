import type { CoreScene } from './scenes';

export const introductoryVisits = 3;
export const visitCountKey = 'snh:plaza-visits:v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function positiveInteger(value: string | null) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

/** Count each loaded document, including reloads. The module-level visit below
 * keeps SPA navigation and scene resets inside that same document. */
export function registerPlazaVisit(local: Store) {
  const count = positiveInteger(local.getItem(visitCountKey));
  const next = Math.min(count + 1, Number.MAX_SAFE_INTEGER);
  local.setItem(visitCountKey, String(next));
  return next;
}

let documentVisit: number | undefined;
let documentEntries = 0;
export function initialPlazaScene(): CoreScene | undefined {
  if (documentVisit === undefined) {
    try {
      documentVisit = registerPlazaVisit(localStorage);
    } catch {
      // Storage restrictions still allow the introductory scene and manual switching.
      documentVisit = 1;
    }
  }
  const firstEntry = documentEntries++ === 0;
  return documentVisit < introductoryVisits ||
    (documentVisit === introductoryVisits && firstEntry)
    ? 'meadow'
    : undefined;
}
