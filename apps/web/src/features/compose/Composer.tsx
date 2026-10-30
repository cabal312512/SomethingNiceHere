import { LetterDeliveryFields } from './LetterDeliveryFields';
import { letterDeliveryCopy } from '../../lib/letter-delivery-copy';
import { invalidatePocketSnapshot } from '../pocket/pocket-resource';
import { useState } from 'react';
import { api } from '@snh/api-client';
import {
  contributionSchema,
  type Contribution,
  type Kind,
  type Locale,
} from '@snh/contracts';
import { copy } from '../../lib/i18n';
import { GlassChoice } from '../../components/GlassChoice';
import { choiceLabel, choiceOptions } from '../../lib/choices';
import { composeCopy } from './compose-copy';
import { ComposeArt } from './ComposeArt';
import { useTags } from '../../lib/use-tags';
import './compose.css';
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
  const c = composeCopy[locale];
  useTags();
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
    const parsed = contributionSchema.safeParse({ ...form, kind: initialKind });
    if (!parsed.success) {
      setError(t.required);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { locale: _locale, ...submission } = parsed.data;
      const response = await api.submit(submission);
      invalidatePocketSnapshot();
      setAutomatic(response.status === 'published');
      setSuccess(true);
    } catch (err) {
      setError(errorText(err, t, locale));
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
        <h3>
          {form.letterToSelf
            ? letterDeliveryCopy[locale].saved
            : automatic
              ? t.autoSubmitted
              : t.submitted}
        </h3>
        <p>
          {form.letterToSelf
            ? letterDeliveryCopy[locale].savedHint
            : automatic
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
  const kind = initialKind;
  const moods = choiceOptions('mood', locale);
  const categories = choiceOptions('category', locale);
  const quickCategories = categories
    .filter((option) => option.value !== form.category)
    .slice(0, 2);
  const moodPicker = (
    <div className="compose-moods">
      <span className="compose-caption">{c.moods}</span>
      <div className="compose-tag-line">
        {form.moods.map((m) => (
          <button
            className="compose-tag is-picked"
            type="button"
            key={m}
            aria-pressed="true"
            onClick={() => {
              if (form.moods.length > 1)
                set(
                  'moods',
                  form.moods.filter((v) => v !== m),
                );
            }}
          >
            {choiceLabel('mood', m, locale)}
            {form.moods.length > 1 && <Icon name="close" size={12} />}
          </button>
        ))}
        <GlassChoice
          compact
          locale={locale}
          label={c.moods}
          value=""
          options={moods.filter((option) => !form.moods.includes(option.value))}
          scope="mood"
          className="compose-add-mood"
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
    </div>
  );
  return (
    <form
      className={'compose-form compose-' + kind}
      onSubmit={(event) => void submit(event)}
    >
      <div className="compose-hello">
        <p>
          {form.letterToSelf ? letterDeliveryCopy[locale].intro : c.intro[kind]}
        </p>
        <ComposeArt kind={kind} />
      </div>
      <div className="compose-paper">
        {kind === 'letter' && (
          <div className="compose-address">
            <span>{c.to}</span>
            {form.letterToSelf ? (
              <span>{letterDeliveryCopy[locale].self}</span>
            ) : (
              <GlassChoice
                compact
                locale={locale}
                label={t.audience}
                value={form.condition}
                scope="condition"
                onChange={(v) => set('condition', v)}
              />
            )}
            <span className="compose-postmark" aria-hidden="true">
              <Icon name="leaf" size={20} />
            </span>
          </div>
        )}
        <label className="compose-title-entry">
          <span className="compose-sr-only">{t.title}</span>
          <input
            aria-label={t.title}
            autoComplete="off"
            value={form.title}
            minLength={2}
            maxLength={80}
            required
            placeholder={c.title[kind]}
            onChange={(e) => set('title', e.target.value)}
          />
        </label>
        {kind === 'patch' && (
          <label className="compose-problem">
            <span>
              <Icon name="patch" size={14} />
              {c.problem}
            </span>
            <input
              aria-label={t.bug}
              value={form.bug}
              minLength={2}
              maxLength={400}
              required
              placeholder={t.bug}
              onChange={(e) => set('bug', e.target.value)}
            />
          </label>
        )}
        <label className="compose-body-entry">
          <span className="compose-sr-only">{t.body}</span>
          <textarea
            aria-label={t.body}
            value={form.body}
            rows={4}
            minLength={5}
            maxLength={1200}
            required
            placeholder={
              form.letterToSelf ? letterDeliveryCopy[locale].body : c.body[kind]
            }
            onChange={(e) => set('body', e.target.value)}
          />
        </label>
        <div className="compose-paper-foot">
          <span className="compose-paper-detail" aria-hidden="true">
            <Icon
              name={
                kind === 'borrow'
                  ? 'sun'
                  : kind === 'found'
                    ? 'leaf'
                    : kind === 'patch'
                      ? 'heart'
                      : 'letter'
              }
              size={15}
            />
            <i />
            <i />
            <i />
          </span>
          <span className="compose-count">
            {form.body.length}
            <span> / 1200</span>
          </span>
        </div>
        {kind === 'borrow' && (
          <div className="compose-time" role="group" aria-label={t.minutes}>
            <span>
              <Icon name="clock" size={16} />
              {c.minutes}
            </span>
            <div className="compose-time-options">
              {[3, 5, 10, 15, 20, 30, 45, 60].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={n + ' ' + t.timeUnit}
                  aria-pressed={form.minutes === n}
                  className={form.minutes === n ? 'is-picked' : ''}
                  onClick={() => set('minutes', n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <small>{t.timeUnit}</small>
          </div>
        )}
      </div>
      {kind === 'found' && (
        <div
          className="compose-category-line"
          role="group"
          aria-label={t.category}
        >
          <span className="compose-caption">{c.category}</span>
          <button
            type="button"
            className="compose-tag is-picked"
            aria-pressed="true"
          >
            <Icon name="leaf" size={14} />
            {choiceLabel('category', form.category, locale)}
          </button>
          {quickCategories.map((option) => (
            <button
              key={option.value}
              type="button"
              className="compose-tag"
              aria-pressed="false"
              onClick={() => set('category', option.value)}
            >
              {option.label}
            </button>
          ))}
          <GlassChoice
            compact
            locale={locale}
            label={t.category}
            value={form.category}
            scope="category"
            className="compose-more-category"
            onChange={(v) => set('category', v)}
          />
        </div>
      )}
      {kind === 'patch' && moodPicker}
      {kind === 'borrow' && (
        <details className="compose-extras">
          <summary>
            <Icon name="tune" size={15} />
            <span>{c.details}</span>
            <Icon name="plus" size={14} />
          </summary>
          <div className="compose-extra-content">
            <div className="compose-practical">
              <GlassChoice
                compact
                locale={locale}
                label={t.budget}
                value={form.cost}
                options={[0, 10, 20, 50, 100].map((n) => ({
                  value: String(n),
                  label: n === 0 ? t.free : '≤ ¥' + n,
                }))}
                onChange={(n) => set('cost', Number(n))}
              />
              <button
                type="button"
                className="compose-tag"
                aria-label={
                  t.outdoors + ': ' + (form.outdoors ? t.goOutside : t.indoors)
                }
                onClick={() => set('outdoors', !form.outdoors)}
              >
                <Icon name={form.outdoors ? 'sun' : 'pocket'} size={15} />
                {form.outdoors ? t.goOutside : t.indoors}
              </button>
              <button
                type="button"
                className="compose-tag"
                aria-label={
                  t.energy + ': ' + (form.energy === 'low' ? t.low : t.medium)
                }
                onClick={() =>
                  set('energy', form.energy === 'low' ? 'medium' : 'low')
                }
              >
                <Icon name="spark" size={15} />
                {form.energy === 'low' ? t.low : t.medium}
              </button>
            </div>
            {moodPicker}
          </div>
        </details>
      )}
      {kind === 'letter' && (
        <LetterDeliveryFields
          locale={locale}
          value={form}
          onChange={(next) => setForm((previous) => ({ ...previous, ...next }))}
        />
      )}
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
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="compose-bottom">
        <p
          className="compose-private"
          title={
            form.letterToSelf ? letterDeliveryCopy[locale].hint : t.composeIntro
          }
        >
          <Icon name="leaf" size={13} />
          {form.letterToSelf
            ? letterDeliveryCopy[locale].privacy
            : t.moderationNote}
        </p>
        <button type="button" className="compose-cancel" onClick={onClose}>
          {t.cancel}
        </button>
        <button className="compose-send" disabled={busy || paused}>
          <span>
            {paused ? (
              t.submissionsPaused
            ) : busy ? (
              <LoadingState
                inline
                kind={kind === 'letter' ? 'story' : 'garden'}
                label={t.submitting}
              />
            ) : (
              c.action[kind]
            )}
          </span>
          <span className="compose-send-icon">
            <Icon
              name={
                kind === 'letter'
                  ? 'letter'
                  : kind === 'found'
                    ? 'leaf'
                    : kind === 'patch'
                      ? 'patch'
                      : 'arrow'
              }
              size={19}
            />
          </span>
        </button>
      </div>
    </form>
  );
}
import { LoadingState } from '../../components/LoadingState';
