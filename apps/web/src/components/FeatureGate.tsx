import type { CSSProperties, ReactNode } from 'react';
import type { Locale } from '@snh/contracts';
import './feature-gate.css';

const paused = {
  zh: '该功能暂时停用',
  en: 'This feature is temporarily unavailable',
  ja: 'この機能は一時停止中です',
  ko: '이 기능은 잠시 중단되었어요',
};
export function FeatureCover({
  locale,
  showMessage = true,
}: {
  locale: Locale;
  showMessage?: boolean;
}) {
  return (
    <div
      className="feature-cover"
      role={showMessage ? 'status' : undefined}
      aria-hidden={!showMessage || undefined}
    >
      <span className="feature-cover-lines" aria-hidden="true" />
      {showMessage && (
        <p>
          <i aria-hidden="true" />
          <span>{paused[locale]}</span>
          <i aria-hidden="true" />
        </p>
      )}
    </div>
  );
}

/** Preserve the card's layout and contents while removing all input/focus paths. */
export function FeatureGate({
  disabled,
  locale,
  className = '',
  children,
  as: Tag = 'div',
  style,
  label,
  showMessage = true,
}: {
  disabled: boolean;
  locale: Locale;
  className?: string;
  children: ReactNode;
  as?: 'div' | 'section';
  style?: CSSProperties;
  label?: string;
  showMessage?: boolean;
}) {
  return (
    <Tag
      className={`${className} feature-gate ${disabled ? 'feature-disabled' : ''}`}
      style={style}
      aria-label={label}
      aria-disabled={disabled || undefined}
    >
      <div className="feature-gate-content" inert={disabled || undefined}>
        {children}
      </div>
      {disabled && <FeatureCover locale={locale} showMessage={showMessage} />}
    </Tag>
  );
}
