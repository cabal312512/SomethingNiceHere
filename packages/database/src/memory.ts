import type {
  BorrowRecord,
  ContentRecord,
  ContentStats,
  Feedback,
  Kind,
  Locale,
  ReportReason,
  Session,
  Profile,
  Credential,
} from '@snh/contracts';
import { profileSchema, contentTopics } from '@snh/contracts';
import {
  DomainError,
  publicOrigin,
  reviewFlags,
  assessText,
  type Repository,
} from '@snh/domain';
import { fingerprint } from './fingerprint';
import { createMemoryAdmin } from './admin-memory';
import type {
  AdminSession,
  AuditEntry,
  SiteControls,
} from '@snh/contracts/admin';
export type Store = {
  version: 1;
  seededBatches?: string[];
  sessions: Session[];
  content: ContentRecord[];
  borrows: BorrowRecord[];
  reports: {
    sessionId: string;
    contentId: string;
    reason: ReportReason;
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
  ) {}
  protected async persist(): Promise<void> {}
  async session(hash: string) {
    const credential = this.state.credentials?.find(
      (c) => c.kind === 'browser' && c.tokenHash === hash,
    );
    return this.state.sessions.find(
      (s) => s.tokenHash === hash || s.id === credential?.sessionId,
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
    if (!row) throw new DomainError('SESSION_EXPIRED', 403);
    row.profile = structuredClone(profile);
    for (const content of this.state.content) {
      if (content.ownerId === id) {
        content.topics = contentTopics(content, profile.termLinks);
        content.version = (content.version ?? 0) + 1;
      }
    }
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
      ? this.state.sessions.find((s) => s.id === key.sessionId)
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
  async importContent(id: string, profile: Profile, rows: ContentRecord[]) {
    const identity = this.state.sessions.find((s) => s.id === id);
    if (!identity) throw new DomainError('SESSION_EXPIRED', 403);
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
    identity.profile = profile;
    for (const content of this.state.content) {
      if (content.ownerId === id) {
        content.topics = contentTopics(content, profile.termLinks);
        content.version = (content.version ?? 0) + 1;
      }
    }
    await this.persist();
    return imported;
  }
  async published(kind: Kind, locale: Locale) {
    return this.state.content.filter(
      (c) => c.status === 'published' && c.kind === kind && c.locale === locale,
    );
  }
  async content(id: string) {
    return this.state.content.find((c) => c.id === id);
  }
  async insertContent(content: ContentRecord) {
    this.state.content.push(content);
    await this.persist();
  }
  async own(sessionId: string) {
    return this.state.content.filter((c) => c.ownerId === sessionId).reverse();
  }
  async removeContent(id: string, sessionId: string) {
    if (!this.state.content.some((c) => c.id === id && c.ownerId === sessionId))
      return false;
    this.state.content = this.state.content.filter((c) => c.id !== id);
    this.state.borrows = this.state.borrows.filter((b) => b.contentId !== id);
    this.state.reports = this.state.reports.filter((r) => r.contentId !== id);
    await this.persist();
    return true;
  }
  async feedback(contentId: string, sessionId: string, input: Feedback) {
    const existing = this.state.borrows.find(
      (b) => b.contentId === contentId && b.sessionId === sessionId,
    );
    if (input.action === 'complete' && !existing)
      throw new DomainError('BORROW_FIRST', 409);
    if (existing) {
      existing.version = (existing.version ?? 0) + 1;
      existing.completed ||= input.action !== 'borrow';
      if (input.receipt && input.action !== 'borrow') {
        existing.receipt = input.receipt;
        existing.status = assessText(input.receipt).status;
      }
    } else
      this.state.borrows.push({
        id: crypto.randomUUID(),
        contentId,
        sessionId,
        completed: input.action === 'helpful',
        receipt: input.action === 'helpful' ? input.receipt : '',
        status: assessText(input.action === 'helpful' ? input.receipt : '')
          .status,
        createdAt: Date.now(),
      });
    await this.persist();
  }
  async stats(contentId: string): Promise<ContentStats> {
    const rows = this.state.borrows.filter((b) => b.contentId === contentId);
    return {
      borrowed: rows.length,
      completed: rows.filter((b) => b.completed).length,
      receipts: await Promise.all(
        rows
          .filter((b) => b.receipt && b.status === 'published')
          .slice(-20)
          .map(async (b) => {
            const { profile, geo } = await this.profile(b.sessionId);
            return {
              id: b.id,
              body: b.receipt,
              origin: publicOrigin(profile, geo),
            };
          }),
      ),
    };
  }
  async report(contentId: string, sessionId: string, reason: ReportReason) {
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
  }
  async forget(id: string) {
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
      receipts: this.state.borrows
        .filter((b) => b.receipt && b.status === 'pending')
        .slice(0, 100)
        .map((b) => ({ ...b, reviewFlags: reviewFlags(b.receipt) })),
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
        : this.state.borrows.find((b) => b.id === id);
    if (!row) return false;
    row.status = status;
    row.version = (row.version ?? 0) + 1;
    await this.persist();
    return true;
  }
}
