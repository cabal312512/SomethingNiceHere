import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, createDecipheriv } from 'node:crypto';
export async function registerJournalAccount(page: Page) {
  const session = await (await page.request.get('/api/session')).json(),
    challenge = await (
      await page.request.get('/api/account/captcha?purpose=register')
    ).json();
  const secrets = JSON.parse(
      await readFile(
        resolve(process.env.DATA_DIR ?? '.cache/e2e-data', 'secrets.json'),
        'utf8',
      ),
    ),
    key = Buffer.from(
      createHash('sha256')
        .update('captcha-key:' + secrets.SESSION_SECRET)
        .digest('hex')
        .slice(0, 32),
    ),
    bytes = Buffer.from(challenge.challenge, 'base64url'),
    cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(-16));
  const { answer } = JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(12, -16)),
      cipher.final(),
    ]).toString(),
  );
  const username = 'habitat_' + crypto.randomUUID().slice(0, 8),
    response = await page.request.post('/api/account/register', {
      headers: {
        Origin: new URL(page.url()).origin,
        'X-CSRF-Token': session.csrf,
      },
      data: {
        username,
        password: 'journal-test-password-123',
        merge: true,
        challenge: challenge.challenge,
        captcha: answer,
      },
    });
  expect(response.status()).toBe(201);
  return username;
}
