import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
async function htmlFiles(dir) {
  const results = await Promise.all(
    (await readdir(dir, { withFileTypes: true })).map((entry) =>
      entry.isDirectory()
        ? htmlFiles(resolve(dir, entry.name))
        : entry.name.endsWith('.html')
          ? [resolve(dir, entry.name)]
          : [],
    ),
  );
  return results.flat();
}
export async function writeSecurityFiles(url) {
  const dir = fileURLToPath(url);
  const files = await htmlFiles(dir);
  const hashes = new Set();
  const pages = await Promise.all(
    files.map(async (file) => ({ file, html: await readFile(file, 'utf8') })),
  );
  for (const { html } of pages)
    for (const match of html.matchAll(
      /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g,
    ))
      if (match[1])
        hashes.add(
          `'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`,
        );
  const csp = `default-src 'self'; script-src 'self' ${[...hashes].join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`;
  for (const { file, html } of pages)
    await writeFile(
      file,
      html.replace(
        '<head>',
        `<head><meta http-equiv="Content-Security-Policy" content="${csp.replaceAll('"', '&quot;')}">`,
      ),
    );
  const headers = {
    'Content-Security-Policy': `${csp}; frame-ancestors 'none'`,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), payment=(), accelerometer=(self), gyroscope=(self)',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
  await writeFile(
    resolve(dir, '_headers'),
    `/*\n${Object.entries(headers)
      .map(([k, v]) => `  ${k}: ${v}`)
      .join(
        '\n',
      )}\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n`,
  );
  await writeFile(
    resolve(dir, 'security-headers.json'),
    JSON.stringify(headers),
  );
}
