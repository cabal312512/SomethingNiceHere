import { LoadingState } from './LoadingState';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@snh/api-client';
import {
  normalizeTerm,
  termSearchScore,
  resolveTopics,
  type Locale,
} from '@snh/contracts';
import { copy } from '../lib/i18n';
import { uiCopy } from '../lib/ui-copy';
import { choiceLabel, choiceOptions, type ChoiceScope } from '../lib/choices';
import { Icon } from './Icon';
import { useTags, refreshTags } from '../lib/use-tags';
import { errorText } from '../lib/errors';

type Option = { value: string; label: string; art?: ReactNode };
type Props = {
  locale: Locale;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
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
  onOpenChange,
  options,
  scope,
  disabled,
  compact,
  className = '',
}: Props) {
  useTags();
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
        onClick={() => {
          setOpen(true);
          onOpenChange?.(true);
        }}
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
            onClose={() => {
              setOpen(false);
              onOpenChange?.(false);
            }}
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
  const { tags, links, error: catalogError } = useTags();
  const [adding, setAdding] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [target, setTarget] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const illustrated = choices.some((option) => option.art);
  const isSimple = !scope && choices.length <= 6 && !illustrated;
  const pageSize = illustrated ? 9 : 6;
  const u = uiCopy[locale];
  const t = copy[locale];
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let positionFrame = 0;
    function position() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const preferredWidth = isSimple
        ? Math.min(240, Math.max(210, rect.width))
        : illustrated
          ? 300
          : 286;
      const widthValue = `${preferredWidth}px`;
      if (dialog.style.getPropertyValue('--choice-width') !== widthValue)
        dialog.style.setProperty('--choice-width', widthValue);
      // Layout dimensions stay accurate while the arrival animation scales the panel.
      const width = dialog.offsetWidth;
      const height = dialog.offsetHeight;
      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - width - 12),
      );
      const below = rect.bottom + 8;
      const above = rect.top - height - 8;
      const placement =
        below + height <= window.innerHeight - 12 || above < 12
          ? 'below'
          : 'above';
      const top = Math.max(
        12,
        Math.min(
          placement === 'below' ? below : above,
          window.innerHeight - height - 12,
        ),
      );
      const origin = Math.max(
        16,
        Math.min(rect.left + rect.width / 2 - left, width - 16),
      );
      dialog.style.left = `${left}px`;
      dialog.style.top = `${top}px`;
      dialog.style.setProperty(
        '--choice-origin',
        `${origin}px ${placement === 'above' ? '100%' : '0%'}`,
      );
      dialog.dataset.placement = placement;
    }
    function queuePosition() {
      cancelAnimationFrame(positionFrame);
      positionFrame = requestAnimationFrame(position);
    }
    position();
    const observer = new ResizeObserver(queuePosition);
    observer.observe(dialog);
    window.addEventListener('resize', queuePosition);
    window.addEventListener('scroll', queuePosition, true);
    if (scope) void refreshTags(true).catch(() => setError(t.error));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(positionFrame);
      window.removeEventListener('resize', queuePosition);
      window.removeEventListener('scroll', queuePosition, true);
      dialog.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, []);
  const merged: Option[] = scope
    ? tags
      ? choiceOptions(scope, locale)
      : []
    : [...choices];
  if (!scope && !merged.some((option) => option.value === value))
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
  const count = Math.max(1, Math.ceil(sorted.length / pageSize));
  const shown = sorted.slice(
    Math.min(page, count - 1) * pageSize,
    Math.min(page, count - 1) * pageSize + pageSize,
  );
  async function add() {
    if (!scope || busy || !search.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await api.addTerm(
        scope,
        search.trim(),
        target === 'auto'
          ? inferred.length === 1
            ? inferred[0]!
            : null
          : target === 'none'
            ? null
            : target,
        locale,
      );
      if (result.status === 'published') {
        await refreshTags(true);
        setError(u.tagExists);
      } else if (result.status === 'pending') {
        setSubmitted(true);
        setAdding(false);
      } else {
        setError(u.tagUnavailable);
      }
    } catch (error) {
      setError(errorText(error, t, locale));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className={`choice-popover ${isSimple ? 'is-simple' : 'is-catalog'} ${illustrated ? 'is-illustrated' : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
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
        <h3 id={titleId}>{adding || submitted ? u.add : label}</h3>
        <button
          type="button"
          className="icon-button"
          aria-label={t.close}
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      {!adding &&
        !submitted &&
        !illustrated &&
        (scope || choices.length > 6) && (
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
                setSubmitted(false);
              }}
            />
          </div>
        )}
      {!adding && !submitted && (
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
            const rowStep = illustrated ? 3 : isSimple ? 1 : 2;
            const offset =
              event.key === 'ArrowDown'
                ? rowStep
                : event.key === 'ArrowUp'
                  ? -rowStep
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
              {option.art && (
                <span className="choice-illustration">{option.art}</span>
              )}
              <span>{option.label}</span>
              {option.value === value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      )}
      {!adding && !submitted && !shown.length && (
        <p className="choice-empty">{u.noMatch}</p>
      )}
      {!adding && !submitted && count > 1 && (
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
      {scope && (
        <div className="choice-custom">
          {submitted ? (
            <div className="tag-submitted" role="status">
              <Icon name="check" size={19} />
              <span>{u.tagSubmitted}</span>
            </div>
          ) : (
            <button
              type="button"
              className="tag-add-trigger"
              aria-expanded={adding}
              onClick={() => setAdding(!adding)}
            >
              <Icon name={adding ? 'back' : 'plus'} size={17} />
              {adding ? u.chooseTags : u.add}
            </button>
          )}
          {adding && (
            <div className="tag-proposal">
              <p className="tag-review-hint">
                <Icon name="leaf" size={15} />
                {u.termHint}
              </p>
              <input
                className="tag-name-input"
                aria-label={u.tagName}
                placeholder={u.tagName}
                value={search}
                maxLength={24}
                autoComplete="off"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                  setError('');
                  setTarget('auto');
                }}
              />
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
                    ...choiceOptions(scope, locale).filter(
                      (option) => !option.value.startsWith('custom:'),
                    ),
                    { value: 'none', label: u.keepSeparate },
                  ]}
                  onChange={setTarget}
                />
              </div>
              <button
                type="button"
                className="tag-submit-button"
                aria-label={u.submitTag}
                title={u.submitTag}
                aria-busy={busy}
                disabled={busy || !search.trim() || !tags}
                onClick={() => void add()}
              >
                <Icon name="plus" size={24} />
              </button>
            </div>
          )}
        </div>
      )}
      {scope && !tags && (
        <>
          {catalogError ? (
            <p className="choice-empty">{t.error}</p>
          ) : (
            <LoadingState kind="garden" compact label={t.loading} />
          )}
        </>
      )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </dialog>
  );
}
