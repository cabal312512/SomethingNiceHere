import type {
  AdminSession,
  AdminQuery,
  AdminItem,
  AdminDetail,
  AdminReport,
  AdminActor,
  AdminChange,
  AdminAction,
  AdminReportAction,
  AdminOverview,
  AuditEntry,
  SiteControls,
  SiteConfig,
  Page,
  DatabaseCatalog,
  DatabaseRows,
  DatabaseQuery,
  DatabaseMutation,
  DatabaseImpact,
} from '@snh/contracts/admin';
import { DomainError } from './errors';
export interface AdminRepository {
  database?: {
    catalog(): Promise<DatabaseCatalog>;
    rows(table: string, query: DatabaseQuery): Promise<DatabaseRows>;
    impact(table: string, input: DatabaseMutation): Promise<DatabaseImpact>;
    mutate(
      actor: AdminActor,
      table: string,
      input: DatabaseMutation,
    ): Promise<void>;
    resetPassword(
      actor: AdminActor,
      id: string,
      revision: string,
      passwordHash: string,
    ): Promise<void>;
  };
  session(hash: string): Promise<AdminSession | undefined>;
  createSession(session: AdminSession): Promise<void>;
  revokeSession(hash: string): Promise<void>;
  revokeAll(actorId: string): Promise<void>;
  audit(entry: AuditEntry): Promise<void>;
  logs(query: AdminQuery): Promise<Page<AuditEntry>>;
  overview(): Promise<AdminOverview>;
  items(query: AdminQuery): Promise<Page<AdminItem>>;
  detail(
    target: 'content' | 'receipt',
    id: string,
  ): Promise<AdminDetail | undefined>;
  moderate(
    actor: AdminActor,
    items: AdminChange[],
    action: AdminAction,
    reason: string,
  ): Promise<void>;
  purge(actor: AdminActor, items: AdminChange[]): Promise<void>;
  reports(query: AdminQuery): Promise<Page<AdminReport>>;
  resolveReports(actor: AdminActor, input: AdminReportAction): Promise<void>;
  controls(): Promise<SiteControls>;
  setControls(
    actor: AdminActor,
    version: number,
    config: SiteConfig,
    reason: string,
  ): Promise<SiteControls>;
}
export function auditEntry(
  actor: string,
  action: string,
  target: string,
  targetId: string | null = null,
  before: unknown = null,
  after: unknown = null,
  reason = '',
): AuditEntry {
  return {
    id: crypto.randomUUID(),
    actor,
    action,
    target,
    targetId,
    before,
    after,
    reason,
    createdAt: Date.now(),
  };
}
export function nextAdminStatus(
  status: AdminItem['status'],
  action: AdminAction,
): AdminItem['status'] {
  const allowed: Record<AdminAction, AdminItem['status'][]> = {
    approve: ['pending'],
    reject: ['pending', 'published', 'hidden'],
    hide: ['published', 'pending'],
    restore: ['hidden', 'rejected', 'deleted'],
    delete: ['pending', 'published', 'hidden', 'rejected'],
    review: ['published', 'hidden', 'rejected'],
  };
  if (!allowed[action].includes(status))
    throw new DomainError('INVALID_TRANSITION', 409);
  return {
    approve: 'published',
    reject: 'rejected',
    hide: 'hidden',
    restore: 'published',
    delete: 'deleted',
    review: 'pending',
  }[action] as AdminItem['status'];
}
export function canAdmin(
  actor: AdminActor,
  permission:
    'read' | 'moderate' | 'controls' | 'sessions' | 'database' | 'purge',
) {
  if (actor.role !== 'owner' && !['read', 'moderate'].includes(permission))
    throw new DomainError('FORBIDDEN', 403);
}
