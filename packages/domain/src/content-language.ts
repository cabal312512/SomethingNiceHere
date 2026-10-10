import type { ContentLocale } from '@snh/contracts';
import { detectAll } from 'tinyld';

type ContentText = { title: string; body: string; bug?: string };

/** Only authored text participates: interface language, tags and links are not evidence. */
function languageText(value: string) {
  return value
    .normalize('NFKC')
    .replace(/(?:https?:\/\/|www\.)[^\s<>()，。！？；]+/giu, ' ')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/giu, ' ')
    .replace(/[^\p{L}\p{M}'’-]+/gu, ' ')
    .trim();
}

function classify(text: string): ContentLocale | undefined {
  const letters = [...text].filter((character) => /\p{L}/u.test(character));
  if (!letters.length) return undefined;

  let han = 0;
  let kana = 0;
  let hangul = 0;
  let latin = 0;
  let other = 0;
  for (const character of letters) {
    if (/\p{Script=Han}/u.test(character)) han++;
    else if (/\p{Script=Hiragana}|\p{Script=Katakana}/u.test(character)) kana++;
    else if (/\p{Script=Hangul}/u.test(character)) hangul++;
    else if (/\p{Script=Latin}/u.test(character)) latin++;
    else other++;
  }

  // A syllable/ideograph conveys more text than a Latin letter. This prevents
  // an English product name from outweighing an otherwise Chinese/Korean post.
  const total = han * 3 + kana * 2 + hangul * 3 + latin + other * 3;
  if (hangul * 3 > total / 2) return 'ko';
  if (han * 3 + kana * 2 > total / 2 && kana >= Math.max(1, han * 0.15))
    return 'ja';
  if (han * 3 > total / 2) return 'zh';
  if (other * 3 >= total / 2) return 'other';

  // Latin script is shared by many languages; never equate it with English.
  // These are detector scores, not calibrated probabilities. Ambiguous very
  // short text can use the title below, or safely remain in the other bucket.
  const [first, second] = detectAll(text);
  if (!first || first.accuracy < 0.05) return undefined;
  if (second && second.accuracy > first.accuracy * 0.85) return undefined;
  if (first.lang === 'en') return 'en';
  return 'other';
}

/** One server-side classifier shared by submissions, imports and admin edits. */
export function detectContentLocale(fields: ContentText): ContentLocale {
  const body = languageText(fields.body);
  const primary = classify(body);
  if (primary) return primary;

  // Do not let a stock title or an English heading override a clear body.
  const supporting = languageText(`${fields.title}\n${fields.bug ?? ''}`);
  return classify(`${body}\n${supporting}`) ?? 'other';
}

/** Admins may correct a detection; ordinary submissions always call the detector. */
export function resolveContentLocale(
  fields: ContentText,
  locale?: ContentLocale | 'auto',
): ContentLocale {
  return locale && locale !== 'auto' ? locale : detectContentLocale(fields);
}
