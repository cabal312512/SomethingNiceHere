import { z } from 'zod';

export const journalNoteLimit = 5000;

export const moodKeys = [
  'bright',
  'calm',
  'okay',
  'tired',
  'low',
  'tense',
] as const;
export const weatherKeys = [
  'sun',
  'cloud',
  'rain',
  'wind',
  'storm',
  'rainbow',
] as const;
export const activityKeys = [
  'rest',
  'food',
  'walk',
  'work',
  'friends',
  'music',
  'game',
  'outside',
] as const;
export const stampKeys = [
  'star',
  'heart',
  'flower',
  'leaf',
  'moon',
  'cat',
  'spark',
  'ticket',
] as const;
export const inkColors = [
  '#387f9a',
  '#df8977',
  '#819b64',
  '#9a83bc',
  '#e0b34d',
] as const;
export const moodColors = {
  bright: '#efc765',
  calm: '#7fc9b1',
  okay: '#8dc6e0',
  tired: '#ac9acb',
  low: '#829fca',
  tense: '#e89c8e',
} as const;
export const stampGlyphs = {
  star: '★',
  heart: '♥',
  flower: '✿',
  leaf: '❧',
  moon: '☾',
  cat: '🐈',
  spark: '✧',
  ticket: '🎟',
} as const;
export const journalDaySchema = z
  .string()
  .regex(/^20\d{2}-\d{2}-\d{2}$/)
  .refine((v) => {
    const date = new Date(v + 'T12:00:00Z');
    return (
      Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v
    );
  });
const point = z.tuple([
  z.number().int().min(0).max(1000),
  z.number().int().min(0).max(1000),
]);
export const journalDataSchema = z
  .object({
    mood: z.enum(moodKeys),
    energy: z.number().min(0).max(100),
    energyMode: z.literal('continuous').optional(),
    weather: z.enum(weatherKeys),
    activities: z
      .array(z.enum(activityKeys))
      .max(8)
      .refine((v) => new Set(v).size === v.length),
    note: z
      .string()
      .trim()
      .max(journalNoteLimit)
      .refine((v) => !v.includes('\0')),
    paper: z.enum(['mint', 'sky', 'peach', 'lilac']),
    strokes: z
      .array(
        z
          .object({
            color: z.enum(inkColors),
            tool: z
              .enum([
                'pen',
                'pencil',
                'marker',
                'line',
                'rect',
                'ellipse',
                'rubber',
              ])
              .optional(),
            width: z.number().int().min(2).max(36).optional(),
            points: z.array(point).min(1).max(180),
          })
          .strict(),
      )
      .max(24),
    stamps: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            kind: z.enum(stampKeys),
            x: z.number().int().min(50).max(950),
            y: z.number().int().min(50).max(950),
            angle: z.number().int().min(-35).max(35),
          })
          .strict(),
      )
      .max(16),
    blocks: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            kind: z.enum([
              'cube',
              'ball',
              'roof',
              'plank',
              'hex',
              'diamond',
              'pill',
              'trapezoid',
              'dome',
            ]),
            color: z.enum([
              '#ecae66',
              '#85c5b0',
              '#9bb9e4',
              '#c0a3d5',
              '#e8a2a1',
            ]),
            x: z.number().int().min(0).max(1000),
            y: z.number().int().min(0).max(1000),
            angle: z.number().int().min(-180).max(180),
          })
          .strict(),
      )
      .max(50)
      .optional(),
  })
  .strict()
  .refine(
    (v) => v.strokes.reduce((sum, s) => sum + s.points.length, 0) <= 1800,
    { message: 'DRAWING_LIMIT' },
  )
  .refine(
    (v) =>
      new Set(v.stamps.map((s) => s.id)).size === v.stamps.length &&
      new Set(v.blocks?.map((b) => b.id)).size === (v.blocks?.length ?? 0),
    { message: 'DUPLICATE_OBJECT_ID' },
  )
  .refine(
    (v) =>
      v.energyMode === 'continuous' ||
      (Number.isInteger(v.energy) && v.energy >= 1 && v.energy <= 5),
  );
export type JournalData = z.infer<typeof journalDataSchema>;
export const normalizeJournalData = (data: JournalData): JournalData =>
  data.energyMode === 'continuous'
    ? data
    : { ...data, energy: data.energy * 20, energyMode: 'continuous' };
export const journalEntrySchema = z
  .object({
    id: z.string().uuid(),
    accountId: z.string().uuid(),
    day: journalDaySchema,
    data: journalDataSchema,
    version: z.number().int().nonnegative(),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();
export type JournalEntry = z.infer<typeof journalEntrySchema>;
export const journalSaveSchema = z
  .object({
    version: z.number().int().nonnegative().nullable(),
    data: journalDataSchema,
  })
  .strict();
export type JournalSave = z.infer<typeof journalSaveSchema>;
export const journalDeleteSchema = z
  .object({ version: z.number().int().nonnegative() })
  .strict();
export const journalRangeSchema = z
  .object({ from: journalDaySchema, to: journalDaySchema })
  .refine(
    (v) =>
      v.to >= v.from &&
      new Date(v.to).getTime() - new Date(v.from).getTime() <= 366 * 86400000,
  );
export const journalAdminQuerySchema = z.object({
  accountId: z.string().uuid().optional(),
  q: z.string().trim().max(80).optional(),
  from: journalDaySchema.optional(),
  to: journalDaySchema.optional(),
  mood: z.enum(moodKeys).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export type JournalAdminQuery = z.infer<typeof journalAdminQuerySchema>;
export type JournalAdminPage = {
  items: (JournalEntry & { username: string })[];
  total: number;
  page: number;
};
export type JournalView = {
  total: number;
  accountId: string | null;
  entries: JournalEntry[];
  writable: boolean;
};
export const emptyJournal = (): JournalData => ({
  mood: 'calm',
  energy: 100,
  energyMode: 'continuous',
  weather: 'sun',
  activities: [],
  note: '',
  paper: 'mint',
  strokes: [],
  stamps: [],
});
