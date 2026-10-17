import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '@snh/contracts';
import { localePath } from '@snh/shared';
import { LanguageMark } from './SignatureMarks';

export const languages = [
  { value: 'zh', label: '中文', lang: 'zh-CN' },
  { value: 'en', label: 'English', lang: 'en' },
  { value: 'ja', label: '日本語', lang: 'ja' },
  { value: 'ko', label: '한국어', lang: 'ko' },
] as const;

export function LanguageMenu({
  locale,
  label,
  query,
}: {
  locale: Locale;
  label: string;
  query: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const menu = panel.current!;
    const button = trigger.current!;
    const position = () => {
      const r = button.getBoundingClientRect();
      const { width, height } = menu.getBoundingClientRect();
      menu.style.left = `${Math.max(8, Math.min(r.right - width, innerWidth - width - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(r.bottom + 12, innerHeight - height - 8))}px`;
    };
    menu.showModal();
    position();
    menu
      .querySelector<HTMLAnchorElement>('[aria-current="true"]')
      ?.focus({ preventScroll: true });
    window.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      menu.close();
      button.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <>
      <button
        ref={trigger}
        className="header-tool language-button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <LanguageMark />
      </button>
      {open &&
        createPortal(
          <dialog
            ref={panel}
            id={id}
            className="language-menu"
            aria-label={label}
            onCancel={(event) => {
              event.preventDefault();
              setOpen(false);
            }}
            onClick={(event) => {
              if (event.target !== event.currentTarget) return;
              const r = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < r.left ||
                event.clientX > r.right ||
                event.clientY < r.top ||
                event.clientY > r.bottom
              )
                setOpen(false);
            }}
            onKeyDown={(event) => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
                return;
              event.preventDefault();
              const links = [
                ...event.currentTarget.querySelectorAll<HTMLAnchorElement>('a'),
              ];
              const current = links.indexOf(
                document.activeElement as HTMLAnchorElement,
              );
              const index =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? links.length - 1
                    : (current +
                        (event.key === 'ArrowDown' ? 1 : -1) +
                        links.length) %
                      links.length;
              links[index]?.focus();
            }}
          >
            {languages.map((lang) => (
              <a
                key={lang.value}
                href={localePath(lang.value) + query}
                lang={lang.lang}
                hrefLang={lang.lang}
                aria-current={locale === lang.value ? 'true' : undefined}
                onClick={(event) => {
                  if (locale === lang.value) {
                    event.preventDefault();
                    setOpen(false);
                  }
                }}
              >
                <span>{lang.label}</span>
                <span className="language-pearl" aria-hidden="true" />
              </a>
            ))}
          </dialog>,
          document.body,
        )}
    </>
  );
}
