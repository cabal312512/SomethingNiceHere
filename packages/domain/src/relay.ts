import { DomainError } from './errors';
import { assessText } from './moderation';
import { detectContentLocale } from './content-language';
import {
  relayStateSchema,
  relayDailyStarts,
  relayPageSize,
  relayTurnPageSize,
  type RelayState,
  type RelayStory,
  type RelayAction,
  type RelayAdminAction,
  type RelayView,
  type PublicRelayStory,
  type RelayLocation,
  type RelayLibraryQuery,
  type RelayLibrary,
  type RelayStoryPage,
} from '@snh/contracts/relay';

/** Leases, daily quotas and appends commit together, in both storage adapters. */
export interface RelayRepository {
  read(): Promise<RelayState>;
  atomic<T>(change: (state: RelayState) => T, accountId?: string): Promise<T>;
}
export type RelayAuthor = {
  username?: string;
  location?: RelayLocation | null;
};
function fail(code: string): never {
  throw new DomainError(code, 409);
}
const dayMs = 86400000,
  zoneMs = 8 * 3600000;
export const relayDay = (now: number) =>
  new Date(now + zoneMs).toISOString().slice(0, 10);
export const relayDayReset = (now: number) =>
  (Math.floor((now + zoneMs) / dayMs) + 1) * dayMs - zoneMs;
export function upgradeRelay(s: RelayState) {
  if (s.rulesVersion !== 2) Object.assign(s, relayStateSchema.parse(s));
}
const joined = (story: RelayStory, id?: string) =>
  !!id &&
  (story.starterId === id ||
    story.members.includes(id) ||
    story.turns.some((t) => t.authorId === id));
const mayRead = (story: RelayStory, id: string | undefined, now: number) =>
  !!id &&
  (joined(story, id) ||
    (story.lease?.accountId === id && story.lease.expiresAt > now));
const visibleTurns = (story: RelayStory, id?: string) =>
  story.turns.filter(
    (t) =>
      ['published', 'hidden', 'deleted'].includes(t.status) ||
      (!!id && t.authorId === id),
  );
function remember(story: RelayStory, id: string) {
  if (!story.members.includes(id)) story.members.push(id);
}
function refresh(story: RelayStory, now: number) {
  if (['archived', 'paused', 'complete', 'deleted'].includes(story.state))
    return;
  story.state = story.turns.some((t) => t.status === 'pending')
    ? 'review'
    : 'waiting';
  if (story.state !== 'waiting') story.lease = null;
  story.maxTurns = 0;
  story.updatedAt = now;
  story.version++;
}
export function settleRelay(s: RelayState, now: number, random = Math.random) {
  upgradeRelay(s);
  s.starts = s.starts.filter((row) => row.day >= relayDay(now - dayMs));
  s.participants = s.participants.filter((p) => p.lastSeenAt > now - dayMs);
  for (const story of s.stories) {
    story.cooldowns = story.cooldowns.filter((c) => c.until > now);
    if (story.lease && story.lease.expiresAt <= now) {
      story.cooldowns.push({
        accountId: story.lease.accountId,
        until: now + 300000,
      });
      story.lease = null;
      story.version++;
      story.updatedAt = now;
    }
  }
  if (!s.settings.enabled) return;
  const held = new Map<string, number>();
  for (const story of s.stories)
    if (story.lease)
      held.set(
        story.lease.accountId,
        (held.get(story.lease.accountId) ?? 0) + 1,
      );
  for (const story of s.stories
    .filter((t) => t.state === 'waiting' && !t.lease)
    .sort((a, b) => a.updatedAt - b.updatedAt)) {
    const last = story.turns
      .filter((t) => ['published', 'hidden', 'deleted'].includes(t.status))
      .at(-1)?.authorId;
    const candidates = s.participants.filter(
      (p) =>
        p.willing &&
        p.lastSeenAt > now - 150000 &&
        p.accountId !== last &&
        !story.cooldowns.some((c) => c.accountId === p.accountId) &&
        (!s.settings.maxAssignments ||
          (held.get(p.accountId) ?? 0) < s.settings.maxAssignments),
    );
    const preferred = candidates.filter((p) => p.locale === story.locale),
      pool = preferred.length ? preferred : candidates;
    const next =
      pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    if (!next) continue;
    story.lease = {
      id: crypto.randomUUID(),
      accountId: next.accountId,
      phase: 'invited',
      createdAt: now,
      acceptedAt: null,
      expiresAt: now + s.settings.inviteSeconds * 1000,
      extended: false,
      anonymous: true,
    };
    held.set(next.accountId, (held.get(next.accountId) ?? 0) + 1);
    story.version++;
    story.updatedAt = now;
  }
}
export function publicRelay(
  story: RelayStory,
  accountId?: string,
  offset = 0,
  limit = Number.MAX_SAFE_INTEGER,
): PublicRelayStory {
  const turns = visibleTurns(story, accountId);
  return {
    id: story.id,
    title: story.title,
    locale: story.locale,
    createdAt: story.createdAt,
    updatedAt: story.updatedAt,
    version: story.version,
    state: story.state,
    maxTurns: 0,
    turns: turns.slice(offset, offset + limit).map((t) => ({
      id: t.id,
      body: ['hidden', 'deleted'].includes(t.status) ? '' : t.body,
      createdAt: t.createdAt,
      mine: !!accountId && t.authorId === accountId,
      anonymous: t.anonymous,
      authorName: t.anonymous ? null : t.authorName,
      location: t.location,
      status: t.status,
    })),
    turnCount: turns.length,
    turnOffset: offset,
    startedByMe: !!accountId && story.starterId === accountId,
    joinedByMe: joined(story, accountId),
    participants: new Set(
      story.turns
        .filter((t) => t.status === 'published' && t.authorId)
        .map((t) => t.authorId),
    ).size,
  };
}
const preview = (story: RelayStory, id?: string) => {
  const count = visibleTurns(story, id).length,
    result = publicRelay(story, id, Math.max(0, count - 2), 2);
  result.turns = result.turns.map((t) => ({
    ...t,
    body: t.body.slice(0, 160),
  }));
  return result;
};
export function relayView(
  s: RelayState,
  now: number,
  accountId?: string,
): RelayView {
  upgradeRelay(s);
  const day = relayDay(now);
  return {
    settings: { ...s.settings, maxTurns: 0 },
    serverNow: now,
    willing:
      s.participants.find((p) => p.accountId === accountId)?.willing ?? false,
    stories: s.stories
      .filter((story) => mayRead(story, accountId, now))
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 40)
      .map((t) => preview(t, accountId)),
    assignments: accountId
      ? s.stories
          .filter(
            (t) => t.lease?.accountId === accountId && t.lease.expiresAt > now,
          )
          .map((t) => ({ story: preview(t, accountId), lease: t.lease! }))
      : [],
    mine: accountId
      ? s.stories
          .flatMap((t) =>
            t.turns
              .filter(
                (p) =>
                  p.authorId === accountId &&
                  (p.status === 'pending' || p.status === 'rejected'),
              )
              .map((p) => ({
                storyId: t.id,
                title: t.title,
                status: p.status,
                body: p.body,
              })),
          )
          .slice(-40)
      : [],
    dailyStarts: accountId
      ? {
          count:
            s.starts.find(
              (row) => row.accountId === accountId && row.day === day,
            )?.count ?? 0,
          limit: relayDailyStarts,
          resetAt: relayDayReset(now),
        }
      : null,
    myStoriesCount: accountId
      ? s.stories.filter((t) => joined(t, accountId)).length
      : 0,
  };
}
export function relayLibrary(
  s: RelayState,
  query: RelayLibraryQuery,
  accountId?: string,
  now = Date.now(),
): RelayLibrary {
  upgradeRelay(s);
  if (!accountId) throw new DomainError('ACCOUNT_REQUIRED', 403);
  const rows = s.stories
    .filter((story) => mayRead(story, accountId, now))
    .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(rows.length / relayPageSize)),
    page = Math.min(query.page, pages);
  return {
    items: rows
      .slice((page - 1) * relayPageSize, page * relayPageSize)
      .map((story) => preview(story, accountId)),
    total: rows.length,
    page,
    pages,
    pageSize: relayPageSize,
  };
}
export function relayStoryPage(
  s: RelayState,
  id: string,
  page: number,
  accountId?: string,
  now = Date.now(),
): RelayStoryPage {
  upgradeRelay(s);
  const story = s.stories.find((t) => t.id === id);
  if (!story || !mayRead(story, accountId, now))
    throw new DomainError('NOT_FOUND', 404);
  const pages = Math.max(
    1,
    Math.ceil(visibleTurns(story, accountId).length / relayTurnPageSize),
  );
  page = Math.max(1, Math.min(page, pages));
  return {
    story: publicRelay(
      story,
      accountId,
      (page - 1) * relayTurnPageSize,
      relayTurnPageSize,
    ),
    page,
    pages,
    pageSize: relayTurnPageSize,
  };
}
export function actRelay(
  s: RelayState,
  accountId: string,
  action: RelayAction,
  now: number,
  author: RelayAuthor = {},
) {
  settleRelay(s, now);
  let lastActionStoryId: string | undefined;
  if (action.action === 'presence') {
    const p = s.participants.find((p) => p.accountId === accountId);
    if (p)
      Object.assign(p, {
        willing: action.willing,
        lastSeenAt: now,
        locale: action.locale,
      });
    else
      s.participants.push({
        accountId,
        willing: action.willing,
        lastSeenAt: now,
        locale: action.locale,
      });
    if (!action.willing)
      for (const story of s.stories)
        if (
          story.lease?.accountId === accountId &&
          story.lease.phase === 'invited'
        ) {
          story.lease = null;
          story.cooldowns.push({ accountId, until: now + 300000 });
          story.version++;
        }
  } else {
    if (!s.settings.enabled && action.action !== 'skip') fail('RELAY_PAUSED');
    if (action.action === 'start' || action.action === 'submit') {
      const previous = s.stories.find((t) =>
        t.turns.some(
          (p) => p.authorId === accountId && p.requestId === action.requestId,
        ),
      );
      if (previous)
        return {
          ...relayView(s, now, accountId),
          lastActionStoryId: previous.id,
        };
    }
    const attribution = (anonymous: boolean) => ({
      anonymous,
      authorName: anonymous ? null : (author.username ?? null),
      location: author.location ?? null,
    });
    if (action.action === 'start') {
      const day = relayDay(now),
        row = s.starts.find(
          (row) => row.accountId === accountId && row.day === day,
        );
      if ((row?.count ?? 0) >= relayDailyStarts) fail('RELAY_START_LIMIT');
      const assessment = assessText(action.title + '\n' + action.body);
      const story: RelayStory = {
        id: crypto.randomUUID(),
        title: action.title,
        locale: detectContentLocale({ title: action.title, body: action.body }),
        createdAt: now,
        updatedAt: now,
        version: 0,
        state:
          assessment.status === 'pending' || s.settings.manualReview
            ? 'review'
            : 'waiting',
        maxTurns: 0,
        starterId: accountId,
        members: [accountId],
        turns: [
          {
            id: crypto.randomUUID(),
            authorId: accountId,
            body: action.body,
            status: s.settings.manualReview ? 'pending' : assessment.status,
            flags: assessment.reviewFlags,
            createdAt: now,
            requestId: action.requestId,
            ...attribution(action.anonymous ?? true),
          },
        ],
        lease: null,
        cooldowns: [],
      };
      s.stories.push(story);
      lastActionStoryId = story.id;
      if (row) row.count++;
      else s.starts.push({ accountId, day, count: 1 });
    } else {
      const story = s.stories.find((t) => t.id === action.storyId);
      if (!story || story.state !== 'waiting') fail('RELAY_TASK_EXPIRED');
      const lease = story.lease;
      if (
        !lease ||
        lease.id !== action.leaseId ||
        lease.accountId !== accountId ||
        lease.expiresAt <= now
      )
        fail('RELAY_TASK_EXPIRED');
      if (action.action === 'accept') {
        if (lease.phase === 'invited') {
          lease.phase = 'writing';
          lease.acceptedAt = now;
          lease.expiresAt = now + s.settings.writingMinutes * 60000;
        }
        if (action.anonymous !== undefined) lease.anonymous = action.anonymous;
        remember(story, accountId);
      } else if (action.action === 'skip') {
        story.lease = null;
        story.cooldowns.push({ accountId, until: now + 300000 });
      } else if (action.action === 'extend') {
        if (
          lease.phase !== 'writing' ||
          lease.extended ||
          !s.settings.extensionMinutes
        )
          fail('RELAY_CANNOT_EXTEND');
        lease.extended = true;
        lease.expiresAt += s.settings.extensionMinutes * 60000;
      } else {
        if (lease.phase !== 'writing') fail('RELAY_TASK_EXPIRED');
        const assessment = assessText(action.body);
        story.turns.push({
          id: crypto.randomUUID(),
          authorId: accountId,
          body: action.body,
          status: s.settings.manualReview ? 'pending' : assessment.status,
          flags: assessment.reviewFlags,
          createdAt: now,
          requestId: action.requestId,
          ...attribution(action.anonymous ?? lease.anonymous),
        });
        remember(story, accountId);
        story.lease = null;
        refresh(story, now);
        lastActionStoryId = story.id;
      }
      story.version++;
      story.updatedAt = now;
    }
  }
  settleRelay(s, now);
  return {
    ...relayView(s, now, accountId),
    ...(lastActionStoryId ? { lastActionStoryId } : {}),
  };
}
export function adminRelay(
  s: RelayState,
  input: RelayAdminAction,
  now: number,
) {
  upgradeRelay(s);
  if (input.action === 'settings') {
    if (
      input.expectedEnabled !== undefined &&
      input.expectedEnabled !== s.settings.enabled
    )
      fail('VERSION_CONFLICT');
    s.settings = { ...input.settings, maxTurns: 0 };
  } else {
    const story = s.stories.find((t) => t.id === input.storyId);
    if (!story) throw new DomainError('NOT_FOUND', 404);
    if (story.version !== input.version) fail('VERSION_CONFLICT');
    if (input.action === 'delete') {
      story.state = 'deleted';
      story.title = '';
      for (const turn of story.turns) {
        turn.body = '';
        turn.flags = [];
        turn.status = 'deleted';
        turn.authorName = null;
        turn.location = null;
        turn.anonymous = true;
      }
      story.lease = null;
      story.cooldowns = [];
    } else if (story.state === 'deleted')
      throw new DomainError('NOT_FOUND', 404);
    else if (['pause', 'archive', 'finish'].includes(input.action)) {
      story.state =
        input.action === 'pause'
          ? 'paused'
          : input.action === 'archive'
            ? 'archived'
            : 'complete';
      story.lease = null;
    } else if (input.action === 'recall') {
      if (story.lease)
        story.cooldowns.push({
          accountId: story.lease.accountId,
          until: now + 300000,
        });
      story.lease = null;
    } else if (input.action === 'resume') {
      story.state = 'waiting';
      refresh(story, now);
    } else if (input.action === 'rename') {
      story.title = input.title;
      story.locale = detectContentLocale({
        title: input.title,
        body: story.turns[0]?.body ?? '',
      });
    } else if ('turnId' in input) {
      const turn = story.turns.find((t) => t.id === input.turnId);
      if (!turn) throw new DomainError('NOT_FOUND', 404);
      if (input.action === 'editTurn') {
        if (turn.status === 'deleted') fail('VERSION_CONFLICT');
        turn.body = input.body;
        turn.flags = assessText(input.body).reviewFlags;
      } else if (input.action === 'deleteTurn') {
        turn.body = '';
        turn.status = 'deleted';
        turn.flags = [];
        turn.authorName = null;
        turn.anonymous = true;
        turn.location = null;
        refresh(story, now);
      } else if (input.action === 'approve' || input.action === 'reject') {
        if (turn.status !== 'pending') fail('VERSION_CONFLICT');
        turn.status = input.action === 'approve' ? 'published' : 'rejected';
        if (!story.turns.some((t) => t.status === 'published'))
          story.state = 'archived';
        else refresh(story, now);
      } else {
        if (turn.status !== 'published') fail('VERSION_CONFLICT');
        turn.status = 'hidden';
      }
    }
    story.version++;
    story.updatedAt = now;
  }
  settleRelay(s, now);
}
export function eraseRelayAccount(
  s: RelayState,
  accountId: string,
  erase: boolean,
) {
  upgradeRelay(s);
  s.participants = s.participants.filter((p) => p.accountId !== accountId);
  s.starts = s.starts.filter((p) => p.accountId !== accountId);
  for (const story of s.stories) {
    if (story.lease?.accountId === accountId) story.lease = null;
    story.cooldowns = story.cooldowns.filter((p) => p.accountId !== accountId);
    story.members = story.members.filter((p) => p !== accountId);
    if (story.starterId === accountId) story.starterId = null;
    for (const turn of story.turns)
      if (turn.authorId === accountId) {
        turn.authorId = null;
        turn.authorName = null;
        turn.anonymous = true;
        if (erase) {
          turn.body = '';
          turn.location = null;
          turn.status = ['published', 'hidden', 'deleted'].includes(turn.status)
            ? 'hidden'
            : 'rejected';
        }
      }
    if (
      !['deleted', 'complete', 'paused'].includes(story.state) &&
      !story.turns.some((t) =>
        ['published', 'hidden', 'deleted'].includes(t.status),
      )
    )
      story.state = 'archived';
    else refresh(story, Date.now());
  }
}
