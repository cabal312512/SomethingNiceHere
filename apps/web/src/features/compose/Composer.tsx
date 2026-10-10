import { useState } from 'react';
import { api } from '@snh/api-client';
import {
  contributionSchema,
  type Contribution,
  type Kind,
  type Locale,
} from '@snh/contracts';
import { copy, kinds } from '../../lib/i18n';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceLabel } from '../../lib/choices';
import { errorText } from '../../lib/errors';
import { Icon } from '../../components/Icon';
import type { SiteConfig } from '@snh/contracts/admin';
import { initialControls } from '../../lib/site-controls';
type SubmissionForm = Omit<Contribution, 'locale'>;
export default function Composer({
  locale,
  initialKind,
  onClose,
  settings = initialControls,
}: {
  locale: Locale;
  initialKind: Kind;
  onClose: () => void;
  settings?: SiteConfig;
}) {
  const t = copy[locale];
  const [form, setForm] = useState<SubmissionForm>({
    kind: initialKind,
    title: '',
    body: '',
    bug: '',
    moods: ['tired'],
    category: 'little',
    minutes: 10,
    cost: 0,
    energy: 'low',
    outdoors: false,
    condition: 'any',
    delayDays: 0,
    website: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const paused =
    settings.readOnly ||
    !settings.submissions ||
    !settings.modules[form.kind].enabled ||
    !settings.modules[form.kind].submissions;
  function set<K extends keyof SubmissionForm>(
    key: K,
    value: SubmissionForm[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }
  async function submit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (paused) {
      setError(t.submissionsPaused);
      return;
    }
    const parsed = contributionSchema.safeParse(form);
    if (!parsed.success) {
      setError(t.required);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { locale: _locale, ...submission } = parsed.data;
      const response = await api.submit(submission);
      setAutomatic(response.status === 'published');
      setSuccess(true);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }
  if (success)
    return (
      <div className="submitted">
        <span className="success-symbol">
          <Icon name="check" size={32} />
        </span>
        <h3>{automatic ? t.autoSubmitted : t.submitted}</h3>
        <p>
          {automatic
            ? form.kind === 'letter' && form.delayDays > 0
              ? t.autoScheduled
              : t.autoSubmittedDetail
            : t.submittedDetail}
        </p>
        <button className="button primary" onClick={onClose}>
          {t.done}
        </button>
      </div>
    );
  return (
    <form className="compose-form" onSubmit={(event) => void submit(event)}>
      <p className="dialog-intro">{t.composeIntro}</p>
      <label className="field">
        {t.type}
        <GlassChoice
          locale={locale}
          label={t.type}
          value={form.kind}
          options={kinds
            .filter(
              (kind) =>
                settings.modules[kind].enabled &&
                settings.modules[kind].submissions,
            )
            .map((value) => ({ value, label: t[value] }))}
          onChange={(value) => set('kind', value as Kind)}
        />
      </label>
      <label className="field">
        {t.title}
        <input
          autoComplete="off"
          value={form.title}
          minLength={2}
          maxLength={80}
          required
          onChange={(e) => set('title', e.target.value)}
        />
        <span className="field-count">{form.title.length}/80</span>
      </label>
      {form.kind === 'patch' && (
        <label className="field">
          {t.bug}
          <input
            value={form.bug}
            minLength={2}
            maxLength={120}
            required
            onChange={(e) => set('bug', e.target.value)}
          />
        </label>
      )}
      <label className="field">
        {t.body}
        <textarea
          value={form.body}
          rows={5}
          minLength={5}
          maxLength={600}
          required
          onChange={(e) => set('body', e.target.value)}
        />
        <span className="field-count">{form.body.length}/600</span>
      </label>
      <div className="honeypot" aria-hidden="true">
        <label>
          Website
          <input
            name="website"
            value={form.website}
            tabIndex={-1}
            autoComplete="off"
            onChange={(e) => set('website', e.target.value)}
          />
        </label>
      </div>
      {form.kind === 'borrow' && (
        <>
          <div className="field-row">
            <label className="field">
              {t.minutes}
              <GlassChoice
                locale={locale}
                label={t.minutes}
                value={form.minutes}
                options={[3, 5, 10, 15, 20, 30, 45, 60].map((n) => ({
                  value: String(n),
                  label: n + ' ' + t.timeUnit,
                }))}
                onChange={(n) => set('minutes', Number(n))}
              />
            </label>
            <label className="field">
              {t.budget}
              <GlassChoice
                locale={locale}
                label={t.budget}
                value={form.cost}
                options={[0, 10, 20, 50, 100].map((n) => ({
                  value: String(n),
                  label: n === 0 ? t.free : '≤ ¥' + n,
                }))}
                onChange={(n) => set('cost', Number(n))}
              />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              {t.outdoors}
              <GlassChoice
                locale={locale}
                label={t.outdoors}
                value={String(form.outdoors)}
                options={[
                  { value: 'false', label: t.indoors },
                  { value: 'true', label: t.goOutside },
                ]}
                onChange={(v) => set('outdoors', v === 'true')}
              />
            </label>
            <label className="field">
              {t.energy}
              <GlassChoice
                locale={locale}
                label={t.energy}
                value={form.energy}
                options={[
                  { value: 'low', label: t.low },
                  { value: 'medium', label: t.medium },
                ]}
                onChange={(v) => set('energy', v as 'low' | 'medium')}
              />
            </label>
          </div>
        </>
      )}
      {(form.kind === 'borrow' || form.kind === 'patch') && (
        <div className="field">
          <span>{t.mood}</span>
          <div className="selected-terms">
            {form.moods.map((m) => (
              <button
                className="selected-term"
                type="button"
                key={m}
                onClick={() => {
                  if (form.moods.length > 1)
                    set(
                      'moods',
                      form.moods.filter((v) => v !== m),
                    );
                }}
              >
                {choiceLabel('mood', m, locale)}
                <Icon name="close" size={12} />
              </button>
            ))}
          </div>
          <GlassChoice
            locale={locale}
            label={t.mood}
            value={form.moods[0] ?? 'tired'}
            scope="mood"
            onChange={(m) => {
              if (!form.moods.includes(m))
                set(
                  'moods',
                  form.moods.length < 8
                    ? [...form.moods, m]
                    : [m, ...form.moods.slice(1)],
                );
            }}
          />
        </div>
      )}
      {form.kind === 'found' && (
        <label className="field">
          {t.category}
          <GlassChoice
            locale={locale}
            label={t.category}
            value={form.category}
            scope="category"
            onChange={(v) => set('category', v)}
          />
        </label>
      )}
      {form.kind === 'letter' && (
        <div className="field-row">
          <label className="field">
            {t.audience}
            <GlassChoice
              locale={locale}
              label={t.audience}
              value={form.condition}
              scope="condition"
              onChange={(v) => set('condition', v)}
            />
          </label>
          <label className="field">
            {t.delay}
            <GlassChoice
              locale={locale}
              label={t.delay}
              value={form.delayDays}
              options={([0, 7, 30, 90] as const).map((n) => ({
                value: String(n),
                label: t[`delay${n}`],
              }))}
              onChange={(n) =>
                set('delayDays', Number(n) as Contribution['delayDays'])
              }
            />
          </label>
        </div>
      )}
      <p className="fine-print moderation-note">
        <Icon name="leaf" size={17} />
        {t.moderationNote}
      </p>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="text-button" onClick={onClose}>
          {t.cancel}
        </button>
        <button className="button primary" disabled={busy || paused}>
          {paused ? t.submissionsPaused : busy ? t.submitting : t.submit}
          <Icon name="arrow" size={17} />
        </button>
      </div>
    </form>
  );
}
