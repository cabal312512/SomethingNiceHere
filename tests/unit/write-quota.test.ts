import { expect, it } from 'vitest';
import { writeQuota } from '../../apps/api/src/write-quota';
import { ApiError, read } from '../../packages/api-client/src/http';
import { rateLimitText } from '../../apps/web/src/lib/rate-limit-copy';

it('separates manual toys and automatic saves from 150 hourly general interactions', () => {
  expect(writeQuota('/api/relay/action', 'start')).toEqual({
    bucket: 'interact',
    allowance: 150,
  });
  expect(writeQuota('/api/journal/habitat/2026-10-21', 'draw')).toEqual({
    bucket: 'habitat-action',
    allowance: 150,
  });
  expect(writeQuota('/api/journal/habitat/2026-10-21', 'sync')).toEqual({
    bucket: 'habitat-save',
    allowance: 1800,
  });
  expect(writeQuota('/api/journal/2026-10-21', undefined, 'PUT')).toEqual({
    bucket: 'journal-save',
    allowance: 1800,
  });
  expect(
    writeQuota('/api/journal/2026-10-21', undefined, 'DELETE').bucket,
  ).toBe('interact');
  expect(writeQuota('/api/relay/action', 'presence').bucket).toBe('presence');
  expect(writeQuota('/api/canvas/ticket').bucket).toBe('canvas-ticket');
  expect(writeQuota('/api/contributions').allowance).toBe(10);
});

it('preserves the failed request budget and explains the hourly limit without calling it a connection failure', async () => {
  const resetAt = Date.UTC(2026, 9, 21, 10);
  let error: unknown;
  try {
    await read(
      new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), {
        status: 429,
        headers: {
          'X-RateLimit-Limit': '150',
          'X-RateLimit-Window': '3600',
          'X-RateLimit-Reset': String(resetAt),
        },
      }),
    );
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).rateLimit?.resetAt).toBe(resetAt);
  expect(rateLimitText(error)).toContain('每小时互动次数上限（150 次）');
  expect(rateLimitText(error)).toContain('后重试');
  expect(rateLimitText(new ApiError('RATE_LIMITED', 429))).not.toContain('150');
  expect(rateLimitText(new ApiError('INVALID_INPUT', 400))).toBeUndefined();
});
