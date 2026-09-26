import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import type { AppConfig } from '@snh/config';
import type { Session, Geo } from '@snh/contracts';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain';
import { SESSION_LIFETIME_MS } from '@snh/shared';

export type ApiEnv = {
  Variables: { session: Session; token: string; requestId: string };
};
const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
export const randomToken = () =>
  hex(crypto.getRandomValues(new Uint8Array(32)));
export const hash = async (value: string) =>
  hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
export async function sign(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}
export async function verify(secret: string, value: string, signature: string) {
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const bytes = new Uint8Array(
    signature.match(/.{2}/g)!.map((p) => parseInt(p, 16)),
  );
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(value));
}
const cookieName = (config: AppConfig) =>
  config.APP_ENV === 'production' ? '__Host-snh' : 'snh_dev';
export function clearSessionCookie(c: Context, config: AppConfig) {
  deleteCookie(c, cookieName(config), {
    path: '/',
    secure: config.APP_ENV === 'production',
    httpOnly: true,
    sameSite: 'Lax',
  });
}
export function setSessionCookie(c: Context, config: AppConfig, token: string) {
  setCookie(c, cookieName(config), token, {
    path: '/',
    httpOnly: true,
    secure: config.APP_ENV === 'production',
    sameSite: 'Lax',
    maxAge: SESSION_LIFETIME_MS / 1000,
  });
}
export async function loadSession(
  c: Context<ApiEnv>,
  repo: Repository,
  config: AppConfig,
  create = false,
  geo: Geo = {},
) {
  let token = getCookie(c, cookieName(config));
  let session =
    token && /^[a-f0-9]{64}$/.test(token)
      ? await repo.session(await hash(token))
      : undefined;
  if (!session && create) {
    token = randomToken();
    session = {
      id: crypto.randomUUID(),
      tokenHash: await hash(token),
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_LIFETIME_MS,
      geo,
    };
    await repo.saveSession(session);
  }
  if (!session || !token) throw new DomainError('SESSION_EXPIRED', 403);
  if (create) setSessionCookie(c, config, token);
  c.set('session', session);
  c.set('token', token);
  return session;
}
/** Optional identity for personal search links; public browsing stays anonymous. */
export async function readSession(
  c: Context<ApiEnv>,
  repo: Repository,
  config: AppConfig,
) {
  const token = getCookie(c, cookieName(config));
  return token && /^[a-f0-9]{64}$/.test(token)
    ? repo.session(await hash(token))
    : undefined;
}
export const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), accelerometer=(self), gyroscope=(self)',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Astro emits small inline hydration scripts; hash-based CSP is emitted by the static build.
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
};
