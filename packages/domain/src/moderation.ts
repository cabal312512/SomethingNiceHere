import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { Contribution } from '@snh/contracts';
import dictionary from './moderation-rules.json';
import { fastFingerprint, foldModeration } from './moderation-normalize';

type Entry = { digest: string; category: string };
const buckets = new Map<number, Map<number, Entry[]>>();
for (const raw of dictionary.records) {
  const [length, fast, digest, category] = raw as [
    number,
    number,
    string,
    string,
  ];
  let lengths = buckets.get(length);
  if (!lengths) {
    lengths = new Map();
    buckets.set(length, lengths);
  }
  const entries = lengths.get(fast) ?? [];
  entries.push({ digest, category });
  lengths.set(fast, entries);
}
const lengths = [...buckets.keys()].sort((a, b) => a - b);
const utf8 = new TextEncoder();
const separator = /[\p{P}\p{Z}\p{S}]/u;
const latin = /[a-z]/;
function keywordFlags(text: string): string[] {
  const folded = foldModeration(text),
    boundaries = new Set<number>();
  let compact = '';
  for (const char of folded) {
    if (separator.test(char)) boundaries.add(compact.length);
    else compact += char;
  }
  const flags = new Set<string>();
  // FNV is only a fast prefilter. SHA-256 must also match before any decision.
  for (const length of lengths) {
    if (length > compact.length) break;
    const lookup = buckets.get(length)!;
    for (let start = 0; start <= compact.length - length; start++) {
      const candidate = compact.slice(start, start + length),
        possible = lookup.get(fastFingerprint(candidate));
      if (!possible) continue;
      // Avoid matching short English tokens inside unrelated words.
      if (
        /^[a-z]+$/.test(candidate) &&
        ((start > 0 &&
          latin.test(compact[start - 1]!) &&
          !boundaries.has(start)) ||
          (start + length < compact.length &&
            latin.test(compact[start + length]!) &&
            !boundaries.has(start + length)))
      )
        continue;
      const digest = bytesToHex(sha256(utf8.encode(candidate)));
      for (const hit of possible)
        if (hit.digest === digest) flags.add(hit.category);
    }
  }
  return [...flags];
}
export function reviewFlags(text: string): string[] {
  const flags = keywordFlags(text);
  if (/(?:https?:\/\/|www\.)\S+/iu.test(text)) flags.push('link');
  if (
    /[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu.test(text) ||
    /(?:\+?\d[ ()-]*){9,}/u.test(text)
  )
    flags.push('possible-contact');
  if (/(.)\1{9,}/u.test(text)) flags.push('repetition');
  return [...new Set(flags)];
}
export function assessText(text: string) {
  const flags = reviewFlags(text);
  return {
    status: flags.length ? ('pending' as const) : ('published' as const),
    reviewFlags: flags,
  };
}
export function assessContribution(
  input: Pick<
    Contribution,
    'title' | 'body' | 'bug' | 'moods' | 'category' | 'condition'
  >,
) {
  return assessText(
    [
      input.title,
      input.body,
      input.bug,
      ...input.moods,
      input.category,
      input.condition,
    ].join('\n'),
  );
}
export const moderationInfo = {
  version: dictionary.version,
  revision: dictionary.revision,
  rules: dictionary.records.length,
};
