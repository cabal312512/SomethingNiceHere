import {
  companionAttributes,
  objectHealth,
  sceneProtection,
} from './entity-attributes';
import { z } from 'zod';
import { journalDaySchema } from './journal';

export const collectibleCompanionKinds = [
  'sprout',
  'pudding',
  'ember',
  'cloud',
  'pebble',
  'tide',
  'moss',
  'plum',
  'comet',
  'lantern',
  'calculator',
] as const;
export const companionKinds = collectibleCompanionKinds;
export type CompanionKind = (typeof companionKinds)[number];
/** Derived view retained for callers displaying base defense; never a second tuning table. */
export const companionDefense: Readonly<Record<CompanionKind, number>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(companionAttributes).map(([kind, value]) => [
        kind,
        value.defense,
      ]),
    ) as Record<CompanionKind, number>,
  );
/** Speech is a species rule, including authored lines and interaction reactions. */
export function companionCanSpeak(kind: CompanionKind) {
  return kind !== 'calculator';
}
/** Relative physical size; UI portraits keep their own fixed frames. */
export function companionSize(kind: CompanionKind, base: number) {
  return base * (kind === 'cloud' ? 1.4 : 1);
}
export const defaultFlyingCompanions: readonly CompanionKind[] = [
  'sprout',
  'cloud',
  'comet',
  'calculator',
];
export const companionPartners: Partial<Record<CompanionKind, CompanionKind>> =
  {
    ember: 'plum',
    plum: 'ember',
  };
export const companionCatalog = {
  sprout: {
    name: '小叶',
    color: '#53ddc4',
    shade: '#258aa6',
    weight: 2,
    personality: '好奇 · 自由',
    description: '神秘的水滴。',
    hp: companionAttributes.sprout.hp,
    rare: true,
  },
  pudding: {
    name: '布丁',
    color: '#f5cb67',
    shade: '#d49052',
    weight: 15,
    personality: '慢性子 · 黏人',
    description: '软软的一小团，喜欢吃甜品。',
    hp: companionAttributes.pudding.hp,
    rare: false,
  },
  ember: {
    name: '小焰',
    color: '#f49473',
    shade: '#d55b77',
    weight: 12,
    personality: '热情 · 坐不住',
    description: '一开心就蹦得很高，头顶的火苗会跟着晃。',
    hp: companionAttributes.ember.hp,
    rare: false,
  },
  cloud: {
    name: '绵绵',
    color: '#c7e7fb',
    shade: '#819fcf',
    weight: 12,
    personality: '温和 · 爱发呆',
    description: '飞得最慢的小云。喜欢睡觉。',
    hp: companionAttributes.cloud.hp,
    rare: false,
  },
  pebble: {
    name: '团团',
    color: '#a8b9df',
    shade: '#697fae',
    weight: 14,
    personality: '哥哥 · 稳重',
    description: '圆圆的石头哥哥，好像心情不太好？',
    hp: companionAttributes.pebble.hp,
    rare: false,
  },
  tide: {
    name: '圆圆',
    color: '#9cd8d6',
    shade: '#5b9cb5',
    weight: 14,
    personality: '弟弟 · 调皮',
    description: '和团团长得很像，头发却总朝另一边翘。',
    hp: companionAttributes.tide.hp,
    rare: false,
  },
  moss: {
    name: '蘑菇',
    color: '#a9d685',
    shade: '#639f7e',
    weight: 13,
    personality: '安静 · 爱晒太阳',
    description: '戴着斑点小帽子，喜欢晒太阳。',
    hp: companionAttributes.moss.hp,
    rare: false,
  },
  plum: {
    name: '莓莓',
    color: '#e7a2c6',
    shade: '#ac77b4',
    weight: 11,
    personality: '害羞 · 爱整洁',
    description: '被点到时会脸红，头上的叶结也会缩一下。',
    hp: companionAttributes.plum.hp,
    rare: false,
  },
  comet: {
    name: '星仔',
    color: '#bbabef',
    shade: '#8379cb',
    weight: 5,
    personality: '机灵 · 爱冒险',
    description: '灵活的小星星。活泼好动。',
    hp: companionAttributes.comet.hp,
    rare: false,
  },
  lantern: {
    name: '橘灯',
    color: '#ffc489',
    shade: '#d68976',
    weight: 3,
    personality: '开朗 · 夜猫子',
    description: '肚子里亮着一盏小灯，落地时会闪一下。',
    hp: companionAttributes.lantern.hp,
    rare: false,
  },
  calculator: {
    name: '小电',
    color: '#bfd5f2',
    shade: '#7b95bd',
    weight: 0.5,
    personality: '',
    description: '这是一个计算器。',
    hp: companionAttributes.calculator.hp,
    rare: true,
  },
} as const;

export const legacyCompanionHP: Record<CompanionKind, number> = {
  sprout: 100000,
  pudding: 12000,
  ember: 15000,
  cloud: 11000,
  pebble: 18000,
  tide: 18000,
  moss: 13000,
  plum: 12000,
  comet: 14000,
  lantern: 16000,
  calculator: 18000,
};
/** Historical snapshots used only for one-time persistence migration. */
export const habitatV2Health: Record<CompanionKind, number> = {
  sprout: 100000,
  pudding: 680,
  ember: 820,
  cloud: 600,
  pebble: 1000,
  tide: 950,
  moss: 740,
  plum: 650,
  comet: 780,
  lantern: 860,
  calculator: 1100,
};
/** Frozen v3 balance, only for preserving remaining HP when loading older saves. */
const habitatV3Health: Record<CompanionKind, number> = {
  sprout: 3200,
  pudding: 2600,
  ember: 3000,
  cloud: 6800,
  pebble: 3800,
  tide: 3600,
  moss: 2800,
  plum: 2500,
  comet: 3000,
  lantern: 2900,
  calculator: 4800,
};
const habitatV4Health: Record<CompanionKind, number> = {
  sprout: 3500,
  pudding: 2600,
  ember: 3000,
  cloud: 24000,
  pebble: 3800,
  tide: 3600,
  moss: 2800,
  plum: 2500,
  comet: 2000,
  lantern: 2900,
  calculator: 6000,
};
export const habitatVitalityVersion = 6;
function habitatMaxHP(kind: CompanionKind, version?: number) {
  return (version ?? 0) >= 6
    ? companionAttributes[kind].hp
    : (version ?? 0) >= 4
      ? habitatV4Health[kind]
      : version === 3
        ? habitatV3Health[kind]
        : version === 2
          ? habitatV2Health[kind]
          : legacyCompanionHP[kind];
}
const oldObjectHealth = {
  house: 240,
  tree: 220,
  flower: 180,
  machine: 440,
} as const;
export const sproutTints = [
  { main: '#53ddc4', shade: '#258aa6' },
  { main: '#65d7de', shade: '#408eae' },
  { main: '#76d7e8', shade: '#418ebc' },
  { main: '#4dbfc9', shade: '#33809f' },
  { main: '#67dabc', shade: '#34948f' },
] as const;
const pose = {
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(1000),
  angle: z.number().min(-180).max(180),
};
export const companionSchema = z
  .object({
    id: z.string().uuid(),
    kind: z.enum(companionKinds),
    hp: z
      .number()
      .int()
      .min(0)
      .max(
        Math.max(
          ...Object.values(legacyCompanionHP),
          ...Object.values(companionAttributes).map((stats) => stats.hp),
        ),
      ),
    ...pose,
  })
  .strict();
export type Companion = z.infer<typeof companionSchema>;
export const habitatObjectSchema = z
  .object({
    id: z.string().max(60),
    kind: z.enum(['house', 'tree', 'flower', 'piece']),
    source: z.enum(['house', 'tree', 'flower', 'machine']),
    part: z.number().int().min(0).max(7),
    hp: z
      .number()
      .int()
      .min(0)
      .max(
        Math.max(
          objectHealth.house,
          objectHealth.tree,
          objectHealth.flower,
          objectHealth.machine,
          ...Object.values(oldObjectHealth),
        ),
      ),
    ...pose,
  })
  .strict();
export type HabitatObject = z.infer<typeof habitatObjectSchema>;
export const habitatStateSchema = z
  .object({
    generation: z.string().uuid(),
    draws: z.number().int().min(0).max(5),
    vitalityVersion: z
      .union([
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
        z.literal(6),
      ])
      .optional(),
    members: z.array(companionSchema).max(5),
    objects: z.array(habitatObjectSchema).max(24),
    machine: z
      .object({
        hp: z
          .number()
          .int()
          .min(0)
          .max(Math.max(objectHealth.machine, oldObjectHealth.machine)),
        ...pose,
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.members.length === v.draws &&
      (!v.machine ||
        new Set(v.members.map((m) => m.kind)).size === v.members.length) &&
      new Set(v.members.map((m) => m.id)).size === v.members.length &&
      new Set(v.objects.map((o) => o.id)).size === v.objects.length &&
      (v.machine?.hp ?? 0) <=
        ((v.vitalityVersion ?? 0) >= 3
          ? objectHealth.machine
          : oldObjectHealth.machine) &&
      v.objects.every((o) =>
        o.kind === 'piece'
          ? (v.vitalityVersion ?? 0) >= 5
            ? o.hp <= objectHealth.fragment
            : o.hp === 0
          : o.hp <=
            ((v.vitalityVersion ?? 0) >= 3
              ? objectHealth[o.source]
              : oldObjectHealth[o.source]),
      ) &&
      v.members.every(
        (m) =>
          m.hp <= habitatMaxHP(m.kind, v.vitalityVersion) &&
          (!(sceneProtection.habitat as readonly CompanionKind[]).includes(
            m.kind,
          ) ||
            m.hp === habitatMaxHP(m.kind, v.vitalityVersion)),
      ),
    { message: 'INVALID_HABITAT' },
  );
export type HabitatState = z.infer<typeof habitatStateSchema>;
export const habitatRecordSchema = z
  .object({
    id: z.string().uuid(),
    accountId: z.string().uuid(),
    day: journalDaySchema,
    state: habitatStateSchema,
    version: z.number().int().min(0),
    updatedAt: z.number().int().min(0),
  })
  .strict();
export type HabitatRecord = z.infer<typeof habitatRecordSchema>;
export const habitatActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('draw'),
      version: z.number().int().nonnegative().nullable(),
      offset: z.number().int().min(-840).max(840),
      state: habitatStateSchema.optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('reset'),
      version: z.number().int().nonnegative().nullable(),
      offset: z.number().int().min(-840).max(840),
    })
    .strict(),
  z
    .object({
      action: z.literal('break-machine'),
      version: z.number().int().nonnegative().nullable(),
      offset: z.number().int().min(-840).max(840),
      state: habitatStateSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal('sync'),
      version: z.number().int().nonnegative().nullable(),
      offset: z.number().int().min(-840).max(840),
      state: habitatStateSchema,
    })
    .strict(),
]);
export type HabitatAction = z.infer<typeof habitatActionSchema>;
export function emptyHabitat(): HabitatState {
  return {
    generation: crypto.randomUUID(),
    draws: 0,
    vitalityVersion: habitatVitalityVersion,
    members: [],
    machine: { hp: objectHealth.machine, x: 240, y: 280, angle: 0 },
    objects: [
      {
        id: 'house',
        kind: 'house',
        source: 'house',
        part: 0,
        hp: objectHealth.house,
        x: 465,
        y: 900,
        angle: 0,
      },
      {
        id: 'tree',
        kind: 'tree',
        source: 'tree',
        part: 0,
        hp: objectHealth.tree,
        x: 795,
        y: 875,
        angle: 0,
      },
      {
        id: 'flower',
        kind: 'flower',
        source: 'flower',
        part: 0,
        hp: objectHealth.flower,
        x: 610,
        y: 930,
        angle: 0,
      },
    ],
  };
}
export const piecesFor = (source: HabitatObject['source']) =>
  source === 'machine' ? 8 : source === 'house' ? 6 : source === 'tree' ? 5 : 4;
export function normalizeHabitatState(value: HabitatState): HabitatState {
  const state = structuredClone(value),
    seen = new Set<CompanionKind>();
  state.members = state.members.filter((m) => {
    if (seen.has(m.kind)) return false;
    seen.add(m.kind);
    return true;
  });
  state.draws = state.members.length;
  if (state.vitalityVersion !== habitatVitalityVersion) {
    const migrate = (hp: number, from: number, to: number) =>
      hp === 0 ? 0 : Math.min(to, Math.max(1, Math.round((hp / from) * to)));
    state.members = state.members.map((m) => ({
      ...m,
      hp: migrate(
        m.hp,
        habitatMaxHP(m.kind, state.vitalityVersion),
        companionAttributes[m.kind].hp,
      ),
    }));
    if ((state.vitalityVersion ?? 0) < 3) {
      state.objects = state.objects.map((o) => ({
        ...o,
        hp:
          o.kind === 'piece'
            ? 0
            : migrate(o.hp, oldObjectHealth[o.source], objectHealth[o.source]),
      }));
      if (state.machine)
        state.machine.hp = migrate(
          state.machine.hp,
          oldObjectHealth.machine,
          objectHealth.machine,
        );
    }
    // Older pieces used zero as an unbreakable debris marker, not a death.
    if ((state.vitalityVersion ?? 0) < 5)
      state.objects = state.objects.map((o) =>
        o.kind === 'piece' ? { ...o, hp: objectHealth.fragment } : o,
      );
    state.vitalityVersion = habitatVitalityVersion;
  }
  state.machine ??= { hp: objectHealth.machine, x: 240, y: 280, angle: 0 };
  return state;
}
