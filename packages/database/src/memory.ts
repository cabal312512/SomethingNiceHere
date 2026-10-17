import type {
  BorrowRecord,
  ContentRecord,
  ContentStats,
  Feedback,
  Kind,
  ContentLocale,
  ReportReason,
  Session,
  Profile,
  Credential,
  TagRecord,
} from '@snh/contracts';
import { profileSchema } from '@snh/contracts';
import { DomainError } from '@snh/domain/errors';
import { publicOrigin, reviewFlags, assessText, type Repository } from '@snh/domain';
import { fingerprint } from './fingerprint';
import { createMemoryAdmin } from './admin-memory';
import { memoryTags } from './tags-memory';
import { seedTags, legacyTags } from './tag-seeds';
import { memoryAccounts } from './accounts-memory';
import { memoryBackup } from './backup-memory';
import { memoryJournal } from './journal-memory';
import { memoryHabitats } from './habitats';
import { memoryCanvas } from './canvas';
import { memoryCanvasIdentity } from './canvas-identity';
import { emptyRelay, relayStateSchema } from '@snh/contracts/relay';
import type { RelayState } from '@snh/contracts/relay';
import type { RelayRepository } from '@snh/domain/relay';
import type {
  Account,
  AuthSession,
  ReceiptRecord,
} from '@snh/contracts/account';
import type {
  AdminSession,
  AuditEntry,
  SiteControls,
} from '@snh/contracts/admin';
export type Store = {
  canvasBoard?: import('@snh/contracts/canvas').CanvasBoard;
  canvasObjects?: import('@snh/contracts/canvas').CanvasObject[];
  canvasSnapshots?: import('@snh/contracts/canvas').CanvasSnapshot[];
  habitats?:import('@snh/contracts/companions').HabitatRecord[];
  journal?: import('@snh/contracts/journal').JournalEntry[];
  relay?: RelayState;
  accounts?: Account[];
  authSessions?: AuthSession[];
  receipts?: ReceiptRecord[];
  tags?: TagRecord[];
  version: 1;
  seededBatches?: string[];
  sessions: Session[];
  content: ContentRecord[];
  borrows: BorrowRecord[];
  reports: {
    sessionId: string;
    contentId: string;
    reason: ReportReason;
    reasonDetails?: { reason: string; createdAt: number }[];
    createdAt?: number;
    resolution?: 'open' | 'resolved';
    resolvedAt?: number;
  }[];
  adminSessions?: AdminSession[];
  adminAudit?: AuditEntry[];
  siteControls?: SiteControls;
  limits: Record<string, { count: number; expiresAt: number }>;
  credentials?: Credential[];
};
export class MemoryRepository implements Repository {
  readonly canvas = memoryCanvas(() => this.state, () => this.persist());
  readonly habitats=memoryHabitats(()=>this.state,()=>this.persist());
  readonly journal = memoryJournal(
    () => this.state,
    () => this.persist(),
  );
  private relayQueue: Promise<unknown> = Promise.resolve();
  readonly relay: RelayRepository = {
    read: async () => relayStateSchema.parse(this.state.relay ?? emptyRelay()),
    atomic: <T>(
      change: (state: RelayState) => T,
      accountId?: string,
    ): Promise<T> => {
      const operation = this.relayQueue
        .catch(() => {})
        .then(async () => {
          if (
            accountId &&
            !this.state.accounts?.some((a) => a.id === accountId)
          )
            throw new DomainError('ACCOUNT_REQUIRED', 403);
          const previous = this.state.relay;
          const state = relayStateSchema.parse(previous ?? emptyRelay());
          const result = change(state);
          this.state.relay = state;
          try {
            await this.persist();
          } catch (error) {
            this.state.relay = previous;
            throw error;
          }
          return structuredClone(result);
        });
      this.relayQueue = operation;
      return operation;
    },
  };
  readonly backup = memoryBackup(
    () => this.state,
    (state) => {
      this.state = state;
    },
    () => this.persist(),
  );
  readonly accounts = memoryAccounts(
    () => this.state,
    () => this.persist(),
  );
  readonly tags = memoryTags(
    () => this.state.tags!,
    () => this.persist(),
  );
  readonly admin = createMemoryAdmin(
    () => this.state,
    () => this.persist(),
  );
  constructor(
    public state: Store = {
      version: 1,
      sessions: [],
      content: [],
      borrows: [],
      reports: [],
      limits: {},
    },
  ) {
    state.accounts ??= [];
    state.authSessions ??= [];
    if (!state.receipts) {
      state.receipts = state.borrows
        .filter((b) => b.receipt || b.status === 'deleted')
        .map((b) => ({
          id: b.id,
          borrowId: b.id,
          body: b.receipt,
          status: b.status,
          reviewFlags: reviewFlags(b.receipt),
          createdAt: b.createdAt,
          version: b.version ?? 0,
          provenance: { origin: 'user', adminEdited: false, editedAt: null },
        }));
      for (const b of state.borrows) b.receipt = '';
    }
    if (!state.tags) {
      state.tags = [
        ...seedTags(),
        ...legacyTags(state.sessions, state.content),
      ];
      for (const session of state.sessions) {
        const profile = profileSchema.parse(session.profile ?? {});
        session.profile = {
          ...profile,
          terms: { mood: [], category: [], condition: [] },
          termLinks: [],
        };
      }
    }
  }
  protected async persist(): Promise<void> {}
  async session(hash: string) {
    const credential = this.state.credentials?.find(
      (c) => c.kind === 'browser' && c.tokenHash === hash,
    );
    return this.state.sessions.find(
      (s) =>
        !s.mergedIntoId &&
        !this.state.accounts!.some((a) => a.userId === s.id) &&
        (s.tokenHash === hash || s.id === credential?.sessionId),
    );
  }
  async saveSession(session: Session) {
    this.state.sessions.push(session);
    await this.persist();
  }
  async profile(id: string) {
    const row = this.state.sessions.find((s) => s.id === id);
    return {
      profile: profileSchema.parse(row?.profile ?? {}),
      geo: row?.geo ?? {},
    };
  }
  async updateProfile(id: string, profile: Profile) {
    const row = this.state.sessions.find((s) => s.id === id);
    if (!row || row.mergedIntoId) throw new DomainError('SESSION_EXPIRED', 403);
    row.profile = profileSchema.parse({ origin: profile.origin });
    await this.persist();
  }
  async saveCredential(credential: Credential) {
    (this.state.credentials ??= []).push(credential);
    await this.persist();
  }
  async recovery(hash: string) {
    const key = this.state.credentials?.find(
      (c) => c.kind === 'recovery' && c.tokenHash === hash,
    );
    return key
      ? this.state.sessions.find(
          (s) =>
            s.id === key.sessionId &&
            !s.mergedIntoId &&
            !this.state.accounts!.some((a) => a.userId === s.id),
        )
      : undefined;
  }
  async revokeRecovery(id: string) {
    this.state.credentials = this.state.credentials?.filter(
      (c) => c.sessionId !== id || c.kind !== 'recovery',
    );
    await this.persist();
  }
  async interactions(id: string) {
    return this.state.borrows.filter((b) => b.sessionId === id);
  }
  async ownReceipts(id: string) {
    return this.state.receipts!.flatMap((r) => {
      const b = this.state.borrows.find(
        (b) => b.id === r.borrowId && b.sessionId === id,
      );
      return b ? [{ ...r, contentId: b.contentId }] : [];
    });
  }
  async importContent(id: string, profile: Profile, rows: ContentRecord[]) {
    const identity = this.state.sessions.find((s) => s.id === id);
    if (!identity || identity.mergedIntoId)
      throw new DomainError('SESSION_EXPIRED', 403);
    const fingerprints = new Set(
      this.state.content.filter((c) => c.ownerId === id).map(fingerprint),
    );
    let imported = 0;
    for (const row of rows) {
      if (fingerprints.has(fingerprint(row))) continue;
      fingerprints.add(fingerprint(row));
      this.state.content.push(row);
      imported++;
    }
    if (!this.state.accounts!.some((a) => a.userId === id))
      identity.profile = profileSchema.parse({ origin: profile.origin });
    await this.persist();
    return imported;
  }
  async published(kind: Kind, locale?: ContentLocale) {
    return this.state.content.filter(
      (c) =>
        c.status === 'published' &&
        c.kind === kind &&
        (locale === undefined || c.locale === locale),
    );
  }
  async content(id: string) {
    return this.state.content.find((c) => c.id === id);
  }
  async insertContent(content: ContentRecord) {
    if (this.state.sessions.find((u) => u.id === content.ownerId)?.mergedIntoId)
      throw new DomainError('SESSION_EXPIRED', 403);
    this.state.content.push(content);
    await this.persist();
  }
  async own(sessionId: string) {
    return this.state.content.filter((c) => c.ownerId === sessionId).reverse();
  }
  async removeContent(id: string, sessionId: string) {
    if (this.state.sessions.find((u) => u.id === sessionId)?.mergedIntoId)
      throw new DomainError('SESSION_EXPIRED', 403);
    if (!this.state.content.some((c) => c.id === id && c.ownerId === sessionId))
      return false;
    this.state.content = this.state.content.filter((c) => c.id !== id);
    this.state.borrows = this.state.borrows.filter((b) => b.contentId !== id);
    this.state.receipts = this.state.receipts!.filter((r) =>
      this.state.borrows.some((b) => b.id === r.borrowId),
    );
    this.state.reports = this.state.reports.filter((r) => r.contentId !== id);
    await this.persist();
    return true;
  }
  async feedback(contentId: string, sessionId: string, input: Feedback) {
    if (this.state.sessions.find((u) => u.id === sessionId)?.mergedIntoId)
      throw new DomainError('SESSION_EXPIRED', 403);
    let existing = this.state.borrows.find(
      (b) => b.contentId === contentId && b.sessionId === sessionId,
    );
    if (input.action === 'complete' && !existing)
      throw new DomainError('BORROW_FIRST', 409);
    if (!existing) {
      existing = {
        id: crypto.randomUUID(),
        contentId,
        sessionId,
        completed: false,
        receipt: '',
        status: 'published',
        createdAt: Date.now(),
      };
      this.state.borrows.push(existing);
    }
    existing.completed ||= input.action !== 'borrow';
    existing.version = (existing.version ?? 0) + 1;
    if (
      input.action !== 'borrow' &&
      input.receipt &&
      !this.state.receipts!.some(
        (r) => r.borrowId === existing!.id && r.body === input.receipt,
      )
    ) {
      const assessed = assessText(input.receipt);
      this.state.receipts!.push({
        id: crypto.randomUUID(),
        borrowId: existing.id,
        body: input.receipt,
        ...assessed,
        createdAt: Date.now(),
        version: 0,
        provenance: { origin: 'user', adminEdited: false, editedAt: null },
      });
    }
    await this.persist();
  }
  async stats(contentId: string): Promise<ContentStats> {
    const rows = this.state.borrows.filter((b) => b.contentId === contentId);
    const ids = new Set(rows.map((b) => b.id));
    const receipts = await Promise.all(
      this.state
        .receipts!.filter(
          (r) => ids.has(r.borrowId) && r.body && r.status === 'published',
        )
        .slice(-20)
        .map(async (r) => {
          const b = rows.find((b) => b.id === r.borrowId)!;
          const { profile, geo } = await this.profile(b.sessionId);
          return {
            id: r.id,
            body: r.body,
            origin:
              profile.origin.mode === 'hidden'
                ? undefined
                : r.originSnapshot === undefined
                  ? publicOrigin(profile, geo)
                  : (r.originSnapshot ?? undefined),
          };
        }),
    );
    return {
      borrowed: rows.length,
      completed: rows.filter((b) => b.completed).length,
      receipts,
    };
  }
  async report(contentId: string, sessionId: string, reason: ReportReason) {
    if (this.state.sessions.find((u) => u.id === sessionId)?.mergedIntoId)
      throw new DomainError('SESSION_EXPIRED', 403);
    if (
      this.state.reports.some(
        (r) => r.contentId === contentId && r.sessionId === sessionId,
      )
    )
      return;
    this.state.reports.push({
      contentId,
      sessionId,
      reason,
      createdAt: Date.now(),
      resolution: 'open',
    });
    const row = this.state.content.find((c) => c.id === contentId);
    if (row) row.version = (row.version ?? 0) + 1;
    if (
      this.state.reports.filter(
        (r) => r.contentId === contentId && r.resolution !== 'resolved',
      ).length >= 3
    ) {
      if (row?.status === 'published') {
        row.status = 'hidden';
      }
    }
    await this.persist();
  }
  private removeIdentity(id: string) {
    // Only an explicit authenticated deletion removes an identity and its records.
    const owned = new Set(
      this.state.content.filter((c) => c.ownerId === id).map((c) => c.id),
    );
    this.state.content = this.state.content.filter((c) => !owned.has(c.id));
    this.state.sessions = this.state.sessions.filter((s) => s.id !== id);
    this.state.credentials = this.state.credentials?.filter(
      (c) => c.sessionId !== id,
    );
    this.state.borrows = this.state.borrows.filter(
      (b) => b.sessionId !== id && !owned.has(b.contentId),
    );
    this.state.reports = this.state.reports.filter(
      (r) => r.sessionId !== id && !owned.has(r.contentId),
    );
    this.state.receipts = this.state.receipts!.filter((r) =>
      this.state.borrows.some((b) => b.id === r.borrowId),
    );
  }
  async forget(id: string) {
    if (this.state.accounts!.some((a) => a.userId === id))
      throw new DomainError('ACCOUNT_PASSWORD_REQUIRED', 403);
    memoryCanvasIdentity(this.state, id);
    this.removeIdentity(id);
    await this.persist();
  }
  async limit(key: string, max: number, expiresAt: number) {
    for (const [k, v] of Object.entries(this.state.limits))
      if (v.expiresAt <= Date.now()) delete this.state.limits[k];
    const bucket = (this.state.limits[key] ??= { count: 0, expiresAt });
    bucket.count += 1;
    await this.persist();
    return bucket.count <= max;
  }
  async reviewQueue() {
    return {
      content: this.state.content
        .filter((c) => c.status === 'pending' || c.status === 'hidden')
        .slice(0, 100),
      receipts: this.state
        .receipts!.filter((r) => r.body && r.status === 'pending')
        .slice(0, 100)
        .flatMap((r) => {
          const b = this.state.borrows.find((b) => b.id === r.borrowId);
          return b
            ? [
                {
                  ...b,
                  id: r.id,
                  receipt: r.body,
                  status: r.status,
                  version: r.version,
                  reviewFlags: r.reviewFlags,
                },
              ]
            : [];
        }),
    };
  }
  async moderate(
    id: string,
    target: 'content' | 'receipt',
    status: 'published' | 'rejected',
  ) {
    const row =
      target === 'content'
        ? this.state.content.find((c) => c.id === id)
        : this.state.receipts!.find((b) => b.id === id);
    if (!row) return false;
    row.status = status;
    row.version = (row.version ?? 0) + 1;
    await this.persist();
    return true;
  }
}
