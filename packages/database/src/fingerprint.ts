import type { ContentRecord } from '@snh/contracts';
export const fingerprint = (row: ContentRecord) =>
  // Language is derived metadata and may be corrected after a backup is made.
  JSON.stringify([
    row.kind,
    row.title,
    row.body,
    row.bug,
    Boolean(row.letterToSelf),
  ]);
