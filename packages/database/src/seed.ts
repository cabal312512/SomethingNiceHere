import type { ContentRecord } from '@snh/contracts';
import starterContent from './starter-content.json';
export const STARTER_CONTENT_BATCH = 'initial-20261030';
export const seedContent: ContentRecord[] = starterContent.map((row) => ({
  ...row,
  ownerId: null,
  status: 'published',
  seed: true,
  seedBatch: STARTER_CONTENT_BATCH,
  createdAt: Date.parse('2026-10-30T00:00:00Z'),
  availableAt: 0,
})) as ContentRecord[];
