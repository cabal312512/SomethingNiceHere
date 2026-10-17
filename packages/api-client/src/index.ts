import { hc } from 'hono/client';
import type { AppType } from '@snh/api';
import type {
  Contribution,
  Discover,
  Feedback,
  ReportReason,
  Profile,
  Contribution as ImportedContribution,
} from '@snh/contracts';

import { read, requestJson, type JsonRequestOptions } from './http';
import { write, identityRead, invalidateSession } from './session';
export { ApiError } from './http';

function identityGet<T>(path: string, accountId?: string) {
  return identityRead(() =>
    requestJson<T>(path, {
      headers: accountId ? { 'X-Journal-Account': accountId } : undefined,
    }),
  );
}
function mutate<T>(
  path: string,
  body: unknown,
  options: JsonRequestOptions = {},
) {
  return write((csrf) =>
    requestJson<T>(path, {
      method: 'POST',
      ...options,
      body,
      headers: { ...csrf, ...options.headers },
    }),
  );
}
const accountRead = <T>(path: string) => identityGet<T>('account/' + path);
async function accountWrite<T = { ok: boolean }>(
  path: string,
  json: unknown = {},
  method = 'POST',
  change = false,
): Promise<T> {
  const result = await mutate<T>(
    'account/' + path,
    method === 'DELETE' ? undefined : json,
    { method },
  );
  if (change) invalidateSession();
  return result;
}
const journalOwner = (accountId: string) => ({
  'X-Journal-Account': accountId,
});
const client = () =>
  hc<AppType>(window.location.origin, { init: { credentials: 'same-origin' } });
type SuccessBody<T extends Response> = Exclude<
  Awaited<ReturnType<T['json']>>,
  { error: unknown }
>;
async function unwrap<T extends Response>(
  response: Promise<T>,
): Promise<SuccessBody<T>> {
  const r = await response;
  return await read<SuccessBody<T>>(r);
}

export const api = {
  canvasTicket: () => mutate<{ ticket: string }>('canvas/ticket', {}),
  habitat: (day: string, accountId: string) =>
    identityGet<import('@snh/contracts/companions').HabitatRecord | null>(
      'journal/habitat/' + day,
      accountId,
    ),
  habitatAction: (
    day: string,
    input: import('@snh/contracts/companions').HabitatAction,
    accountId: string,
  ) =>
    mutate<import('@snh/contracts/companions').HabitatRecord>(
      'journal/habitat/' + day,
      input,
      { keepalive: true, headers: journalOwner(accountId) },
    ),
  journalRandom: (accountId: string, exclude?: string) =>
    identityGet<import('@snh/contracts/journal').JournalEntry | null>(
      'journal/random' +
        (exclude ? '?' + new URLSearchParams({ exclude }) : ''),
      accountId,
    ),
  journal: (from: string, to: string) =>
    identityGet<import('@snh/contracts/journal').JournalView>(
      'journal?' + new URLSearchParams({ from, to }),
    ),
  journalSave: (
    day: string,
    input: import('@snh/contracts/journal').JournalSave,
    accountId: string,
  ) =>
    mutate<import('@snh/contracts/journal').JournalEntry>(
      'journal/' + day,
      input,
      { method: 'PUT', headers: journalOwner(accountId) },
    ),
  journalDelete: (day: string, version: number, accountId: string) =>
    mutate<{ ok: boolean }>(
      'journal/' + day,
      { version },
      { method: 'DELETE', headers: journalOwner(accountId) },
    ),
  relayPublic: () =>
    requestJson<import('@snh/contracts/relay').RelayView>('relay/public'),
  relayView: () =>
    identityGet<import('@snh/contracts/relay').RelayView>('relay/view'),
  relayAction: (action: import('@snh/contracts/relay').RelayAction) =>
    mutate<import('@snh/contracts/relay').RelayView>('relay/action', action),
  relayLibrary: (page = 1) =>
    identityGet<import('@snh/contracts/relay').RelayLibrary>(
      'relay/stories?' + new URLSearchParams({ page: String(page) }),
    ),
  relayStory: (id: string, page = 1) =>
    identityGet<import('@snh/contracts/relay').RelayStoryPage>(
      'relay/stories/' + encodeURIComponent(id) + '?page=' + page,
    ),
  account: () =>
    accountRead<import('@snh/contracts/account').AccountContext>('view'),
  captcha: (purpose: 'login' | 'register' | 'reset') =>
    accountRead<{ challenge: string; image: string; expiresAt: number }>(
      'captcha?purpose=' + purpose,
    ),
  register: (json: {
    username: string;
    password: string;
    challenge: string;
    captcha: string;
    merge: boolean;
  }) => accountWrite<{ recoveryCode: string }>('register', json, 'POST', true),
  login: (json: {
    username: string;
    password: string;
    challenge: string;
    captcha: string;
  }) => accountWrite('login', json, 'POST', true),
  logout: () => accountWrite('logout', {}, 'POST', true),
  merge: () =>
    accountWrite<{ merged: import('@snh/contracts/account').PocketCounts }>(
      'merge',
      {},
      'POST',
      true,
    ),
  email: (email: string) => accountWrite('email', { email }, 'PUT'),
  password: (currentPassword: string, password: string) =>
    accountWrite('password', { currentPassword, password }, 'POST', true),
  recoveryCode: (currentPassword: string) =>
    accountWrite<{ recoveryCode: string }>(
      'recovery-code',
      { currentPassword },
      'POST',
      true,
    ),
  resetPassword: (json: {
    username: string;
    password: string;
    recoveryCode: string;
    challenge: string;
    captcha: string;
  }) => accountWrite<{ recoveryCode: string }>('reset', json, 'POST', true),
  revokeDevice: (id: string) =>
    accountWrite('sessions/' + id, {}, 'DELETE', true),
  revokeOtherDevices: () => accountWrite('sessions/revoke-others'),
  closeAccount: (currentPassword: string, mode: 'keep' | 'erase') =>
    accountWrite('close', { currentPassword, mode }, 'POST', true),
  tags: () => unwrap(client().api.tags.$get()),
  async discover(query: Discover) {
    const params = Object.fromEntries(
      Object.entries(query)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    );
    return unwrap(
      client().api.discover.$get({
        query: params as unknown as Parameters<
          ReturnType<typeof client>['api']['discover']['$get']
        >[0]['query'],
      }),
    );
  },
  submit: (
    input: Omit<Contribution, 'locale'> & { locale?: Contribution['locale'] },
  ) => {
    // The server detects content language independently of the interface.
    const { locale: _locale, ...json } = input;
    return write((header) =>
      unwrap(client().api.contributions.$post({ json }, { headers: header })),
    );
  },
  stats: (id: string) =>
    unwrap(client().api.content[':id'].stats.$get({ param: { id } })),
  feedback: (id: string, json: Feedback) =>
    write((header) =>
      unwrap(
        client().api.content[':id'].feedback.$post(
          { param: { id }, json },
          { headers: header },
        ),
      ),
    ),
  report: (id: string, reason: ReportReason) =>
    write((header) =>
      unwrap(
        client().api.content[':id'].report.$post(
          { param: { id }, json: { reason } },
          { headers: header },
        ),
      ),
    ),
  async mine() {
    return identityRead(() => unwrap(client().api.mine.$get()));
  },
  async profile() {
    return identityRead(() => unwrap(client().api.pocket.profile.$get()));
  },
  updateProfile: (json: Profile) =>
    write((headers) =>
      unwrap(client().api.pocket.profile.$put({ json }, { headers })),
    ),
  addTerm: (
    scope: 'mood' | 'category' | 'condition',
    value: string,
    target?: string | null,
    locale: 'zh' | 'en' | 'ja' | 'ko' = 'zh',
  ) =>
    write((headers) =>
      unwrap(
        client().api.pocket.terms.$post(
          { json: { scope, value, target, locale } },
          { headers },
        ),
      ),
    ),
  exportData: () =>
    write((headers) =>
      unwrap(
        client().api.pocket.export.$post(
          {},
          { headers: { ...headers, 'Content-Type': 'application/json' } },
        ),
      ),
    ),
  async restore(recoveryKey: string) {
    const result = await write((headers) =>
      unwrap(
        client().api.pocket.restore.$post(
          { json: { recoveryKey } },
          { headers },
        ),
      ),
    );
    invalidateSession();
    return result;
  },
  importData: (profile: Profile, contributions: ImportedContribution[]) =>
    write((headers) =>
      unwrap(
        client().api.pocket.import.$post(
          { json: { profile, contributions } },
          { headers },
        ),
      ),
    ),
  revokeRecovery: () =>
    write((headers) =>
      unwrap(client().api.pocket.recovery.$delete({}, { headers })),
    ),
  remove: (id: string) =>
    write((header) =>
      unwrap(
        client().api.contributions[':id'].$delete(
          { param: { id } },
          { headers: header },
        ),
      ),
    ),
  async forget() {
    const result = await write((header) =>
      unwrap(client().api.me.$delete({}, { headers: header })),
    );
    invalidateSession();
    return result;
  },
};
