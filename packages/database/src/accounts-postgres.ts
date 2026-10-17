import { and, eq, gt, inArray, isNull, sql, desc } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { AccountRepository } from '@snh/domain/accounts';
import { DomainError } from '@snh/domain/errors';
import { publicOrigin } from '@snh/domain';
import { profileSchema } from '@snh/contracts';
import * as s from './schema';
import { eraseRelayAccount } from '@snh/domain/relay';
import { postgresCanvasIdentity } from './canvas-identity';

type QueryDb = Pick<
  PostgresJsDatabase,
  'select' | 'insert' | 'update' | 'delete' | 'execute'
>;
export async function lockIdentity(db: QueryDb, id: string) {
  const [u] = await db
    .select()
    .from(s.sessions)
    .where(eq(s.sessions.id, id))
    .for('update');
  if (!u || u.mergedIntoId) throw new DomainError('SESSION_EXPIRED', 403);
  return u;
}
export function postgresAccounts(db: PostgresJsDatabase): AccountRepository {
  async function lockAccount(tx: QueryDb, id: string, version?: number) {
    const [a] = await tx
      .select()
      .from(s.accounts)
      .where(eq(s.accounts.id, id))
      .for('update');
    if (!a) throw new DomainError('ACCOUNT_REQUIRED', 403);
    if (version !== undefined && a.version !== version)
      throw new DomainError('SESSION_EXPIRED', 403);
    return a;
  }
  async function invalidate(tx: QueryDb, id: string) {
    await tx
      .update(s.sessions)
      .set({ tokenHash: 'revoked:' + crypto.randomUUID() })
      .where(eq(s.sessions.id, id));
    await tx.delete(s.credentials).where(eq(s.credentials.sessionId, id));
  }
  async function counts(tx: QueryDb, id: string) {
    const [p] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(s.content)
      .where(eq(s.content.ownerId, id));
    const [b] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(s.borrows)
      .where(eq(s.borrows.sessionId, id));
    const [r] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(s.receipts)
      .innerJoin(s.borrows, eq(s.receipts.borrowId, s.borrows.id))
      .where(eq(s.borrows.sessionId, id));
    return { posts: p!.n, interactions: b!.n, receipts: r!.n };
  }
  return {
    async adminCreate(a){
      try{return await db.transaction(async tx=>{
        await tx.insert(s.sessions).values({id:a.userId,tokenHash:'account:'+a.id,createdAt:a.createdAt,expiresAt:0,profile:profileSchema.parse({}),geo:{},provenance:{origin:'admin',adminEdited:false,editedAt:null}});
        const [row]=await tx.insert(s.accounts).values(a).returning();return row!;
      })}catch(error){const cause=error as{code?:string;cause?:{code?:string}};if((cause.code??cause.cause?.code)==='23505')throw new DomainError('USERNAME_UNAVAILABLE',409);throw error}
    },
    async byUsername(name) {
      const [a] = await db
        .select()
        .from(s.accounts)
        .where(eq(s.accounts.username, name));
      return a;
    },
    async byUser(id) {
      const [a] = await db
        .select()
        .from(s.accounts)
        .where(eq(s.accounts.userId, id));
      return a;
    },
    async byId(id) {
      const [a] = await db
        .select()
        .from(s.accounts)
        .where(eq(s.accounts.id, id));
      return a;
    },
    async session(tokenHash) {
      const [row] = await db
        .select({
          account: s.accounts,
          identity: s.sessions,
          login: s.authSessions,
        })
        .from(s.authSessions)
        .innerJoin(
          s.accounts,
          and(
            eq(s.authSessions.accountId, s.accounts.id),
            eq(s.authSessions.credentialVersion, s.accounts.version),
          ),
        )
        .innerJoin(
          s.sessions,
          and(
            eq(s.accounts.userId, s.sessions.id),
            isNull(s.sessions.mergedIntoId),
          ),
        )
        .where(
          and(
            eq(s.authSessions.tokenHash, tokenHash),
            gt(s.authSessions.expiresAt, Date.now()),
          ),
        );
      if (row && Date.now() - row.login.lastSeenAt > 300000) {
        await db
          .update(s.authSessions)
          .set({ lastSeenAt: Date.now() })
          .where(eq(s.authSessions.tokenHash, tokenHash));
        row.login.lastSeenAt = Date.now();
      }
      return row;
    },
    async sessions(id) {
      return db
        .select()
        .from(s.authSessions)
        .where(
          and(
            eq(s.authSessions.accountId, id),
            gt(s.authSessions.expiresAt, Date.now()),
          ),
        )
        .orderBy(desc(s.authSessions.lastSeenAt));
    },
    async counts(id) {
      return counts(db, id);
    },
    async register(guestId, a, login, upgrade) {
      try {
        return await db.transaction(async (tx) => {
          await lockIdentity(tx, guestId);
          const [bound] = await tx
            .select()
            .from(s.accounts)
            .where(eq(s.accounts.userId, guestId));
          if (bound) throw new DomainError('GUEST_UNAVAILABLE', 409);
          if (upgrade) {
            if (a.userId !== guestId)
              throw new DomainError('INVALID_INPUT', 400);
            await invalidate(tx, guestId);
          } else
            await tx.insert(s.sessions).values({
              id: a.userId,
              tokenHash: 'account:' + a.id,
              createdAt: Date.now(),
              expiresAt: 0,
            });
          const [row] = await tx.insert(s.accounts).values(a).returning();
          await tx.insert(s.authSessions).values(login);
          return row!;
        });
      } catch (error) {
        const cause = error as { code?: string; cause?: { code?: string } };
        if ((cause.code ?? cause.cause?.code) === '23505')
          throw new DomainError('USERNAME_UNAVAILABLE', 409);
        throw error;
      }
    },
    async login(id, version, login) {
      await db.transaction(async (tx) => {
        await lockAccount(tx, id, version);
        await tx
          .delete(s.authSessions)
          .where(sql`${s.authSessions.expiresAt}<=${Date.now()}`);
        const [row] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(s.authSessions)
          .where(eq(s.authSessions.accountId, id));
        if (row!.n >= 20) throw new DomainError('TOO_MANY_SESSIONS', 409);
        await tx.insert(s.authSessions).values(login);
      });
    },
    async merge(id, version, guestId) {
      return db.transaction(async (tx) => {
        const a = await lockAccount(tx, id, version);
        if (a.userId === guestId)
          throw new DomainError('GUEST_UNAVAILABLE', 409);
        const identities = await tx
          .select()
          .from(s.sessions)
          .where(inArray(s.sessions.id, [a.userId, guestId]))
          .orderBy(s.sessions.id)
          .for('update');
        const from = identities.find((u) => u.id === guestId),
          target = identities.find((u) => u.id === a.userId);
        if (from?.mergedIntoId === a.userId)
          return { posts: 0, interactions: 0, receipts: 0 };
        if (!from || from.mergedIntoId || !target)
          throw new DomainError('GUEST_UNAVAILABLE', 409);
        const [bound] = await tx
          .select()
          .from(s.accounts)
          .where(eq(s.accounts.userId, guestId));
        if (bound) throw new DomainError('GUEST_UNAVAILABLE', 409);
        const result = await counts(tx, guestId),
          origin =
            publicOrigin(profileSchema.parse(from.profile), from.geo) ?? null;
        await tx
          .update(s.content)
          .set({
            ownerId: a.userId,
            payload: sql`case when ${s.content.payload} ? 'originSnapshot' then ${s.content.payload} else ${s.content.payload} || jsonb_build_object('originSnapshot',${JSON.stringify(origin)}::jsonb) end`,
          })
          .where(eq(s.content.ownerId, guestId));
        const source = await tx
          .select()
          .from(s.borrows)
          .where(eq(s.borrows.sessionId, guestId))
          .for('update');
        for (const b of source) {
          const [other] = await tx
            .select()
            .from(s.borrows)
            .where(
              and(
                eq(s.borrows.sessionId, a.userId),
                eq(s.borrows.contentId, b.contentId),
              ),
            )
            .for('update');
          await tx
            .update(s.receipts)
            .set({
              originSnapshot: sql`coalesce(${s.receipts.originSnapshot},${JSON.stringify(origin)}::jsonb)`,
              ...(other ? { borrowId: other.id } : {}),
            })
            .where(eq(s.receipts.borrowId, b.id));
          if (other) {
            await tx
              .update(s.borrows)
              .set({
                completed: other.completed || b.completed,
                version: other.version + 1,
              })
              .where(eq(s.borrows.id, other.id));
            await tx.delete(s.borrows).where(eq(s.borrows.id, b.id));
          } else
            await tx
              .update(s.borrows)
              .set({ sessionId: a.userId })
              .where(eq(s.borrows.id, b.id));
        }
        const reports = await tx
          .select()
          .from(s.reports)
          .where(eq(s.reports.sessionId, guestId))
          .for('update');
        for (const r of reports) {
          const [other] = await tx
            .select()
            .from(s.reports)
            .where(
              and(
                eq(s.reports.sessionId, a.userId),
                eq(s.reports.contentId, r.contentId),
              ),
            )
            .for('update');
          if (other) {
            await tx
              .update(s.reports)
              .set({
                reasonDetails: [
                  ...other.reasonDetails,
                  { reason: r.reason, createdAt: r.createdAt },
                  ...r.reasonDetails,
                ],
                resolution:
                  other.resolution === 'open' || r.resolution === 'open'
                    ? 'open'
                    : 'resolved',
              })
              .where(
                and(
                  eq(s.reports.sessionId, a.userId),
                  eq(s.reports.contentId, r.contentId),
                ),
              );
            await tx
              .delete(s.reports)
              .where(
                and(
                  eq(s.reports.sessionId, guestId),
                  eq(s.reports.contentId, r.contentId),
                ),
              );
          } else
            await tx
              .update(s.reports)
              .set({ sessionId: a.userId })
              .where(
                and(
                  eq(s.reports.sessionId, guestId),
                  eq(s.reports.contentId, r.contentId),
                ),
              );
        }
        await invalidate(tx, guestId);
        await postgresCanvasIdentity(tx, guestId, a.userId);
        await tx
          .update(s.sessions)
          .set({ mergedIntoId: a.userId })
          .where(eq(s.sessions.id, guestId));
        return result;
      });
    },
    async email(id, email) {
      const changed = await db
        .update(s.accounts)
        .set({ email, updatedAt: Date.now() })
        .where(eq(s.accounts.id, id))
        .returning({ id: s.accounts.id });
      if (!changed.length) throw new DomainError('ACCOUNT_REQUIRED', 403);
    },
    async change(id, version, patch, login) {
      await db.transaction(async (tx) => {
        await lockAccount(tx, id, version);
        const now = Date.now();
        await tx
          .update(s.accounts)
          .set({
            ...patch,
            version: version + 1,
            updatedAt: now,
            ...(patch.passwordHash ? { passwordChangedAt: now } : {}),
            ...(patch.recoveryHash ? { recoveryUpdatedAt: now } : {}),
          })
          .where(eq(s.accounts.id, id));
        await tx.delete(s.authSessions).where(eq(s.authSessions.accountId, id));
        if (login)
          await tx
            .insert(s.authSessions)
            .values({ ...login, credentialVersion: version + 1 });
      });
    },
    async revoke(id, sessionId) {
      await db
        .delete(s.authSessions)
        .where(
          and(
            eq(s.authSessions.accountId, id),
            eq(s.authSessions.id, sessionId),
          ),
        );
    },
    async revokeOthers(id, keep) {
      await db
        .delete(s.authSessions)
        .where(
          and(
            eq(s.authSessions.accountId, id),
            sql`${s.authSessions.id}<>${keep}`,
          ),
        );
    },
    async close(id, version, mode, tokenHash) {
      await db.transaction(async (tx) => {
        const a = await lockAccount(tx, id, version);
        await lockIdentity(tx, a.userId);
        const [relay] = await tx
          .select()
          .from(s.relayWorkspace)
          .where(eq(s.relayWorkspace.id, 1))
          .for('update');
        if (relay) {
          eraseRelayAccount(relay.state, id, mode !== 'keep');
          await tx
            .update(s.relayWorkspace)
            .set({ state: relay.state })
            .where(eq(s.relayWorkspace.id, 1));
        }
        await invalidate(tx, a.userId);
        await tx.delete(s.accounts).where(eq(s.accounts.id, id));
        if (mode === 'keep')
          await tx
            .update(s.sessions)
            .set({ tokenHash })
            .where(eq(s.sessions.id, a.userId));
        else {
          await postgresCanvasIdentity(tx, a.userId);
          const erased =
            await tx.execute(sql`select id::text from sessions where id=${a.userId} or merged_into_id=${a.userId}
            union select id::text from content where owner_id=${a.userId}
            union select id::text from borrows where session_id=${a.userId} or content_id in(select id from content where owner_id=${a.userId})
            union select r.id::text from receipts r join borrows b on b.id=r.borrow_id where b.session_id=${a.userId} or b.content_id in(select id from content where owner_id=${a.userId})`);
          const ids = sql.join(
            erased.map((row) => sql`${row.id}`),
            sql`, `,
          );
          await tx.execute(
            sql`delete from admin_audit a where exists(select 1 from unnest(array[${ids}]::text[]) erased(id) where strpos(concat_ws(' ',a.target_id,a.before::text,a.after::text,a.reason),erased.id)>0)`,
          );
          await tx
            .delete(s.sessions)
            .where(
              sql`${s.sessions.id}=${a.userId} or ${s.sessions.mergedIntoId}=${a.userId}`,
            );
        }
      });
    },
  };
}
