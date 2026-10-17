import { and, desc, eq, lte, sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { DomainError } from '@snh/domain/errors';
import {
  auditEntry,
  canAdmin,
  nextAdminStatus,
  type AdminRepository,
} from '@snh/domain/admin';
import {
  siteConfigSchema,
  type AdminItem,
  type AdminQuery,
  type AdminReport,
  type Page,
} from '@snh/contracts/admin';
import * as s from './schema';
import { snapshot } from './admin-shared';
import { createDatabaseAdmin } from './database-admin';
import { provenanceSql } from './provenance';

// A common projection keeps server-side filtering/paging identical for posts and receipts.
const posts = sql`select c.id, 'content' as target, c.kind, c.locale,
  c.payload->>'title' as title, c.payload->>'body' as body, coalesce(c.payload->>'bug','') as bug,
  c.status, c.version, c.created_at as "createdAt", c.available_at as "availableAt",
  coalesce(left(c.owner_id::text,8),'') as "ownerRef", coalesce(a.username,'') as "authorUsername",
  coalesce((c.payload->>'seed')::boolean,false) as seed,
  coalesce(c.payload->'reviewFlags','[]'::jsonb) as flags,
  (select count(*)::int from reports r where r.content_id=c.id and r.resolution='open') as reports,
  c.payload - array['title','body','bug','reviewFlags','seed'] as metadata,
  ${provenanceSql('public.content', 'c')} as provenance from content c
  left join accounts a on a.user_id=c.owner_id`;
const receipts = sql`select r.id, 'receipt' as target, c.kind, c.locale,
 c.payload->>'title' as title,r.body,'' as bug,r.status,r.version,
 r.created_at as "createdAt",r.created_at as "availableAt",left(b.session_id::text,8) as "ownerRef",
 coalesce(a.username,'') as "authorUsername",
 false as seed,r.review_flags as flags,0 as reports,
 jsonb_build_object('contentId',b.content_id,'completed',b.completed,'borrowId',b.id) as metadata,
 ${provenanceSql('public.receipts', 'r')} as provenance
 from receipts r join borrows b on b.id=r.borrow_id join content c on c.id=b.content_id
 left join accounts a on a.user_id=b.session_id`;
const all = sql`${posts} union all ${receipts}`;
const escaped = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;
const item = (row: Record<string, unknown>): AdminItem =>
  ({
    ...row,
    version: Number(row.version),
    createdAt: Number(row.createdAt),
    availableAt: Number(row.availableAt),
    reports: Number(row.reports),
  }) as AdminItem;
const order = (q: AdminQuery) =>
  q.sort === 'oldest'
    ? sql`i."createdAt" asc, i.id`
    : q.sort === 'reports'
      ? sql`i.reports desc, i."createdAt" desc, i.id`
      : q.sort === 'risk'
        ? sql`jsonb_array_length(i.flags) desc, i."createdAt" desc, i.id`
        : sql`i."createdAt" desc, i.id`;
function filter(q: AdminQuery): SQL {
  const clauses: SQL[] = [sql`true`];
  if (q.status !== 'all') clauses.push(sql`i.status=${q.status}`);
  if (q.kind) clauses.push(sql`i.kind=${q.kind}`);
  if (q.q)
    clauses.push(
      sql`concat_ws(' ',i.id::text,i.title,i.body,i.bug) ilike ${escaped(q.q)}`,
    );
  if (q.from !== undefined) clauses.push(sql`i."createdAt">=${q.from}`);
  if (q.to !== undefined) clauses.push(sql`i."createdAt"<=${q.to}`);
  if (q.risk === 'flagged') clauses.push(sql`jsonb_array_length(i.flags)>0`);
  if (q.reported !== 'all')
    clauses.push(
      sql`i.target='content' and exists(select 1 from reports r where r.content_id=i.id and r.resolution=${q.reported})`,
    );
  return sql.join(clauses, sql` and `);
}
export function createPostgresAdmin(db: PostgresJsDatabase): AdminRepository {
  const ensureControls = async () => {
    await db
      .insert(s.siteControls)
      .values({ id: 1, config: siteConfigSchema.parse({}) })
      .onConflictDoNothing();
  };
  const page = <T>(items: T[], total: number, q: AdminQuery): Page<T> => ({
    items,
    total,
    page: q.page,
    limit: q.limit,
  });
  const reportSource = sql`select r.content_id as "contentId", left(r.session_id::text,8) as "reporterRef",
    coalesce(a.username,'') as "reporterUsername",
    r.reason, r.created_at as "createdAt", r.resolution, r.resolved_at as "resolvedAt",
    c.payload->>'title' as title, c.kind, c.status, c.version from reports r join content c on c.id=r.content_id
    left join accounts a on a.user_id=r.session_id`;
  const reportRow = (row: Record<string, unknown>) =>
    ({
      ...row,
      createdAt: Number(row.createdAt),
      version: Number(row.version),
      resolvedAt: row.resolvedAt == null ? null : Number(row.resolvedAt),
    }) as AdminReport;
  const repo: AdminRepository = {
    database: createDatabaseAdmin(db),
    async session(hash) {
      const [row] = await db
        .select()
        .from(s.adminSessions)
        .where(eq(s.adminSessions.tokenHash, hash));
      return row;
    },
    async createSession(row) {
      await db.transaction(async (tx) => {
        await tx
          .delete(s.adminSessions)
          .where(lte(s.adminSessions.expiresAt, Date.now()));
        await tx.insert(s.adminSessions).values(row);
      });
    },
    async revokeSession(hash) {
      await db
        .delete(s.adminSessions)
        .where(eq(s.adminSessions.tokenHash, hash));
    },
    async revokeAll(id) {
      await db
        .delete(s.adminSessions)
        .where(sql`${s.adminSessions.actor}->>'id'=${id}`);
    },
    async audit(entry) {
      await db.insert(s.adminAudit).values(entry);
    },
    async logs(q) {
      const where = and(
        q.q
          ? sql`concat_ws(' ',${s.adminAudit.actor},${s.adminAudit.action},${s.adminAudit.targetId},${s.adminAudit.reason}) ilike ${escaped(q.q)}`
          : undefined,
        q.from !== undefined
          ? sql`${s.adminAudit.createdAt}>=${q.from}`
          : undefined,
        q.to !== undefined
          ? sql`${s.adminAudit.createdAt}<=${q.to}`
          : undefined,
      );
      const [rows, counts] = await Promise.all([
        db
          .select()
          .from(s.adminAudit)
          .where(where)
          .orderBy(desc(s.adminAudit.createdAt), s.adminAudit.id)
          .limit(q.limit)
          .offset((q.page - 1) * q.limit),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(s.adminAudit)
          .where(where),
      ]);
      return page(rows, Number(counts[0]?.n ?? 0), q);
    },
    async controls() {
      await ensureControls();
      const [row] = await db
        .select()
        .from(s.siteControls)
        .where(eq(s.siteControls.id, 1));
      return {
        version: row!.version,
        config: siteConfigSchema.parse(row!.config),
      };
    },
    async setControls(actor, version, config, reason) {
      await ensureControls();
      return db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(s.siteControls)
          .where(eq(s.siteControls.id, 1))
          .for('update');
        if (!row || row.version !== version)
          throw new DomainError('VERSION_CONFLICT', 409);
        const previous = { version: row.version, config: row.config };
        const next = { version: version + 1, config };
        await tx
          .update(s.siteControls)
          .set({
            ...next,
            provenance: {
              ...row.provenance,
              adminEdited: true,
              editedAt: Date.now(),
            },
          })
          .where(eq(s.siteControls.id, 1));
        await tx
          .insert(s.adminAudit)
          .values(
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
        return next;
      });
    },
    async items(q) {
      const source = q.target === 'content' ? posts : receipts;
      const where = filter(q);
      const [rows, counts] = await Promise.all([
        db.execute(
          sql`select * from (${source}) i where ${where} order by ${order(q)} limit ${q.limit} offset ${(q.page - 1) * q.limit}`,
        ),
        db.execute(
          sql`select count(*)::int as n from (${source}) i where ${where}`,
        ),
      ]);
      return page(rows.map(item), Number(counts[0]?.n ?? 0), q);
    },
    async detail(target, id) {
      const [row] = await db.execute(
        sql`select * from (${target === 'content' ? posts : receipts}) i where i.id=${id}::uuid`,
      );
      if (!row) return undefined;
      const [reports, history] = await Promise.all([
        target === 'content'
          ? db.execute(
              sql`select * from (${reportSource}) r where r."contentId"=${id}::uuid order by r."createdAt" desc limit 100`,
            )
          : Promise.resolve([]),
        db
          .select()
          .from(s.adminAudit)
          .where(
            and(eq(s.adminAudit.target, target), eq(s.adminAudit.targetId, id)),
          )
          .orderBy(desc(s.adminAudit.createdAt))
          .limit(100),
      ]);
      return { item: item(row), reports: reports.map(reportRow), history };
    },
    async moderate(actor, changes, action, reason) {
      if (
        new Set(changes.map((c) => `${c.target}:${c.id}`)).size !==
        changes.length
      )
        throw new DomainError('INVALID_INPUT', 400);
      await db.transaction(async (tx) => {
        // Stable locking order also prevents deadlocks between overlapping bulk actions.
        for (const change of [...changes].sort((a, b) =>
          a.id.localeCompare(b.id),
        )) {
          const table = change.target === 'content' ? s.content : s.receipts;
          const [row] = await tx
            .select({
              id: table.id,
              status: table.status,
              version: table.version,
            })
            .from(table)
            .where(eq(table.id, change.id))
            .for('update');
          if (!row) throw new DomainError('NOT_FOUND', 404);
          if (row.version !== change.version)
            throw new DomainError('VERSION_CONFLICT', 409);
          const next = {
            status: nextAdminStatus(row.status, action),
            version: row.version + 1,
          };
          await tx
            .update(table)
            .set(next)
            .where(
              and(eq(table.id, change.id), eq(table.version, change.version)),
            );
          await tx
            .insert(s.adminAudit)
            .values(
              auditEntry(
                actor.username,
                action,
                change.target,
                change.id,
                snapshot(row),
                next,
                reason,
              ),
            );
        }
      });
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
      await db.transaction(async (tx) => {
        const ordered = [...changes].sort(
          (a, b) =>
            a.target.localeCompare(b.target) || a.id.localeCompare(b.id),
        );
        // Validate and lock the whole batch before removing anything.
        for (const change of ordered) {
          const table = change.target === 'content' ? s.content : s.receipts;
          const [row] = await tx
            .select()
            .from(table)
            .where(eq(table.id, change.id))
            .for('update');
          if (!row) throw new DomainError('NOT_FOUND', 404);
          if (row.version !== change.version)
            throw new DomainError('VERSION_CONFLICT', 409);
          if (row.status !== 'deleted')
            throw new DomainError('INVALID_TRANSITION', 409);
        }
        const erased = new Set(changes.map((c) => c.id));
        for (const change of ordered.filter((c) => c.target === 'content')) {
          const children = await tx
            .select({ id: s.borrows.id })
            .from(s.borrows)
            .where(eq(s.borrows.contentId, change.id))
            .for('update');
          for (const row of children) erased.add(row.id);
          const notes = await tx
            .select({ id: s.receipts.id })
            .from(s.receipts)
            .innerJoin(s.borrows, eq(s.receipts.borrowId, s.borrows.id))
            .where(eq(s.borrows.contentId, change.id));
          for (const row of notes) erased.add(row.id);
          await tx.delete(s.content).where(eq(s.content.id, change.id));
          // Foreign keys remove the associated interactions and reports.
        }
        for (const change of ordered.filter((c) => c.target === 'receipt'))
          await tx.delete(s.receipts).where(eq(s.receipts.id, change.id));
        // Include database-editor snapshots and composite report identifiers.
        // A purge deliberately leaves no audit copy of the erased records.
        const ids = sql.join(
          [...erased].map((id) => sql`${id}`),
          sql`, `,
        );
        await tx.execute(sql`delete from admin_audit a where exists (
          select 1 from unnest(array[${ids}]::text[]) erased(id)
          where strpos(concat_ws(' ',a.target_id,a.before::text,a.after::text,a.reason),erased.id)>0
        )`);
      });
    },
    async reports(q) {
      const conditions: SQL[] = [sql`true`];
      if (q.reported !== 'all')
        conditions.push(sql`r.resolution=${q.reported}`);
      if (q.kind) conditions.push(sql`r.kind=${q.kind}`);
      if (q.status !== 'all') conditions.push(sql`r.status=${q.status}`);
      if (q.q)
        conditions.push(
          sql`concat_ws(' ',r."contentId"::text,r.title,r.reason) ilike ${escaped(q.q)}`,
        );
      if (q.from !== undefined) conditions.push(sql`r."createdAt">=${q.from}`);
      if (q.to !== undefined) conditions.push(sql`r."createdAt"<=${q.to}`);
      const where = sql.join(conditions, sql` and `);
      const [rows, counts] = await Promise.all([
        db.execute(
          sql`select * from (${reportSource}) r where ${where} order by r."createdAt" desc,r."contentId",r."reporterRef" limit ${q.limit} offset ${(q.page - 1) * q.limit}`,
        ),
        db.execute(
          sql`select count(*)::int as n from (${reportSource}) r where ${where}`,
        ),
      ]);
      return page(rows.map(reportRow), Number(counts[0]?.n ?? 0), q);
    },
    async resolveReports(actor, input) {
      await db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(s.content)
          .where(eq(s.content.id, input.id))
          .for('update');
        if (!row) throw new DomainError('NOT_FOUND', 404);
        if (row.version !== input.version)
          throw new DomainError('VERSION_CONFLICT', 409);
        const resolved = await tx
          .update(s.reports)
          .set({ resolution: 'resolved', resolvedAt: Date.now() })
          .where(
            and(
              eq(s.reports.contentId, input.id),
              eq(s.reports.resolution, 'open'),
            ),
          )
          .returning({ id: s.reports.contentId });
        if (!resolved.length) throw new DomainError('VERSION_CONFLICT', 409);
        const unchanged =
          input.action === 'ignore' ||
          (input.action === 'hide' && row.status === 'hidden') ||
          (input.action === 'review' && row.status === 'pending');
        const next = {
          status: unchanged
            ? row.status
            : nextAdminStatus(
                row.status,
                input.action === 'ignore' ? 'review' : input.action,
              ),
          version: row.version + 1,
        };
        await tx.update(s.content).set(next).where(eq(s.content.id, input.id));
        await tx
          .insert(s.adminAudit)
          .values(
            auditEntry(
              actor.username,
              `report.${input.action}`,
              'content',
              input.id,
              { ...snapshot(row), openReports: resolved.length },
              { ...next, openReports: 0 },
              input.reason,
            ),
          );
      });
    },
    async overview() {
      const since = Date.now() - 86400000;
      const [counts, modules, auditCounts, openReports, controls, recent] =
        await Promise.all([
          db.execute(sql`select count(*) filter(where i."createdAt">${since} and not i.seed)::int as recent,
          count(*) filter(where i.status='pending')::int as pending,
          count(*) filter(where i.status='pending' and jsonb_array_length(i.flags)>0)::int as flagged from (${all}) i`),
          db.execute(
            sql`select i.kind,count(*) filter(where i.target='content' and i.status<>'deleted')::int as total,count(*) filter(where i.status='pending')::int as pending from (${all}) i group by i.kind`,
          ),
          db.execute(
            sql`select count(*) filter(where action='approve')::int as approved,count(*) filter(where action in ('reject','report.reject'))::int as rejected from admin_audit where created_at>${since}`,
          ),
          db.execute(
            sql`select count(*)::int as n from reports where resolution='open'`,
          ),
          repo.controls(),
          db
            .select()
            .from(s.adminAudit)
            .orderBy(desc(s.adminAudit.createdAt))
            .limit(8),
        ]);
      return {
        recentSubmissions: Number(counts[0]?.recent ?? 0),
        pending: Number(counts[0]?.pending ?? 0),
        flagged: Number(counts[0]?.flagged ?? 0),
        approved: Number(auditCounts[0]?.approved ?? 0),
        rejected: Number(auditCounts[0]?.rejected ?? 0),
        openReports: Number(openReports[0]?.n ?? 0),
        modules: ['borrow', 'found', 'patch', 'letter'].map((kind) => {
          const m = modules.find((m) => m.kind === kind);
          return {
            kind,
            total: Number(m?.total ?? 0),
            pending: Number(m?.pending ?? 0),
          };
        }),
        controls,
        recent,
      };
    },
  };
  return repo;
}
