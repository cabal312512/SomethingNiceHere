import type { ContentRecord, BorrowRecord } from '@snh/contracts';
import type { AdminItem, AdminQuery, Page } from '@snh/contracts/admin';
import { reviewFlags } from '@snh/domain';

export function contentItem(
  row: ContentRecord,
  reports = 0,
  authorUsername?: string,
): AdminItem {
  return {
    id: row.id,
    target: 'content',
    kind: row.kind,
    locale: row.locale,
    title: row.title,
    body: row.body,
    bug: row.bug,
    status: row.status,
    version: row.version ?? 0,
    createdAt: row.createdAt,
    availableAt: row.availableAt,
    ownerRef: row.ownerId?.slice(0, 8) ?? '',
    authorUsername,
    seed: row.seed,
    provenance: {
      origin: row.seed ? 'seed' : row.ownerId ? 'user' : 'unknown',
      adminEdited: false,
      editedAt: null,
    },
    flags: row.reviewFlags ?? [],
    reports,
    metadata: {
      moods: row.moods,
      category: row.category,
      condition: row.condition,
      minutes: row.minutes,
      cost: row.cost,
      energy: row.energy,
      outdoors: row.outdoors,
      topics: row.topics,
    },
  };
}
export function receiptItem(
  row: BorrowRecord,
  parent: ContentRecord,
  authorUsername?: string,
): AdminItem {
  return {
    id: row.id,
    target: 'receipt',
    kind: parent.kind,
    locale: parent.locale,
    title: parent.title,
    body: row.receipt,
    bug: '',
    status: row.status,
    version: row.version ?? 0,
    createdAt: row.createdAt,
    availableAt: row.createdAt,
    ownerRef: row.sessionId.slice(0, 8),
    authorUsername,
    seed: false,
    provenance: { origin: 'user', adminEdited: false, editedAt: null },
    flags: reviewFlags(row.receipt),
    reports: 0,
    metadata: { contentId: row.contentId, completed: row.completed },
  };
}
export function paginate<T>(rows: T[], q: AdminQuery): Page<T> {
  return {
    items: rows.slice((q.page - 1) * q.limit, q.page * q.limit),
    total: rows.length,
    page: q.page,
    limit: q.limit,
  };
}
export function snapshot(row: { status: string; version?: number }) {
  return { status: row.status, version: row.version ?? 0 };
}
