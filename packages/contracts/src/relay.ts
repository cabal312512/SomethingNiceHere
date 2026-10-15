import { z } from 'zod';

export const relaySettingsSchema = z
  .object({
    enabled: z.boolean().default(true),
    maxAssignments: z.number().int().min(1).max(5).default(1),
    inviteSeconds: z.number().int().min(30).max(600).default(60),
    writingMinutes: z.number().int().min(5).max(120).default(20),
    extensionMinutes: z.number().int().min(0).max(30).default(10),
    maxTurns: z.number().int().min(2).max(30).default(8),
    manualReview: z.boolean().default(false),
  })
  .strict();
export type RelaySettings = z.infer<typeof relaySettingsSchema>;
export const relayTurnSchema = z
  .object({
    id: z.uuid(),
    authorId: z.uuid().nullable(),
    body: z.string().max(600),
    status: z.enum(['published', 'pending', 'rejected', 'hidden']),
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
  })
  .strict();
export const relayStorySchema = z
  .object({
    id: z.uuid(),
    title: z.string().max(48),
    locale: z.enum(['zh', 'en', 'ja', 'ko', 'other']),
    createdAt: z.number().int(),
    updatedAt: z.number().int(),
    version: z.number().int(),
    state: z.enum(['waiting', 'review', 'complete', 'paused', 'archived']),
    maxTurns: z.number().int().min(2).max(30),
    turns: z.array(relayTurnSchema),
    lease: relayLeaseSchema.nullable(),
    cooldowns: z.array(
      z.object({ accountId: z.uuid(), until: z.number().int() }).strict(),
    ),
  })
  .strict();
export type RelayStory = z.infer<typeof relayStorySchema>;
export type RelayLease = z.infer<typeof relayLeaseSchema>;
export const relayStateSchema = z
  .object({
    settings: relaySettingsSchema,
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
export type RelayState = z.infer<typeof relayStateSchema>;
export const emptyRelay = (): RelayState => ({
  settings: relaySettingsSchema.parse({}),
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
      title: z.string().trim().min(1).max(48),
      body: z.string().trim().min(1).max(600),
      requestId: z.uuid(),
    })
    .strict(),
  z.object({ action: z.literal('accept'), ...identity }).strict(),
  z.object({ action: z.literal('skip'), ...identity }).strict(),
  z.object({ action: z.literal('extend'), ...identity }).strict(),
  z
    .object({
      action: z.literal('submit'),
      ...identity,
      body: z.string().trim().min(1).max(600),
      requestId: z.uuid(),
    })
    .strict(),
]);
export type RelayAction = z.infer<typeof relayActionSchema>;
export const relayAdminActionSchema = z.discriminatedUnion('action', [
  z
    .object({ action: z.literal('settings'), settings: relaySettingsSchema })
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
      action: z.enum(['approve', 'reject', 'hide']),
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
      title: z.string().trim().min(1).max(48),
    })
    .strict(),
  z
    .object({
      action: z.literal('editTurn'),
      storyId: z.uuid(),
      version: z.number().int(),
      turnId: z.uuid(),
      body: z.string().trim().min(1).max(600),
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
  turns: { id: string; body: string; createdAt: number; mine: boolean }[];
  participants: number;
};
export type RelayView = {
  settings: RelaySettings;
  serverNow: number;
  willing: boolean;
  stories: PublicRelayStory[];
  assignments: { story: PublicRelayStory; lease: RelayLease }[];
  mine: { storyId: string; title: string; status: string; body: string }[];
};
