import { Hono } from 'hono';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain';
import { actRelay, relayView } from '@snh/domain/relay';
import { relayActionSchema } from '@snh/contracts/relay';
import type { ApiEnv } from './security';

export function createRelayApp(repo: Repository) {
  async function view(accountId?: string) {
    const [state, controls] = await Promise.all([
      repo.relay.read(),
      repo.admin.controls(),
    ]);
    const result = relayView(state, Date.now(), accountId);
    result.settings.enabled =
      state.settings.enabled &&
      !controls.config.readOnly &&
      controls.config.submissions;
    return result;
  }
  return new Hono<ApiEnv>()
    .get('/public', async (c) => c.json(await view()))
    .get('/view', async (c) => c.json(await view(c.get('account')?.id)))
    .post('/action', async (c) => {
      const account = c.get('account');
      if (!account || !c.get('login'))
        throw new DomainError('ACCOUNT_REQUIRED', 403);
      const action = relayActionSchema.parse(await c.req.json());
      const { config } = await repo.admin.controls();
      if ((config.readOnly || !config.submissions) && action.action !== 'skip')
        throw new DomainError('SUBMISSIONS_PAUSED', 403);
      if (action.action === 'start') {
        const day = Math.floor(Date.now() / 86400000);
        if (
          !(await repo.limit(
            `relay-start:${account.id}:${day}`,
            6,
            (day + 1) * 86400000,
          ))
        )
          throw new DomainError('RATE_LIMITED', 429);
      }
      return c.json(
        await repo.relay.atomic(
          (s) => actRelay(s, account.id, action, Date.now()),
          account.id,
        ),
      );
    });
}
