import { ApiError } from '@snh/api-client';
import type { Copy } from './i18n';
import type { Locale } from '@snh/contracts';
import { rateLimitText } from './rate-limit-copy';
export function errorText(error: unknown, t: Copy, locale: Locale = 'zh') {
  if (error instanceof ApiError) {
    if (error.code === 'TAG_NOT_APPROVED') return t.tagNotApproved;
    if (error.code === 'CONTENT_REVIEW_REQUIRED') return t.termNeedsChange;
    if (error.code === 'SUBMISSIONS_PAUSED') return t.submissionsPaused;
    if (error.code === 'MODULE_DISABLED') return t.moduleClosed;
    if (error.status === 429) return rateLimitText(error, locale)!;
    if (error.code === 'SESSION_EXPIRED' || error.code === 'CSRF_DENIED')
      return t.expired;
    if (error.code === 'INVALID_INPUT') return t.required;
  }
  return t.error;
}
