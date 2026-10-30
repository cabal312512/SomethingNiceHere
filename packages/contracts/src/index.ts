import { z } from 'zod';
import type { ContentTopics, TermScope } from './taxonomy';
import { normalizeTerm } from './taxonomy';
export * from './taxonomy';

export const localeSchema = z.enum(['zh', 'en', 'ja', 'ko']);
// Interface translations and submitted content have different language sets.
export const contentLocaleSchema = z.enum(['zh', 'en', 'ja', 'ko', 'other']);
export const kindSchema = z.enum(['borrow', 'found', 'patch', 'letter']);
export const moodPresets = [
  'tired',
  'bored',
  'lonely',
  'stuck',
  'rain',
  'unlucky',
  'anxious',
  'restless',
  'overwhelmed',
  'homesick',
  'sleepy',
  'uncertain',
  'scattered',
  'blue',
  'celebrating',
  'curious',
] as const;
export const categoryPresets = [
  'pretty',
  'funny',
  'animals',
  'food',
  'kindness',
  'little',
  'sky',
  'nature',
  'music',
  'city',
  'handmade',
  'unexpected',
  'books',
  'seasons',
  'light',
  'everyday',
] as const;
export const conditionPresets = [
  'any',
  'rain',
  'late',
  'first',
  'birthday',
  'monday',
  'exam',
  'newstart',
  'missing',
  'farewell',
  'waiting',
  'brave',
  'weekend',
  'winter',
  'graduation',
  'ordinary',
] as const;
export const statusSchema = z.enum([
  'pending',
  'published',
  'rejected',
  'hidden',
  'deleted',
]);
const plainText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine(
      (value) =>
        // eslint-disable-next-line no-control-regex -- Reject control characters, retaining ordinary line breaks.
        !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(
          value,
        ),
      'Unsupported control characters',
    );

export const customTermSchema = z
  .string()
  .transform((s) => s.normalize('NFKC').replace(/\s+/g, ' '))
  .pipe(plainText(1, 24));
const customChoice = plainText(8, 31).regex(/^custom:[^\r\n]+$/u);
export const moodSchema = z.union([z.enum(moodPresets), customChoice]);
export const categorySchema = z.union([z.enum(categoryPresets), customChoice]);
export const conditionSchema = z.union([
  z.enum(conditionPresets),
  customChoice,
]);
export const originSchema = z
  .object({
    mode: z.enum(['auto', 'custom', 'hidden']).default('auto'),
    label: plainText(0, 40).default(''),
  })
  .strict();
export const termLinkSchema = z.discriminatedUnion('scope', [
  z
    .object({
      scope: z.literal('mood'),
      term: customTermSchema,
      target: z.enum(moodPresets).nullable(),
    })
    .strict(),
  z
    .object({
      scope: z.literal('category'),
      term: customTermSchema,
      target: z.enum(categoryPresets).nullable(),
    })
    .strict(),
  z
    .object({
      scope: z.literal('condition'),
      term: customTermSchema,
      target: z.enum(conditionPresets).nullable(),
    })
    .strict(),
]);
export const profileSchema = z
  .object({
    origin: originSchema.default({ mode: 'auto', label: '' }),
    termLinks: z.array(termLinkSchema).max(72).default([]),
    terms: z
      .object({
        mood: z.array(customTermSchema).max(24).default([]),
        category: z.array(customTermSchema).max(24).default([]),
        condition: z.array(customTermSchema).max(24).default([]),
      })
      .strict()
      .default({ mood: [], category: [], condition: [] }),
  })
  .strict()
  .superRefine((profile, ctx) => {
    const seen = new Set<string>();
    for (const link of profile.termLinks) {
      const key = `${link.scope}:${normalizeTerm(link.term)}`;
      if (
        seen.has(key) ||
        !profile.terms[link.scope].some(
          (term) => normalizeTerm(term) === normalizeTerm(link.term),
        )
      )
        ctx.addIssue({
          code: 'custom',
          path: ['termLinks'],
          message: 'Links must refer to distinct personal terms',
        });
      seen.add(key);
    }
  });
export type Profile = z.infer<typeof profileSchema>;
export type Geo = { country?: string; region?: string };
export type Origin = Geo & { label?: string; custom?: boolean };
export type Credential = {
  tokenHash: string;
  sessionId: string;
  kind: 'browser' | 'recovery';
  createdAt: number;
};
export const termSchema = z
  .object({
    scope: z.enum(['mood', 'category', 'condition']),
    value: customTermSchema,
    target: z.string().max(32).nullable().optional(),
    locale: contentLocaleSchema.default('zh'),
  })
  .strict();

export const tagQuerySchema = z.object({
  scope: z.enum(['mood', 'category', 'condition']).optional(),
  status: z
    .enum(['all', 'pending', 'published', 'rejected', 'hidden', 'deleted'])
    .default('all'),
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  sort: z.enum(['newest', 'oldest', 'label', 'status']).default('newest'),
});
export const adminTagSchema = z
  .object({
    scope: z.enum(['mood', 'category', 'condition']),
    label: customTermSchema,
    locale: contentLocaleSchema.default('zh'),
    translations: z
      .object({
        zh: plainText(1, 80).optional(),
        en: plainText(1, 80).optional(),
        ja: plainText(1, 80).optional(),
        ko: plainText(1, 80).optional(),
      })
      .strict()
      .default({}),
    aliases: z.array(customTermSchema).max(24).default([]),
    target: z.string().max(32).nullable().default(null),
    status: z
      .enum(['pending', 'published', 'rejected', 'hidden', 'deleted'])
      .default('published'),
    acknowledgeRisk: z.boolean().default(false),
  })
  .strict();
export const updateTagSchema = adminTagSchema
  .omit({ scope: true })
  .extend({ version: z.number().int().nonnegative() });
export type TagRecord = {
  id: string;
  scope: TermScope;
  value: string;
  label: string;
  normalized: string;
  locale: ContentLocale;
  translations: Partial<Record<Locale, string>>;
  aliases: string[];
  target: string | null;
  status: Status;
  reviewFlags: string[];
  createdAt: number;
  updatedAt: number;
  version: number;
  provenance: import('./admin').RecordProvenance;
};
export type PublicTag = Pick<
  TagRecord,
  'scope' | 'value' | 'label' | 'translations' | 'aliases' | 'target'
>;
export function sharedTagLinks(
  tags: PublicTag[],
): import('./taxonomy').TermLink[] {
  return tags.flatMap((tag) =>
    [
      tag.value.replace(/^custom:/u, ''),
      tag.label,
      ...tag.aliases,
      ...Object.values(tag.translations),
    ].map((term) => ({
      scope: tag.scope,
      term,
      target: tag.target ?? tag.value,
    })),
  );
}
export type TagQuery = z.infer<typeof tagQuerySchema>;
export type AdminTagInput = z.infer<typeof adminTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;

export const contributionSchema = z
  .object({
    kind: kindSchema,
    locale: contentLocaleSchema.default('other'),
    title: plainText(0, 80).default(''),
    body: plainText(5, 1200),
    bug: plainText(0, 400).default(''),
    moods: z.array(moodSchema).min(1).max(16).default(['tired']),
    category: categorySchema.default('little'),
    minutes: z.number().int().min(3).max(60).default(10),
    cost: z.number().int().min(0).max(100).default(0),
    energy: z.enum(['low', 'medium']).default('low'),
    outdoors: z.boolean().default(false),
    condition: conditionSchema.default('any'),
    delayDays: z.number().int().min(0).max(36600).default(0),
    deliverAt: z.number().int().positive().safe().optional(),
    letterToSelf: z.boolean().optional(),
    website: z.string().max(0).default(''),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.kind !== 'letter' &&
      (data.letterToSelf || data.deliverAt !== undefined)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['kind'],
        message: 'Only letters can have a recipient or delivery date',
      });
    if (data.kind === 'patch' && data.bug.length < 2)
      ctx.addIssue({
        code: 'custom',
        path: ['bug'],
        message: 'Describe the small problem',
      });
  });
export const discoverSchema = z.object({
  kind: kindSchema,
  locale: localeSchema,
  mood: moodSchema.default('tired'),
  minutes: z.coerce.number().int().min(3).max(60).default(10),
  cost: z.coerce.number().int().min(0).max(100).default(0),
  outdoors: z.enum(['yes', 'no']).default('no'),
  category: categorySchema.default('little'),
  condition: conditionSchema.default('any'),
  localHour: z.coerce.number().int().min(0).max(23).default(12),
  localDay: z.coerce.number().int().min(0).max(6).default(1),
  exclude: z.string().uuid().optional(),
});
export const feedbackSchema = z
  .object({
    action: z.enum(['borrow', 'complete', 'helpful']),
    receipt: plainText(0, 180).default(''),
  })
  .strict();
export const reportSchema = z
  .object({ reason: z.enum(['harmful', 'spam', 'private', 'other']) })
  .strict();
export const moderationSchema = z
  .object({
    status: z.enum(['published', 'rejected']),
    target: z.enum(['content', 'receipt']),
  })
  .strict();
export const idSchema = z.string().uuid();
export type Locale = z.infer<typeof localeSchema>;
export type ContentLocale = z.infer<typeof contentLocaleSchema>;
export type Kind = z.infer<typeof kindSchema>;
export type Mood = z.infer<typeof moodSchema>;
export type Contribution = z.infer<typeof contributionSchema>;
export type Discover = z.infer<typeof discoverSchema>;
export type Feedback = z.infer<typeof feedbackSchema>;
export type Status = z.infer<typeof statusSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type ReportReason = z.infer<typeof reportSchema>['reason'];
export type ContentRecord = Omit<
  Contribution,
  'website' | 'delayDays' | 'deliverAt'
> & {
  seedBatch?: string;
  categoryTags?: string[];
  conditionTags?: string[];
  originSnapshot?: Origin | null;
  id: string;
  ownerId: string | null;
  status: Status;
  seed: boolean;
  createdAt: number;
  availableAt: number;
  reviewFlags?: string[];
  version?: number;
  topics?: ContentTopics;
};
export type PublicContent = Omit<
  ContentRecord,
  'ownerId' | 'status' | 'reviewFlags' | 'originSnapshot'
> & { origin?: Origin; userSubmitted?: boolean };
export type ContentStats = {
  borrowed: number;
  completed: number;
  receipts: { id: string; body: string; origin?: Origin }[];
};
export type Session = {
  provenance?: import('./admin').RecordProvenance;
  mergedIntoId?: string | null;
  id: string;
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
  profile?: Profile;
  geo?: Geo;
};
export type BorrowRecord = {
  version?: number;
  id: string;
  sessionId: string;
  contentId: string;
  completed: boolean;
  receipt: string;
  status: Status;
  createdAt: number;
};
export type SessionView = { csrf: string; expiresAt: number };
export type ApiErrorBody = { error: { code: string; requestId: string } };

export type Backup = {
  account?: { username: string };
  receipts?: {
    id: string;
    contentId: string;
    body: string;
    status: Status;
    createdAt: number;
  }[];
  format: 'something-nice-here';
  version: 1;
  exportedAt: string;
  recoveryKey: string;
  profile: Profile;
  contributions: Omit<ContentRecord, 'ownerId' | 'reviewFlags'>[];
  interactions: Omit<BorrowRecord, 'sessionId'>[];
};
export const restoreSchema = z
  .object({ recoveryKey: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
export const importSchema = z
  .object({
    profile: profileSchema,
    contributions: z.array(contributionSchema).max(500),
  })
  .strict();
