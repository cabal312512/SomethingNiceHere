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
  try {
    return await action(await auth());
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.code === 'SESSION_EXPIRED' || error.code === 'CSRF_DENIED')
    )
      session = undefined;
    throw error;
  }
}
export const api = {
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
  submit: (json: Contribution) =>
    write((header) =>
      unwrap(client().api.contributions.$post({ json }, { headers: header })),
    ),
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
    await auth();
    return unwrap(client().api.mine.$get());
  },
  async profile() {
    await auth();
    return unwrap(client().api.pocket.profile.$get());
  },
  updateProfile: (json: Profile) =>
    write((headers) =>
      unwrap(client().api.pocket.profile.$put({ json }, { headers })),
    ),
  addTerm: (
    scope: 'mood' | 'category' | 'condition',
    value: string,
    target?: string | null,
  ) =>
    write((headers) =>
      unwrap(
        client().api.pocket.terms.$post(
          { json: { scope, value, target } },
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
