import { Hono } from 'hono';
import { requireAccount } from './request-account';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain/errors';
import {
  actRelay,
  relayView,
  relayLibrary,
  relayStoryPage,
} from '@snh/domain/relay';
import {
  relayActionSchema,
  relayLibraryQuerySchema,
  relayLocationSchema,
} from '@snh/contracts/relay';
import { idSchema } from '@snh/contracts';
import type { ApiEnv } from './security';

export function createRelayApp(repo: Repository) {
  async function view(accountId?: string) {
    const [state, controls] = await Promise.all([
      repo.relay.read(),
      repo.admin.controls(),
    ]);
    const result = relayView(state, Date.now(), accountId);
    result.featureEnabled = state.settings.enabled;
    result.settings.enabled =
      state.settings.enabled &&
      !controls.config.readOnly &&
      controls.config.submissions;
    return result;
  }
  return new Hono<ApiEnv>()
    .use('*', async (c, next) => {
      c.header('Cache-Control', 'private, no-store');
      c.header('Vary', 'Cookie');
      await next();
    })
    .get('/public', async (c) => c.json(await view()))
    .get('/view', async (c) => c.json(await view(c.get('account')?.id)))
    .get('/stories', async (c) =>
      c.json(
        relayLibrary(
          await repo.relay.read(),
          relayLibraryQuerySchema.parse(c.req.query()),
          c.get('account')?.id,
        ),
      ),
    )
    .get('/stories/:id', async (c) =>
      c.json(
        relayStoryPage(
          await repo.relay.read(),
          idSchema.parse(c.req.param('id')),
          relayLibraryQuerySchema.shape.page.parse(c.req.query('page') ?? '1'),
          c.get('account')?.id,
        ),
      ),
    )
    .post('/action', async (c) => {
      const account = requireAccount(c);
      const action = relayActionSchema.parse(await c.req.json());
      const { config } = await repo.admin.controls();
      if ((config.readOnly || !config.submissions) && action.action !== 'skip')
        throw new DomainError('SUBMISSIONS_PAUSED', 403);
      const session = c.get('session');
      const geo = relayLocationSchema.safeParse(session.geo ?? {});
      const location =
        (session.profile?.origin.mode ?? 'auto') === 'auto' &&
        geo.success &&
        (geo.data.country || geo.data.region)
          ? geo.data
          : null;
      return c.json(
        await repo.relay.atomic((s) => {
          if (!s.settings.enabled) throw new DomainError('RELAY_PAUSED', 403);
          return actRelay(s, account.id, action, Date.now(), {
            username: account.username,
            location,
          });
        }, account.id),
      );
    });
}
