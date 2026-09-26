import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const [action = 'list', id, target = 'content'] = process.argv.slice(2);
let token = process.env.ADMIN_TOKEN;
if (!token && process.env.APP_ENV !== 'production')
  token = JSON.parse(
    await readFile(
      resolve(process.env.DATA_DIR ?? '.data', 'secrets.json'),
      'utf8',
    ),
  ).ADMIN_TOKEN;
if (!token) throw new Error('ADMIN_TOKEN is required.');
const base =
  process.env.ADMIN_API_ORIGIN ??
  `http://localhost:${process.env.PORT ?? 8787}`;
if (
  !['http://localhost', 'http://127.0.0.1'].some(
    (p) => base === p || base.startsWith(p + ':'),
  ) &&
  !base.startsWith('https://')
)
  throw new Error('Remote moderation requires HTTPS.');
if (
  !['list', 'approve', 'reject'].includes(action) ||
  !['content', 'receipt'].includes(target)
)
  throw new Error(
    'Usage: pnpm moderate [list | approve UUID [content|receipt] | reject UUID [content|receipt]]',
  );
if (action !== 'list' && !/^[0-9a-f-]{36}$/i.test(id ?? ''))
  throw new Error('A valid content/receipt UUID is required.');
const response = await fetch(
  `${base}/api/admin/${action === 'list' ? 'queue' : id}`,
  {
    method: action === 'list' ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body:
      action === 'list'
        ? undefined
        : JSON.stringify({
            target,
            status: action === 'approve' ? 'published' : 'rejected',
          }),
  },
);
if (!response.ok) throw new Error(`Moderation failed: ${response.status}`);
console.log(JSON.stringify(await response.json(), null, 2));
