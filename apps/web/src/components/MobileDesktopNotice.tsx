import { useEffect, useState } from 'react';
import type { Locale } from '@snh/contracts';
import { Icon } from './Icon';
import './mobile-desktop-notice.css';

const key = 'snh:desktop-notice-dismissed';
const text = {
  zh: '建议在电脑上打开网站，体验更好。',
  en: 'For the full experience, open on a computer.',
  ja: 'パソコンでのご利用がおすすめです。',
  ko: '컴퓨터에서 열면 더 편하게 즐길 수 있어요.',
};
const closeText = {
  zh: '关闭提示',
  en: 'Dismiss notice',
  ja: '案内を閉じる',
  ko: '안내 닫기',
};
export function MobileDesktopNotice({ locale }: { locale: Locale }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try {
      setVisible(localStorage.getItem(key) !== '1');
    } catch {
      setVisible(true);
    }
    const sync = (e: StorageEvent) => {
      if (e.key === key) setVisible(e.newValue !== '1');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  if (!visible) return null;
  return (
    <aside className="mobile-desktop-notice" aria-label={text[locale]}>
      <svg
        viewBox="0 0 20 20"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="16" height="11" rx="2" />
        <path d="M7 17h6m-3-3v3" />
      </svg>
      <span>{text[locale]}</span>
      <button
        type="button"
        aria-label={closeText[locale]}
        onClick={() => {
          setVisible(false);
          try {
            localStorage.setItem(key, '1');
          } catch {
            /* This visit still remembers dismissal. */
          }
        }}
      >
        <Icon name="close" size={15} />
      </button>
    </aside>
  );
}
