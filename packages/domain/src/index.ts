import { deliveryTime } from './letter-delivery';
export { deliveryTime, visibleInPocket } from './letter-delivery';
import type {
  BorrowRecord,
  ContentRecord,
  ContentStats,
  Contribution,
  Discover,
  Feedback,
  Kind,
  ContentLocale,
  PublicContent,
  ReportReason,
  Session,
  Status,
  Profile,
  Geo,
  Credential,
  Origin,
} from '@snh/contracts';
import {
  contentTopics,
  contentLocaleSchema,
  termMatch,
  resolveTopics,
  type TermLink,
} from '@snh/contracts';
import { assessContribution, reviewFlags } from './moderation';
import { assertApprovedTags, tagLinks } from './tags';
import { detectContentLocale } from './content-language';
export { detectContentLocale, resolveContentLocale } from './content-language';
export {
  reviewFlags,
  assessText,
  assessContribution,
  moderationInfo,
} from './moderation';

import { DomainError } from './errors';
export { DomainError } from './errors';
export interface Repository {
  canvas: import('./canvas').CanvasRepository;
  journal: import('./journal').JournalRepository;
  habitats: import('./journal').HabitatRepository;
  relay: import('./relay').RelayRepository;
  backup?: import('./backup').BackupRepository;
  accounts: import('./accounts').AccountRepository;
  tags: import('./tags').TagRepository;
  admin: import('./admin').AdminRepository;
  session(hash: string): Promise<Session | undefined>;
  saveSession(session: Session): Promise<void>;
  profile(id: string): Promise<{ profile: Profile; geo: Geo }>;
  updateProfile(id: string, profile: Profile): Promise<void>;
  saveCredential(credential: Credential): Promise<void>;
  recovery(hash: string): Promise<Session | undefined>;
  revokeRecovery(id: string): Promise<void>;
  interactions(id: string): Promise<BorrowRecord[]>;
  ownReceipts(
    id: string,
  ): Promise<
    (import('@snh/contracts/account').ReceiptRecord & { contentId: string })[]
  >;
  importContent(
    id: string,
    profile: Profile,
    rows: ContentRecord[],
  ): Promise<number>;
  published(kind: Kind, locale?: ContentLocale): Promise<ContentRecord[]>;
  content(id: string): Promise<ContentRecord | undefined>;
  insertContent(content: ContentRecord): Promise<void>;
  own(sessionId: string): Promise<ContentRecord[]>;
  removeContent(id: string, sessionId: string): Promise<boolean>;
  feedback(
    contentId: string,
    sessionId: string,
    input: Feedback,
  ): Promise<void>;
  stats(contentId: string): Promise<ContentStats>;
  report(
    contentId: string,
    sessionId: string,
    reason: ReportReason,
  ): Promise<void>;
  forget(sessionId: string): Promise<void>;
  limit(key: string, max: number, expiresAt: number): Promise<boolean>;
  reviewQueue(): Promise<{
    content: ContentRecord[];
    receipts: BorrowRecord[];
  }>;
  moderate(
    id: string,
    target: 'content' | 'receipt',
    status: 'published' | 'rejected',
  ): Promise<boolean>;
}
export function toPublic(row: ContentRecord): PublicContent {
  const {
    ownerId: _ownerId,
    status: _status,
    reviewFlags: _flags,
    originSnapshot: _snapshot,
    ...publicRow
  } = row;
  return { ...publicRow, userSubmitted: !row.seed && Boolean(row.ownerId) };
}
export function matches(
  row: ContentRecord,
  query: Discover,
  now: number,
): boolean {
  return matchScore(row, query, now) > 0;
}
export function matchScore(
  row: ContentRecord,
  query: Discover,
  now: number,
  links: TermLink[] = [],
): number {
  if (
    row.letterToSelf ||
    row.status !== 'published' ||
    row.kind !== query.kind ||
    row.availableAt > now
  )
    return 0;
  if (query.kind === 'patch')
    return termMatch('mood', row.moods, query.mood, row.topics?.mood, links);
  if (query.kind === 'borrow') {
    return row.minutes <= query.minutes &&
      row.cost <= query.cost &&
      (!row.outdoors || query.outdoors === 'yes')
      ? termMatch('mood', row.moods, query.mood, row.topics?.mood, links)
      : 0;
  }
  if (query.kind === 'found')
    return termMatch(
      'category',
      [row.category],
      query.category,
      row.topics?.category,
      links,
    );
  const conditions =
    row.topics?.condition ?? resolveTopics('condition', row.condition);
  if (
    conditions.includes('late') &&
    !(query.localHour >= 23 || query.localHour < 5)
  )
    return 0;
  if (
    conditions.includes('monday') &&
    !(query.localDay === 1 && query.localHour >= 5 && query.localHour < 12)
  )
    return 0;
  // A general letter can be delivered to anyone, after more specific matches.
  if (conditions.includes('any')) return 20;
  if (
    conditions.some((id) => id === 'late' || id === 'monday') &&
    resolveTopics('condition', query.condition, links).includes('any')
  )
    return 30;
  return termMatch(
    'condition',
    [row.condition],
    query.condition,
    row.topics?.condition,
    links,
  );
}
export class GardenService {
  constructor(
    private repo: Repository,
    private now = () => Date.now(),
    private random = () => Math.random(),
  ) {}
  async discover(query: Discover, links: TermLink[] = []) {
    const [tags, rows, controls] = await Promise.all([
      this.repo.tags.published(),
      this.repo.published(query.kind),
      this.repo.admin.controls(),
    ]);
    links = tagLinks(tags);
    const now = this.now();
    const ranked = rows
      .map((stored) => {
        const row = { ...stored, topics: contentTopics(stored, links) };
        return { row, score: matchScore(row, query, now, links) };
      })
      .filter(({ score }) => score > 0);
    // Rank within each language, then draw a language. A large foreign-language
    // catalogue must not dilute the administrator's configured probability.
    const pools = contentLocaleSchema.options.map((locale) => {
      const local = ranked.filter(({ row }) => row.locale === locale);
      const best = Math.max(0, ...local.map(({ score }) => score));
      const candidates = local
        .filter(({ score }) => (best >= 90 ? score >= 90 : score === best))
        .map(({ row }) => row);
      const fresh = candidates.filter((row) => row.id !== query.exclude);
      return { locale, rows: fresh.length ? fresh : candidates };
    });
    const preferred = pools.find(({ locale }) => locale === query.locale)!.rows;
    const alternatives = pools.filter(
      ({ locale, rows }) => locale !== query.locale && rows.length,
    );
    const percent = controls.config.sameLanguagePercent;
    const usePreferred =
      preferred.length > 0 &&
      (!alternatives.length || this.random() < percent / 100);
    const pool = usePreferred
      ? preferred
      : (alternatives[Math.floor(this.random() * alternatives.length)]?.rows ??
        preferred);
    const item = pool[Math.floor(this.random() * pool.length)];
    if (!item) return null;
    const result = toPublic(item);
    if (item.ownerId) {
      const { profile, geo } = await this.repo.profile(item.ownerId);
      if (profile.origin.mode !== 'hidden')
        result.origin =
          item.originSnapshot === undefined
            ? publicOrigin(profile, geo)
            : (item.originSnapshot ?? undefined);
    } else if (item.originSnapshot) result.origin = item.originSnapshot;
    return result;
  }
  async submit(input: Contribution, sessionId: string) {
    const {
      website: _trap,
      delayDays: _delay,
      deliverAt: _deliverAt,
      ...fields
    } = input;
    const now = this.now();
    const availableAt = deliveryTime(input, now);
    const tags = await this.repo.tags.published();
    assertApprovedTags(input, tags);
    const item: ContentRecord = {
      ...fields,
      locale: detectContentLocale(fields),
      topics: contentTopics(fields, tagLinks(tags)),
      id: crypto.randomUUID(),
      ownerId: sessionId,
      ...assessContribution(input),
      seed: false,
      createdAt: now,
      availableAt,
    };
    await this.repo.insertContent(item);
    return { id: item.id, status: item.status as Status };
  }
  async available(id: string, allowLetter = false) {
    const row = await this.repo.content(id);
    if (
      !row ||
      row.letterToSelf ||
      row.status !== 'published' ||
      row.availableAt > this.now() ||
      (!allowLetter && row.kind === 'letter')
    )
      throw new DomainError('NOT_FOUND', 404);
    return row;
  }
  async feedback(id: string, sessionId: string, input: Feedback) {
    const row = await this.available(id);
    if (row.kind !== 'borrow' && row.kind !== 'patch')
      throw new DomainError('NOT_BORROWABLE', 400);
    if (
      (row.kind === 'borrow' && input.action === 'helpful') ||
      (row.kind === 'patch' && input.action !== 'helpful')
    )
      throw new DomainError('INVALID_INPUT', 400);
    await this.repo.feedback(id, sessionId, input);
    return this.repo.stats(id);
  }
  async report(id: string, sessionId: string, reason: ReportReason) {
    await this.available(id, true);
    await this.repo.report(id, sessionId, reason);
  }
}

export function publicOrigin(profile: Profile, geo: Geo): Origin | undefined {
  if (
    profile.origin.mode === 'custom' &&
    profile.origin.label &&
    !reviewFlags(profile.origin.label).length
  )
    return { label: profile.origin.label, custom: true };
  if (profile.origin.mode === 'auto' && (geo.country || geo.region)) return geo;
  return undefined;
}
