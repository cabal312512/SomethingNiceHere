import { Hono } from 'hono';
import { idSchema } from '@snh/contracts';
import { DomainError } from '@snh/domain/errors';
import { type Repository } from '@snh/domain';
import { auditEntry } from '@snh/domain/admin';
import {
  normalizeJournalData,
  journalDaySchema,
  journalRangeSchema,
  journalSaveSchema,
  journalAdminQuerySchema,
  journalDeleteSchema as deletion,
} from '@snh/contracts/journal';
import type { ApiEnv } from './security';
import { requireAccount } from './request-account';
import {
  habitatActionSchema,
  normalizeHabitatState,
} from '@snh/contracts/companions';
import { changeHabitat } from '@snh/domain/companion-state';
const saveInput = (value: unknown) => {
  const input = journalSaveSchema.parse(value);
  return { ...input, data: normalizeJournalData(input.data) };
};
export function createJournalApp(repo: Repository) {
  return new Hono<ApiEnv>()
    .use('*', async (c, next) => {
      if (
        c.req.method !== 'GET' &&
        !(await repo.admin.controls()).config.journalEnabled
      )
        throw new DomainError('MODULE_DISABLED', 403);
      await next();
    })
    .get('/habitat/:day', async (c) => {
      const account = c.get('account');
      if (!account) return c.json(null);
      if (c.req.header('x-journal-account') !== account.id)
        throw new DomainError('ACCOUNT_CHANGED', 409);
      const row = await repo.habitats.read(
        account.id,
        journalDaySchema.parse(c.req.param('day')),
      );
      return c.json(
        row ? { ...row, state: normalizeHabitatState(row.state) } : null,
      );
    })
    .post('/habitat/:day', async (c) => {
      const account = requireAccount(c);
      if (c.req.header('x-journal-account') !== account.id)
        throw new DomainError('ACCOUNT_CHANGED', 409);
      if ((await repo.admin.controls()).config.readOnly)
        throw new DomainError('SUBMISSIONS_PAUSED', 403);
      const day = journalDaySchema.parse(c.req.param('day')),
        input = habitatActionSchema.parse(await c.req.json());
      const localToday = new Date(Date.now() - input.offset * 60000)
        .toISOString()
        .slice(0, 10);
      if (day !== localToday) throw new DomainError('HABITAT_PAST_DAY', 403);
      return c.json(
        await repo.habitats.atomic(account.id, day, input.version, (state) =>
          changeHabitat(state, input),
        ),
      );
    })
    .get('/', async (c) => {
      const range = journalRangeSchema.parse(c.req.query());
      const account = c.get('account');
      const { config } = await repo.admin.controls();
      return c.json({
        total: account ? await repo.journal.count(account.id) : 0,
        accountId: account?.id ?? null,
        entries: account
          ? (await repo.journal.list(account.id, range.from, range.to)).map(
              (e) => ({ ...e, data: normalizeJournalData(e.data) }),
            )
          : [],
        writable: !!account && !config.readOnly && config.journalEnabled,
      });
    })
    .get('/random', async (c) => {
      const account = c.get('account');
      if (!account) return c.json(null);
      if (c.req.header('x-journal-account') !== account.id)
        throw new DomainError('ACCOUNT_CHANGED', 409);
      const raw = c.req.query('exclude'),
        exclude = raw ? idSchema.parse(raw) : undefined;
      const entry = await repo.journal.random(account.id, exclude);
      return c.json(
        entry ? { ...entry, data: normalizeJournalData(entry.data) } : null,
      );
    })
    .put('/:day', async (c) => {
      const account = requireAccount(c);
      if (c.req.header('x-journal-account') !== account.id)
        throw new DomainError('ACCOUNT_CHANGED', 409);
      if ((await repo.admin.controls()).config.readOnly)
        throw new DomainError('SUBMISSIONS_PAUSED', 403);
      return c.json(
        await repo.journal.save(
          account.id,
          journalDaySchema.parse(c.req.param('day')),
          saveInput(await c.req.json()),
        ),
      );
    })
    .delete('/:day', async (c) => {
      const account = requireAccount(c);
      if (c.req.header('x-journal-account') !== account.id)
        throw new DomainError('ACCOUNT_CHANGED', 409);
      const { version } = deletion.parse(await c.req.json());
      await repo.journal.remove(
        account.id,
        journalDaySchema.parse(c.req.param('day')),
        version,
      );
      return c.json({ ok: true });
    });
}
export function createJournalAdminApp(repo: Repository) {
  return new Hono<{
    Variables: ApiEnv['Variables'] & {
      admin: import('@snh/contracts/admin').AdminActor;
    };
  }>()
    .use('*', async (c, next) => {
      if (c.get('admin').role !== 'owner')
        throw new DomainError('FORBIDDEN', 403);
      await next();
    })
    .get('/', async (c) => {
      const page = await repo.journal.adminList(
        journalAdminQuerySchema.parse(c.req.query()),
      );
      return c.json({
        ...page,
        items: page.items.map((e) => ({
          ...e,
          data: normalizeJournalData(e.data),
        })),
      });
    })
    .put('/:accountId/:day', async (c) => {
      const accountId = idSchema.parse(c.req.param('accountId')),
        day = journalDaySchema.parse(c.req.param('day'));
      const entry = await repo.journal.save(
        accountId,
        day,
        saveInput(await c.req.json()),
      );
      // Audit metadata only: never duplicate private writing into the general log.
      await repo.admin.audit(
        auditEntry(
          c.get('admin').username,
          'journal.update',
          'journal',
          entry.id,
          null,
          { accountId, day, version: entry.version },
        ),
      );
      return c.json(entry);
    })
    .delete('/:accountId/:day', async (c) => {
      const accountId = idSchema.parse(c.req.param('accountId')),
        day = journalDaySchema.parse(c.req.param('day'));
      const { version } = deletion.parse(await c.req.json());
      await repo.journal.remove(accountId, day, version);
      await repo.admin.audit(
        auditEntry(
          c.get('admin').username,
          'journal.delete',
          'journal',
          undefined,
          null,
          { accountId, day },
        ),
      );
      return c.json({ ok: true });
    });
}
