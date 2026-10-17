import type { Store } from './memory';
import type { AccountRepository } from '@snh/domain/accounts';
import { DomainError } from '@snh/domain/errors';
import { publicOrigin } from '@snh/domain';
import { profileSchema } from '@snh/contracts';
import { eraseRelayAccount } from '@snh/domain/relay';
import { memoryCanvasIdentity } from './canvas-identity';

export function memoryAccounts(
  get: () => Store,
  persist: () => Promise<void>,
): AccountRepository {
  const s = () => get();
  const account = (id: string, version?: number) => {
    const a = s().accounts!.find((a) => a.id === id);
    if (!a) throw new DomainError('ACCOUNT_REQUIRED', 403);
    if (version !== undefined && a.version !== version)
      throw new DomainError('SESSION_EXPIRED', 403);
    return a;
  };
  const guest = (id: string) => {
    const u = s().sessions.find((u) => u.id === id);
    if (!u || u.mergedIntoId || s().accounts!.some((a) => a.userId === id))
      throw new DomainError('GUEST_UNAVAILABLE', 409);
    return u;
  };
  const invalidate = (id: string) => {
    const u = s().sessions.find((u) => u.id === id)!;
    u.tokenHash = 'revoked:' + crypto.randomUUID();
    s().credentials = s().credentials?.filter((c) => c.sessionId !== id);
  };
  const counts = (id: string) => {
    const interactions = s().borrows.filter((b) => b.sessionId === id);
    const ids = new Set(interactions.map((b) => b.id));
    return {
      posts: s().content.filter((c) => c.ownerId === id).length,
      interactions: interactions.length,
      receipts: s().receipts!.filter((r) => ids.has(r.borrowId)).length,
    };
  };
  return {
    async adminCreate(a){
      if(s().accounts!.some(row=>row.username===a.username))throw new DomainError('USERNAME_UNAVAILABLE',409);
      const identity={id:a.userId,tokenHash:'account:'+a.id,createdAt:a.createdAt,expiresAt:0,profile:profileSchema.parse({}),geo:{},provenance:{origin:'admin' as const,adminEdited:false,editedAt:null}};
      s().sessions.push(identity);s().accounts!.push(structuredClone(a));
      try{await persist()}catch(error){s().sessions=s().sessions.filter(u=>u.id!==a.userId);s().accounts=s().accounts!.filter(row=>row.id!==a.id);throw error}
      return structuredClone(a);
    },
    async byUsername(name) {
      return structuredClone(s().accounts!.find((a) => a.username === name));
    },
    async byUser(id) {
      return structuredClone(s().accounts!.find((a) => a.userId === id));
    },
    async byId(id) {
      return structuredClone(s().accounts!.find((a) => a.id === id));
    },
    async session(tokenHash) {
      const login = s().authSessions!.find(
        (a) => a.tokenHash === tokenHash && a.expiresAt > Date.now(),
      );
      if (!login) return;
      const a = s().accounts!.find(
        (a) =>
          a.id === login.accountId && a.version === login.credentialVersion,
      );
      const identity =
        a && s().sessions.find((u) => u.id === a.userId && !u.mergedIntoId);
      if (!a || !identity) return;
      if (Date.now() - login.lastSeenAt > 300000) {
        login.lastSeenAt = Date.now();
        await persist();
      }
      return structuredClone({ account: a, identity, login });
    },
    async sessions(id) {
      return structuredClone(
        s()
          .authSessions!.filter(
            (a) => a.accountId === id && a.expiresAt > Date.now(),
          )
          .sort((a, b) => b.lastSeenAt - a.lastSeenAt),
      );
    },
    async counts(id) {
      return counts(id);
    },
    async register(guestId, a, login, upgrade) {
      const g = guest(guestId);
      if (s().accounts!.some((row) => row.username === a.username))
        throw new DomainError('USERNAME_UNAVAILABLE', 409);
      if (upgrade) {
        if (a.userId !== guestId) throw new DomainError('INVALID_INPUT', 400);
        invalidate(guestId);
      } else
        s().sessions.push({
          id: a.userId,
          tokenHash: 'account:' + a.id,
          createdAt: Date.now(),
          expiresAt: 0,
          profile: profileSchema.parse({}),
          geo: {},
        });
      void g;
      s().accounts!.push(a);
      s().authSessions!.push(login);
      await persist();
      return structuredClone(a);
    },
    async login(id, version, login) {
      account(id, version);
      s().authSessions = s().authSessions!.filter(
        (a) => a.expiresAt > Date.now(),
      );
      if (s().authSessions!.filter((a) => a.accountId === id).length >= 20)
        throw new DomainError('TOO_MANY_SESSIONS', 409);
      s().authSessions!.push(login);
      await persist();
    },
    async merge(id, version, guestId) {
      const a = account(id, version);
      const prior = s().sessions.find((u) => u.id === guestId);
      if (prior?.mergedIntoId === a.userId)
        return { posts: 0, interactions: 0, receipts: 0 };
      const from = guest(guestId);
      const result = counts(guestId),
        origin =
          publicOrigin(
            profileSchema.parse(from.profile ?? {}),
            from.geo ?? {},
          ) ?? null;
      for (const post of s().content)
        if (post.ownerId === guestId) {
          if (post.originSnapshot === undefined) post.originSnapshot = origin;
          post.ownerId = a.userId;
        }
      for (const b of s().borrows.filter((b) => b.sessionId === guestId)) {
        const other = s().borrows.find(
          (o) => o.sessionId === a.userId && o.contentId === b.contentId,
        );
        for (const r of s().receipts!.filter((r) => r.borrowId === b.id)) {
          if (r.originSnapshot === undefined) r.originSnapshot = origin;
          if (other) r.borrowId = other.id;
        }
        if (other) {
          other.completed ||= b.completed;
          other.version = (other.version ?? 0) + 1;
          s().borrows = s().borrows.filter((o) => o.id !== b.id);
        } else b.sessionId = a.userId;
      }
      for (const r of s().reports.filter((r) => r.sessionId === guestId)) {
        const other = s().reports.find(
          (o) => o.sessionId === a.userId && o.contentId === r.contentId,
        );
        if (other) {
          other.reasonDetails = [
            ...(other.reasonDetails ?? []),
            { reason: r.reason, createdAt: r.createdAt ?? 0 },
            ...(r.reasonDetails ?? []),
          ];
          if (r.resolution !== 'resolved') other.resolution = 'open';
          s().reports = s().reports.filter((o) => o !== r);
        } else r.sessionId = a.userId;
      }
      invalidate(guestId);
      from.mergedIntoId = a.userId;
      memoryCanvasIdentity(s(), guestId, a.userId);
      await persist();
      return result;
    },
    async email(id, email) {
      const a = account(id);
      a.email = email;
      a.updatedAt = Date.now();
      await persist();
    },
    async change(id, version, patch, login) {
      const a = account(id, version);
      const now = Date.now();
      Object.assign(a, patch, { version: version + 1, updatedAt: now });
      if (patch.passwordHash) a.passwordChangedAt = now;
      if (patch.recoveryHash) a.recoveryUpdatedAt = now;
      s().authSessions = s().authSessions!.filter((l) => l.accountId !== id);
      if (login)
        s().authSessions!.push({ ...login, credentialVersion: a.version });
      await persist();
    },
    async revoke(id, sessionId) {
      account(id);
      s().authSessions = s().authSessions!.filter(
        (l) => l.accountId !== id || l.id !== sessionId,
      );
      await persist();
    },
    async revokeOthers(id, keep) {
      account(id);
      s().authSessions = s().authSessions!.filter(
        (l) => l.accountId !== id || l.id === keep,
      );
      await persist();
    },
    async close(id, version, mode, tokenHash) {
      const a = account(id, version);
      // Private notes cannot be retained as anonymous public data.
      s().journal = s().journal?.filter((e) => e.accountId !== id);
      s().habitats = s().habitats?.filter((e) => e.accountId !== id);
      if (s().relay) eraseRelayAccount(s().relay!, id, mode !== 'keep');
      const u = s().sessions.find((u) => u.id === a.userId)!;
      s().accounts = s().accounts!.filter((v) => v.id !== id);
      s().authSessions = s().authSessions!.filter((l) => l.accountId !== id);
      invalidate(u.id);
      if (mode === 'keep') u.tokenHash = tokenHash;
      else {
        memoryCanvasIdentity(s(), u.id);
        const posts = new Set(
          s()
            .content.filter((c) => c.ownerId === u.id)
            .map((c) => c.id),
        );
        const borrows = new Set(
          s()
            .borrows.filter(
              (b) => b.sessionId === u.id || posts.has(b.contentId),
            )
            .map((b) => b.id),
        );
        const erased = new Set([
          u.id,
          ...posts,
          ...borrows,
          ...s()
            .receipts!.filter((r) => borrows.has(r.borrowId))
            .map((r) => r.id),
        ]);
        s().adminAudit = s().adminAudit?.filter(
          (row) => ![...erased].some((id) => JSON.stringify(row).includes(id)),
        );
        s().content = s().content.filter((c) => !posts.has(c.id));
        s().receipts = s().receipts!.filter((r) => !borrows.has(r.borrowId));
        s().borrows = s().borrows.filter((b) => !borrows.has(b.id));
        s().reports = s().reports.filter(
          (r) => r.sessionId !== u.id && !posts.has(r.contentId),
        );
        s().sessions = s().sessions.filter(
          (v) => v.id !== u.id && v.mergedIntoId !== u.id,
        );
      }
      await persist();
    },
  };
}
