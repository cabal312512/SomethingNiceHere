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
  comet: { hp: 2000, defense: 0.9 },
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
  laser: 80,
  flame: 70,
  dash: 100,
  'dash-finish': 500,
  wave: 800,
  'electric-burst': 60,
  scan: 70,
  'death-wave': 1000,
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
  entryToy: 300,
  floatingJelly: 800,
  largeJelly: 1400,
  fragment: 120,
  planet: 4500,
  ufo: 5200,
  balloon: 400,
  clayToy: 550,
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
  perSpeed: 0.5,
  maximum: 400,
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

/** Same buff refreshes, never multiplies into unbounded stacks. Times are milliseconds. */
export const buffAttributes = {
  burning: {
    duration: 4500,
    defense: 1.1,
    damagePerSecond: 18,
    chancePerSecond: 0.15,
  },
  verdant: { duration: 3500, defense: 0.5 },
  electrified: {
    duration: 18000,
    defense: 1.2,
    chance: 0.05,
    visualDuration: 1050,
  },
} as const;
