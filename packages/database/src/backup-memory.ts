import type { BackupRepository, SiteSnapshot } from '@snh/domain/backup';
import type { Store } from './memory';
import { relayStateSchema } from '@snh/contracts/relay';
import { journalEntrySchema } from '@snh/contracts/journal';
import { habitatRecordSchema } from '@snh/contracts/companions';
import { validateCanvasBackup } from './canvas-backup';
import {
  actor,
  array,
  bool,
  check,
  config,
  contentFields,
  contentOptional,
  enumeration,
  foreign,
  geo,
  integer,
  invalid,
  isRecord,
  kind,
  locale,
  nullable,
  object,
  origin,
  profile,
  provenance,
  reasonDetails,
  safeJson,
  schemaFingerprints,
  scope,
  snapshotTables,
  status,
  text,
  translations,
  unique,
  type Shape,
} from './backup-validation';

// Local records retain their original optional fields instead of fabricating
// PostgreSQL defaults. This also preserves older local stores faithfully.
const rowShapes: Record<string, Shape> = {
  shared_canvas: object({ id: integer, epoch: text, revision: integer, settings: 'json' }),
  canvas_objects: object({ id: text, ownerId: nullable(text), x: integer, y: integer, body: 'json', version: integer, revision: integer, deleted: bool, createdAt: integer, updatedAt: integer }),
  canvas_snapshots: object({ id: text, name: text, createdAt: integer, objects: 'json', settings: 'json' }),
  daily_habitats: object({
    id: text,
    accountId: text,
    day: text,
    state: 'json',
    version: integer,
    updatedAt: integer,
  }),
  journal_entries: object({
    id: text,
    accountId: text,
    day: text,
    data: 'json',
    version: integer,
    createdAt: integer,
    updatedAt: integer,
  }),
  sessions: object(
    {
      id: text,
      tokenHash: text,
      mergedIntoId: nullable(text),
      createdAt: integer,
      expiresAt: integer,
      profile,
      geo,
      provenance,
    },
    ['mergedIntoId', 'profile', 'geo', 'provenance'],
  ),
  credentials: object({
    tokenHash: text,
    sessionId: text,
    kind: enumeration('browser', 'recovery'),
    createdAt: integer,
  }),
  content: object(
    {
      ...contentFields,
      id: text,
      ownerId: nullable(text),
      kind,
      locale,
      status,
      createdAt: integer,
      availableAt: integer,
      version: integer,
      provenance,
    },
    [...contentOptional, 'version', 'provenance'],
  ),
  borrows: object(
    {
      id: text,
      contentId: text,
      sessionId: text,
      completed: bool,
      receipt: text,
      reviewFlags: array(text),
      provenance,
      version: integer,
      status,
      createdAt: integer,
    },
    ['reviewFlags', 'provenance', 'version'],
  ),
  receipts: object(
    {
      id: text,
      borrowId: text,
      body: text,
      status,
      reviewFlags: array(text),
      createdAt: integer,
      version: integer,
      originSnapshot: nullable(origin),
      provenance,
    },
    ['originSnapshot'],
  ),
  reports: object(
    {
      contentId: text,
      sessionId: text,
      reason: enumeration('harmful', 'spam', 'private', 'other'),
      reasonDetails,
      createdAt: integer,
      resolution: enumeration('open', 'resolved'),
      resolvedAt: nullable(integer),
      provenance,
    },
    ['reasonDetails', 'createdAt', 'resolution', 'resolvedAt', 'provenance'],
  ),
  accounts: object({
    id: text,
    userId: text,
    username: text,
    email: nullable(text),
    passwordHash: text,
    recoveryHash: text,
    version: integer,
    createdAt: integer,
    updatedAt: integer,
    passwordChangedAt: integer,
    recoveryUpdatedAt: integer,
  }),
  auth_sessions: object({
    id: text,
    tokenHash: text,
    accountId: text,
    credentialVersion: integer,
    device: text,
    createdAt: integer,
    lastSeenAt: integer,
    expiresAt: integer,
  }),
  admin_sessions: object({
    tokenHash: text,
    actor,
    credentialVersion: text,
    createdAt: integer,
    expiresAt: integer,
  }),
  admin_audit: object({
    id: text,
    actor: text,
    action: text,
    target: text,
    targetId: nullable(text),
    before: 'json',
    after: 'json',
    reason: text,
    createdAt: integer,
  }),
  site_controls: object({ config, version: integer, provenance }, [
    'provenance',
  ]),
  seed_batches: object({ key: text }),
  rate_limits: object({ key: text, count: integer, expiresAt: integer }),
  tags: object({
    id: text,
    scope,
    value: text,
    label: text,
    normalized: text,
    locale,
    translations,
    aliases: array(text),
    target: nullable(text),
    status,
    reviewFlags: array(text),
    createdAt: integer,
    updatedAt: integer,
    version: integer,
    provenance,
  }),
  relay_workspace: object({ id: integer, state: 'json' }),
};
const uniqueKeys: Record<string, string[][]> = {
  shared_canvas: [['id']], canvas_objects: [['id']], canvas_snapshots: [['id']],
  daily_habitats: [['id'], ['accountId', 'day']],
  journal_entries: [['id'], ['accountId', 'day']],
  relay_workspace: [['id']],
  sessions: [['id'], ['tokenHash']],
  credentials: [['tokenHash']],
  content: [['id']],
  borrows: [['id'], ['contentId', 'sessionId']],
  receipts: [['id']],
  reports: [['contentId', 'sessionId']],
  accounts: [['id'], ['userId'], ['username']],
  auth_sessions: [['id'], ['tokenHash']],
  admin_sessions: [['tokenHash']],
  admin_audit: [['id']],
  seed_batches: [['key']],
  rate_limits: [['key']],
  tags: [['id'], ['scope', 'value'], ['scope', 'normalized']],
};
const relations: [string, string, string, string][] = [
  ['daily_habitats', 'accountId', 'accounts', 'id'],
  ['journal_entries', 'accountId', 'accounts', 'id'],
  ['credentials', 'sessionId', 'sessions', 'id'],
  ['content', 'ownerId', 'sessions', 'id'],
  ['borrows', 'contentId', 'content', 'id'],
  ['borrows', 'sessionId', 'sessions', 'id'],
  ['receipts', 'borrowId', 'borrows', 'id'],
  ['reports', 'contentId', 'content', 'id'],
  ['reports', 'sessionId', 'sessions', 'id'],
  ['accounts', 'userId', 'sessions', 'id'],
  ['auth_sessions', 'accountId', 'accounts', 'id'],
];
const names = Object.keys(rowShapes);
const fingerprints = schemaFingerprints({
  version: 1,
  storage: 'local',
  rowShapes,
  uniqueKeys,
  relations,
});
const storeKeys = [
  'canvasBoard', 'canvasObjects', 'canvasSnapshots',
  'habitats',
  'journal',
  'version',
  'relay',
  'sessions',
  'credentials',
  'content',
  'borrows',
  'receipts',
  'reports',
  'accounts',
  'authSessions',
  'adminSessions',
  'adminAudit',
  'siteControls',
  'seededBatches',
  'limits',
  'tags',
];

function validate(snapshot: SiteSnapshot) {
  const tables = snapshotTables(snapshot, 'local', fingerprints, names);
  for (const [name, rows] of tables) {
    for (const row of rows) check(row, rowShapes[name]!);
    for (const columns of uniqueKeys[name] ?? []) unique(rows, columns);
  }
  if (tables.get('site_controls')!.length > 1) invalid();
  validateCanvasBackup(tables.get('shared_canvas')!, tables.get('canvas_objects')!, tables.get('canvas_snapshots')!);
  for (const entry of tables.get('daily_habitats')!)
    if (!habitatRecordSchema.safeParse(entry).success) invalid();
  for (const entry of tables.get('journal_entries')!)
    if (!journalEntrySchema.safeParse(entry).success) invalid();
  const relay = tables.get('relay_workspace')!;
  if (
    relay.length > 1 ||
    relay.some(
      (r) => r.id !== 1 || !relayStateSchema.safeParse(r.state).success,
    )
  )
    invalid();
  for (const row of tables.get('rate_limits')!)
    if (['__proto__', 'constructor', 'prototype'].includes(row.key as string))
      invalid();
  for (const [table, column, parent, reference] of relations)
    foreign(tables.get(table)!, [column], tables.get(parent)!, [reference]);
  // mergedIntoId is deliberately not a database FK: explicit account erasure
  // can leave a historical merge marker whose identity no longer exists.
  return tables;
}

export function memoryBackup(
  get: () => Store,
  replace: (state: Store) => void,
  persist: () => Promise<void>,
): BackupRepository {
  return {
    async snapshot() {
      const state = get();
      if (
        !isRecord(state) ||
        state.version !== 1 ||
        Object.keys(state).some((key) => !storeKeys.includes(key))
      )
        invalid();
      if (!isRecord(state.limits)) invalid();
      for (const [key, bucket] of Object.entries(state.limits)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) invalid();
        check(bucket, object({ count: integer, expiresAt: integer }));
      }
      // Drop only explicitly undefined optional properties, as JSON itself does.
      // Unknown properties are checked before serialization below.
      const rows: Record<string, unknown> = {
        shared_canvas: state.canvasBoard ? [state.canvasBoard] : [],
        canvas_objects: state.canvasObjects ?? [], canvas_snapshots: state.canvasSnapshots ?? [],
        journal_entries: state.journal ?? [],
        daily_habitats: state.habitats ?? [],
        relay_workspace: state.relay ? [{ id: 1, state: state.relay }] : [],
        sessions: state.sessions,
        credentials: state.credentials ?? [],
        content: state.content,
        borrows: state.borrows,
        receipts: state.receipts ?? [],
        reports: state.reports,
        accounts: state.accounts ?? [],
        auth_sessions: state.authSessions ?? [],
        admin_sessions: state.adminSessions ?? [],
        admin_audit: state.adminAudit ?? [],
        site_controls: state.siteControls ? [state.siteControls] : [],
        seed_batches: (state.seededBatches ?? []).map((key) => ({ key })),
        rate_limits: Object.entries(state.limits).map(([key, bucket]) => ({
          key,
          ...bucket,
        })),
        tags: state.tags ?? [],
      };
      for (const name of names) {
        const records = rows[name];
        if (!Array.isArray(records)) invalid();
        const shape = rowShapes[name]!;
        if (typeof shape !== 'object' || !('object' in shape)) invalid();
        for (const record of records) {
          if (
            !isRecord(record) ||
            Object.keys(record).some((key) => !Object.hasOwn(shape.object, key))
          )
            invalid();
          check(record, shape, true);
        }
      }
      const snapshot = JSON.parse(
        JSON.stringify({
          storage: 'local',
          schema: fingerprints[0],
          tables: names.map((name) => ({ name, rows: rows[name] })),
        }),
      ) as SiteSnapshot;
      validate(snapshot);
      return snapshot;
    },
    async validate(snapshot) {
      validate(snapshot);
    },
    async restore(snapshot) {
      const tables = validate(snapshot);
      const next = {
        ...(tables.get('shared_canvas')!.length ? { canvasBoard: tables.get('shared_canvas')![0] } : {}),
        canvasObjects: tables.get('canvas_objects')!, canvasSnapshots: tables.get('canvas_snapshots')!,
        journal: tables.get('journal_entries')!,
        habitats: tables.get('daily_habitats')!,
        version: 1,
        ...(tables.get('relay_workspace')!.length
          ? { relay: tables.get('relay_workspace')![0]!.state }
          : {}),
        sessions: tables.get('sessions')!,
        credentials: tables.get('credentials')!,
        content: tables.get('content')!,
        borrows: tables.get('borrows')!,
        receipts: tables.get('receipts')!,
        reports: tables.get('reports')!,
        accounts: tables.get('accounts')!,
        tags: tables.get('tags')!,
        adminAudit: tables.get('admin_audit')!,
        ...(tables.get('site_controls')!.length
          ? { siteControls: tables.get('site_controls')![0] }
          : {}),
        seededBatches: tables.get('seed_batches')!.map((row) => row.key),
        limits: Object.fromEntries(
          tables
            .get('rate_limits')!
            .map(({ key, count, expiresAt }) => [key, { count, expiresAt }]),
        ),
        // Backup credentials and password hashes survive; login sessions do not.
        authSessions: [],
        adminSessions: [],
      };
      safeJson(next);
      const restored = structuredClone(next) as unknown as Store;
      const previous = get();
      replace(restored);
      try {
        await persist();
      } catch (error) {
        replace(previous);
        throw error;
      }
    },
  };
}
