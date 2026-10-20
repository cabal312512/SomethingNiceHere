import type { CompanionKind } from '@snh/contracts/companions';

const attackers: readonly CompanionKind[] = [
  'sprout',
  'comet',
  'ember',
  'calculator',
];
export const canCompanionAttack = (kind: CompanionKind) =>
  attackers.includes(kind);

export {
  companionAttributes as battleAttributes,
  skillDamage,
  impactDamage,
} from '@snh/contracts/entity-attributes';
export type { DamageKind } from '@snh/contracts/entity-attributes';
