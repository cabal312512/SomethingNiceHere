import { useEffect, useState } from 'react';
import type { Locale } from '@snh/contracts';
import type { JournalView } from '@snh/contracts/journal';
import { moodColors } from '@snh/contracts/journal';
import { api } from '@snh/api-client';
import { Icon } from '../../components/Icon';
import { MoodFace, JournalGlyph } from './JournalArt';
import { journalText, localDay, moodLabelKeys } from './copy';
import './journal-entry.css';
import { JournalSnapshot } from './JournalSnapshot';
import { StickerArt } from './StickerArt';
import { BlockArt } from './JournalBlocks';
export function JournalEntry({
  locale,
  onOpen,
}: {
  locale: Locale;
  onOpen: () => void;
}) {
  const t = journalText(locale),
    [view, setView] = useState<JournalView>(),
    [failed, setFailed] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return localDay(d);
    }),
    today = days[6]!;
  useEffect(() => {
    let active = true;
    const load = () => {
      api
        .journal(days[0]!, today)
        .then((v) => {
          if (active) {
            setView(v);
            setFailed(false);
          }
        })
        .catch(() => {
          if (active) {
            setView(undefined);
            setFailed(true);
          }
        });
    };
    load();
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.removeEventListener('focus', load);
    };
  }, [today]);
  const current = view?.entries.find((e) => e.day === today),
    mood = current?.data.mood ?? 'calm';
  return (
    <button
      className="plaza-card plaza-journal journal-entry"
      onClick={onOpen}
      aria-label={t.title}
    >
      <div className="plaza-card-heading">
        <h2>{t.title}</h2>
        <span className="journal-entry-lock">
          <JournalGlyph name="lock" size={12} />
        </span>
        <span className="plaza-round-arrow">
          <Icon name="arrow" size={17} />
        </span>
      </div>
      <div className="journal-entry-art" aria-hidden="true">
        <svg
          className="journal-entry-trail"
          viewBox="0 0 440 160"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M18 116C66 24 149 164 224 87S357 27 422 91"
            stroke="currentColor"
            strokeDasharray="2 7"
            strokeLinecap="round"
          />
          <path
            d="m35 36 4-8 4 8 8 4-8 4-4 8-4-8-8-4 8-4ZM383 121l3-6 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z"
            fill="#fff8d9"
            stroke="none"
          />
        </svg>
        <div className="journal-entry-mini-paper">
          <JournalGlyph name="rainbow" size={31} />
          <i />
          <i />
          <span />
        </div>
        <div className="journal-entry-orbit">
          <MoodFace mood={mood} />
          <i />
          <i />
        </div>
        <div className={`journal-entry-sheet ${current ? 'has-entry' : ''}`}>
          <span className="journal-entry-tape" />
          <div className="journal-entry-sheet-date">
            {today.slice(5).replace('-', ' / ')}
          </div>
          {current ? (
            <>
              <JournalSnapshot data={current.data} />
              {!current.data.strokes.length &&
                !current.data.stamps.length &&
                !current.data.blocks?.length && (
                  <JournalGlyph
                    name={current.data.activities[0] ?? current.data.weather}
                    size={40}
                  />
                )}
            </>
          ) : (
            <>
              <span className="journal-entry-scribble" />
              <JournalGlyph name="flower" size={36} />
            </>
          )}
          <i className="journal-entry-fold" />
        </div>
        <div className="journal-entry-sticker">
          <StickerArt kind="flower" />
        </div>
        <div className="journal-entry-pencil">
          <i />
        </div>
        <div className="journal-entry-blocks">
          <span>
            <BlockArt kind="hex" color="#e7b76c" mood={mood} />
          </span>
          <span>
            <BlockArt kind="ball" color="#91cdb8" mood={mood} />
          </span>
        </div>
        <span className="journal-entry-confetti c-one" />
        <span className="journal-entry-confetti c-two" />
        <span className="journal-entry-confetti c-three" />
        <span className="journal-entry-spark">✧</span>
      </div>
      <div className="journal-entry-footer">
        <span>
          {failed
            ? t.error
            : current
              ? t[moodLabelKeys[current.data.mood]]
              : view?.accountId
                ? t.preview
                : t.login}
        </span>
        <div className="journal-entry-week" aria-hidden="true">
          {days.map((d) => {
            const e = view?.entries.find((e) => e.day === d);
            return (
              <i
                key={d}
                className={e ? 'is-recorded' : ''}
                style={e ? { background: moodColors[e.data.mood] } : undefined}
              />
            );
          })}
        </div>
      </div>
    </button>
  );
}
