import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { and, count, desc, eq, inArray, lte, ne, sql, or } from 'drizzle-orm';
import type {
  ContentRecord,
  Feedback,
  Kind,
  Locale,
  ReportReason,
  Session,
} from '@snh/contracts';
import {
  DomainError,
  publicOrigin,
  reviewFlags,
  assessText,
  type Repository,
} from '@snh/domain';
import { profileSchema, contentTopics } from '@snh/contracts';
import { fingerprint } from './fingerprint';
import * as schema from './schema';
import { initializeDatabase } from './initialize';
import { seedContent } from './seed';
import { createPostgresAdmin } from './admin-postgres';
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
    admin: createPostgresAdmin(db),
    async session(hash) {
      const [row] = await db
        .select()
        .from(schema.sessions)
        .where(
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
        const [previous] = await tx
          .select()
          .from(schema.sessions)
          .where(eq(schema.sessions.id, id))
          .for('update');
        if (!previous) throw new DomainError('SESSION_EXPIRED', 403);
        if (
          JSON.stringify(profileSchema.parse(previous.profile).termLinks) !==
          JSON.stringify(profile.termLinks)
        ) {
          const rows = await tx
            .select()
            .from(schema.content)
            .where(eq(schema.content.ownerId, id));
          for (const row of rows)
            await tx
              .update(schema.content)
              .set({
                payload: {
                  ...row.payload,
                  topics: contentTopics(row.payload, profile.termLinks),
                },
                version: sql`${schema.content.version} + 1`,
              })
              .where(eq(schema.content.id, row.id));
        }
        await tx
          .update(schema.sessions)
          .set({ profile })
          .where(eq(schema.sessions.id, id));
      });
    },
    async saveCredential(credential) {
      await db.insert(schema.credentials).values(credential);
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
        for (const row of existing)
          await tx
            .update(schema.content)
            .set({
              payload: {
                ...row.payload,
                topics: contentTopics(row.payload, profile.termLinks),
              },
              version: sql`${schema.content.version} + 1`,
            })
            .where(eq(schema.content.id, row.id));
        await tx
          .update(schema.sessions)
          .set({ profile })
          .where(eq(schema.sessions.id, id));
        return additions.length;
      });
    },
    async published(kind: Kind, locale: Locale) {
      return (
        await db
          .select()
          .from(schema.content)
          .where(
            and(
              eq(schema.content.kind, kind),
              eq(schema.content.locale, locale),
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
      await db.insert(schema.content).values(toRow(row));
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
    },
    async feedback(contentId: string, sessionId: string, input: Feedback) {
      const review = assessText(input.receipt);
      if (input.action === 'helpful') {
        await db
          .insert(schema.borrows)
          .values({
            id: crypto.randomUUID(),
            contentId,
            sessionId,
            createdAt: Date.now(),
            completed: true,
            receipt: input.receipt,
            ...review,
          })
          .onConflictDoUpdate({
            target: [schema.borrows.contentId, schema.borrows.sessionId],
            set: {
              version: sql`${schema.borrows.version} + 1`,
              completed: true,
              ...(input.receipt
                ? {
                    receipt: input.receipt,
                    ...review,
                  }
                : {}),
            },
          });
      } else if (input.action === 'borrow') {
        await db
          .insert(schema.borrows)
          .values({
            id: crypto.randomUUID(),
            contentId,
            sessionId,
            createdAt: Date.now(),
          })
          .onConflictDoNothing();
      } else {
        const updated = await db
          .update(schema.borrows)
          .set({
            completed: true,
            version: sql`${schema.borrows.version} + 1`,
            ...(input.receipt
              ? {
                  receipt: input.receipt,
                  ...review,
                }
              : {}),
          })
          .where(
            and(
              eq(schema.borrows.contentId, contentId),
              eq(schema.borrows.sessionId, sessionId),
            ),
          )
          .returning({ id: schema.borrows.id });
        if (!updated.length) throw new DomainError('BORROW_FIRST', 409);
      }
    },
    async stats(contentId) {
      const [row] = await db
        .select({
          borrowed: count(),
          completed: sql<number>`cast(count(*) filter (where ${schema.borrows.completed}) as integer)`,
        })
        .from(schema.borrows)
        .where(eq(schema.borrows.contentId, contentId));
      const receipts = await db
        .select({
          id: schema.borrows.id,
          body: schema.borrows.receipt,
          profile: schema.sessions.profile,
          geo: schema.sessions.geo,
        })
        .from(schema.borrows)
        .innerJoin(
          schema.sessions,
          eq(schema.borrows.sessionId, schema.sessions.id),
        )
        .where(
          and(
            eq(schema.borrows.contentId, contentId),
            eq(schema.borrows.status, 'published'),
            ne(schema.borrows.receipt, ''),
          ),
        )
        .orderBy(desc(schema.borrows.createdAt))
        .limit(20);
      return {
        borrowed: Number(row?.borrowed ?? 0),
        completed: Number(row?.completed ?? 0),
        receipts: receipts.map(({ id, body, profile, geo }) => ({
          id,
          body,
          origin: publicOrigin(profile, geo),
        })),
      };
    },
    async report(contentId: string, sessionId: string, reason: ReportReason) {
      await db.transaction(async (tx) => {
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
      await db.delete(schema.sessions).where(eq(schema.sessions.id, id));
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
      const receipts = await db
        .select()
        .from(schema.borrows)
        .where(
          and(
            eq(schema.borrows.status, 'pending'),
            ne(schema.borrows.receipt, ''),
          ),
        )
        .limit(100);
      return {
        content,
        receipts: receipts.map((b) => ({
          ...b,
          reviewFlags: reviewFlags(b.receipt),
        })),
      };
    },
    async moderate(id, target, status) {
      const table = target === 'content' ? schema.content : schema.borrows;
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
