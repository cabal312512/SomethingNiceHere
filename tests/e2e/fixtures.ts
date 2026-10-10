import { test as base, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

// Each browser test represents a separate visitor. The isolated test server
// trusts this header; the real application's rate limits remain enabled.
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, testInfo) => {
    const digest = createHash('sha256').update(testInfo.testId).digest();
    const suffix = Array.from({ length: 6 }, (_, i) =>
      digest.subarray(i * 2, i * 2 + 2).toString('hex'),
    ).join(':');
    const visitor = `2001:db8:${suffix}`;
    await use({
      ...extraHTTPHeaders,
      'X-Forwarded-For': visitor,
    });
  },
});

export { expect };
export type { Page } from '@playwright/test';
