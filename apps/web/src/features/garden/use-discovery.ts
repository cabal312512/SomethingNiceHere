import { useEffect, useRef, useState } from 'react';
import { api } from '@snh/api-client';
import type {
  ContentStats,
  Discover,
  Kind,
  Locale,
  PublicContent,
  ReportReason,
} from '@snh/contracts';
import { copy } from '../../lib/i18n';
import { errorText } from '../../lib/errors';
import { experienceCopy } from './experience-copy';

export function useDiscovery(
  kind: Kind,
  locale: Locale,
  notify: (text: string) => void,
  canSubmit = true,
  readOnly = false,
  disabled = false,
) {
  const t = copy[locale];
  const [query, setQuery] = useState<Discover>({
    kind,
    locale,
    mood: kind === 'patch' ? 'custom:觉得不顺手' : 'custom:闲着没事',
    minutes: 10,
    cost: 0,
    outdoors: 'no',
    category: 'custom:通勤路上',
    condition: 'any',
    localHour: 12,
    localDay: 1,
  });
  const [item, setItem] = useState<PublicContent | null>(null);
  const [stats, setStats] = useState<ContentStats>({
    borrowed: 0,
    completed: 0,
    receipts: [],
  });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [step, setStep] = useState<'new' | 'borrowed' | 'receipt' | 'done'>(
    'new',
  );
  const [receipt, setReceipt] = useState('');
  const [revision, setRevision] = useState(0);
  const requests = useRef(0);

  async function discover(
    next = query,
    exclude: string | null = item?.id ?? null,
  ) {
    if (disabled) return;
    const request = ++requests.current;
    setBusy(true);
    setError('');
    try {
      const time = new Date();
      const result = await api.discover({
        ...next,
        localHour: time.getHours(),
        localDay: time.getDay(),
        exclude: exclude ?? undefined,
      });
      if (request !== requests.current) return;
      setItem(result.item);
      setStep('new');
      setReceipt('');
      setRevision((value) => value + 1);
      setStats({ borrowed: 0, completed: 0, receipts: [] });
      if (result.item && (kind === 'borrow' || kind === 'patch')) {
        const data = await api.stats(result.item.id);
        if (request === requests.current) setStats(data);
      }
    } catch (err) {
      if (request === requests.current) setError(errorText(err, t, locale));
    } finally {
      if (request === requests.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!disabled) void discover();
    else setBusy(false);
    return () => {
      requests.current++;
    };
  }, [disabled]);

  function choose(values: Partial<Discover>) {
    if (disabled) return;
    const next = { ...query, ...values };
    setQuery(next);
    void discover(next, null);
  }
  async function feedback(action: 'borrow' | 'complete' | 'helpful') {
    if (disabled || !item || busy) return;
    if (!canSubmit) {
      setError(t.submissionsPaused);
      return;
    }
    const request = requests.current;
    setBusy(true);
    setError('');
    try {
      const data = await api.feedback(item.id, {
        action,
        receipt: action !== 'borrow' ? receipt : '',
      });
      if (request !== requests.current) return;
      setStats(data);
      setStep(action === 'borrow' ? 'borrowed' : 'done');
      if (action === 'complete') notify(t.receiptThanks);
    } catch (err) {
      if (request === requests.current) setError(errorText(err, t, locale));
    } finally {
      if (request === requests.current) setBusy(false);
    }
  }
  async function report(reason: ReportReason) {
    if (disabled || !item || busy) return false;
    if (readOnly) {
      setError(t.submissionsPaused);
      return false;
    }
    setBusy(true);
    setError('');
    try {
      await api.report(item.id, reason);
      notify(t.reported);
      return true;
    } catch (err) {
      setError(errorText(err, t, locale));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    kind,
    disabled,
    canSubmit,
    readOnly,
    locale,
    t,
    v: experienceCopy[locale],
    query,
    item,
    stats,
    busy,
    error,
    step,
    receipt,
    revision,
    setReceipt,
    setStep,
    choose,
    discover,
    feedback,
    report,
  };
}

export type DiscoveryState = ReturnType<typeof useDiscovery>;
export type ExperienceProps = {
  state: DiscoveryState;
  onCompose: () => void;
  onReport: () => void;
};
