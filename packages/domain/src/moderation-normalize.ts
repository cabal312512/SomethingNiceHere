import { Converter } from 'opencc-js/t2cn';
const simplify = Converter({ from: 't', to: 'cn' });
// Normalize presentation tricks before matching; original posts are never rewritten.
export function normalizeModeration(text: string) {
  return foldModeration(text).replace(/[\p{P}\p{Z}\p{S}]/gu, '');
}
export function foldModeration(text: string) {
  return simplify(
    text.normalize('NFKC').normalize('NFD').replace(/\p{M}/gu, ''),
  )
    .toLowerCase()
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[\p{Cf}\p{Cc}]/gu, '')
    .replace(/(?<=[a-z])[1-5](?=[a-z]|$)/g, '');
}
export function fastFingerprint(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++)
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}
