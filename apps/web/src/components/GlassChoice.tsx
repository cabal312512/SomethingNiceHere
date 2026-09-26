import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@snh/api-client';
import {
  normalizeTerm,
  termSearchScore,
  resolveTopics,
  type Locale,
  type TermLink,
} from '@snh/contracts';
import { copy } from '../lib/i18n';
import { uiCopy } from '../lib/ui-copy';
import { choiceLabel, choiceOptions, type ChoiceScope } from '../lib/choices';
import { Icon } from './Icon';

type Option = { value: string; label: string };
type Props = {
  locale: Locale;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  options?: Option[];
  scope?: ChoiceScope;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
};
export function GlassChoice({
  locale,
  label,
  value,
  onChange,
  options,
  scope,
  disabled,
  compact,
  className = '',
}: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const choices = options ?? (scope ? choiceOptions(scope, locale) : []);
  const text =
    choices.find((option) => option.value === String(value))?.label ??
    (scope ? choiceLabel(scope, String(value), locale) : String(value));
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`glass-choice ${compact ? 'is-compact' : ''} ${className}`}
        disabled={disabled}
        aria-label={`${label}: ${text}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span>{text}</span>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
          <path
            d="m4 6 4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open &&
        createPortal(
          <ChoicePanel
            {...{ locale, label, scope, choices, trigger, onChange }}
            value={String(value)}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}
function ChoicePanel({
  locale,
  label,
  scope,
  choices,
  trigger,
  value,
  onChange,
  onClose,
}: {
  locale: Locale;
  label: string;
  scope?: ChoiceScope;
  choices: Option[];
  trigger: React.RefObject<HTMLButtonElement | null>;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [personal, setPersonal] = useState<string[]>([]);
  const [links, setLinks] = useState<TermLink[]>([]);
  const [target, setTarget] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const u = uiCopy[locale];
  const t = copy[locale];
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    function position() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(356, window.innerWidth - 24);
      const height = dialog.getBoundingClientRect().height;
      dialog.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
      dialog.style.top = `${Math.max(12, Math.min(rect.bottom + 10, window.innerHeight - height - 12))}px`;
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(dialog);
    window.addEventListener('resize', position);
    let live = true;
    if (scope)
      void api
        .profile()
        .then(({ profile }) => {
          if (live) {
            setPersonal(profile.terms[scope]);
            setLinks(profile.termLinks);
          }
        })
        .catch(() => {
          if (live) setError(t.error);
        });
    return () => {
      live = false;
      observer.disconnect();
      window.removeEventListener('resize', position);
      dialog.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, []);
  const merged = [
    ...choices,
    ...personal.map((term) => ({ value: `custom:${term}`, label: term })),
  ];
  if (!merged.some((option) => option.value === value))
    merged.unshift({
      value,
      label: scope ? choiceLabel(scope, value, locale) : value,
    });
  const scored = merged
    .map((option) => ({
      ...option,
      score: scope
        ? termSearchScore(scope, option.value, option.label, search, links)
        : normalizeTerm(option.label).includes(normalizeTerm(search))
          ? 100
          : 0,
    }))
    .filter((option) => option.score > 0);
  const filtered = scored.sort((a, b) => b.score - a.score);
  const inferred = scope ? resolveTopics(scope, `custom:${search}`) : [];
  const sorted = search
    ? filtered
    : [...filtered].sort((a, b) =>
        a.value === value
          ? -1
          : b.value === value
            ? 1
            : order.length
              ? order.indexOf(a.value) - order.indexOf(b.value)
              : 0,
      );
  const count = Math.max(1, Math.ceil(sorted.length / 6));
  const shown = sorted.slice(
    Math.min(page, count - 1) * 6,
    Math.min(page, count - 1) * 6 + 6,
  );
  async function add() {
    if (!scope || busy || !search.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await api.addTerm(
        scope,
        search.trim(),
        target === 'auto' ? undefined : target === 'none' ? null : target,
      );
      onChange(result.value);
      onClose();
    } catch {
      setError(personal.length >= 24 ? u.termLimit : t.error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="choice-popover"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const r = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="choice-head">
        <h3 id={titleId}>{label}</h3>
        <button
          type="button"
          className="icon-button"
          aria-label={t.close}
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      {(scope || choices.length > 6) && (
        <div className="choice-search">
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path d="m12 12 5 5" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <input
            aria-label={u.search}
            placeholder={u.search}
            value={search}
            maxLength={24}
            autoComplete="off"
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
              setError('');
              setTarget('auto');
            }}
          />
        </div>
      )}
      <div
        className="choice-options"
        role="listbox"
        aria-label={label}
        onKeyDown={(event) => {
          const keys = [
            'ArrowRight',
            'ArrowLeft',
            'ArrowDown',
            'ArrowUp',
            'Home',
            'End',
          ];
          if (!keys.includes(event.key)) return;
          event.preventDefault();
          const elements = [
            ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[role="option"]',
            ),
          ];
          const current = elements.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const offset =
            event.key === 'ArrowDown'
              ? 2
              : event.key === 'ArrowUp'
                ? -2
                : event.key === 'ArrowLeft'
                  ? -1
                  : 1;
          elements[
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? elements.length - 1
                : (current + offset + elements.length) % elements.length
          ]?.focus();
        }}
      >
        {shown.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={option.value === value}
            className="choice-option"
            onClick={() => {
              onChange(option.value);
              onClose();
            }}
          >
            <span>{option.label}</span>
            {option.value === value && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>
      {!shown.length && <p className="choice-empty">{u.noMatch}</p>}
      {count > 1 && (
        <div className="choice-pagination">
          <button
            type="button"
            className="icon-button"
            aria-label={u.previous}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <Icon name="back" size={17} />
          </button>
          <span>
            {page + 1} / {count}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label={u.next}
            disabled={page >= count - 1}
            onClick={() => setPage(page + 1)}
          >
            <Icon name="arrow" size={17} />
          </button>
          {scope && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setOrder(
                  merged
                    .map((option) => ({
                      id: option.value,
                      sort: Math.random(),
                    }))
                    .sort((a, b) => a.sort - b.sort)
                    .map((x) => x.id),
                );
                setPage(0);
              }}
            >
              <Icon name="refresh" size={14} />
              {u.shuffle}
            </button>
          )}
        </div>
      )}
      {scope &&
        search.trim() &&
        !merged.some(
          (option) => normalizeTerm(option.label) === normalizeTerm(search),
        ) && (
          <div className="choice-custom">
            <div className="term-association">
              <span>{u.linkTo}</span>
              <GlassChoice
                compact
                locale={locale}
                label={u.linkTo}
                value={target}
                options={[
                  {
                    value: 'auto',
                    label:
                      inferred.length === 1
                        ? choiceLabel(scope, inferred[0]!, locale)
                        : u.unclassified,
                  },
                  ...choiceOptions(scope, locale),
                  { value: 'none', label: u.keepSeparate },
                ]}
                onChange={setTarget}
              />
            </div>
            <button
              type="button"
              className="button secondary"
              disabled={busy || personal.length >= 24}
              onClick={() => void add()}
            >
              <Icon name="plus" size={16} />
              {u.add}
            </button>
            <p>{personal.length >= 24 ? u.termLimit : u.termHint}</p>
          </div>
        )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </dialog>
  );
}
