import { and, eq, gt, inArray, ne } from 'drizzle-orm';
import { createPostgresRepository } from '../packages/database/src/postgres';
import { content, borrows, adminAudit } from '../packages/database/src/schema';
import {
  assessContribution,
  assessText,
  moderationInfo,
} from '../packages/domain/src/moderation';
import { auditEntry } from '../packages/domain/src/admin';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL before rescanning.');
const database = createPostgresRepository(url);
const dryRun = process.argv.includes('--dry-run');
const counts = {
  approved: 0,
  held: 0,
  metadata: 0,
  conflicts: 0,
  preservedManual: 0,
};
try {
  await database.initialize();
  const manual = new Set(
    (
      await database.db
        .select({ target: adminAudit.target, id: adminAudit.targetId })
        .from(adminAudit)
        .where(inArray(adminAudit.action, ['review', 'report.review']))
    ).map((r) => `${r.target}:${r.id}`),
  );
  for (const target of ['content', 'receipt'] as const) {
    let after: string | undefined;
    for (;;) {
      const table = target === 'content' ? content : borrows;
      const rows =
        target === 'content'
          ? await database.db
              .select()
              .from(content)
              .where(
                and(
                  inArray(content.status, ['pending', 'published']),
                  after ? gt(content.id, after) : undefined,
                ),
              )
              .orderBy(content.id)
              .limit(100)
          : await database.db
              .select()
              .from(borrows)
              .where(
                and(
                  inArray(borrows.status, ['pending', 'published']),
                  ne(borrows.receipt, ''),
                  after ? gt(borrows.id, after) : undefined,
                ),
              )
              .orderBy(borrows.id)
              .limit(100);
      if (!rows.length) break;
      after = rows.at(-1)!.id;
      for (const row of rows) {
        const checked =
          'payload' in row
            ? assessContribution(row.payload)
            : assessText(row.receipt);
        const heldByOwner =
          row.status === 'pending' && manual.has(`${target}:${row.id}`);
        const status = heldByOwner ? 'pending' : checked.status;
        if (heldByOwner) counts.preservedManual++;
        const beforeFlags =
          'payload' in row ? (row.payload.reviewFlags ?? []) : row.reviewFlags;
        if (
          status === row.status &&
          JSON.stringify(beforeFlags) === JSON.stringify(checked.reviewFlags)
        )
          continue;
        const action =
          status === row.status
            ? 'auto.rescan'
            : status === 'published'
              ? 'auto.approve'
              : 'auto.hold';
        let changed = dryRun;
        if (!dryRun)
          changed = await database.db.transaction(async (tx) => {
            const values =
              'payload' in row
                ? {
                    status,
                    version: row.version + 1,
                    payload: {
                      ...row.payload,
                      reviewFlags: checked.reviewFlags,
                    },
                  }
                : {
                    status,
                    version: row.version + 1,
                    reviewFlags: checked.reviewFlags,
                  };
            const updated = await tx
              .update(table)
              .set(values)
              .where(and(eq(table.id, row.id), eq(table.version, row.version)))
              .returning({ id: table.id });
            if (!updated.length) return false;
            await tx
              .insert(adminAudit)
              .values(
                auditEntry(
                  'system:rules',
                  action,
                  target,
                  row.id,
                  {
                    status: row.status,
                    version: row.version,
                    flags: beforeFlags,
                  },
                  {
                    status,
                    version: row.version + 1,
                    flags: checked.reviewFlags,
                  },
                  `rules:${moderationInfo.revision}`,
                ),
              );
            return true;
          });
        if (!changed) counts.conflicts++;
        else if (action === 'auto.approve') counts.approved++;
        else if (action === 'auto.hold') counts.held++;
        else counts.metadata++;
      }
    }
  }
  console.info(
    JSON.stringify({ dryRun, rules: moderationInfo.rules, ...counts }),
  );
} finally {
  await database.close();
}
