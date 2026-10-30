import { useState } from 'react';
import type { Contribution, Locale } from '@snh/contracts';
import { letterDeliveryCopy } from '../../lib/letter-delivery-copy';

type Delivery = Pick<Contribution, 'delayDays' | 'deliverAt' | 'letterToSelf'>;
export function LetterDeliveryFields({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: Delivery;
  onChange: (next: Partial<Delivery>) => void;
}) {
  const t = letterDeliveryCopy[locale];
  const [custom, setCustom] = useState(false);
  const localMinimum = new Date(
    Date.now() + 60000 - new Date().getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 16);
  return (
    <section className="compose-delivery">
      <span className="compose-caption">{t.recipient}</span>
      <div role="group" aria-label={t.recipient}>
        {[false, true].map((self) => (
          <button
            type="button"
            key={String(self)}
            className={Boolean(value.letterToSelf) === self ? 'is-picked' : ''}
            aria-pressed={Boolean(value.letterToSelf) === self}
            onClick={() => onChange({ letterToSelf: self })}
          >
            {self ? t.self : t.public}
          </button>
        ))}
      </div>
      <span className="compose-caption">{t.when}</span>
      <div role="group" aria-label={t.when}>
        {[0, 7, 30, 90].map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={!custom && value.delayDays === days}
            className={!custom && value.delayDays === days ? 'is-picked' : ''}
            onClick={() => {
              setCustom(false);
              onChange({ delayDays: days, deliverAt: undefined });
            }}
          >
            {days === 0 ? t.now : t.days.replace('{n}', String(days))}
          </button>
        ))}
        <button
          type="button"
          className={custom ? 'is-picked' : ''}
          aria-pressed={custom}
          onClick={() => {
            if (custom) return;
            setCustom(true);
            onChange({ deliverAt: undefined });
          }}
        >
          {t.custom}
        </button>
      </div>
      {custom && (
        <label className="field">
          {t.date}
          <input
            type="datetime-local"
            aria-label={t.date}
            required
            min={localMinimum}
            onChange={(event) => {
              const date = new Date(event.target.value).getTime();
              onChange({ deliverAt: Number.isFinite(date) ? date : undefined });
            }}
          />
        </label>
      )}
      <p className="compose-private">
        {value.letterToSelf ? t.hint : t.publicHint}
      </p>
    </section>
  );
}
