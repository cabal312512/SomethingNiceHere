import { and, desc, eq, gte, lte, sql, count } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { JournalRepository } from '@snh/domain/journal';
import { DomainError } from '@snh/domain/errors';
import { accounts, journalEntries as entries } from './schema';
export function postgresJournal(db: PostgresJsDatabase): JournalRepository {
  return {
    async count(accountId) {
      const [r] = await db
        .select({ total: count() })
        .from(entries)
        .where(eq(entries.accountId, accountId));
      return r?.total ?? 0;
    },
    async random(accountId, excludeId) {
      let [r] = await db
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.accountId, accountId),
            excludeId ? sql`${entries.id}<>${excludeId}` : undefined,
          ),
        )
        .orderBy(sql`random()`)
        .limit(1);
      if (!r && excludeId)
        [r] = await db
          .select()
          .from(entries)
          .where(
            and(eq(entries.accountId, accountId), eq(entries.id, excludeId)),
          )
          .limit(1);
      return r ?? null;
    },
    list(accountId, from, to) {
      return db
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.accountId, accountId),
            gte(entries.day, from),
            lte(entries.day, to),
          ),
        )
        .orderBy(desc(entries.day));
    },
    async save(accountId, day, input) {
      return db.transaction(async (tx) => {
        const [account] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, accountId))
          .for('key share');
        if (!account) throw new DomainError('ACCOUNT_REQUIRED', 403);
        const now = Date.now();
        if (input.version === null) {
          const [row] = await tx
            .insert(entries)
            .values({
              id: crypto.randomUUID(),
              accountId,
              day,
              data: input.data,
              version: 0,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoNothing()
            .returning();
          if (!row) throw new DomainError('VERSION_CONFLICT', 409);
          return row;
        }
        const [row] = await tx
          .update(entries)
          .set({
            data: input.data,
            version: sql`${entries.version}+1`,
            updatedAt: now,
          })
          .where(
            and(
              eq(entries.accountId, accountId),
              eq(entries.day, day),
              eq(entries.version, input.version),
            ),
          )
          .returning();
        if (!row) throw new DomainError('VERSION_CONFLICT', 409);
        return row;
      });
    },
    async remove(accountId, day, version) {
      const rows = await db
        .delete(entries)
        .where(
          and(
            eq(entries.accountId, accountId),
            eq(entries.day, day),
            eq(entries.version, version),
          ),
        )
        .returning({ id: entries.id });
      if (!rows.length) throw new DomainError('VERSION_CONFLICT', 409);
    },
    async adminList(q) {
      const where = and(
        q.accountId ? eq(entries.accountId, q.accountId) : undefined,
        q.q
          ? sql`strpos(lower(${accounts.username}),${q.q.toLowerCase()})>0`
          : undefined,
        q.from ? gte(entries.day, q.from) : undefined,
        q.to ? lte(entries.day, q.to) : undefined,
        q.mood ? sql`${entries.data}->>'mood'=${q.mood}` : undefined,
      );
      const [totals, rows] = await Promise.all([
        db
          .select({ total: count() })
          .from(entries)
          .innerJoin(accounts, eq(accounts.id, entries.accountId))
          .where(where),
        db
          .select({ entry: entries, username: accounts.username })
          .from(entries)
          .innerJoin(accounts, eq(accounts.id, entries.accountId))
          .where(where)
          .orderBy(desc(entries.day), desc(entries.updatedAt))
          .limit(30)
          .offset((q.page - 1) * 30),
      ]);
      return {
        items: rows.map((r) => ({ ...r.entry, username: r.username })),
        total: totals[0]?.total ?? 0,
        page: q.page,
      };
    },
  };
}
