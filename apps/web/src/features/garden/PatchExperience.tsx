import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceLabel } from '../../lib/choices';
import { uiCopy } from '../../lib/ui-copy';
import { Icon } from '../../components/Icon';
import { ContentTitle } from '../../components/ContentTitle';
import type { ExperienceProps } from './use-discovery';
import { EmptyState, SourceNote } from './ExperienceShared';
function PatchBoard({
  state,
  onReport,
}: Pick<ExperienceProps, 'state' | 'onReport'>) {
  const [opened, setOpened] = useState(false);
  const { item, v } = state;
  if (!item) return <EmptyState state={state} />;
  return (
    <div className={`patch-board ${opened ? 'is-unwrapped' : ''}`}>
      <section className="patch-problem">
        <span className="patch-code">BUG</span>
        <div className="bug-line">
          <p lang={item.locale === 'other' ? 'und' : item.locale} dir="auto">
            {item.bug}
          </p>
        </div>
        <svg
          className="broken-thread"
          viewBox="0 0 220 70"
          fill="none"
          aria-hidden="true"
        >
          <motion.path
            d="M4 43 C30 43 18 20 39 23 S57 64 74 40 L93 28 M111 44 L126 26 C146 15 145 60 166 44 S192 28 215 33"
            stroke="currentColor"
            strokeWidth="1.5"
            animate={{ pathLength: opened ? 0 : 1, opacity: opened ? 0 : 0.8 }}
            transition={{ duration: 0.65 }}
          />
          <motion.path
            d="M4 37 C55 37 46 28 80 31 S145 48 215 33"
            stroke="currentColor"
            strokeWidth="1.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: opened ? 1 : 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
          />
        </svg>
      </section>
      <div className="patch-joint" aria-hidden="true">
        <Icon name={opened ? 'check' : 'plus'} size={20} />
      </div>
      <section className="patch-remedy">
        <span className="patch-code">PATCH</span>
        <AnimatePresence mode="wait" initial={false}>
          {!opened ? (
            <motion.div
              className="patch-wrapper"
              key="wrapped"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, rotateY: -60, scale: 0.9 }}
              transition={{ duration: 0.3 }}
            >
              <button
                className="patch-unseal"
                onClick={() => setOpened(true)}
                aria-label={v.openPatch}
              >
                <span className="patch-packet-back" />
                <span className="patch-packet">
                  <span className="packet-edge" />
                  <Icon name="patch" size={60} />
                  <span className="packet-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
                <span className="patch-pull">
                  <Icon name="arrow" size={16} />
                </span>
              </button>
              <button className="text-button" onClick={() => setOpened(true)}>
                {v.openPatch}
                <Icon name="arrow" size={17} />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="unwrapped"
              className="patch-recipe"
              initial={{
                opacity: 0,
                rotateY: 12,
                y: 12,
              }}
              animate={{ opacity: 1, rotateY: 0, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div
                className="reading-body"
                lang={item.locale === 'other' ? 'und' : item.locale}
                tabIndex={0}
                aria-label={item.title || state.t[item.kind]}
              >
                <ContentTitle item={item} locale={state.locale} />
                <p className="result-body" dir="auto">
                  {item.body}
                </p>
              </div>
              <div className="patch-helpful">
                <button
                  className="button secondary"
                  disabled={
                    state.busy || !state.canSubmit || state.step === 'done'
                  }
                  onClick={() => void state.feedback('helpful')}
                >
                  <Icon
                    name={state.step === 'done' ? 'check' : 'leaf'}
                    size={17}
                  />
                  {state.step === 'done'
                    ? uiCopy[state.locale].helped
                    : uiCopy[state.locale].helpful}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      <div className="patch-board-foot">
        <SourceNote state={state} onReport={onReport} />
      </div>
    </div>
  );
}
export function PatchExperience({
  state,
  onCompose,
  onReport,
}: ExperienceProps) {
  const { t, v, query, busy, choose, discover, item } = state;
  return (
    <div className="patch-experience">
      <div className="patch-choice-bar">
        <div className="patch-moods" role="group" aria-label={t.mood}>
          {[
            ...new Set([
              query.mood,
              'custom:觉得不顺手',
              'custom:老忘事漏事',
              'custom:想收拾利索',
              'custom:心里有点烦',
              'custom:犯懒想省事',
            ]),
          ]
            .slice(0, 4)
            .map((mood) => (
              <button
                key={mood}
                className={query.mood === mood ? 'is-selected' : ''}
                aria-pressed={query.mood === mood}
                disabled={busy}
                onClick={() => choose({ mood })}
              >
                {choiceLabel('mood', mood, state.locale)}
              </button>
            ))}
        </div>
        <GlassChoice
          compact
          locale={state.locale}
          label={t.mood}
          value={query.mood}
          scope="mood"
          disabled={busy}
          onChange={(mood) => choose({ mood })}
        />
      </div>
      <div
        aria-busy={busy}
        className={busy ? 'patch-content is-fetching' : 'patch-content'}
      >
        <PatchBoard
          key={item?.id ?? 'empty'}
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
          {v.anotherPatch}
        </button>
        <button className="text-button" onClick={onCompose}>
          <Icon name="plus" size={17} />
          {v.write}
        </button>
      </div>
    </div>
  );
}
