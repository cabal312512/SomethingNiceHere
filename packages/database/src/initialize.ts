import type postgres from 'postgres';
import { migrations } from './migrations.generated';
import { content } from './schema';
import { seedContent } from './seed';
// Serialized across processes and serverless instances; PostgreSQL releases the lock on rollback.
export async function initializeDatabase(
  client: postgres.Sql,
  seeds: (typeof content.$inferInsert)[],
) {
  await client.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(1936615534, 1)`;
    await tx`CREATE SCHEMA IF NOT EXISTS drizzle`;
    await tx`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint)`;
    const applied = await tx<
      { created_at: string; hash: string }[]
    >`SELECT created_at, hash FROM drizzle.__drizzle_migrations ORDER BY created_at`;
    const latest = Number(applied.at(-1)?.created_at ?? 0);
    for (const migration of migrations) {
      const known = applied.find(
        (row) => Number(row.created_at) === migration.timestamp,
      );
      if (known && known.hash !== migration.hash)
        throw new Error(
          'Applied migration changed; restore the original migration file.',
        );
      if (migration.timestamp <= latest) continue;
      for (const statement of migration.statements) await tx.unsafe(statement);
      await tx`INSERT INTO drizzle.__drizzle_migrations (hash,created_at) VALUES (${migration.hash},${migration.timestamp})`;
    }
    const batch = seeds.length
      ? await tx`INSERT INTO seed_batches (key,created_at) VALUES ('initial-v1',${Date.now()}) ON CONFLICT DO NOTHING RETURNING key`
      : [];
    if (batch.length) {
      const rows = seeds.map((row) => ({
        id: row.id,
        owner_id: row.ownerId ?? null,
        kind: row.kind,
        locale: row.locale,
        status: row.status ?? 'published',
        created_at: row.createdAt,
        available_at: row.availableAt,
        payload: JSON.stringify(row.payload),
        provenance: JSON.stringify(
          row.provenance ?? {
            origin: row.payload.seed ? 'seed' : 'user',
            adminEdited: false,
            editedAt: null,
          },
        ),
      }));
      await tx`INSERT INTO content ${tx(rows, 'id', 'owner_id', 'kind', 'locale', 'status', 'created_at', 'available_at', 'payload', 'provenance')} ON CONFLICT DO NOTHING`;
    }
  });
  return { seedCount: seedContent.length };
}
