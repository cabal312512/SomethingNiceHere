import { DomainError } from '@snh/domain/errors';
import { type Repository } from '@snh/domain';
import { randomToken, hash } from './security';
type Purpose = 'login' | 'register' | 'reset' | 'admin-login';
type Challenge = {
  nonce: string;
  answer: string;
  userId: string;
  purpose: Purpose;
  expiresAt: number;
};
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// Glyph outlines, never SVG text or an answer exposed in JSON/HTML.
const glyphs: Record<string, string> = {
  '2': '01110100010000100010001000100011111',
  '3': '11110000010000101110000010000111110',
  '4': '00010001100101010010111110001000010',
  '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110',
  '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100',
  A: '01110100011000111111100011000110001',
  B: '11110100011000111110100011000111110',
  C: '01111100001000010000100001000001111',
  D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01111100001000010111100011000101111',
  H: '10001100011000111111100011000110001',
  J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',
  N: '10001110011010110011100011000110001',
  P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010',
  X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100',
  Z: '11111000010001000100010001000011111',
};
const random = (max: number) =>
  crypto.getRandomValues(new Uint32Array(1))[0]! % max;
const b64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const unb64 = (v: string) =>
  Uint8Array.from(atob(v.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  );
const key = async (secret: string) =>
  crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(
      (await hash('captcha-key:' + secret)).slice(0, 32),
    ),
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  );
export async function openChallenge(
  secret: string,
  encrypted: string,
): Promise<Challenge> {
  try {
    const bytes = unb64(encrypted);
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12) },
      await key(secret),
      bytes.slice(12),
    );
    return JSON.parse(new TextDecoder().decode(clear)) as Challenge;
  } catch {
    throw new DomainError('CAPTCHA_INVALID', 400);
  }
}
export async function createCaptcha(
  secret: string,
  userId: string,
  purpose: Purpose,
) {
  const answer = Array.from(
    { length: 5 },
    () => alphabet[random(alphabet.length)]!,
  ).join('');
  const paths = [...answer]
    .map((char, i) => {
      let d = '';
      const bits = glyphs[char]!;
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 5; x++)
          if (bits[y * 5 + x] === '1') {
            const px = x * 3.6 + Math.sin(y * 0.8 + i) * 1.5,
              py = y * 4;
            d += `M${px.toFixed(1)} ${py}h3.9v4.4h-3.9z`;
          }
      return `<path d="${d}" fill="${['#22687d', '#317c88', '#23665c'][random(3)]}" transform="translate(${15 + i * 29} ${12 + random(7)}) rotate(${random(27) - 13} 9 14)"/>`;
    })
    .join('');
  const noise = Array.from(
    { length: 32 },
    () =>
      `<circle cx="${random(174)}" cy="${random(56)}" r="${random(3) + 0.5}" fill="#508c8d" opacity=".22"/>`,
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="174" height="56" viewBox="0 0 174 56"><rect width="174" height="56" rx="13" fill="#edfff5"/><path d="M0 ${random(35) + 10}Q45 ${random(56)} 88 28T174 ${random(45) + 5}" stroke="#91c7bd" stroke-width="1.8" fill="none"/>${paths}${noise}</svg>`;
  const payload: Challenge = {
    nonce: randomToken(),
    answer,
    userId,
    purpose,
    expiresAt: Date.now() + 300000,
  };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      await key(secret),
      new TextEncoder().encode(JSON.stringify(payload)),
    ),
  );
  const bytes = new Uint8Array(iv.length + encrypted.length);
  bytes.set(iv);
  bytes.set(encrypted, iv.length);
  return {
    challenge: b64(bytes),
    image: `data:image/svg+xml;base64,${btoa(svg)}`,
    expiresAt: payload.expiresAt,
  };
}
export async function checkCaptcha(
  repo: Repository,
  secret: string,
  userId: string,
  purpose: Purpose,
  encrypted: string,
  answer: string,
) {
  const c = await openChallenge(secret, encrypted);
  if (
    c.userId !== userId ||
    c.purpose !== purpose ||
    c.expiresAt <= Date.now() ||
    c.expiresAt > Date.now() + 300000
  )
    throw new DomainError('CAPTCHA_INVALID', 400);
  if (
    !(await repo.limit('captcha-use:' + c.nonce, 1, c.expiresAt)) ||
    c.answer !== answer.trim().toUpperCase()
  )
    throw new DomainError('CAPTCHA_INVALID', 400);
}
