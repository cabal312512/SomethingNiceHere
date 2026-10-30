import type postgres from 'postgres';
import { migrations } from './migrations.generated';
import { content } from './schema';
import { seedContent, STARTER_CONTENT_BATCH } from './seed';
import { seedTags, legacyTags } from './tag-seeds';
import { starterTitleRevisions, STARTER_TITLE_BATCH } from './starter-titles';
import type { Profile, ContentRecord } from '@snh/contracts';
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
      ? await tx`INSERT INTO seed_batches (key,created_at) VALUES (${STARTER_CONTENT_BATCH},${Date.now()}) ON CONFLICT DO NOTHING RETURNING key`
      : [];
    if (batch.length)
      await tx`DELETE FROM content WHERE payload->>'seed' = 'true'`;
    const tagBatch =
      await tx`INSERT INTO seed_batches (key,created_at) VALUES ('shared-tags-v1',${Date.now()}) ON CONFLICT DO NOTHING RETURNING key`;
    if (tagBatch.length || batch.length) {
      if (batch.length)
        await tx`DELETE FROM tags WHERE provenance->>'origin' = 'seed'`;
      const sessions = await tx<
        { profile: Profile }[]
      >`SELECT profile FROM sessions`;
      const posts = await tx<
        { payload: ContentRecord; locale: ContentRecord['locale'] }[]
      >`SELECT payload,locale FROM content`;
      const rows = [
        ...seedTags(),
        ...legacyTags(
          sessions,
          posts.map((row) => ({ ...row.payload, locale: row.locale })),
        ),
      ].map((row) => ({
        id: row.id,
        scope: row.scope,
        value: row.value,
        label: row.label,
        normalized: row.normalized,
        locale: row.locale,
        translations: JSON.stringify(row.translations),
        aliases: JSON.stringify(row.aliases),
        target: row.target,
        status: row.status,
        review_flags: JSON.stringify(row.reviewFlags),
        created_at: row.createdAt,
        updated_at: row.updatedAt,
        version: row.version,
        provenance: JSON.stringify(row.provenance),
      }));
      await tx`INSERT INTO tags ${tx(rows, 'id', 'scope', 'value', 'label', 'normalized', 'locale', 'translations', 'aliases', 'target', 'status', 'review_flags', 'created_at', 'updated_at', 'version', 'provenance')} ON CONFLICT (scope, normalized) DO UPDATE SET translations = tags.translations || excluded.translations, target = excluded.target, status = 'published'`;
      await tx`UPDATE sessions SET profile = profile || '{"terms":{"mood":[],"category":[],"condition":[]},"termLinks":[]}'::jsonb`;
    }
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
    if (seeds.length) {
      const titles =
        await tx`INSERT INTO seed_batches (key,created_at) VALUES (${STARTER_TITLE_BATCH},${Date.now()}) ON CONFLICT DO NOTHING RETURNING key`;
      if (titles.length)
        await tx`UPDATE content AS c SET payload = jsonb_set(c.payload, '{title}', to_jsonb(r.title)), version = c.version + 1
          FROM jsonb_to_recordset(${JSON.stringify(starterTitleRevisions)}::text::jsonb) AS r(id text, previous text, title text)
          WHERE c.id = r.id::uuid AND c.payload->>'seed' = 'true' AND c.payload->>'title' = r.previous
          AND coalesce(c.provenance->>'adminEdited', 'false') <> 'true'`;
    }
  });
  return { seedCount: seedContent.length };
}
