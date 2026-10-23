import type { CompanionKind } from './companions';

/** One health/defense scale shared by scenes, persisted companions, and combat. */
export const companionAttributes: Readonly<
  Record<CompanionKind, { hp: number; defense: number }>
> = {
  sprout: { hp: 3500, defense: 0.7 },
  pudding: { hp: 2600, defense: 1 },
  ember: { hp: 3000, defense: 0.8 },
  cloud: { hp: 24000, defense: 1.4 },
  pebble: { hp: 3800, defense: 0.2 },
  tide: { hp: 3600, defense: 0.2 },
  moss: { hp: 2800, defense: 1 },
  plum: { hp: 2500, defense: 1 },
  comet: { hp: 2800, defense: 0.9 },
  lantern: { hp: 2900, defense: 0.9 },
  calculator: { hp: 6000, defense: 0.5 },
};
export const defenseRange = { min: 0.1, max: 10 } as const;
export const sceneProtection = {
  home: ['sprout'],
  habitat: ['sprout'],
  encounter: ['sprout'],
  workshop: [],
} as const;
export const clampDefense = (value: number) =>
  Math.max(defenseRange.min, Math.min(defenseRange.max, value));
for (const stats of Object.values(companionAttributes)) {
  if (!Number.isFinite(stats.hp) || stats.hp <= 0)
    throw new RangeError('Maximum HP must be positive.');
  if (
    !Number.isFinite(stats.defense) ||
    stats.defense < defenseRange.min ||
    stats.defense > defenseRange.max
  )
    throw new RangeError('Defense must be between 0.1 and 10.');
  Object.freeze(stats);
}
Object.freeze(companionAttributes);

export const skillDamage = {
  water: 8,
  seeker: 100,
  starstorm: 15,
  laser: 100,
  flame: 70,
  inferno: 180,
  meteor: 80,
  'net-laser': 24,
  'net-burst': 45,
  pulse: 55,
  'pulse-final': 180,
  dash: 150,
  'dash-finish': 500,
  wave: 1000,
  'electric-burst': 60,
  scan: 70,
  'death-wave': 800,
} as const;
export type DamageKind =
  | keyof typeof skillDamage
  | 'collision'
  | 'burning'
  | 'hammer'
  | 'bomb'
  | 'cut';

/** Material properties are in the same HP and logical-speed units as companions. */
export const materialAttributes = {
  companion: { hp: 3000, threshold: 210 },
  candy: { hp: 180, threshold: 330 },
  glass: { hp: 90, threshold: 230 },
  rubber: { hp: 800, threshold: 1400 },
  wood: { hp: 240, threshold: 410 },
  jelly: { hp: 800, threshold: 1800 },
  clay: { hp: 1200, threshold: 2000 },
  foam: { hp: 900, threshold: 1800 },
  superball: { hp: 1400, threshold: 2000 },
  ice: { hp: 200, threshold: 430 },
  brick: { hp: 650, threshold: 300 },
  cloth: { hp: 150, threshold: 220 },
  sand: { hp: 220, threshold: 250 },
  ceramic: { hp: 150, threshold: 220 },
  stone: { hp: 1000, threshold: 330 },
  cloud: { hp: 900, threshold: 400 },
} as const;
export type DamageMaterial = keyof typeof materialAttributes;
export const objectHealth = {
  house: 1000,
  tree: 900,
  flower: 400,
  machine: 1800,
  floatingJelly: 800,
  largeJelly: 1400,
  fragment: 120,
  planet: 4500,
  ufo: 5200,
  balloon: 400,
  clayToy: 550,
  snowglobe: 650,
  jellyfish: 750,
} as const;
export const toolDamage = {
  hammer: 180,
  softHammer: 100,
  bomb: 640,
  laser: 55,
  cut: 240,
  heatedCut: 230,
  heatBonus: 110,
} as const;
export const objectDefense = { planet: 0.68, ufo: 0.68 } as const;
export const physicalDamage = {
  perSpeed: 0.18,
  maximum: 140,
  contactCooldown: 220,
  minimum: 5,
} as const;

/** Relative mass is dimensionless; screen scale is removed before evaluating impact strength. */
export function impactDamage(
  speed: number,
  material: string,
  options: { scale?: number; sourceMass?: number; targetMass?: number } = {},
) {
  const profile =
    materialAttributes[material as DamageMaterial] ?? materialAttributes.wood;
  const massRatio =
    options.sourceMass === undefined || options.targetMass === undefined
      ? 1
      : Math.sqrt(
          Math.min(
            1,
            options.sourceMass / Math.max(0.000001, options.targetMass),
          ),
        );
  const raw =
    ((Math.max(0, speed) / Math.max(0.000001, options.scale ?? 1)) * massRatio -
      profile.threshold) *
    physicalDamage.perSpeed;
  return raw < physicalDamage.minimum
    ? 0
    : Math.min(physicalDamage.maximum, raw);
}

export const infernoAttributes = {
  approach: 900,
  duration: 4000,
  fade: 300,
  cooldown: 15500,
  defense: 0.2,
  speed: 55,
  followGap: 0.9,
  range: 4.2,
} as const;

export const meteorAttributes = {
  charge: 2000,
  duration: 10000,
  cooldown: 29000,
  interval: 55,
  volley: 8,
  maximum: 320,
  knockback: 4.5,
} as const;

export const starNetAttributes = {
  nodes: 5,
  chance: 0.22,
  interval: 170,
  hold: 9000,
  burst: 900,
  burstInterval: 320,
  beamRadius: 0.14,
  cooldown: 24000,
} as const;

export const calculatorPulseAttributes = {
  charge: 640,
  chance: 0.7,
  interval: 1120,
  acceleration: 0.825,
  minimumInterval: 280,
  ranges: [3.4, 5.1, 7.5, 10.6, 14.6, 19.5, 25, 32, Infinity],
  fade: 480,
  cooldown: 26000,
} as const;

/** Same buff refreshes, never multiplies into unbounded stacks. Times are milliseconds. */
export const buffAttributes = {
  paralyzed: { duration: 6000, defense: 1 },
  burning: {
    duration: 4500,
    defense: 1.1,
    damagePerSecond: 18,
    chancePerSecond: 0.15,
  },
  verdant: { duration: 3500, defense: 0.5 },
  'inferno-guard': {
    duration: infernoAttributes.approach + infernoAttributes.duration,
    defense: infernoAttributes.defense,
  },
  electrified: {
    duration: 18000,
    defense: 1.2,
    chance: 0.05,
    visualDuration: 1050,
  },
} as const;
