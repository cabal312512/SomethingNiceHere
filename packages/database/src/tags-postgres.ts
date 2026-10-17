import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { normalizeTerm } from '@snh/contracts';
import { DomainError } from '@snh/domain/errors';
import {
  draftTag,
  editedTag,
  publicTag,
  type TagRepository,
} from '@snh/domain/tags';
import { tags } from './schema';

export function postgresTags(db: PostgresJsDatabase): TagRepository {
  async function checked<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const cause = error as { code?: string; cause?: { code?: string } };
      if ((cause.code ?? cause.cause?.code) === '23505')
        throw new DomainError('TAG_EXISTS', 409);
      throw error;
    }
  }
  return {
    async published() {
      return (
        await db
          .select()
          .from(tags)
          .where(eq(tags.status, 'published'))
          .orderBy(asc(tags.createdAt), asc(tags.id))
      ).map(publicTag);
    },
    async list(query) {
      const filters: SQL[] = [];
      if (query.scope) filters.push(eq(tags.scope, query.scope));
      if (query.status !== 'all') filters.push(eq(tags.status, query.status));
      if (query.q) {
        const q = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%';
        filters.push(
          or(
            ilike(tags.label, q),
            ilike(tags.normalized, '%' + normalizeTerm(query.q) + '%'),
            ilike(sql`${tags.aliases}::text`, q),
            ilike(sql`${tags.translations}::text`, q),
          )!,
        );
      }
      const where = and(...filters);
      const [countRow] = await db
        .select({ total: sql<number>`count(*)::integer` })
        .from(tags)
        .where(where);
      const total = countRow?.total ?? 0;
      const order =
        query.sort === 'oldest'
          ? asc(tags.createdAt)
          : query.sort === 'label'
            ? asc(tags.label)
            : query.sort === 'status'
              ? asc(tags.status)
              : desc(tags.createdAt);
      const items = await db
        .select()
        .from(tags)
        .where(where)
        .orderBy(order, desc(tags.id))
        .limit(query.limit)
        .offset((query.page - 1) * query.limit);
      return { items, total, page: query.page, limit: query.limit };
    },
    async suggest(input) {
      const normalized = normalizeTerm(input.value);
      const sameScope = await db
        .select()
        .from(tags)
        .where(eq(tags.scope, input.scope));
      const existing = sameScope.find(
        (row) =>
          row.normalized === normalized ||
          row.value === `custom:${input.value}` ||
          [...row.aliases, ...Object.values(row.translations)].some(
            (v) => normalizeTerm(v) === normalized,
          ),
      );
      if (existing) return existing;
      const row = draftTag(
        input.scope,
        input.value,
        input.locale,
        'user',
        input.target,
      );
      const [inserted] = await db
        .insert(tags)
        .values(row)
        .onConflictDoNothing()
        .returning();
      if (inserted) return inserted;
      const [raced] = await db
        .select()
        .from(tags)
        .where(
          and(
            eq(tags.scope, input.scope),
            or(eq(tags.normalized, row.normalized), eq(tags.value, row.value)),
          ),
        );
      if (!raced) throw new DomainError('TAG_EXISTS', 409);
      return raced;
    },
    async create(input) {
      const draft = draftTag(
        input.scope,
        input.label,
        input.locale,
        'admin',
        input.target,
      );
      const row = editedTag(draft, { ...input, version: 0 });
      row.version = 0;
      row.provenance = { ...draft.provenance };
      return checked(async () => {
        const [saved] = await db.insert(tags).values(row).returning();
        return saved!;
      });
    },
    async update(id, input) {
      return checked(() =>
        db.transaction(async (tx) => {
          const [row] = await tx
            .select()
            .from(tags)
            .where(eq(tags.id, id))
            .for('update');
          if (!row) throw new DomainError('NOT_FOUND', 404);
          const next = editedTag(row, input);
          const [saved] = await tx
            .update(tags)
            .set(next)
            .where(eq(tags.id, id))
            .returning();
          return saved!;
        }),
      );
    },
  };
}
