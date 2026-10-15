import { DomainError } from './index';
import { assessText } from './moderation';
import { detectContentLocale } from './content-language';
import type {
  RelayState,
  RelayStory,
  RelayAction,
  RelayAdminAction,
  RelayView,
  PublicRelayStory,
} from '@snh/contracts/relay';

/** The whole queue is modified inside one durable transaction, including quotas. */
export interface RelayRepository {
  read(): Promise<RelayState>;
  atomic<T>(change: (state: RelayState) => T, accountId?: string): Promise<T>;
}
const fail = (code: string) => {
  throw new DomainError(code, 409);
};
function refresh(story: RelayStory, now: number) {
  if (
    story.state === 'archived' ||
    story.state === 'paused' ||
    story.state === 'complete'
  )
    return;
  story.state = story.turns.some((t) => t.status === 'pending')
    ? 'review'
    : story.turns.filter(
          (t) => t.status === 'published' || t.status === 'hidden',
        ).length >= story.maxTurns
      ? 'complete'
      : 'waiting';
  if (story.state !== 'waiting') story.lease = null;
  story.updatedAt = now;
  story.version++;
}
export function settleRelay(s: RelayState, now: number, random = Math.random) {
  // Presence is transient; never retain an unbounded history of inactive visitors.
  s.participants = s.participants.filter((p) => p.lastSeenAt > now - 86400000);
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
  for (const story of s.stories
    .filter((t) => t.state === 'waiting' && !t.lease)
    .sort((a, b) => a.updatedAt - b.updatedAt)) {
    const candidates = s.participants.filter(
      (p) =>
        p.willing &&
        p.lastSeenAt > now - 150000 &&
        !story.turns.some((t) => t.authorId === p.accountId) &&
        !story.cooldowns.some((c) => c.accountId === p.accountId) &&
        s.stories.filter((t) => t.lease?.accountId === p.accountId).length <
          s.settings.maxAssignments,
    );
    const preferred = candidates.filter((p) => p.locale === story.locale);
    const pool = preferred.length ? preferred : candidates;
    const next = pool[Math.floor(random() * pool.length)];
    if (!next) continue;
    story.lease = {
      id: crypto.randomUUID(),
      accountId: next.accountId,
      phase: 'invited',
      expiresAt: now + s.settings.inviteSeconds * 1000,
      extended: false,
    };
    story.version++;
    story.updatedAt = now;
  }
}
export function publicRelay(
  story: RelayStory,
  accountId?: string,
): PublicRelayStory {
  return {
    id: story.id,
    title: story.title,
    locale: story.locale,
    createdAt: story.createdAt,
    updatedAt: story.updatedAt,
    version: story.version,
    state: story.state,
    maxTurns: story.maxTurns,
    turns: story.turns
      .filter((t) => t.status === 'published' || t.status === 'hidden')
      .map((t) => ({
        id: t.id,
        body: t.status === 'hidden' ? '' : t.body,
        createdAt: t.createdAt,
        mine: !!accountId && t.authorId === accountId,
      })),
    participants: new Set(
      story.turns
        .filter((t) => t.status === 'published' && t.authorId)
        .map((t) => t.authorId),
    ).size,
  };
}
export function relayView(
  s: RelayState,
  now: number,
  accountId?: string,
): RelayView {
  const visible = s.stories.filter(
    (t) =>
      t.state !== 'archived' && t.turns.some((p) => p.status === 'published'),
  );
  return {
    settings: s.settings,
    serverNow: now,
    willing:
      s.participants.find((p) => p.accountId === accountId)?.willing ?? false,
    stories: visible
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 40)
      .map((t) => publicRelay(t, accountId)),
    assignments: accountId
      ? s.stories
          .filter(
            (t) => t.lease?.accountId === accountId && t.lease.expiresAt > now,
          )
          .map((t) => ({ story: publicRelay(t, accountId), lease: t.lease! }))
      : [],
    mine: accountId
      ? s.stories
          .filter((t) => t.state !== 'archived')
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
      : [],
  };
}
export function actRelay(
  s: RelayState,
  accountId: string,
  action: RelayAction,
  now: number,
) {
  settleRelay(s, now);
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
    // A retry after an ambiguous network result must not append a second turn.
    if (
      (action.action === 'start' || action.action === 'submit') &&
      s.stories.some((t) =>
        t.turns.some(
          (p) => p.authorId === accountId && p.requestId === action.requestId,
        ),
      )
    )
      return relayView(s, now, accountId);
    if (action.action === 'start') {
      if (
        s.stories.filter(
          (t) =>
            t.turns[0]?.authorId === accountId && t.createdAt > now - 86400000,
        ).length >= 3
      )
        fail('RELAY_START_LIMIT');
      const assessment = assessText(action.title + '\n' + action.body);
      s.stories.push({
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
        maxTurns: s.settings.maxTurns,
        turns: [
          {
            id: crypto.randomUUID(),
            authorId: accountId,
            body: action.body,
            status: s.settings.manualReview ? 'pending' : assessment.status,
            flags: assessment.reviewFlags,
            createdAt: now,
            requestId: action.requestId,
          },
        ],
        lease: null,
        cooldowns: [],
      });
    } else {
      const story = s.stories.find((t) => t.id === action.storyId);
      if (!story || story.state !== 'waiting') fail('RELAY_TASK_EXPIRED');
      const lease = story!.lease;
      if (
        !lease ||
        lease.id !== action.leaseId ||
        lease.accountId !== accountId ||
        lease.expiresAt <= now
      )
        fail('RELAY_TASK_EXPIRED');
      if (action.action === 'accept') {
        if (lease!.phase === 'invited') {
          lease!.phase = 'writing';
          lease!.expiresAt = now + s.settings.writingMinutes * 60000;
        }
      } else if (action.action === 'skip') {
        story!.lease = null;
        story!.cooldowns.push({ accountId, until: now + 300000 });
      } else if (action.action === 'extend') {
        if (
          lease!.phase !== 'writing' ||
          lease!.extended ||
          !s.settings.extensionMinutes
        )
          fail('RELAY_CANNOT_EXTEND');
        lease!.extended = true;
        lease!.expiresAt += s.settings.extensionMinutes * 60000;
      } else {
        if (lease!.phase !== 'writing') fail('RELAY_TASK_EXPIRED');
        const assessment = assessText(action.body);
        story!.turns.push({
          id: crypto.randomUUID(),
          authorId: accountId,
          body: action.body,
          status: s.settings.manualReview ? 'pending' : assessment.status,
          flags: assessment.reviewFlags,
          createdAt: now,
          requestId: action.requestId,
        });
        story!.lease = null;
        refresh(story!, now);
      }
      story!.version++;
      story!.updatedAt = now;
    }
  }
  settleRelay(s, now);
  return relayView(s, now, accountId);
}
export function adminRelay(
  s: RelayState,
  input: RelayAdminAction,
  now: number,
) {
  if (input.action === 'settings') {
    s.settings = input.settings;
    // Pausing does not delete valid leases; their clocks continue to run.
  } else {
    const story = s.stories.find((t) => t.id === input.storyId);
    if (!story) throw new DomainError('NOT_FOUND', 404);
    if (story.version !== input.version) fail('VERSION_CONFLICT');
    if (input.action === 'delete')
      s.stories = s.stories.filter((t) => t.id !== story.id);
    else if (
      input.action === 'pause' ||
      input.action === 'archive' ||
      input.action === 'finish'
    ) {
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
        turn.body = input.body;
        turn.flags = assessText(input.body).reviewFlags;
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
  s.participants = s.participants.filter((p) => p.accountId !== accountId);
  for (const story of s.stories) {
    if (story.lease?.accountId === accountId) story.lease = null;
    story.cooldowns = story.cooldowns.filter((p) => p.accountId !== accountId);
    for (const turn of story.turns)
      if (turn.authorId === accountId) {
        turn.authorId = null;
        if (erase) {
          turn.body = '';
          turn.status =
            turn.status === 'published' || turn.status === 'hidden'
              ? 'hidden'
              : 'rejected';
        }
      }
    if (
      !story.turns.some(
        (t) => t.status === 'published' || t.status === 'hidden',
      )
    )
      story.state = 'archived';
    else refresh(story, Date.now());
  }
}
