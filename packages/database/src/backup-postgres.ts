import type { Sql } from 'postgres';
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core';
import type { BackupRepository, SiteSnapshot } from '@snh/domain/backup';
import * as schema from './schema';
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
  enumeration,
  foreign,
  geo,
  integer,
  invalid,
  kind,
  locale,
  object,
  payload,
  profile,
  provenance,
  reasonDetails,
  schemaFingerprints,
  scope,
  snapshotTables,
  status,
  text,
  translations,
  unique,
  uuid,
  type Shape,
} from './backup-validation';

// This list is also the insertion order. Uploaded table/column names are never
// used to build SQL. Drizzle's migration ledger is infrastructure, not app data,
// and remains untouched by both export and restore.
const appTables: PgTable[] = [
  schema.sharedCanvas, schema.canvasObjects, schema.canvasSnapshots,
  schema.sessions,
  schema.credentials,
  schema.accounts,
  schema.content,
  schema.borrows,
  schema.receipts,
  schema.reports,
  schema.authSessions,
  schema.adminSessions,
  schema.adminAudit,
  schema.siteControls,
  schema.seedBatches,
  schema.limits,
  schema.tags,
  schema.relayWorkspace,
  schema.journalEntries,
  schema.dailyHabitats,
];
const jsonShapes: Record<string, Record<string, Shape>> = {
  shared_canvas: { settings: 'json' }, canvas_objects: { body: 'json' }, canvas_snapshots: { objects: 'json', settings: 'json' },
  daily_habitats: { state: 'json' },
  journal_entries: { data: 'json' },
  relay_workspace: { state: 'json' },
  sessions: { profile, geo, provenance },
  content: { payload, provenance },
  borrows: { review_flags: array(text), provenance },
  receipts: {
    review_flags: array(text),
    origin_snapshot: object(
      { country: text, region: text, label: text, custom: bool },
      ['country', 'region', 'label', 'custom'],
    ),
    provenance,
  },
  reports: { reason_details: reasonDetails, provenance },
  admin_sessions: { actor },
  admin_audit: { before: 'json', after: 'json' },
  site_controls: { config, provenance },
  tags: {
    translations,
    aliases: array(text),
    review_flags: array(text),
    provenance,
  },
};
const textShapes: Record<string, Record<string, Shape>> = {
  credentials: { kind: enumeration('browser', 'recovery') },
  content: { kind, locale, status },
  borrows: { status },
  receipts: { status },
  reports: { resolution: enumeration('open', 'resolved') },
  tags: { scope, locale, status },
};
const tables = appTables.map((table) => {
  const metadata = getTableConfig(table);
  const primary = metadata.columns
    .filter((column) => column.primary)
    .map((column) => column.name);
  const keys = [
    ...(primary.length ? [primary] : []),
    ...metadata.primaryKeys.map((key) =>
      key.columns.map((column) => column.name),
    ),
    ...metadata.uniqueConstraints.map((key) =>
      key.columns.map((column) => column.name),
    ),
    ...metadata.indexes
      .filter((index) => index.config.unique)
      .map((index) =>
        index.config.columns.map((column) => {
          if (!('name' in column) || typeof column.name !== 'string')
            throw new Error('Unsupported backup index');
          return column.name;
        }),
      ),
  ];
  return {
    name: metadata.name,
    schema: metadata.schema ?? 'public',
    columns: metadata.columns.map((column) => ({
      name: column.name,
      type: column.getSQLType(),
      nullable: !column.notNull,
      primary: column.primary,
      hasDefault: column.hasDefault,
    })),
    keys,
    foreignKeys: metadata.foreignKeys.map((key) => {
      const reference = key.reference();
      return {
        columns: reference.columns.map((column) => column.name),
        table: getTableConfig(reference.foreignTable).name,
        references: reference.foreignColumns.map((column) => column.name),
        onDelete: key.onDelete,
        onUpdate: key.onUpdate,
      };
    }),
  };
});
const names = tables.map((table) => table.name);
const fingerprints = schemaFingerprints({
  version: 1,
  storage: 'postgres',
  tables,
  jsonShapes,
  textShapes,
});
const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;
const tableName = (table: (typeof tables)[number]) =>
  `${quote(table.schema)}.${quote(table.name)}`;

function checkBigint(value: unknown) {
  if (typeof value === 'number') {
    check(value, integer);
    return;
  }
  if (typeof value !== 'string' || !/^(?:0|-?[1-9][0-9]{0,18})$/u.test(value))
    invalid();
  const parsed = BigInt(value);
  if (parsed < -9223372036854775808n || parsed > 9223372036854775807n)
    invalid();
}

function validate(snapshot: SiteSnapshot) {
  const data = snapshotTables(snapshot, 'postgres', fingerprints, names);
  for (const table of tables) {
    const rows = data.get(table.name)!;
    for (const row of rows) {
      if (
        Object.keys(row).length !== table.columns.length ||
        table.columns.some((column) => !Object.hasOwn(row, column.name))
      )
        invalid();
      for (const column of table.columns) {
        const value = row[column.name];
        if (value === null) {
          if (!column.nullable) invalid();
          continue;
        }
        switch (column.type) {
          case 'uuid':
            check(value, uuid);
            break;
          case 'text':
            check(value, textShapes[table.name]?.[column.name] ?? text);
            break;
          case 'boolean':
            check(value, bool);
            break;
          case 'integer':
            check(value, integer);
            if (
              (value as number) < -2147483648 ||
              (value as number) > 2147483647
            )
              invalid();
            break;
          case 'bigint':
            checkBigint(value);
            break;
          case 'jsonb': {
            const shape = jsonShapes[table.name]?.[column.name];
            if (!shape) throw new Error('Unsupported backup JSON column');
            check(value, shape);
            break;
          }
          default:
            throw new Error('Unsupported backup column type');
        }
      }
    }
    for (const columns of table.keys) unique(rows, columns);
  }
  for (const table of tables)
    for (const key of table.foreignKeys)
      foreign(
        data.get(table.name)!,
        key.columns,
        data.get(key.table)!,
        key.references,
      );
  const relay = data.get('relay_workspace')!;
  validateCanvasBackup(data.get('shared_canvas')!, data.get('canvas_objects')!.map(o => ({ id: o.id, ownerId: o.owner_id, x: o.x, y: o.y, body: o.body, version: o.version, revision: o.revision, deleted: o.deleted, createdAt: Number(o.created_at), updatedAt: Number(o.updated_at) })), data.get('canvas_snapshots')!.map(s => ({ id: s.id, name: s.name, objects: s.objects, settings: s.settings, createdAt: Number(s.created_at) })));
  for (const row of data.get('daily_habitats')!) {
    if (
      !habitatRecordSchema.safeParse({
        id: row.id,
        accountId: row.account_id,
        day: row.day,
        state: row.state,
        version: row.version,
        updatedAt: Number(row.updated_at),
      }).success
    )
      invalid();
  }
  for (const row of data.get('journal_entries')!) {
    const entry = {
      id: row.id,
      accountId: row.account_id,
      day: row.day,
      data: row.data,
      version: row.version,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
    if (!journalEntrySchema.safeParse(entry).success) invalid();
  }
  if (
    relay.length > 1 ||
    relay.some(
      (r) => r.id !== 1 || !relayStateSchema.safeParse(r.state).success,
    )
  )
    invalid();
  return data;
}

export function postgresBackup(client: Sql): BackupRepository {
  return {
    async snapshot() {
      return client.begin(
        'isolation level repeatable read read only',
        async (tx) => {
          const exported = [];
          for (const table of tables) {
            // SELECT * also catches unexpected deployed columns during validation,
            // preventing a schema mismatch from silently omitting database data.
            const rows = await tx.unsafe<Record<string, unknown>[]>(
              `select * from ${tableName(table)}`,
            );
            exported.push({
              name: table.name,
              rows: rows.map((row) => ({ ...row })),
            });
          }
          const snapshot: SiteSnapshot = {
            storage: 'postgres',
            schema: fingerprints[0],
            tables: exported,
          };
          validate(snapshot);
          return snapshot;
        },
      );
    },
    async validate(snapshot) {
      validate(snapshot);
    },
    async restore(snapshot) {
      // Capture the validated input before waiting for locks or database I/O.
      const data = validate(structuredClone(snapshot));
      await client.begin(async (tx) => {
        await tx.unsafe(
          `lock table ${tables.map(tableName).join(', ')} in access exclusive mode`,
        );
        for (const table of [...tables].reverse())
          await tx.unsafe(`delete from ${tableName(table)}`);
        for (const table of tables) {
          const rows = data.get(table.name)!;
          const chunkSize = Math.min(
            200,
            Math.floor(60000 / table.columns.length),
          );
          for (let start = 0; start < rows.length; start += chunkSize) {
            const parameters: (string | number | boolean | null)[] = [];
            const values = rows.slice(start, start + chunkSize).map(
              (row) =>
                `(${table.columns
                  .map((column) => {
                    const value = row[column.name];
                    parameters.push(
                      column.type === 'jsonb' && value !== null
                        ? JSON.stringify(value)
                        : (value as string | number | boolean | null),
                    );
                    return `$${parameters.length}::${column.type}`;
                  })
                  .join(', ')})`,
            );
            await tx.unsafe(
              `insert into ${tableName(table)} (${table.columns.map((column) => quote(column.name)).join(', ')}) values ${values.join(', ')}`,
              parameters,
            );
          }
        }
        // Revoke imported login sessions in the same commit. Anonymous browser
        // and recovery credentials, account hashes and identities are retained.
        await tx.unsafe('delete from "public"."auth_sessions"');
        await tx.unsafe('delete from "public"."admin_sessions"');
      });
    },
  };
}
