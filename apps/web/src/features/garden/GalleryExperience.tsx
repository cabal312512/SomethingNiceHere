import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon, type IconName } from '../../components/Icon';
import { ContentTitle } from '../../components/ContentTitle';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceLabel, choiceOptions } from '../../lib/choices';
import { useTags } from '../../lib/use-tags';
import { uiCopy } from '../../lib/ui-copy';
import type { ExperienceProps } from './use-discovery';
import { EmptyState, SourceNote } from './ExperienceShared';

const categoryIcons: Record<string, IconName> = {
  pretty: 'leaf',
  funny: 'smile',
  animals: 'cat',
  food: 'apple',
  kindness: 'heart',
  little: 'spark',
};

export function GalleryExperience({
  state,
  onCompose,
  onReport,
}: ExperienceProps) {
  const { tags } = useTags();
  const categories = tags
    ? choiceOptions('category', state.locale).map((tag) => tag.value)
    : [];
  const { t, v, query, item, busy, choose } = state;
  const reduced = useReducedMotion();
  const [direction, setDirection] = useState(1);
  const selected = categories.indexOf(query.category);
  const [shelf, setShelf] = useState<string[]>(categories.slice(0, 6));
  useEffect(() => {
    if (tags && categories.length && !categories.includes(query.category))
      choose({ category: categories[0] });
    setShelf([
      ...(categories.includes(query.category) ? [query.category] : []),
      ...categories
        .filter((c) => c !== query.category)
        .map((id) => ({ id, n: Math.random() }))
        .sort((a, b) => a.n - b.n)
        .slice(0, 5)
        .map((c) => c.id),
    ]);
  }, [tags]);
  const visible = (
    shelf.includes(query.category) || !categories.includes(query.category)
      ? shelf
      : [query.category, ...shelf.slice(0, 5)]
  ).filter((value) => categories.includes(value));
  function move(direction: number) {
    if (busy || !categories.length) return;
    setDirection(direction);
    choose({
      category:
        categories[
          (selected + direction + categories.length) % categories.length
        ],
    });
  }
  return (
    <div className="gallery-experience">
      <div className="gallery-tabs" role="group" aria-label={t.room}>
        {visible.map((category, index) => (
          <button
            key={category}
            className={category === query.category ? 'is-selected' : ''}
            aria-label={choiceLabel('category', category, state.locale)}
            title={choiceLabel('category', category, state.locale)}
            aria-pressed={category === query.category}
            disabled={busy}
            onClick={() => {
              setDirection(index >= selected ? 1 : -1);
              choose({ category });
            }}
          >
            <Icon name={categoryIcons[category] ?? 'leaf'} size={21} />
            <span>{choiceLabel('category', category, state.locale)}</span>
            {category === query.category && (
              <motion.span
                className="gallery-tab-light"
                layoutId="gallery-tab"
              />
            )}
          </button>
        ))}
      </div>
      <div className="gallery-choice-bar">
        <GlassChoice
          compact
          locale={state.locale}
          label={t.category}
          scope="category"
          value={query.category}
          disabled={busy}
          onChange={(category) => choose({ category })}
        />
        <button
          className="text-button"
          onClick={() =>
            setShelf([
              query.category,
              ...categories
                .filter((c) => c !== query.category)
                .map((id) => ({ id, n: Math.random() }))
                .sort((a, b) => a.n - b.n)
                .slice(0, 5)
                .map((c) => c.id),
            ])
          }
        >
          <Icon name="refresh" size={14} />
          {uiCopy[state.locale].shuffle}
        </button>
      </div>
      <div className="museum-stage" aria-busy={busy}>
        <div className="museum-orbit" aria-hidden="true" />
        <div className="museum-floor" aria-hidden="true" />
        <div className="exhibit-echo echo-left" aria-hidden="true" />
        <div className="exhibit-echo echo-right" aria-hidden="true" />
        <button
          className="gallery-side gallery-prev"
          disabled={busy}
          aria-label={v.galleryPrevious}
          onClick={() => move(-1)}
        >
          <Icon name="back" size={23} />
        </button>
        <div className="exhibit-position">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.article
              key={item?.id ?? `empty-${query.category}`}
              className="exhibit"
              custom={direction}
              variants={{
                enter: (direction: number) => ({
                  opacity: 0,
                  x: reduced ? 0 : direction * 65,
                  rotateY: reduced ? 0 : direction * 14,
                  scale: 0.97,
                }),
                center: { opacity: 1, x: 0, rotateY: 0, scale: 1 },
                exit: (direction: number) => ({
                  opacity: 0,
                  x: reduced ? 0 : direction * -55,
                  rotateY: reduced ? 0 : direction * -12,
                  scale: 0.97,
                }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              drag={busy ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.14}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) > 45)
                  move(info.offset.x < 0 ? 1 : -1);
              }}
            >
              {item ? (
                <>
                  <div
                    className={`exhibit-object object-${query.category}`}
                    aria-hidden="true"
                  >
                    <span className="object-orbit" />
                    <span className="object-lens">
                      <Icon
                        name={categoryIcons[query.category] ?? 'leaf'}
                        size={57}
                      />
                    </span>
                    <span className="object-glint" />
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
                  <SourceNote state={state} onReport={onReport} />
                </>
              ) : (
                <EmptyState state={state} />
              )}
            </motion.article>
          </AnimatePresence>
        </div>
        <button
          className="gallery-side gallery-next"
          disabled={busy}
          aria-label={v.galleryNext}
          onClick={() => move(1)}
        >
          <Icon name="arrow" size={23} />
        </button>
      </div>
      <div className="gallery-bottom">
        <span className="gallery-room-index">
          <strong>{String(Math.max(0, selected) + 1).padStart(2, '0')}</strong>
          <span>/ {categories.length}</span>
        </span>
        <div className="gallery-dots" aria-hidden="true">
          {categories.map((category) => (
            <span
              className={category === query.category ? 'is-current' : ''}
              key={category}
            />
          ))}
        </div>
        <button className="text-button" onClick={onCompose}>
          <Icon name="plus" size={17} />
          {v.write}
        </button>
      </div>
    </div>
  );
}
