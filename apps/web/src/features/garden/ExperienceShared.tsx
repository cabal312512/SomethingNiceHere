import { LoadingState } from '../../components/LoadingState';
import { useEffect, useLayoutEffect, useRef, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { GlassChoice } from '../../components/GlassChoice';
import { uiCopy, originLabel } from '../../lib/ui-copy';
import { Icon } from '../../components/Icon';
import type { DiscoveryState, ExperienceProps } from './use-discovery';
export function EmptyState({ state }: { state: DiscoveryState }) {
  if (state.busy)
    return (
      <LoadingState
        className="experience-loading"
        kind={
          state.query.kind === 'letter'
            ? 'story'
            : state.query.kind === 'found'
              ? 'game'
              : 'garden'
        }
        label={state.t.loading}
      />
    );
  return (
    <div className="experience-empty" role="status">
      <span className="waiting-orb" aria-hidden="true">
        <Icon name="spark" size={28} />
      </span>
      <p>{state.t.empty}</p>
    </div>
  );
}
export function CompactFilters({
  state,
  time = false,
}: {
  state: DiscoveryState;
  time?: boolean;
}) {
  const { t, query, choose, busy } = state;
  return (
    <div className="compact-filters">
      {time && (
        <label>
          <Icon name="clock" size={16} />
          <span className="sr-only">{t.minutes}</span>
          <GlassChoice
            locale={state.locale}
            label={t.minutes}
            value={query.minutes}
            disabled={busy}
            options={[3, 5, 10, 15, 20, 30, 45, 60].map((n) => ({
              value: String(n),
              label: n + ' ' + t.timeUnit,
            }))}
            onChange={(n) => choose({ minutes: Number(n) })}
          />
        </label>
      )}
      <label>
        <span className="filter-currency" aria-hidden="true">
          ¥
        </span>
        <span className="sr-only">{t.budget}</span>
        <GlassChoice
          locale={state.locale}
          label={t.budget}
          value={query.cost}
          disabled={busy}
          options={[0, 10, 20, 50, 100].map((n) => ({
            value: String(n),
            label: n === 0 ? t.free : '≤ ¥' + n,
          }))}
          onChange={(n) => choose({ cost: Number(n) })}
        />
      </label>
      <label>
        <Icon name="leaf" size={16} />
        <span className="sr-only">{t.outdoors}</span>
        <GlassChoice
          locale={state.locale}
          label={t.outdoors}
          value={query.outdoors}
          disabled={busy}
          options={[
            { value: 'no', label: t.indoors },
            { value: 'yes', label: t.goOutside },
          ]}
          onChange={(outdoors) =>
            choose({ outdoors: outdoors as 'yes' | 'no' })
          }
        />
      </label>
    </div>
  );
}
export function ItemFacts({ state }: { state: DiscoveryState }) {
  const { item, t } = state;
  if (!item) return null;
  return (
    <div className="item-facts">
      <span>
        <Icon name="clock" size={14} />
        {item.minutes} {t.timeUnit}
      </span>
      <span>{item.cost === 0 ? t.free : `≤ ¥${item.cost}`}</span>
      <span>{t[item.energy]}</span>
      {item.outdoors && <span>{t.goOutside}</span>}
    </div>
  );
}
function FocusTimer({ state }: { state: DiscoveryState }) {
  const total = (state.item?.minutes ?? 10) * 60;
  const [remaining, setRemaining] = useState(total);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running || remaining <= 0) return;
    const deadline = Date.now() + remaining * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
    // Recreate the deadline only when paused/resumed, not on every tick.
  }, [running]);
  const value = `${Math.floor(remaining / 60)
    .toString()
    .padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`;
  return (
    <div className="focus-timer">
      <span className="timer-pulse" aria-hidden="true" />
      <span className="timer-value" aria-label={state.t.minutes}>
        {remaining ? value : state.v.timerDone}
      </span>
      {remaining > 0 && (
        <button
          className="timer-control"
          onClick={() => setRunning(!running)}
          aria-label={running ? state.v.pause : state.v.resume}
        >
          <Icon name={running ? 'pause' : 'play'} size={17} />
        </button>
      )}
    </div>
  );
}
export function BorrowActions({
  state,
  timer = false,
}: {
  state: DiscoveryState;
  timer?: boolean;
}) {
  const { t, item, busy, step, feedback, receipt, setReceipt, setStep, stats } =
    state;
  return (
    <div className="experience-actions" data-step={step}>
      {timer && item && (step === 'borrowed' || step === 'receipt') && (
        <FocusTimer key={item.id} state={state} />
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {step === 'new' ? (
            <button
              className="button primary"
              disabled={busy || !state.canSubmit}
              onClick={() => void feedback('borrow')}
            >
              {t.tryIt}
              <Icon name="arrow" size={18} />
            </button>
          ) : step === 'borrowed' ? (
            <button
              className="button secondary"
              disabled={!state.canSubmit}
              onClick={() => setStep('receipt')}
            >
              {t.complete}
              <Icon name="plus" size={17} />
            </button>
          ) : step === 'receipt' ? (
            <form
              className="receipt-form"
              onSubmit={(event) => {
                event.preventDefault();
                void feedback('complete');
              }}
            >
              <label className="sr-only" htmlFor="receipt">
                {t.receipts}
              </label>
              <textarea
                id="receipt"
                value={receipt}
                maxLength={180}
                placeholder={t.receiptPlaceholder}
                onChange={(event) => setReceipt(event.target.value)}
                rows={3}
              />
              <div className="form-actions">
                <button
                  className="text-button"
                  type="button"
                  onClick={() => setStep('borrowed')}
                >
                  {t.back}
                </button>
                <button
                  className="button primary"
                  disabled={busy || !state.canSubmit}
                >
                  {t.sendReceipt}
                  <Icon name="check" size={16} />
                </button>
              </div>
            </form>
          ) : (
            <p className="success-note">
              <Icon name="check" size={18} />
              {t.receiptThanks}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
      {(stats.borrowed > 0 || stats.completed > 0) && (
        <div className="real-counts">
          <span>
            {stats.borrowed} {t.borrowedCount}
          </span>
          <span>
            {stats.completed} {t.completedCount}
          </span>
        </div>
      )}
      {stats.receipts.length > 0 && (
        <details className="receipts">
          <summary>
            {t.receipts} · {stats.receipts.length}
          </summary>
          {stats.receipts.map((entry) => (
            <p key={entry.id}>
              {entry.body}
              {entry.origin && (
                <span
                  className="receipt-origin contributor-origin"
                  title={
                    entry.origin.custom
                      ? uiCopy[state.locale].customMark
                      : uiCopy[state.locale].autoMark
                  }
                >
                  <Icon name="globe" size={12} />
                  {originLabel(entry.origin, state.locale)}
                </span>
              )}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
export function SourceNote({
  state,
  onReport,
}: Pick<ExperienceProps, 'state' | 'onReport'>) {
  const [menu, setMenu] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const u = uiCopy[state.locale];
  const origin = originLabel(state.item?.origin, state.locale);
  useEffect(() => setMenu(false), [state.item?.id, state.disabled]);
  return (
    <div className="source-note">
      {origin && (
        <span
          className="contributor-origin"
          title={state.item?.origin?.custom ? u.customMark : u.autoMark}
        >
          <Icon name="globe" size={13} />
          {origin}
        </span>
      )}
      <div className="quiet-menu">
        <button
          ref={trigger}
          type="button"
          className="quiet-more"
          aria-label={u.more}
          aria-expanded={menu}
          aria-controls={menu ? id : undefined}
          aria-haspopup="dialog"
          onClick={() => setMenu(!menu)}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="6" cy="12" r="1.3" />
            <circle cx="12" cy="12" r="1.3" />
            <circle cx="18" cy="12" r="1.3" />
          </svg>
        </button>
        {menu &&
          state.item &&
          createPortal(
            <SourceDetails
              id={id}
              state={state}
              trigger={trigger}
              onClose={() => setMenu(false)}
              onReport={onReport}
            />,
            document.body,
          )}
      </div>
    </div>
  );
}
function SourceDetails({
  id,
  state,
  trigger,
  onClose,
  onReport,
}: {
  id: string;
  state: DiscoveryState;
  trigger: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onReport: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const u = uiCopy[state.locale];
  const item = state.item!;
  const origin = originLabel(item.origin, state.locale);
  const posted = new Date(item.createdAt);
  const validDate = Number.isFinite(posted.getTime()) && item.createdAt > 0;
  useLayoutEffect(() => {
    const panel = ref.current!;
    const anchor = trigger.current!;
    const r = anchor.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const below = r.bottom + 8;
    const above = r.top - height - 8;
    const openBelow =
      below + height <= innerHeight - 12 ||
      (above < 12 && innerHeight - r.bottom >= r.top);
    panel.style.left = `${Math.max(12, Math.min(r.right - width, innerWidth - width - 12))}px`;
    panel.style.top = `${Math.max(12, Math.min(openBelow ? below : above, innerHeight - height - 12))}px`;
    panel.style.setProperty('--source-lift', openBelow ? '-4px' : '4px');
    panel.dataset.placement = openBelow ? 'bottom' : 'top';
    panel.focus({ preventScroll: true });
    function outside(event: Event) {
      const target = event.target as Node;
      if (!panel.contains(target) && !anchor.contains(target)) close.current();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close.current();
      anchor.focus({ preventScroll: true });
    }
    const dismiss = () => close.current();
    const onScroll = () => {
      const current = anchor.getBoundingClientRect();
      if (
        Math.abs(current.top - r.top) > 1 ||
        Math.abs(current.left - r.left) > 1
      )
        dismiss();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [trigger]);
  return (
    <div
      ref={ref}
      id={id}
      className="source-popover"
      role="dialog"
      aria-label={u.postDetails}
      tabIndex={-1}
      onClick={onClose}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="source-location">
        <span className="source-location-mark" aria-hidden="true">
          <Icon name="globe" size={20} />
        </span>
        <div>
          <span className="source-caption">{u.postFrom}</span>
          <strong
            title={
              origin
                ? item.origin?.custom
                  ? u.customMark
                  : u.autoMark
                : undefined
            }
          >
            {origin || u.originUnshared}
          </strong>
        </div>
      </div>
      {item.kind !== 'letter' && (
        <div className="source-date">
          <span className="source-caption">{u.postedAt}</span>
          {validDate ? (
            <time dateTime={posted.toISOString()}>
              {new Intl.DateTimeFormat(
                state.locale === 'zh' ? 'zh-CN' : state.locale,
                {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                },
              ).format(posted)}
            </time>
          ) : (
            <span>—</span>
          )}
        </div>
      )}
      {!state.readOnly && (
        <div className="source-report-row">
          <button type="button" className="quiet-report" onClick={onReport}>
            {state.t.report}
          </button>
        </div>
      )}
    </div>
  );
}
