import { useEffect, useState } from 'react';
import type { Kind, Locale, ReportReason } from '@snh/contracts';
import { Dialog } from '../../components/Dialog';
import { GlassChoice } from '../../components/GlassChoice';
import { useDiscovery } from './use-discovery';
import { BorrowExperience } from './BorrowExperience';
import { GalleryExperience } from './GalleryExperience';
import { PatchExperience } from './PatchExperience';
import { LetterExperience } from './LetterExperience';

export function FeaturePanel({
  kind,
  locale,
  onCompose,
  notify,
  readOnly = false,
  canSubmit = true,
  disabled = false,
}: {
  kind: Kind;
  locale: Locale;
  onCompose: () => void;
  notify: (text: string) => void;
  readOnly?: boolean;
  canSubmit?: boolean;
  disabled?: boolean;
}) {
  const state = useDiscovery(
    kind,
    locale,
    notify,
    canSubmit,
    readOnly,
    disabled,
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('harmful');
  useEffect(() => {
    if (disabled) setReportOpen(false);
  }, [disabled]);
  const { t, error, busy, discover, report } = state;
  const props = { state, onCompose, onReport: () => setReportOpen(true) };
  return (
    <div
      className={`feature-panel experience-${kind} ${!canSubmit ? 'submissions-paused' : ''} ${readOnly ? 'site-readonly' : ''}`}
    >
      {!canSubmit && (
        <p className="module-pause-notice" role="status">
          {t.submissionsPaused}
        </p>
      )}
      {error && !reportOpen && (
        <p className="error-message" role="alert">
          {error}
          <button className="text-button" onClick={() => void discover()}>
            {t.retry}
          </button>
        </p>
      )}
      {kind === 'borrow' ? (
        <BorrowExperience {...props} />
      ) : kind === 'found' ? (
        <GalleryExperience {...props} />
      ) : kind === 'patch' ? (
        <PatchExperience {...props} />
      ) : (
        <LetterExperience {...props} />
      )}
      {reportOpen && (
        <Dialog
          title={t.reportTitle}
          closeLabel={t.close}
          onClose={() => setReportOpen(false)}
        >
          <label className="field">
            {t.reportReason}
            <GlassChoice
              locale={locale}
              label={t.reportReason}
              value={reason}
              options={(['harmful', 'spam', 'private', 'other'] as const).map(
                (value) => ({ value, label: t[`report_${value}`] }),
              )}
              onChange={(value) => setReason(value as ReportReason)}
            />
          </label>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button
              className="text-button"
              onClick={() => setReportOpen(false)}
            >
              {t.back}
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={async () => {
                if (await report(reason)) setReportOpen(false);
              }}
            >
              {t.reportSend}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
