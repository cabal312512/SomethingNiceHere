import type { ContentRecord } from '@snh/contracts';
import revisions from './starter-title-revisions.json';

export const STARTER_TITLE_BATCH = 'initial-optional-titles-20261030-v1';
export const starterTitleRevisions = revisions;

// Match the old value as well as the ID: never replace a visitor or edited title.
export function reviseStarterTitles(content: ContentRecord[]) {
  const byId = new Map(revisions.map((row) => [row.id, row]));
  for (const row of content) {
    const revision = byId.get(row.id);
    if (!row.seed || !revision || row.title !== revision.previous) continue;
    row.title = revision.title;
    row.version = (row.version ?? 0) + 1;
  }
}
