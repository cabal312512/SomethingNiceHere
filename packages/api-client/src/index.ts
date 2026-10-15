import { hc } from 'hono/client';
import type { AppType } from '@snh/api';
import type {
  Contribution,
  Discover,
  Feedback,
  ReportReason,
  SessionView,
  Profile,
  Contribution as ImportedContribution,
} from '@snh/contracts';
export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}
const client = () =>
  hc<AppType>(window.location.origin, { init: { credentials: 'same-origin' } });
async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    throw new ApiError(
      data?.error?.code ??
        (response.status === 400 ? 'INVALID_INPUT' : 'REQUEST_FAILED'),
      response.status,
    );
  }
  return response.json() as Promise<T>;
}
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
let session: Promise<SessionView> | undefined;
async function auth(): Promise<Record<string, string>> {
  session ??= client()
    .api.session.$get()
    .then((response) => read<SessionView>(response))
    .catch((error: unknown) => {
      session = undefined;
      throw error;
    });
  const current = await session;
  if (current.expiresAt <= Date.now()) {
    session = undefined;
    return auth();
  }
  return { 'X-CSRF-Token': current.csrf };
}
async function write<T>(
  action: (headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  const headers = await auth();
  const used = session;
  try {
    return await action(headers);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.code === 'SESSION_EXPIRED' || error.code === 'CSRF_DENIED')
    ) {
      // These failures occur before a mutation. Refresh once; never retry a
      // timeout or an ambiguous response that could duplicate a submission.
      if (session === used) session = undefined;
      return action(await auth());
    }
    throw error;
  }
}
async function identityRead<T>(action: () => Promise<T>): Promise<T> {
  await auth();
  const used = session;
  try {
    return await action();
  } catch (error) {
    if (error instanceof ApiError && error.code === 'SESSION_EXPIRED') {
      if (session === used) session = undefined;
      await auth();
      return action();
    }
    throw error;
  }
}
async function accountRead<T>(path: string): Promise<T> {
  return identityRead(async () =>
    read<T>(
      await fetch('/api/account/' + path, { credentials: 'same-origin' }),
    ),
  );
}
async function accountWrite<T = { ok: boolean }>(
  path: string,
  json: unknown = {},
  method = 'POST',
  change = false,
): Promise<T> {
  const result = await write(async (headers) =>
    read<T>(
      await fetch('/api/account/' + path, {
        method,
        credentials: 'same-origin',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: method === 'DELETE' ? undefined : JSON.stringify(json),
      }),
    ),
  );
  if (change) session = undefined;
  return result;
}
export const api = {
  canvasTicket: () => write(async headers => read<{ ticket: string }>(await fetch('/api/canvas/ticket', { method: 'POST', credentials: 'same-origin', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' }))),
  habitat: (day: string, accountId: string) =>
    identityRead(async () =>
      read<import('@snh/contracts/companions').HabitatRecord | null>(
        await fetch(`/api/journal/habitat/${day}`, {
          credentials: 'same-origin',
          headers: { 'X-Journal-Account': accountId },
        }),
      ),
    ),
  habitatAction: (
    day: string,
    input: import('@snh/contracts/companions').HabitatAction,
    accountId: string,
  ) =>
    write(async (headers) =>
      read<import('@snh/contracts/companions').HabitatRecord>(
        await fetch(`/api/journal/habitat/${day}`, {
          method: 'POST',
          credentials: 'same-origin',
          keepalive: true,
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            'X-Journal-Account': accountId,
          },
          body: JSON.stringify(input),
        }),
      ),
    ),
  journalRandom: (accountId: string, exclude?: string) =>
    identityRead(async () =>
      read<import('@snh/contracts/journal').JournalEntry | null>(
        await fetch(
          '/api/journal/random' +
            (exclude ? '?' + new URLSearchParams({ exclude }) : ''),
          {
            credentials: 'same-origin',
            headers: { 'X-Journal-Account': accountId },
          },
        ),
      ),
    ),
  journal: (from: string, to: string) =>
    identityRead(async () =>
      read<import('@snh/contracts/journal').JournalView>(
        await fetch(`/api/journal?${new URLSearchParams({ from, to })}`, {
          credentials: 'same-origin',
        }),
      ),
    ),
  journalSave: (
    day: string,
    input: import('@snh/contracts/journal').JournalSave,
    accountId: string,
  ) =>
    write(async (headers) =>
      read<import('@snh/contracts/journal').JournalEntry>(
        await fetch(`/api/journal/${day}`, {
          method: 'PUT',
          credentials: 'same-origin',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            'X-Journal-Account': accountId,
          },
          body: JSON.stringify(input),
        }),
      ),
    ),
  journalDelete: (day: string, version: number, accountId: string) =>
    write(async (headers) =>
      read<{ ok: boolean }>(
        await fetch(`/api/journal/${day}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            'X-Journal-Account': accountId,
          },
          body: JSON.stringify({ version }),
        }),
      ),
    ),
  relayPublic: async () =>
    read<import('@snh/contracts/relay').RelayView>(
      await fetch('/api/relay/public', { credentials: 'same-origin' }),
    ),
  relayView: () =>
    identityRead(async () =>
      read<import('@snh/contracts/relay').RelayView>(
        await fetch('/api/relay/view', { credentials: 'same-origin' }),
      ),
    ),
  relayAction: (action: import('@snh/contracts/relay').RelayAction) =>
    write(async (headers) =>
      read<import('@snh/contracts/relay').RelayView>(
        await fetch('/api/relay/action', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(action),
        }),
      ),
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
    session = undefined;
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
    session = undefined;
    return result;
  },
};
