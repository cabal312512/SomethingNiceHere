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
} from '@snh/contracts';
import type {
  AdminActor,
  SiteConfig,
  RecordProvenance,
} from '@snh/contracts/admin';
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
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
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
