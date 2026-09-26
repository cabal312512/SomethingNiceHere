import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { GlassChoice } from '../../components/GlassChoice';
import { uiCopy, originLabel } from '../../lib/ui-copy';
import { Icon } from '../../components/Icon';
import type { DiscoveryState, ExperienceProps } from './use-discovery';

export function EmptyState({ state }: { state: DiscoveryState }) {
  return (
    <div className="experience-empty" role="status">
      <span
        className={`waiting-orb ${state.busy ? 'is-waiting' : ''}`}
        aria-hidden="true"
      >
        <Icon name="spark" size={28} />
      </span>
      <p>{state.busy ? state.t.loading : state.t.empty}</p>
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
  const reduced = useReducedMotion();
  return (
    <div className="experience-actions" data-step={step}>
      {timer && item && (step === 'borrowed' || step === 'receipt') && (
        <FocusTimer key={item.id} state={state} />
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, y: reduced ? 0 : 7 }}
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
  const u = uiCopy[state.locale];
  const origin = originLabel(state.item?.origin, state.locale);
  return (
    <div className="source-note">
      <span
        className="contributor-origin"
        title={state.item?.origin?.custom ? u.customMark : u.autoMark}
      >
        {origin && (
          <>
            <Icon name="globe" size={13} />
            {origin}
          </>
        )}
      </span>
      <div className="quiet-menu">
        <button
          type="button"
          className="quiet-more"
          aria-label={u.more}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          ···
        </button>
        {menu && (
          <button
            className="quiet-report"
            onClick={() => {
              setMenu(false);
              onReport();
            }}
          >
            {state.t.report}
          </button>
        )}
      </div>
    </div>
  );
}
