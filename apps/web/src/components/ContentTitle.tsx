import type { Locale, PublicContent } from '@snh/contracts';

const generatedLabels: Record<Locale, string> = {
  zh: '系统生成',
  en: 'System-generated',
  ja: 'システム生成',
  ko: '시스템 생성',
};
const submittedLabels: Record<Locale, string> = {
  zh: '真人投稿',
  en: 'User submission',
  ja: 'ユーザー投稿',
  ko: '사용자 투고',
};

export function ContentTitle({
  item,
  locale,
}: {
  item: Pick<PublicContent, 'title' | 'seed' | 'userSubmitted'>;
  locale: Locale;
}) {
  const label = (item.seed || item.userSubmitted) && (
    <span
      className={`generated-content-label${item.seed ? '' : ' user-content-label'}`}
      lang={locale}
      dir="ltr"
    >
      {item.seed ? generatedLabels[locale] : submittedLabels[locale]}
    </span>
  );
  if (!item.title.trim())
    return label ? <div className="content-source-only">{label}</div> : null;
  return (
    <h3 dir="auto">
      <bdi>{item.title}</bdi>
      {label}
    </h3>
  );
}
