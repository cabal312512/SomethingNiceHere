import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../../components/Icon';
import { ContentTitle } from '../../components/ContentTitle';
import { GlassChoice } from '../../components/GlassChoice';
import type { ExperienceProps } from './use-discovery';
import {
  BorrowActions,
  CompactFilters,
  EmptyState,
  ItemFacts,
  SourceNote,
} from './ExperienceShared';

const times = [3, 5, 10, 15, 30, 60];

export function BorrowExperience({
  state,
  onCompose,
  onReport,
}: ExperienceProps) {
  const { query, item, busy, t, choose, discover } = state;
  const reduced = useReducedMotion();
  const index = times.indexOf(query.minutes);
  return (
    <div className="borrow-experience">
      <div className="time-studio">
        <div className="dial-halo" aria-hidden="true" />
        <button
          className="time-dial"
          disabled={busy}
          onClick={() => choose({ minutes: times[(index + 1) % times.length] })}
          aria-label={`${t.minutes} ${query.minutes} ${t.timeUnit}`}
        >
          <svg className="dial-ticks" viewBox="0 0 240 240" aria-hidden="true">
            {Array.from({ length: 60 }, (_, tick) => (
              <line
                key={tick}
                x1="120"
                y1={tick % 5 === 0 ? '13' : '17'}
                x2="120"
                y2="23"
                transform={`rotate(${tick * 6} 120 120)`}
                className={tick % 5 === 0 ? 'major-tick' : ''}
              />
            ))}
          </svg>
          <span className="dial-inner" />
          <motion.span
            className="dial-hand"
            animate={{ rotate: query.minutes * 6 }}
            transition={{ type: 'spring', stiffness: 55, damping: 16 }}
          >
            <span />
          </motion.span>
          <span className="dial-number">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={query.minutes}
                initial={{ y: reduced ? 0 : 28, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: reduced ? 0 : -24, opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {query.minutes}
              </motion.span>
            </AnimatePresence>
            <small>{t.timeUnit}</small>
          </span>
          <span className="dial-shine" />
        </button>
        <div className="time-presets" role="group" aria-label={t.minutes}>
          {times.map((minutes) => (
            <button
              key={minutes}
              aria-pressed={query.minutes === minutes}
              disabled={busy}
              onClick={() => choose({ minutes })}
            >
              {minutes}
              {query.minutes === minutes && (
                <motion.span
                  layoutId="time-preset"
                  className="preset-light"
                  transition={{ type: 'spring', stiffness: 250, damping: 28 }}
                />
              )}
            </button>
          ))}
        </div>
        <label className="mood-select">
          <span>{t.mood}</span>
          <GlassChoice
            locale={state.locale}
            label={t.mood}
            value={query.mood}
            scope="mood"
            disabled={busy}
            onChange={(mood) => choose({ mood })}
          />
        </label>
        <CompactFilters state={state} />
      </div>
      <div className="ticket-stage" aria-busy={busy}>
        <div className="ticket-stack">
          <span className="ticket-shadow" aria-hidden="true" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={item?.id ?? 'empty'}
              className="borrow-ticket"
              data-step={state.step}
              initial={{
                opacity: 0,
                rotateY: reduced ? 0 : -8,
                y: reduced ? 0 : 15,
              }}
              animate={{ opacity: busy ? 0.65 : 1, rotateY: 0, y: 0 }}
              exit={{
                opacity: 0,
                y: reduced ? 0 : -10,
                rotateY: reduced ? 0 : 7,
              }}
              transition={{ duration: 0.4 }}
            >
              {item ? (
                <>
                  <div className="ticket-main">
                    <div className="ticket-top">
                      <Icon name="sun" size={24} />
                      <span>
                        {item.minutes}
                        <small> {t.timeUnit}</small>
                      </span>
                    </div>
                    <div
                      className="reading-body"
                      lang={item.locale === 'other' ? 'und' : item.locale}
                      tabIndex={0}
                      aria-label={item.title}
                    >
                      <ContentTitle item={item} locale={state.locale} />
                      <p className="result-body" dir="auto">
                        {item.body}
                      </p>
                    </div>
                    <div className="ticket-tear" aria-hidden="true" />
                    <ItemFacts state={state} />
                    <BorrowActions state={state} timer />
                  </div>
                  <SourceNote state={state} onReport={onReport} />
                </>
              ) : (
                <EmptyState state={state} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="experience-footer">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void discover()}
          >
            <Icon name="refresh" size={17} />
            {t.another}
          </button>
          <button className="text-button" onClick={onCompose}>
            <Icon name="plus" size={17} />
            {state.v.write}
          </button>
        </div>
      </div>
    </div>
  );
}
