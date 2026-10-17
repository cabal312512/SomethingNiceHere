import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '../../packages/api-client/src/http';
import {
  write,
  invalidateSession,
} from '../../packages/api-client/src/session';

afterEach(() => {
  invalidateSession();
  vi.unstubAllGlobals();
});

it('refreshes the session once for a rejected CSRF check', async () => {
  let token = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        csrf: 'csrf-' + ++token,
        expiresAt: Date.now() + 60000,
      }),
    ),
  );
  const action = vi.fn(async (headers: Record<string, string>) => {
    if (headers['X-CSRF-Token'] === 'csrf-1')
      throw new ApiError('CSRF_DENIED', 403);
    return 'saved';
  });
  expect(await write(action)).toBe('saved');
  expect(action).toHaveBeenCalledTimes(2);
  expect(action.mock.calls[1]![0]['X-CSRF-Token']).toBe('csrf-2');
});

it('shares session acquisition and does not retry an ambiguous failed write', async () => {
  const fetch = vi.fn(async () =>
    Response.json({ csrf: 'same', expiresAt: Date.now() + 60000 }),
  );
  vi.stubGlobal('fetch', fetch);
  await Promise.all([write(async () => 1), write(async () => 2)]);
  expect(fetch).toHaveBeenCalledTimes(1);
  const failure = new TypeError('connection closed');
  const action = vi.fn(async () => {
    throw failure;
  });
  await expect(write(action)).rejects.toBe(failure);
  expect(action).toHaveBeenCalledTimes(1);
});
