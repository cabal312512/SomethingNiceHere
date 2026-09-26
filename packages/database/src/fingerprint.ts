import type { ContentRecord } from '@snh/contracts';
export const fingerprint = (row: ContentRecord) =>
  JSON.stringify([row.kind, row.locale, row.title, row.body, row.bug]);
