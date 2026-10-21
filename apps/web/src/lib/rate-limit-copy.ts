import { ApiError } from '@snh/api-client';
import type { Locale } from '@snh/contracts';

/** Uses the failed request's actual budget; security and request limits may differ. */
export function rateLimitText(error: unknown, locale: Locale = 'zh') {
  if (!(error instanceof ApiError) || error.status !== 429) return undefined;
  const rule = error.rateLimit;
  if (
    !rule ||
    rule.windowSeconds !== 3600 ||
    !Number.isFinite(rule.resetAt) ||
    rule.resetAt <= 0
  )
    return {
      zh: '请求过于频繁，请稍后重试。',
      en: 'Too many requests. Please try again shortly.',
      ja: 'リクエストが多すぎます。少し待ってからお試しください。',
      ko: '요청이 많아요. 잠시 후 다시 시도해 주세요.',
    }[locale];
  const time = new Date(rule.resetAt).toLocaleTimeString(
    locale === 'zh' ? 'zh-CN' : locale,
    { hour: '2-digit', minute: '2-digit', hour12: false },
  );
  return {
    zh: `已达到每小时互动次数上限（${rule.limit} 次），请在 ${time} 后重试。`,
    en: `The hourly action limit (${rule.limit}) has been reached. Try again after ${time}.`,
    ja: `1時間の操作回数上限（${rule.limit}回）に達しました。${time}以降にお試しください。`,
    ko: `시간당 이용 한도(${rule.limit}회)에 도달했어요. ${time} 이후 다시 시도해 주세요.`,
  }[locale];
}
