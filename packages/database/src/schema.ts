import {
  pgTable,
  uuid,
  text,
  bigint,
  jsonb,
  boolean,
  integer,
  index,
  uniqueIndex,
  primaryKey,
} from 'drizzle-orm/pg-core';
import type {
  ContentRecord,
  Status,
  Profile,
  Geo,
  Credential,
  TagRecord,
} from '@snh/contracts';
import type {
  AdminActor,
  SiteConfig,
  RecordProvenance,
} from '@snh/contracts/admin';
import type { ReceiptRecord } from '@snh/contracts/account';
type Payload = Omit<
  ContentRecord,
  | 'id'
  | 'ownerId'
  | 'status'
  | 'createdAt'
  | 'availableAt'
  | 'kind'
  | 'locale'
  | 'version'
>;
// One locked aggregate keeps story leases and recipient quotas in the same transaction.
export const relayWorkspace = pgTable('relay_workspace', {
  id: integer('id').primaryKey(),
  state: jsonb('state')
    .$type<import('@snh/contracts/relay').RelayState>()
    .notNull(),
});
// Shared vocabulary; deliberately has no identity or owner foreign key.
export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey(),
    scope: text('scope').$type<TagRecord['scope']>().notNull(),
    value: text('value').notNull(),
    label: text('label').notNull(),
    normalized: text('normalized').notNull(),
    locale: text('locale').$type<TagRecord['locale']>().notNull(),
    translations: jsonb('translations')
      .$type<TagRecord['translations']>()
      .notNull()
      .default({}),
    aliases: jsonb('aliases').$type<string[]>().notNull().default([]),
    target: text('target'),
    status: text('status')
      .$type<TagRecord['status']>()
      .notNull()
      .default('pending'),
    reviewFlags: jsonb('review_flags').$type<string[]>().notNull().default([]),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
    version: integer('version').notNull().default(0),
    provenance: jsonb('provenance').$type<TagRecord['provenance']>().notNull(),
  },
  (t) => [
    uniqueIndex('tag_scope_value_unique').on(t.scope, t.value),
    uniqueIndex('tag_scope_name_unique').on(t.scope, t.normalized),
    index('tag_status_scope_idx').on(t.status, t.scope),
  ],
);
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    mergedIntoId: uuid('merged_into_id'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    profile: jsonb('profile')
      .$type<Profile>()
      .notNull()
      .default({
        origin: { mode: 'auto', label: '' },
        termLinks: [],
        terms: { mood: [], category: [], condition: [] },
      }),
    geo: jsonb('geo').$type<Geo>().notNull().default({}),
    provenance: jsonb('provenance')
      .$type<RecordProvenance>()
      .notNull()
      .default({ origin: 'user', adminEdited: false, editedAt: null }),
  },
  (t) => [
    uniqueIndex('session_token_unique').on(t.tokenHash),
    index('session_expiry_idx').on(t.expiresAt),
  ],
);
export const credentials = pgTable(
  'credentials',
  {
    tokenHash: text('token_hash').primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<Credential['kind']>().notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (t) => [index('credential_identity_idx').on(t.sessionId)],
);
export const content = pgTable(
  'content',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id').references(() => sessions.id, {
      onDelete: 'cascade',
    }),
    kind: text('kind').$type<ContentRecord['kind']>().notNull(),
    locale: text('locale').$type<ContentRecord['locale']>().notNull(),
    status: text('status').$type<Status>().notNull().default('pending'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    availableAt: bigint('available_at', { mode: 'number' }).notNull(),
    payload: jsonb('payload').$type<Payload>().notNull(),
    version: integer('version').notNull().default(0),
    provenance: jsonb('provenance')
      .$type<RecordProvenance>()
      .notNull()
      .default({ origin: 'user', adminEdited: false, editedAt: null }),
  },
  (t) => [
    index('discovery_idx').on(t.kind, t.locale, t.status, t.availableAt),
    index('owner_idx').on(t.ownerId),
    index('admin_content_status_time_idx').on(t.status, t.createdAt),
  ],
);
export const borrows = pgTable(
  'borrows',
  {
    id: uuid('id').primaryKey(),
    contentId: uuid('content_id')
      .notNull()
      .references(() => content.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    completed: boolean('completed').notNull().default(false),
    receipt: text('receipt').notNull().default(''),
    reviewFlags: jsonb('review_flags').$type<string[]>().notNull().default([]),
    provenance: jsonb('provenance')
      .$type<RecordProvenance>()
      .notNull()
      .default({ origin: 'user', adminEdited: false, editedAt: null }),
    version: integer('version').notNull().default(0),
    status: text('status').$type<Status>().notNull().default('pending'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (t) => [
    uniqueIndex('borrow_once').on(t.contentId, t.sessionId),
    index('receipt_status_time_idx').on(t.status, t.createdAt),
  ],
);
export const reports = pgTable(
  'reports',
  {
    contentId: uuid('content_id')
      .notNull()
      .references(() => content.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    reasonDetails: jsonb('reason_details')
      .$type<{ reason: string; createdAt: number }[]>()
      .notNull()
      .default([]),
    createdAt: bigint('created_at', { mode: 'number' }).notNull().default(0),
    resolution: text('resolution')
      .$type<'open' | 'resolved'>()
      .notNull()
      .default('open'),
    resolvedAt: bigint('resolved_at', { mode: 'number' }),
    provenance: jsonb('provenance')
      .$type<RecordProvenance>()
      .notNull()
      .default({ origin: 'user', adminEdited: false, editedAt: null }),
  },
  (t) => [
    primaryKey({ columns: [t.contentId, t.sessionId] }),
    index('report_resolution_time_idx').on(t.resolution, t.createdAt),
  ],
);
export const receipts = pgTable(
  'receipts',
  {
    id: uuid('id').primaryKey(),
    borrowId: uuid('borrow_id')
      .notNull()
      .references(() => borrows.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    status: text('status').$type<Status>().notNull().default('pending'),
    reviewFlags: jsonb('review_flags').$type<string[]>().notNull().default([]),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    version: integer('version').notNull().default(0),
    originSnapshot:
      jsonb('origin_snapshot').$type<ReceiptRecord['originSnapshot']>(),
    provenance: jsonb('provenance')
      .$type<RecordProvenance>()
      .notNull()
      .default({ origin: 'user', adminEdited: false, editedAt: null }),
  },
  (t) => [
    index('receipt_borrow_idx').on(t.borrowId),
    index('receipt_review_idx').on(t.status, t.createdAt),
  ],
);
export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    username: text('username').notNull(),
    email: text('email'),
    passwordHash: text('password_hash').notNull(),
    recoveryHash: text('recovery_hash').notNull(),
    version: integer('version').notNull().default(0),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
    passwordChangedAt: bigint('password_changed_at', {
      mode: 'number',
    }).notNull(),
    recoveryUpdatedAt: bigint('recovery_updated_at', {
      mode: 'number',
    }).notNull(),
  },
  (t) => [
    uniqueIndex('account_username_unique').on(t.username),
    uniqueIndex('account_user_unique').on(t.userId),
  ],
);
// Private daily records belong to accounts, never to anonymous identities.
export const journalEntries = pgTable(
  'journal_entries',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    data: jsonb('data')
      .$type<import('@snh/contracts/journal').JournalData>()
      .notNull(),
    version: integer('version').notNull().default(0),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  (t) => [
    uniqueIndex('journal_account_day_unique').on(t.accountId, t.day),
    index('journal_day_idx').on(t.day),
  ],
);
export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').notNull(),
    tokenHash: text('token_hash').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    credentialVersion: integer('credential_version').notNull(),
    device: text('device').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    lastSeenAt: bigint('last_seen_at', { mode: 'number' }).notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  },
  (t) => [
    uniqueIndex('auth_session_id_unique').on(t.id),
    index('auth_account_idx').on(t.accountId),
    index('auth_expiry_idx').on(t.expiresAt),
  ],
);
export const dailyHabitats = pgTable(
  'daily_habitats',
  {
    id: uuid('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    state: jsonb('state')
      .$type<import('@snh/contracts/companions').HabitatState>()
      .notNull(),
    version: integer('version').notNull().default(0),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  (t) => [
    uniqueIndex('habitat_account_day_unique').on(t.accountId, t.day),
    index('habitat_day_idx').on(t.day),
  ],
);
export const sharedCanvas = pgTable('shared_canvas', {
  id: integer('id').primaryKey(),
  epoch: uuid('epoch').notNull(),
  revision: integer('revision').notNull(),
  settings: jsonb('settings').$type<import('@snh/contracts/canvas').CanvasBoard['settings']>().notNull(),
});
export const canvasObjects = pgTable('canvas_objects', {
  id: uuid('id').primaryKey(),
  ownerId: uuid('owner_id'),
  x: integer('x').notNull(), y: integer('y').notNull(),
  body: jsonb('body').$type<import('@snh/contracts/canvas').CanvasBody>().notNull(),
  version: integer('version').notNull(), revision: integer('revision').notNull(),
  deleted: boolean('deleted').notNull().default(false),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(), updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
}, t => [index('canvas_revision_idx').on(t.revision), index('canvas_owner_idx').on(t.ownerId, t.deleted)]);
export const canvasSnapshots = pgTable('canvas_snapshots', {
  id: uuid('id').primaryKey(), name: text('name').notNull(), createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  objects: jsonb('objects').$type<import('@snh/contracts/canvas').CanvasObject[]>().notNull(),
  settings: jsonb('settings').$type<import('@snh/contracts/canvas').CanvasBoard['settings']>().notNull(),
});
export const adminSessions = pgTable(
  'admin_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    actor: jsonb('actor').$type<AdminActor>().notNull(),
    credentialVersion: text('credential_version').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  },
  (t) => [index('admin_session_expiry_idx').on(t.expiresAt)],
);
// No content/session foreign keys: audit history survives explicit user erasure.
export const adminAudit = pgTable(
  'admin_audit',
  {
    id: uuid('id').primaryKey(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    target: text('target').notNull(),
    targetId: text('target_id'),
    before: jsonb('before'),
    after: jsonb('after'),
    reason: text('reason').notNull().default(''),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (t) => [
    index('admin_audit_time_idx').on(t.createdAt),
    index('admin_audit_target_idx').on(t.target, t.targetId),
  ],
);
export const siteControls = pgTable('site_controls', {
  id: integer('id').primaryKey(),
  config: jsonb('config').$type<SiteConfig>().notNull(),
  version: integer('version').notNull().default(0),
  provenance: jsonb('provenance')
    .$type<RecordProvenance>()
    .notNull()
    .default({ origin: 'system', adminEdited: false, editedAt: null }),
});
// One marker for the initial batch, never a tombstone for individual posts.
export const seedBatches = pgTable('seed_batches', {
  key: text('key').primaryKey(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});
export const limits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  },
  (t) => [index('rate_expiry_idx').on(t.expiresAt)],
);
