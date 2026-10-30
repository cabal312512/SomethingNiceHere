import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '@snh/contracts';
import { StoryEntryMark } from './StoryEntryMark';
import './story-coming-soon.css';

export function StoryComingSoonNotice({
  locale,
  onClose,
}: {
  locale: Locale;
  onClose: () => void;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = setTimeout(() => close.current(), 2600);
    return () => clearTimeout(timer);
  }, []);
  return createPortal(
    <div className="story-coming-soon" role="status">
      <span aria-hidden="true">
        <StoryEntryMark />
      </span>
      <p>
        {
          {
            zh: '该功能仍在制作中',
            en: 'This feature is still in development',
            ja: 'この機能は制作中です',
            ko: '아직 제작 중인 기능입니다',
          }[locale]
        }
      </p>
    </div>,
    document.body,
  );
}
