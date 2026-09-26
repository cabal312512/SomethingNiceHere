import { cp, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const target = resolve('apps/web/dist/admin');
await cp(resolve('apps/admin/dist'), target, { recursive: true });
const path = resolve(target, 'index.html');
const html = await readFile(path, 'utf8');
const csp =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
await writeFile(
  path,
  html.replace(
    '<head>',
    `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`,
  ),
);
console.info('Administrator assets assembled at /admin/.');
