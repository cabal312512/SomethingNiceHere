import { useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceLabel } from '../../lib/choices';
import { Icon } from '../../components/Icon';
import { ContentTitle } from '../../components/ContentTitle';
import type { ExperienceProps } from './use-discovery';
import { EmptyState, SourceNote } from './ExperienceShared';

function LetterScene({
  state,
  onReport,
}: Pick<ExperienceProps, 'state' | 'onReport'>) {
  const [opened, setOpened] = useState(false);
  const sealTint = useId();
  const reduced = useReducedMotion();
  const { item, v, locale } = state;
  if (!item) return <EmptyState state={state} />;
  const days = Math.max(
    0,
    Math.floor((Date.now() - item.createdAt) / 86400000),
  );
  const sent =
    days === 0 ? v.sentToday : v.sentDays.replace('{days}', String(days));
  const date = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(item.createdAt);
  return (
    <div className={`letter-scene ${opened ? 'is-open' : ''}`}>
      <div className="letter-orbit" aria-hidden="true" />
      <motion.div
        className="letter-envelope"
        animate={
          opened
            ? { opacity: 0, y: reduced ? 0 : 65, scale: 0.97 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{
          duration: reduced ? 0 : 0.42,
          delay: opened && !reduced ? 0.48 : 0,
          ease: [0.22, 1, 0.36, 1],
          y: {
            duration: reduced ? 0 : 0.55,
            delay: 0,
            ease: [0.22, 1, 0.36, 1],
          },
        }}
        aria-hidden={opened}
        inert={opened}
      >
        <div className="envelope-shadow" aria-hidden="true" />
        <div className="envelope-back" aria-hidden="true" />
        <motion.div
          className="envelope-peek"
          aria-hidden="true"
          animate={{ y: opened && !reduced ? -22 : 0 }}
          transition={{
            duration: reduced ? 0 : 0.5,
            delay: reduced ? 0 : 0.18,
          }}
        >
          <span />
          <span />
          <span />
        </motion.div>
        <motion.div
          className="envelope-flap"
          aria-hidden="true"
          animate={{ rotateX: opened && !reduced ? 180 : 0 }}
          transition={{
            duration: reduced ? 0 : 0.55,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <svg
            className="envelope-flap-edge"
            viewBox="0 0 338 110"
            preserveAspectRatio="none"
          >
            <path d="M0 0H338L169 110Z" />
          </svg>
        </motion.div>
        <div className="envelope-front" aria-hidden="true">
          <svg
            className="envelope-creases"
            viewBox="0 0 338 217"
            preserveAspectRatio="none"
          >
            <path d="M0 14 169 124 338 14" />
            <path
              className="envelope-bottom-crease"
              d="M0 217 169 124 338 217"
            />
          </svg>
          <span className="envelope-address">
            {choiceLabel('condition', item.condition, locale)}
          </span>
          <span className="envelope-postmark">
            <Icon name="sun" size={18} />
            <span>{date}</span>
          </span>
        </div>
        <motion.button
          className="envelope-seal"
          onClick={() => setOpened(true)}
          aria-label={v.openLetter}
          animate={{ opacity: opened ? 0 : 1, scale: opened ? 0.75 : 1 }}
          transition={{ duration: reduced ? 0 : 0.22 }}
          whileHover={reduced ? {} : { y: -2, scale: 1.04 }}
          whileTap={reduced ? {} : { scale: 0.96 }}
        >
          <svg
            className="envelope-seal-slip"
            width="30"
            height="48"
            viewBox="0 0 30 48"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={sealTint}
                x1="3"
                y1="2"
                x2="27"
                y2="45"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#e3fbef" stopOpacity=".8" />
                <stop offset=".55" stopColor="#a7dfcf" stopOpacity=".72" />
                <stop offset="1" stopColor="#7ebfbb" stopOpacity=".68" />
              </linearGradient>
            </defs>
            <path
              className="seal-slip-paper"
              d="M5.5 1.5h19A2.5 2.5 0 0 1 27 4v41l-12-4.5L3 45V4a2.5 2.5 0 0 1 2.5-2.5Z"
              fill={`url(#${sealTint})`}
              stroke="#edfff6"
              strokeOpacity=".85"
              strokeWidth=".9"
            />
            <g
              className="seal-slip-sprig"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M13.5 32c.2-7.4 1.2-11.4 5.5-17" />
              <path d="M14.4 26.5c-5 0-6.6-3.4-6.3-6.9 4.7.1 7.7 2.1 6.3 6.9ZM15.3 22c-.6-4.9 1.9-7.5 6.1-8.6.5 4.5-1.6 7.7-6.1 8.6Z" />
            </g>
          </svg>
        </motion.button>
      </motion.div>
      {!opened && (
        <div className="letter-invitation">
          <span>{sent}</span>
          <button className="text-button" onClick={() => setOpened(true)}>
            {v.openLetter}
            <Icon name="arrow" size={18} />
          </button>
        </div>
      )}
      {opened && (
        <motion.article
          className="letter-sheet"
          initial={{
            opacity: 0,
            y: reduced ? 0 : 38,
            rotateX: reduced ? 0 : -4,
            scale: reduced ? 1 : 0.98,
          }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{
            duration: reduced ? 0 : 0.62,
            delay: reduced ? 0 : 0.48,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <div className="letter-sheet-top">
            <span className="letter-salutation">
              {locale === 'zh'
                ? '给此刻的你'
                : locale === 'ja'
                  ? 'いまの、あなたへ'
                  : locale === 'ko'
                    ? '지금의 당신에게'
                    : 'Dear you,'}
            </span>
            <span className="letter-stamp">
              <Icon name="leaf" size={26} />
            </span>
          </div>
          <div
            className="reading-body"
            lang={item.locale === 'other' ? 'und' : item.locale}
            tabIndex={0}
            aria-label={item.title}
          >
            <ContentTitle item={item} locale={locale} />
            <p className="result-body" dir="auto">
              {item.body}
            </p>
          </div>
          <div className="letter-signoff">
            <span>{sent}</span>
            <time dateTime={new Date(item.createdAt).toISOString()}>
              {date}
            </time>
          </div>
          <SourceNote state={state} onReport={onReport} />
        </motion.article>
      )}
    </div>
  );
}

export function LetterExperience({
  state,
  onCompose,
  onReport,
}: ExperienceProps) {
  const { t, v, item, query, busy, choose, discover } = state;
  return (
    <div className="letter-experience">
      <label className="letter-moment">
        <span className="sr-only">{t.conditionPrompt}</span>
        <Icon name="leaf" size={17} />
        <GlassChoice
          locale={state.locale}
          label={t.conditionPrompt}
          value={query.condition}
          scope="condition"
          disabled={busy}
          onChange={(condition) => choose({ condition })}
        />
      </label>
      <div
        aria-busy={busy}
        className={busy ? 'letter-content is-fetching' : 'letter-content'}
      >
        <LetterScene
          key={`${item?.id ?? query.condition}-${state.revision}`}
          state={state}
          onReport={onReport}
        />
      </div>
      <div className="experience-footer">
        <button
          className="text-button"
          disabled={busy}
          onClick={() => void discover()}
        >
          <Icon name="refresh" size={17} />
          {v.anotherLetter}
        </button>
        <button className="text-button" onClick={onCompose}>
          <Icon name="plus" size={17} />
          {t.writeLetter}
        </button>
      </div>
    </div>
  );
}
