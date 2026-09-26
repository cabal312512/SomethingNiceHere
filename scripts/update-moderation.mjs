import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  normalizeModeration,
  fastFingerprint,
} from '../packages/domain/src/moderation-normalize.ts';

// Data only, pinned for reproducible builds. Downloaded plaintext stays in memory.
const revision = 'd967c30b053fa40b06c5a0dddf0be493f2dfae46';
const root = `https://raw.githubusercontent.com/konsheng/Sensitive-lexicon/${revision}/`;
const sources = [
  ['Vocabulary/政治类型.txt', 'sensitive-topic'],
  ['Vocabulary/反动词库.txt', 'sensitive-topic'],
  ['Vocabulary/GFW补充词库.txt', 'sensitive-keyword'],
  ['Vocabulary/网易前端过滤敏感词库.txt', 'sensitive-keyword'],
  ['Vocabulary/补充词库.txt', 'sensitive-keyword'],
  ['Vocabulary/暴恐词库.txt', 'violence'],
  ['Vocabulary/涉枪涉爆.txt', 'violence'],
  ['Vocabulary/色情词库.txt', 'sexual'],
  ['Vocabulary/色情类型.txt', 'sexual'],
  ['Vocabulary/广告类型.txt', 'promotion'],
];
const records = new Map();
const exceptions = new Set(
  JSON.parse(
    await readFile('packages/domain/src/moderation-exceptions.json', 'utf8'),
  ),
);
function add(raw, category) {
  const value = normalizeModeration(raw.trim());
  if (
    value.length < 2 ||
    value.length > 64 ||
    /^\d{1,3}$/.test(value) ||
    (/^[a-z]+$/.test(value) && value.length < 3)
  )
    return;
  const digest = createHash('sha256').update(value).digest('hex');
  if (exceptions.has(digest)) return;
  if (!records.has(digest))
    records.set(digest, [
      value.length,
      fastFingerprint(value),
      digest,
      category,
    ]);
}
const provenance = [];
for (const [path, category] of sources) {
  const response = await fetch(root + encodeURI(path), {
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok)
    throw new Error(`Dictionary download failed (${response.status})`);
  const text = await response.text();
  // Upstream files are one token per line. Never evaluate them as code.
  for (const row of text.split(/\r?\n/))
    if (row.trim() && !row.trim().startsWith('#')) add(row, category);
  provenance.push({
    path,
    sha256: createHash('sha256').update(text).digest('hex'),
  });
}
const extra = process.argv.indexOf('--file');
if (extra !== -1) {
  for (const line of (
    await readFile(resolve(process.argv[extra + 1]), 'utf8')
  ).split(/\r?\n/))
    add(line, 'sensitive-topic');
}
const supplements = JSON.parse(
  await readFile(
    'packages/domain/src/moderation-supplements.json',
    'utf8',
  ).catch((error) => {
    if (error.code === 'ENOENT') return '[]';
    throw error;
  }),
);
for (const record of supplements) records.set(record[2], record);
const sorted = [...records.values()].sort(
  (a, b) => a[0] - b[0] || a[2].localeCompare(b[2]),
);
if (sorted.length < 1000)
  throw new Error(
    'Dictionary unexpectedly small; existing rules were not changed.',
  );
await writeFile(
  'packages/domain/src/moderation-rules.json',
  JSON.stringify({ version: 1, revision, records: sorted }) + '\n',
);
await mkdir('docs/licenses', { recursive: true });
const license = await fetch(root + 'LICENSE');
if (!license.ok) throw new Error('License unavailable');
await writeFile(
  'docs/licenses/Sensitive-lexicon-MIT.txt',
  await license.text(),
);
await writeFile(
  'docs/moderation-sources.json',
  JSON.stringify(
    {
      source: 'https://github.com/konsheng/Sensitive-lexicon',
      revision,
      generatedAt: new Date().toISOString(),
      rules: sorted.length,
      files: provenance,
    },
    null,
    2,
  ) + '\n',
);
console.info(
  `Built ${sorted.length} hashed rules. No plaintext dictionary saved.`,
);
