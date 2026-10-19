import type { CompanionKind } from '@snh/contracts/companions';

const attackers: readonly CompanionKind[] = [
  'sprout',
  'comet',
  'ember',
  'calculator',
];
export const canCompanionAttack = (kind: CompanionKind) =>
  attackers.includes(kind);

/** Battle tuning is independent of the persisted gacha durability contract. */
export const battleAttributes: Record<CompanionKind, { hp: number }> = {
  sprout: { hp: 3200 },
  pudding: { hp: 2600 },
  ember: { hp: 3000 },
  cloud: { hp: 6800 },
  pebble: { hp: 3800 },
  tide: { hp: 3600 },
  moss: { hp: 2800 },
  plum: { hp: 2500 },
  comet: { hp: 3000 },
  lantern: { hp: 2900 },
  calculator: { hp: 4800 },
};

/** Per accepted hit; flame is a rate per second, not per rendered frame. */
export const skillDamage = {
  water: 4,
  seeker: 72,
  starstorm: 9,
  laser: 24,
  flame: 70,
  dash: 80,
  'dash-finish': 140,
  wave: 160,
  'electric-burst': 20,
  scan: 12,
} as const;
export type DamageKind = keyof typeof skillDamage | 'collision';

/** Collision adapters supply measured speed, thresholds and their established tuning. */
export function collisionDamage(
  speed: number,
  tuning: {
    threshold: number;
    factor: number;
    min: number;
    max: number;
    ceil?: boolean;
  },
) {
  const raw = (speed - tuning.threshold) * tuning.factor;
  return Math.min(
    tuning.max,
    Math.max(tuning.min, tuning.ceil ? Math.ceil(raw) : raw),
  );
}
