import type { Locale, PublicContent } from '@snh/contracts';

const generatedLabels: Record<Locale, string> = {
  zh: '系统生成',
  en: 'System-generated',
  ja: 'システム生成',
  ko: '시스템 생성',
};

export function ContentTitle({
  item,
  locale,
}: {
  item: Pick<PublicContent, 'title' | 'seed'>;
  locale: Locale;
}) {
  return (
    <h3 dir="auto">
      <bdi>{item.title}</bdi>
      {item.seed && (
        <span className="generated-content-label" lang={locale} dir="ltr">
          {generatedLabels[locale]}
        </span>
      )}
    </h3>
  );
}
