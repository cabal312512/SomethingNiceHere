import { z } from 'zod';

export const relayBodyLimit = 5000;
export const relayTitleLimit = 80;
export const relayWindowMs = 3 * 86400000;
export const relayDailyStarts = 2;
export const relayPageSize = 18;
export const relayTurnPageSize = 40;
export const relayLocationSchema = z
  .object({
    country: z.string().trim().max(80).optional(),
    region: z.string().trim().max(80).optional(),
  })
  .strict();
export type RelayLocation = z.infer<typeof relayLocationSchema>;

export const relaySettingsSchema = z
  .object({
    enabled: z.boolean().default(true),
    maxAssignments: z.number().int().min(0).max(1000).default(0),
    inviteSeconds: z.number().int().min(30).max(2592000).default(259200),
    writingMinutes: z.number().int().min(5).max(43200).default(4320),
    extensionMinutes: z.number().int().min(0).max(4320).default(0),
    // Retained to read older backups; story length is no longer constrained.
    maxTurns: z.number().int().nonnegative().default(0),
    manualReview: z.boolean().default(false),
  })
  .strict();
export type RelaySettings = z.infer<typeof relaySettingsSchema>;
export const relayTurnSchema = z
  .object({
    id: z.uuid(),
    authorId: z.uuid().nullable(),
    body: z.string().max(relayBodyLimit),
    status: z.enum(['published', 'pending', 'rejected', 'hidden', 'deleted']),
    anonymous: z.boolean().default(true),
    authorName: z.string().max(100).nullable().default(null),
    location: relayLocationSchema.nullable().default(null),
    flags: z.array(z.string()),
    createdAt: z.number().int(),
    requestId: z.uuid(),
  })
  .strict();
export const relayLeaseSchema = z
  .object({
    id: z.uuid(),
    accountId: z.uuid(),
    phase: z.enum(['invited', 'writing']),
    expiresAt: z.number().int(),
    extended: z.boolean(),
    createdAt: z.number().int().default(0),
    acceptedAt: z.number().int().nullable().default(null),
    anonymous: z.boolean().default(true),
  })
  .strict();
export const relayStorySchema = z
  .object({
    id: z.uuid(),
    title: z.string().max(relayTitleLimit),
    locale: z.enum(['zh', 'en', 'ja', 'ko', 'other']),
    createdAt: z.number().int(),
    updatedAt: z.number().int(),
    version: z.number().int(),
    state: z.enum([
      'waiting',
      'review',
      'complete',
      'paused',
      'archived',
      'deleted',
    ]),
    maxTurns: z.number().int().nonnegative().default(0),
    starterId: z.uuid().nullable().default(null),
    members: z.array(z.uuid()).default([]),
    turns: z.array(relayTurnSchema),
    lease: relayLeaseSchema.nullable(),
    cooldowns: z.array(
      z.object({ accountId: z.uuid(), until: z.number().int() }).strict(),
    ),
  })
  .strict();
export type RelayStory = z.infer<typeof relayStorySchema>;
export type RelayLease = z.infer<typeof relayLeaseSchema>;
const relayStateV2Schema = z
  .object({
    rulesVersion: z.literal(2),
    settings: relaySettingsSchema,
    starts: z
      .array(
        z
          .object({
            accountId: z.uuid(),
            day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            count: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .default([]),
    participants: z.array(
      z
        .object({
          accountId: z.uuid(),
          willing: z.boolean(),
          lastSeenAt: z.number().int(),
          locale: z.enum(['zh', 'en', 'ja', 'ko']),
        })
        .strict(),
    ),
    stories: z.array(relayStorySchema),
  })
  .strict();
export const relayStateSchema = z.preprocess((input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const raw = input as Record<string, unknown>;
  if (raw.rulesVersion !== undefined) return raw;
  const value = structuredClone(raw);
  const previous = value.settings as Record<string, unknown> | undefined;
  if (!previous || !Array.isArray(value.stories)) return input;
  value.rulesVersion = 2;
  value.starts = [];
  value.settings = {
    ...previous,
    maxAssignments: 0,
    inviteSeconds: 259200,
    writingMinutes: 4320,
    extensionMinutes: 0,
    maxTurns: 0,
  };
  const counts = new Map<
    string,
    { accountId: string; day: string; count: number }
  >();
  value.stories = value.stories.map((item: unknown) => {
    if (!item || typeof item !== 'object') return item;
    const story = item as Record<string, unknown>;
    if (!Array.isArray(story.turns)) return story;
    if (
      story.turns.some(
        (turn) => !turn || typeof turn !== 'object' || Array.isArray(turn),
      )
    )
      return story;
    const turns = story.turns as Record<string, unknown>[];
    const starterId = turns[0]?.authorId ?? null;
    const members = [
      ...new Set(
        turns
          .map((t) => t.authorId)
          .filter((id): id is string => typeof id === 'string'),
      ),
    ];
    if (
      typeof starterId === 'string' &&
      typeof story.createdAt === 'number' &&
      Number.isFinite(new Date(story.createdAt + 8 * 3600000).valueOf())
    ) {
      const day = new Date(story.createdAt + 8 * 3600000)
          .toISOString()
          .slice(0, 10),
        key = starterId + ':' + day;
      const row = counts.get(key) ?? { accountId: starterId, day, count: 0 };
      row.count++;
      counts.set(key, row);
    }
    let lease = story.lease;
    if (lease && typeof lease === 'object') {
      const old = lease as Record<string, unknown>;
      const duration =
        old.phase === 'invited'
          ? Number(previous.inviteSeconds) * 1000
          : (Number(previous.writingMinutes) +
              (old.extended ? Number(previous.extensionMinutes) : 0)) *
            60000;
      const began = Number(old.expiresAt) - duration;
      lease = {
        ...old,
        expiresAt: began + relayWindowMs,
        createdAt: began,
        acceptedAt: old.phase === 'writing' ? began : null,
      };
      if (
        typeof old.accountId === 'string' &&
        old.phase === 'writing' &&
        !members.includes(old.accountId)
      )
        members.push(old.accountId);
    }
    const automaticallyFinished =
      story.state === 'complete' &&
      Number(story.maxTurns) > 0 &&
      turns.filter((t) => t.status === 'published' || t.status === 'hidden')
        .length >= Number(story.maxTurns);
    return {
      ...story,
      maxTurns: 0,
      starterId,
      members,
      lease,
      state: automaticallyFinished ? 'waiting' : story.state,
    };
  });
  value.starts = [...counts.values()];
  return value;
}, relayStateV2Schema);
export type RelayState = z.infer<typeof relayStateSchema>;
export const emptyRelay = (): RelayState => ({
  rulesVersion: 2,
  settings: relaySettingsSchema.parse({}),
  starts: [],
  participants: [],
  stories: [],
});
const identity = { storyId: z.uuid(), leaseId: z.uuid() };
export const relayActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('presence'),
      willing: z.boolean(),
      locale: z.enum(['zh', 'en', 'ja', 'ko']),
    })
    .strict(),
  z
    .object({
      action: z.literal('start'),
      title: z.string().trim().min(1).max(relayTitleLimit),
      body: z.string().trim().min(1).max(relayBodyLimit),
      anonymous: z.boolean().optional(),
      requestId: z.uuid(),
    })
    .strict(),
  z
    .object({
      action: z.literal('accept'),
      ...identity,
      anonymous: z.boolean().optional(),
    })
    .strict(),
  z.object({ action: z.literal('skip'), ...identity }).strict(),
  z.object({ action: z.literal('extend'), ...identity }).strict(),
  z
    .object({
      action: z.literal('submit'),
      ...identity,
      body: z.string().trim().min(1).max(relayBodyLimit),
      anonymous: z.boolean().optional(),
      requestId: z.uuid(),
    })
    .strict(),
]);
export type RelayAction = z.infer<typeof relayActionSchema>;
export const relayAdminActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('settings'),
      settings: relaySettingsSchema,
      expectedEnabled: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      action: z.enum([
        'pause',
        'resume',
        'recall',
        'finish',
        'archive',
        'delete',
      ]),
      storyId: z.uuid(),
      version: z.number().int(),
    })
    .strict(),
  z
    .object({
      action: z.enum(['approve', 'reject', 'hide', 'deleteTurn']),
      storyId: z.uuid(),
      turnId: z.uuid(),
      version: z.number().int(),
    })
    .strict(),
  z
    .object({
      action: z.literal('rename'),
      storyId: z.uuid(),
      version: z.number().int(),
      title: z.string().trim().min(1).max(relayTitleLimit),
    })
    .strict(),
  z
    .object({
      action: z.literal('editTurn'),
      storyId: z.uuid(),
      version: z.number().int(),
      turnId: z.uuid(),
      body: z.string().trim().min(1).max(relayBodyLimit),
    })
    .strict(),
]);
export type RelayAdminAction = z.infer<typeof relayAdminActionSchema>;
export type PublicRelayStory = Pick<
  RelayStory,
  | 'id'
  | 'title'
  | 'locale'
  | 'createdAt'
  | 'updatedAt'
  | 'version'
  | 'state'
  | 'maxTurns'
> & {
  turns: {
    id: string;
    body: string;
    createdAt: number;
    mine: boolean;
    anonymous: boolean;
    authorName: string | null;
    location: RelayLocation | null;
    status: RelayStory['turns'][number]['status'];
  }[];
  participants: number;
  turnCount: number;
  turnOffset: number;
  startedByMe: boolean;
  joinedByMe: boolean;
};
export const relayLibraryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000000).default(1),
  })
  .strict();
export type RelayLibraryQuery = z.infer<typeof relayLibraryQuerySchema>;
export type RelayLibrary = {
  items: PublicRelayStory[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
};
export type RelayStoryPage = {
  story: PublicRelayStory;
  page: number;
  pages: number;
  pageSize: number;
};
export type RelayView = {
  featureEnabled?: boolean;
  settings: RelaySettings;
  serverNow: number;
  willing: boolean;
  stories: PublicRelayStory[];
  assignments: { story: PublicRelayStory; lease: RelayLease }[];
  mine: { storyId: string; title: string; status: string; body: string }[];
  dailyStarts: { count: number; limit: number; resetAt: number } | null;
  myStoriesCount: number;
  lastActionStoryId?: string;
};
