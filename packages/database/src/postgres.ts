import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { and, count, desc, eq, inArray, lte, ne, sql, or } from 'drizzle-orm';
import type {
  ContentRecord,
  Feedback,
  Kind,
  ContentLocale,
  ReportReason,
  Session,
} from '@snh/contracts';
import { DomainError } from '@snh/domain/errors';
import { publicOrigin, assessText, type Repository } from '@snh/domain';
import { profileSchema } from '@snh/contracts';
import { fingerprint } from './fingerprint';
import * as schema from './schema';
import { initializeDatabase } from './initialize';
import { seedContent } from './seed';
import { createPostgresAdmin } from './admin-postgres';
import { postgresTags } from './tags-postgres';
import { postgresAccounts, lockIdentity } from './accounts-postgres';
import { postgresBackup } from './backup-postgres';
import { postgresJournal } from './journal-postgres';
import { postgresHabitats } from './habitats';
import { postgresCanvas } from './canvas';
import { postgresCanvasIdentity } from './canvas-identity';
import { emptyRelay, relayStateSchema } from '@snh/contracts/relay';
const fromRow = ({
  payload,
  provenance: _provenance,
  ...row
}: typeof schema.content.$inferSelect): ContentRecord => ({
  ...payload,
  ...row,
});
export const toRow = ({
  id,
  ownerId,
  kind,
  locale,
  status,
  createdAt,
  availableAt,
  version = 0,
  ...payload
}: ContentRecord) => ({
  id,
  ownerId,
  kind,
  locale,
  status,
  createdAt,
  availableAt,
  version,
  payload,
  provenance: {
    origin: payload.seed
      ? ('seed' as const)
      : ownerId
        ? ('user' as const)
        : ('unknown' as const),
    adminEdited: false,
    editedAt: null,
  },
});
export function createPostgresRepository(url: string, max = 5) {
  const client = postgres(url, {
    max,
    prepare: false,
    fetch_types: false,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
  });
  const db = drizzle(client);
  const repo: Repository = {
    canvas: postgresCanvas(db),
    habitats:postgresHabitats(db),
    journal: postgresJournal(db),
    relay: {
      async read() {
        const [row] = await db
          .select()
          .from(schema.relayWorkspace)
          .where(eq(schema.relayWorkspace.id, 1));
        return relayStateSchema.parse(row?.state ?? emptyRelay());
      },
      async atomic(change, accountId) {
        return db.transaction(async (tx) => {
          if (accountId) {
            const [account] = await tx
              .select({ id: schema.accounts.id })
              .from(schema.accounts)
              .where(eq(schema.accounts.id, accountId))
              .for('key share');
            if (!account) throw new DomainError('ACCOUNT_REQUIRED', 403);
          }
          await tx
            .insert(schema.relayWorkspace)
            .values({ id: 1, state: emptyRelay() })
            .onConflictDoNothing();
          const [row] = await tx
            .select()
            .from(schema.relayWorkspace)
            .where(eq(schema.relayWorkspace.id, 1))
            .for('update');
          const state = relayStateSchema.parse(row!.state);
          const result = change(state);
          await tx
            .update(schema.relayWorkspace)
            .set({ state })
            .where(eq(schema.relayWorkspace.id, 1));
          return result;
        });
      },
    },
    backup: postgresBackup(client),
    tags: postgresTags(db),
    accounts: postgresAccounts(db),
    admin: createPostgresAdmin(db),
    async session(hash) {
      const [row] = await db
        .select()
        .from(schema.sessions)
        .where(
          and(
            sql`not exists(select 1 from accounts where user_id=${schema.sessions.id})`,
            sql`${schema.sessions.mergedIntoId} is null`,
            or(
              eq(schema.sessions.tokenHash, hash),
              inArray(
                schema.sessions.id,
                db
                  .select({ id: schema.credentials.sessionId })
                  .from(schema.credentials)
                  .where(
                    and(
                      eq(schema.credentials.tokenHash, hash),
                      eq(schema.credentials.kind, 'browser'),
                    ),
                  ),
              ),
            ),
          ),
        )
        .limit(1);
      return row;
    },
    async saveSession(session: Session) {
      await db.insert(schema.sessions).values(session);
    },
    async profile(id) {
      const [row] = await db
        .select({ profile: schema.sessions.profile, geo: schema.sessions.geo })
        .from(schema.sessions)
        .where(eq(schema.sessions.id, id));
      return {
        profile: profileSchema.parse(row?.profile ?? {}),
        geo: row?.geo ?? {},
      };
    },
    async updateProfile(id, profile) {
      await db.transaction(async (tx) => {
        await lockIdentity(tx, id);
        const [previous] = await tx
          .select()
          .from(schema.sessions)
          .where(eq(schema.sessions.id, id))
          .for('update');
        if (!previous) throw new DomainError('SESSION_EXPIRED', 403);
        await tx
          .update(schema.sessions)
          .set({ profile: profileSchema.parse({ origin: profile.origin }) })
          .where(eq(schema.sessions.id, id));
      });
    },
    async saveCredential(credential) {
      await db.transaction(async (tx) => {
        await lockIdentity(tx, credential.sessionId);
        const [bound] = await tx
          .select()
          .from(schema.accounts)
          .where(eq(schema.accounts.userId, credential.sessionId));
        if (bound) throw new DomainError('ACCOUNT_REQUIRED', 403);
        await tx.insert(schema.credentials).values(credential);
      });
    },
    async recovery(hash) {
      const [row] = await db
        .select({ identity: schema.sessions })
        .from(schema.credentials)
        .innerJoin(
          schema.sessions,
          eq(schema.credentials.sessionId, schema.sessions.id),
        )
        .where(
          and(
            eq(schema.credentials.tokenHash, hash),
            eq(schema.credentials.kind, 'recovery'),
            sql`${schema.sessions.mergedIntoId} is null`,
            sql`not exists(select 1 from accounts where user_id=${schema.sessions.id})`,
          ),
        );
      return row?.identity;
    },
    async revokeRecovery(id) {
      await db
        .delete(schema.credentials)
        .where(
          and(
            eq(schema.credentials.sessionId, id),
            eq(schema.credentials.kind, 'recovery'),
          ),
        );
    },
    async interactions(id) {
      return db
        .select()
        .from(schema.borrows)
        .where(eq(schema.borrows.sessionId, id));
    },
    async importContent(id, profile, rows) {
      return db.transaction(async (tx) => {
        await lockIdentity(tx, id);
        await tx
          .select({ id: schema.sessions.id })
          .from(schema.sessions)
          .where(eq(schema.sessions.id, id))
          .for('update');
        const existing = await tx
          .select()
          .from(schema.content)
          .where(eq(schema.content.ownerId, id));
        const fingerprints = new Set(
          existing.map((row) => fingerprint(fromRow(row))),
        );
        const additions = rows.filter((row) => {
          const key = fingerprint(row);
          if (fingerprints.has(key)) return false;
          fingerprints.add(key);
          return true;
        });
        if (additions.length)
          await tx.insert(schema.content).values(additions.map(toRow));
        const [account] = await tx
          .select()
          .from(schema.accounts)
          .where(eq(schema.accounts.userId, id));
        if (!account)
          await tx
            .update(schema.sessions)
            .set({ profile: profileSchema.parse({ origin: profile.origin }) })
            .where(eq(schema.sessions.id, id));
        return additions.length;
      });
    },
    async published(kind: Kind, locale?: ContentLocale) {
      return (
        await db
          .select()
          .from(schema.content)
          .where(
            and(
              eq(schema.content.kind, kind),
              locale === undefined
                ? undefined
                : eq(schema.content.locale, locale),
              eq(schema.content.status, 'published'),
              lte(schema.content.availableAt, Date.now()),
            ),
          )
          .orderBy(desc(schema.content.createdAt))
      ).map(fromRow);
    },
    async content(id) {
      const [row] = await db
        .select()
        .from(schema.content)
        .where(eq(schema.content.id, id))
        .limit(1);
      return row && fromRow(row);
    },
    async insertContent(row) {
      await db.transaction(async (tx) => {
        if (row.ownerId) await lockIdentity(tx, row.ownerId);
        await tx.insert(schema.content).values(toRow(row));
      });
    },
    async own(sessionId) {
      return (
        await db
          .select()
          .from(schema.content)
          .where(eq(schema.content.ownerId, sessionId))
          .orderBy(desc(schema.content.createdAt))
      ).map(fromRow);
    },
    async removeContent(id, sessionId) {
      return db.transaction(async (db) => {
        await lockIdentity(db, sessionId);
        return (
          (
            await db
              .delete(schema.content)
              .where(
                and(
                  eq(schema.content.id, id),
                  eq(schema.content.ownerId, sessionId),
                ),
              )
              .returning({ id: schema.content.id })
          ).length > 0
        );
      });
    },
    async feedback(contentId: string, sessionId: string, input: Feedback) {
      await db.transaction(async (tx) => {
        await lockIdentity(tx, sessionId);
        const [previous] = await tx
          .select()
          .from(schema.borrows)
          .where(
            and(
              eq(schema.borrows.contentId, contentId),
              eq(schema.borrows.sessionId, sessionId),
            ),
          )
          .for('update');
        if (!previous && input.action === 'complete')
          throw new DomainError('BORROW_FIRST', 409);
        const [borrow] = previous
          ? [
              await tx
                .update(schema.borrows)
                .set({
                  completed: previous.completed || input.action !== 'borrow',
                  version: previous.version + 1,
                })
                .where(eq(schema.borrows.id, previous.id))
                .returning()
                .then((rows) => rows[0]!),
            ]
          : await tx
              .insert(schema.borrows)
              .values({
                id: crypto.randomUUID(),
                contentId,
                sessionId,
                completed: input.action === 'helpful',
                createdAt: Date.now(),
                status: 'published',
              })
              .returning();
        if (input.action !== 'borrow' && input.receipt) {
          const [existing] = await tx
            .select()
            .from(schema.receipts)
            .where(
              and(
                eq(schema.receipts.borrowId, borrow!.id),
                eq(schema.receipts.body, input.receipt),
              ),
            );
          if (!existing)
            await tx.insert(schema.receipts).values({
              id: crypto.randomUUID(),
              borrowId: borrow!.id,
              body: input.receipt,
              createdAt: Date.now(),
              ...assessText(input.receipt),
            });
        }
      });
    },
    async ownReceipts(id) {
      const rows = await db
        .select({
          receipt: schema.receipts,
          contentId: schema.borrows.contentId,
        })
        .from(schema.receipts)
        .innerJoin(
          schema.borrows,
          eq(schema.receipts.borrowId, schema.borrows.id),
        )
        .where(eq(schema.borrows.sessionId, id))
        .orderBy(desc(schema.receipts.createdAt));
      return rows.map((row) => ({ ...row.receipt, contentId: row.contentId }));
    },
    async stats(contentId) {
      const [row] = await db
        .select({
          borrowed: count(),
          completed: sql<number>`cast(count(*) filter(where ${schema.borrows.completed}) as integer)`,
        })
        .from(schema.borrows)
        .where(eq(schema.borrows.contentId, contentId));
      const receipts = await db
        .select({
          id: schema.receipts.id,
          body: schema.receipts.body,
          origin: schema.receipts.originSnapshot,
          captured: sql<boolean>`${schema.receipts.originSnapshot} is not null`,
          profile: schema.sessions.profile,
          geo: schema.sessions.geo,
        })
        .from(schema.receipts)
        .innerJoin(
          schema.borrows,
          eq(schema.receipts.borrowId, schema.borrows.id),
        )
        .innerJoin(
          schema.sessions,
          eq(schema.borrows.sessionId, schema.sessions.id),
        )
        .where(
          and(
            eq(schema.borrows.contentId, contentId),
            eq(schema.receipts.status, 'published'),
            ne(schema.receipts.body, ''),
          ),
        )
        .orderBy(desc(schema.receipts.createdAt))
        .limit(20);
      return {
        borrowed: Number(row?.borrowed ?? 0),
        completed: Number(row?.completed ?? 0),
        receipts: receipts.map((r) => ({
          id: r.id,
          body: r.body,
          origin:
            profileSchema.parse(r.profile).origin.mode === 'hidden'
              ? undefined
              : r.captured
                ? (r.origin ?? undefined)
                : publicOrigin(profileSchema.parse(r.profile), r.geo),
        })),
      };
    },
    async report(contentId: string, sessionId: string, reason: ReportReason) {
      await db.transaction(async (tx) => {
        await lockIdentity(tx, sessionId);
        // A row lock serializes distinct concurrent reporters before counting them.
        await tx
          .select({ id: schema.content.id })
          .from(schema.content)
          .where(eq(schema.content.id, contentId))
          .for('update');
        const inserted = await tx
          .insert(schema.reports)
          .values({ contentId, sessionId, reason, createdAt: Date.now() })
          .onConflictDoNothing()
          .returning({ id: schema.reports.contentId });
        if (!inserted.length) return;
        const [row] = await tx
          .select({ n: count() })
          .from(schema.reports)
          .where(
            and(
              eq(schema.reports.contentId, contentId),
              eq(schema.reports.resolution, 'open'),
            ),
          );
        await tx
          .update(schema.content)
          .set({
            status: sql`case when ${schema.content.status}='published' and ${Number(row?.n) >= 3} then 'hidden' else ${schema.content.status} end`,
            version: sql`${schema.content.version} + 1`,
          })
          .where(eq(schema.content.id, contentId));
      });
    },
    async forget(id) {
      await db.transaction(async (tx) => {
        const [identity] = await tx
          .select()
          .from(schema.sessions)
          .where(eq(schema.sessions.id, id))
          .for('update');
        if (!identity) return;
        if (identity.mergedIntoId)
          throw new DomainError('SESSION_EXPIRED', 403);
        const [a] = await tx
          .select()
          .from(schema.accounts)
          .where(eq(schema.accounts.userId, id));
        if (a) throw new DomainError('ACCOUNT_PASSWORD_REQUIRED', 403);
        await postgresCanvasIdentity(tx, id);
        await tx.delete(schema.sessions).where(eq(schema.sessions.id, id));
      });
    },
    async limit(key, maxCount, expiresAt) {
      const [bucket] = await db
        .insert(schema.limits)
        .values({ key, count: 1, expiresAt })
        .onConflictDoUpdate({
          target: schema.limits.key,
          set: { count: sql`${schema.limits.count} + 1` },
        })
        .returning({ count: schema.limits.count });
      // Expired bucket cleanup is bounded by short retention and indexed expiry.
      if (bucket?.count === 1)
        await db
          .delete(schema.limits)
          .where(lte(schema.limits.expiresAt, Date.now()));
      return (bucket?.count ?? maxCount + 1) <= maxCount;
    },
    async reviewQueue() {
      const content = (
        await db
          .select()
          .from(schema.content)
          .where(inArray(schema.content.status, ['pending', 'hidden']))
          .orderBy(schema.content.createdAt)
          .limit(100)
      ).map(fromRow);
      const rows = await db
        .select({ receipt: schema.receipts, borrow: schema.borrows })
        .from(schema.receipts)
        .innerJoin(
          schema.borrows,
          eq(schema.receipts.borrowId, schema.borrows.id),
        )
        .where(
          and(
            eq(schema.receipts.status, 'pending'),
            ne(schema.receipts.body, ''),
          ),
        )
        .limit(100);
      return {
        content,
        receipts: rows.map(({ receipt: r, borrow: b }) => ({
          ...b,
          id: r.id,
          receipt: r.body,
          status: r.status,
          version: r.version,
          reviewFlags: r.reviewFlags,
        })),
      };
    },
    async moderate(id, target, status) {
      const table = target === 'content' ? schema.content : schema.receipts;
      return (
        (
          await db
            .update(table)
            .set({ status, version: sql`${table.version} + 1` })
            .where(eq(table.id, id))
            .returning({ id: table.id })
        ).length > 0
      );
    },
  };
  return {
    repo,
    db,
    client,
    initialize: (seed = true) =>
      initializeDatabase(client, seed ? seedContent.map(toRow) : []),
    close: () => client.end({ timeout: 5 }),
  };
}
