import { useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '@snh/contracts';
import { Dialog } from '../../components/Dialog';
import { StatementCompanions } from './CompanionRain';
import { settingsCopy } from './copy';
import { backgroundMusic } from './music-track';
import credits from './credits.generated';

export type Statement = 'credits' | 'musicCredits' | 'copyright';
export function Statements({
  locale,
  section,
  onClose,
}: {
  locale: Locale;
  section: Statement;
  onClose: () => void;
}) {
  const t = settingsCopy[locale],
    frame = useRef<HTMLDivElement>(null);
  const track = backgroundMusic;
  return createPortal(
    <Dialog
      title={t[section]}
      closeLabel={t.dismiss}
      onClose={onClose}
      className="statement-dialog"
      frameRef={frame}
      decoration={<StatementCompanions frame={frame} />}
    >
      <div className={`statement-paper statement-${section}`}>
        <div className="statement-page-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        {section === 'credits' ? (
          <>
            <p className="statement-intro">{t.references}</p>
            <div className="dependency-list">
              {credits.map((entry) => (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={entry.name}
                >
                  <span>
                    {entry.name}
                    <small>{entry.version}</small>
                  </span>
                  <span className="dependency-license">{entry.license}</span>
                </a>
              ))}
            </div>
            <div className="statement-source">
              <a
                href="https://github.com/konsheng/Sensitive-lexicon"
                target="_blank"
                rel="noopener noreferrer"
              >
                Sensitive-lexicon
              </a>
              <span>{t.lexicon} · MIT · Konsheng</span>
            </div>
            <div className="statement-source">
              <strong>puchi-workshop · MIT · cabal312512</strong>
              <span>{t.sourceNote}</span>
            </div>
            <a
              className="statement-notices"
              href="/licenses/third-party-notices.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.notices}
              <span aria-hidden="true">↗</span>
            </a>
          </>
        ) : section === 'musicCredits' ? (
          <>
            <div className="music-record" aria-hidden="true">
              <i />
              <span>♪</span>
            </div>
            {track ? (
              <div className="music-attribution">
                <h3>{track.title}</h3>
                <p>{track.artist}</p>
                <a
                  href={track.source}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {track.source}
                </a>
                <a
                  href={track.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {track.license}
                </a>
                {track.attribution && <p>{track.attribution}</p>}
                <p>{t.musicNote}</p>
              </div>
            ) : (
              <p className="statement-empty">{t.musicNote}</p>
            )}
          </>
        ) : (
          <>
            <div className="copyright-seal" aria-hidden="true">
              ©
            </div>
            <p className="copyright-owner">
              © {new Date().getFullYear()} cabal312512
            </p>
            <h3 className="copyright-rights">All Rights Reserved.</h3>
            <p>{t.rights}</p>
            <p>{t.excluded}</p>
            <p className="statement-footnote">{t.avatar}</p>
          </>
        )}
      </div>
    </Dialog>,
    document.body,
  );
}
