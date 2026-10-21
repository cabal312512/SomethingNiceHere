import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, createDecipheriv } from 'node:crypto';

/** Dedicated test server secret only; the application exposes no CAPTCHA bypass. */
export async function captchaAnswer(challenge: string) {
  const { SESSION_SECRET } = JSON.parse(
    await readFile(
      resolve(process.env.DATA_DIR ?? '.cache/e2e-data', 'secrets.json'),
      'utf8',
    ),
  );
  const key = Buffer.from(
    createHash('sha256')
      .update('captcha-key:' + SESSION_SECRET)
      .digest('hex')
      .slice(0, 32),
  );
  const bytes = Buffer.from(challenge, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(12, -16)),
      decipher.final(),
    ]).toString(),
  ).answer as string;
}
