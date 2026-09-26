// Browser retention hint only. Server identities and contributions do not expire.
export const SESSION_LIFETIME_MS = 365 * 24 * 60 * 60 * 1000;
export const MAX_BODY_BYTES = 8192;
export const BRAND = 'Something Nice Here';
export const localePath = (locale: 'zh' | 'en' | 'ja' | 'ko') =>
  locale === 'zh' ? '/' : `/${locale}/`;
