import type { Store } from './memory';
import type { AdminRepository } from '@snh/domain/admin';
import { auditEntry, nextAdminStatus, canAdmin } from '@snh/domain/admin';
import { DomainError } from '@snh/domain/errors';
import {
  siteConfigSchema,
  type AdminReport,
  type AdminQuery,
} from '@snh/contracts/admin';
import type { BorrowRecord } from '@snh/contracts';
import { contentItem, receiptItem, paginate, snapshot } from './admin-shared';

export function createMemoryAdmin(
  state: () => Store,
  persist: () => Promise<void>,
): AdminRepository {
  const audits = () => (state().adminAudit ??= []);
  const username = (userId?: string | null) =>
    userId
      ? state().accounts?.find((a) => a.userId === userId)?.username
      : undefined;
  const controls = () => {
    const stored = (state().siteControls ??= {
      version: 0,
      config: siteConfigSchema.parse({}),
    });
    return { ...stored, config: siteConfigSchema.parse(stored.config) };
  };
  const reports = (): AdminReport[] =>
    state().reports.flatMap((r) => {
      const c = state().content.find((c) => c.id === r.contentId);
      return c
        ? [
            {
              contentId: r.contentId,
              reporterRef: r.sessionId.slice(0, 8),
              reporterUsername: username(r.sessionId),
              reason: r.reason,
              createdAt: r.createdAt ?? 0,
              resolution: r.resolution ?? 'open',
              resolvedAt: r.resolvedAt ?? null,
              title: c.title,
              kind: c.kind,
              status: c.status,
              version: c.version ?? 0,
            },
          ]
        : [];
    });
  const receiptRows = (): BorrowRecord[] =>
    state().receipts!.flatMap((r) => {
      const b = state().borrows.find((b) => b.id === r.borrowId);
      return b
        ? [
            {
              ...b,
              id: r.id,
              receipt: r.body,
              status: r.status,
              reviewFlags: r.reviewFlags,
              createdAt: r.createdAt,
              version: r.version,
              provenance: r.provenance,
            },
          ]
        : [];
    });
  const items = (q?: AdminQuery) => {
    const allReports = reports();
    let rows =
      q?.target === 'receipt'
        ? receiptRows().flatMap((b) => {
            const parent = state().content.find((c) => c.id === b.contentId);
            return parent
              ? [receiptItem(b, parent, username(b.sessionId))]
              : [];
          })
        : state().content.map((c) =>
            contentItem(
              c,
              allReports.filter(
                (r) => r.contentId === c.id && r.resolution === 'open',
              ).length,
              username(c.ownerId),
            ),
          );
    if (!q) return rows;
    const text = q.q.toLocaleLowerCase();
    rows = rows.filter(
      (r) =>
        (q.status === 'all' || r.status === q.status) &&
        (!q.kind || r.kind === q.kind) &&
        (!text ||
          [r.id, r.title, r.body, r.bug]
            .join('\n')
            .toLocaleLowerCase()
            .includes(text)) &&
        (q.from === undefined || r.createdAt >= q.from) &&
        (q.to === undefined || r.createdAt <= q.to) &&
        (q.risk === 'all' || r.flags.length > 0) &&
        (q.reported === 'all' ||
          allReports.some(
            (p) => p.contentId === r.id && p.resolution === q.reported,
          )),
    );
    return rows.sort(
      (a, b) =>
        (q.sort === 'reports'
          ? b.reports - a.reports
          : q.sort === 'risk'
            ? b.flags.length - a.flags.length
            : 0) ||
        (q.sort === 'oldest'
          ? a.createdAt - b.createdAt
          : b.createdAt - a.createdAt) ||
        a.id.localeCompare(b.id),
    );
  };
  const repo: AdminRepository = {
    async session(hash) {
      return state().adminSessions?.find((s) => s.tokenHash === hash);
    },
    async createSession(session) {
      state().adminSessions = (state().adminSessions ?? []).filter(
        (s) => s.expiresAt > Date.now(),
      );
      state().adminSessions!.push(session);
      await persist();
    },
    async revokeSession(hash) {
      state().adminSessions = state().adminSessions?.filter(
        (s) => s.tokenHash !== hash,
      );
      await persist();
    },
    async revokeAll(id) {
      state().adminSessions = state().adminSessions?.filter(
        (s) => s.actor.id !== id,
      );
      await persist();
    },
    async audit(entry) {
      audits().push(entry);
      await persist();
    },
    async logs(q) {
      return paginate(
        audits()
          .filter(
            (a) =>
              (!q.q ||
                [a.actor, a.action, a.targetId, a.reason]
                  .join(' ')
                  .toLowerCase()
                  .includes(q.q.toLowerCase())) &&
              (q.from === undefined || a.createdAt >= q.from) &&
              (q.to === undefined || a.createdAt <= q.to),
          )
          .sort((a, b) => b.createdAt - a.createdAt),
        q,
      );
    },
    async controls() {
      return structuredClone(controls());
    },
    async setControls(actor, version, config, reason) {
      const previous = controls();
      if (previous.version !== version)
        throw new DomainError('VERSION_CONFLICT', 409);
      const next = { version: version + 1, config: structuredClone(config) };
      audits().push(
        auditEntry(
          actor.username,
          'controls.update',
          'site',
          '1',
          previous,
          next,
          reason,
        ),
      );
      state().siteControls = next;
      await persist();
      return structuredClone(next);
    },
    async items(q) {
      return structuredClone(paginate(items(q), q));
    },
    async detail(target, id) {
      const row =
        target === 'content'
          ? state().content.find((c) => c.id === id)
          : receiptRows().find((b) => b.id === id);
      if (!row) return undefined;
      const parent =
        'contentId' in row
          ? state().content.find((c) => c.id === row.contentId)
          : undefined;
      const related = reports().filter((r) => r.contentId === id);
      const item =
        'contentId' in row
          ? parent && receiptItem(row, parent, username(row.sessionId))
          : contentItem(
              row,
              related.filter((r) => r.resolution === 'open').length,
              username(row.ownerId),
            );
      return item
        ? structuredClone({
            item,
            reports: related,
            history: audits()
              .filter((a) => a.targetId === id)
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, 100),
          })
        : undefined;
    },
    async moderate(actor, changes, action, reason) {
      if (
        new Set(changes.map((c) => `${c.target}:${c.id}`)).size !==
        changes.length
      )
        throw new DomainError('INVALID_INPUT', 400);
      // Validate the entire batch before any mutation, matching PostgreSQL transactions.
      const prepared = changes.map((c) => {
        const row = (
          c.target === 'content' ? state().content : state().receipts!
        ).find((r) => r.id === c.id);
        if (!row) throw new DomainError('NOT_FOUND', 404);
        if ((row.version ?? 0) !== c.version)
          throw new DomainError('VERSION_CONFLICT', 409);
        return {
          row,
          change: c,
          status: nextAdminStatus(row.status, action),
          before: snapshot(row),
        };
      });
      for (const { row, change, status, before } of prepared) {
        row.status = status;
        row.version = change.version + 1;
        audits().push(
          auditEntry(
            actor.username,
            action,
            change.target,
            change.id,
            before,
            snapshot(row),
            reason,
          ),
        );
      }
      await persist();
    },
    async purge(actor, changes) {
      canAdmin(actor, 'purge');
      if (
        !changes.length ||
        changes.length > 30 ||
        new Set(changes.map((c) => `${c.target}:${c.id}`)).size !==
          changes.length
      )
        throw new DomainError('INVALID_INPUT', 400);
      for (const change of changes) {
        const row = (
          change.target === 'content' ? state().content : state().receipts!
        ).find((r) => r.id === change.id);
        if (!row) throw new DomainError('NOT_FOUND', 404);
        if ((row.version ?? 0) !== change.version)
          throw new DomainError('VERSION_CONFLICT', 409);
        if (row.status !== 'deleted')
          throw new DomainError('INVALID_TRANSITION', 409);
      }
      const posts = new Set(
        changes.filter((c) => c.target === 'content').map((c) => c.id),
      );
      const erased = new Set(changes.map((c) => c.id));
      for (const row of state().borrows)
        if (posts.has(row.contentId)) erased.add(row.id);
      state().content = state().content.filter((c) => !posts.has(c.id));
      state().receipts = state().receipts!.filter((r) => {
        if (erased.has(r.id) || erased.has(r.borrowId)) {
          erased.add(r.id);
          return false;
        }
        return true;
      });
      state().borrows = state().borrows.filter((b) => !posts.has(b.contentId));
      state().reports = state().reports.filter((r) => !posts.has(r.contentId));
      state().adminAudit = audits().filter(
        (a) => ![...erased].some((id) => JSON.stringify(a).includes(id)),
      );
      await persist();
    },
    async reports(q) {
      return paginate(
        reports()
          .filter(
            (r) =>
              (q.reported === 'all' || r.resolution === q.reported) &&
              (!q.kind || r.kind === q.kind) &&
              (q.status === 'all' || r.status === q.status) &&
              (!q.q ||
                [r.title, r.contentId, r.reason]
                  .join(' ')
                  .toLowerCase()
                  .includes(q.q.toLowerCase())) &&
              (q.from === undefined || r.createdAt >= q.from) &&
              (q.to === undefined || r.createdAt <= q.to),
          )
          .sort((a, b) => b.createdAt - a.createdAt),
        q,
      );
    },
    async resolveReports(actor, input) {
      const row = state().content.find((c) => c.id === input.id);
      if (!row) throw new DomainError('NOT_FOUND', 404);
      if ((row.version ?? 0) !== input.version)
        throw new DomainError('VERSION_CONFLICT', 409);
      const open = state().reports.filter(
        (r) => r.contentId === input.id && r.resolution !== 'resolved',
      );
      if (!open.length) throw new DomainError('VERSION_CONFLICT', 409);
      const before = { ...snapshot(row), openReports: open.length };
      if (
        input.action !== 'ignore' &&
        !(input.action === 'hide' && row.status === 'hidden') &&
        !(input.action === 'review' && row.status === 'pending')
      )
        row.status = nextAdminStatus(row.status, input.action);
      row.version = input.version + 1;
      for (const r of open) {
        r.resolution = 'resolved';
        r.resolvedAt = Date.now();
      }
      audits().push(
        auditEntry(
          actor.username,
          `report.${input.action}`,
          'content',
          input.id,
          before,
          { ...snapshot(row), openReports: 0 },
          input.reason,
        ),
      );
      await persist();
    },
    async overview() {
      const all = [
        ...items(),
        ...receiptRows().flatMap((b) => {
          const p = state().content.find((c) => c.id === b.contentId);
          return p ? [receiptItem(b, p, username(b.sessionId))] : [];
        }),
      ];
      const recent = audits().filter(
        (a) => a.createdAt > Date.now() - 86400000,
      );
      return {
        recentSubmissions: all.filter(
          (c) => c.createdAt > Date.now() - 86400000 && !c.seed,
        ).length,
        pending: all.filter((c) => c.status === 'pending').length,
        approved: recent.filter((a) => a.action === 'approve').length,
        rejected: recent.filter(
          (a) => a.action === 'reject' || a.action === 'report.reject',
        ).length,
        flagged: all.filter((c) => c.flags.length && c.status === 'pending')
          .length,
        openReports: reports().filter((r) => r.resolution === 'open').length,
        modules: ['borrow', 'found', 'patch', 'letter'].map((kind) => ({
          kind,
          total: all.filter(
            (c) =>
              c.kind === kind &&
              c.target === 'content' &&
              c.status !== 'deleted',
          ).length,
          pending: all.filter((c) => c.kind === kind && c.status === 'pending')
            .length,
        })),
        controls: await repo.controls(),
        recent: audits().slice(-8).reverse(),
      };
    },
  };
  return repo;
}
