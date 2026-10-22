import type { CompanionKind } from '@snh/contracts/companions';
import type { CompanionContact } from '../companion-contact';
import {
  infernoAttributes,
  meteorAttributes,
  starNetAttributes,
  calculatorPulseAttributes,
} from '@snh/contracts/entity-attributes';
export type CombatKind = CompanionKind;
export type CombatId = string;
export type CombatAction =
  | 'laser'
  | 'water'
  | 'seeker'
  | 'flame'
  | 'inferno'
  | 'meteorstorm'
  | 'starnet'
  | 'pulse'
  | 'starstorm'
  | 'nova'
  | 'dash'
  | 'crossfire'
  | 'shield'
  | 'electric-burst'
  | 'prism'
  | 'scan'
  | 'replicas';
export type CombatPoint = { x: number; y: number };
export type Combatant = CombatPoint & {
  visualKey?: object;
  id?: CombatId;
  kind: CombatKind;
  size: number;
  vx: number;
  vy: number;
  team: number;
  neutral?: boolean;
  decoyOf?: CombatId;
  intangible?: boolean;
  targetable?: boolean;
  trueSight?: boolean;
  contact?: CompanionContact;
};
/** Passive targets join hit queries without acquiring a companion brain or a fake species. */
export type CombatObject = Omit<Combatant, 'id' | 'kind'> & {
  id: CombatId;
  kind?: never;
  neutral: true;
};
export type CombatTarget = Combatant | CombatObject;
export const combatId = (actor: CombatTarget): CombatId =>
  (actor.id ?? actor.kind)!;
export const canHit = (team: number, target: CombatTarget) =>
  !target.intangible && (target.neutral || target.team !== team);
export const canAcquire = (self: Combatant, target: CombatTarget) =>
  combatId(self) !== combatId(target) &&
  target.targetable !== false &&
  !target.neutral &&
  self.team !== target.team &&
  !(target.decoyOf && (self.trueSight ?? self.kind === 'sprout'));
export type LaserSegment = CombatPoint & {
  angle: number;
  length: number;
  team: number;
  owner: CombatId;
  reflected?: boolean;
};
export type BaseAttack = CombatPoint & {
  owner: CombatId;
  team: number;
  target: CombatId;
  start: number;
  angle: number;
  size: number;
  hit: Map<CombatId, number>;
};
type RayFields = BaseAttack & {
  segments?: LaserSegment[];
  duration: number;
  range: number;
};
export type CombatRay =
  (RayFields & { kind: 'laser' }) | (RayFields & { kind: 'flame' });
type MissileFields = BaseAttack & {
  vx: number;
  vy: number;
  previous: CombatPoint;
  trail: CombatPoint[];
  launched: boolean;
  outboundUntil?: number;
  storm?: boolean;
  end: number;
  travelled: number;
  range: number;
};
export type CombatMissile =
  (MissileFields & { kind: 'water' }) | (MissileFields & { kind: 'seeker' });
export type CombatAttack = CombatRay | CombatMissile;
export type CombatBlast = CombatPoint & {
  kind: 'water' | 'seeker' | 'laser' | 'flame' | 'dash';
  start: number;
  radius: number;
};
export const combatImpactDuration = (kind: CombatBlast['kind']) =>
  kind === 'seeker' ? 1100 : 450;
type AuraBase = CombatPoint & {
  owner: CombatId;
  target: CombatId;
  team: number;
  size: number;
  start: number;
  end: number;
};
export type StarstormAura = AuraBase & {
  kind: 'starstorm';
  nextVolley: number;
};
export type NovaAura = AuraBase & {
  segments?: LaserSegment[][];
  kind: 'nova';
  angle: number;
  previousAngle: number;
  detonated: boolean;
  hit: Map<CombatId, number>;
};
export type CombatAura = StarstormAura | NovaAura;
export type CombatWave = CombatPoint & {
  kind?: 'nova' | 'calculator-death';
  owner: CombatId;
  team: number;
  start: number;
  duration: number;
  radius: number;
  previousRadius: number;
  hit: Set<CombatId>;
};
export const novaTiming = {
  charge: 500,
  spin: 3200,
  wave: 1550,
  rays: 14,
} as const;
export const combatLimits = {
  attacks: 96,
  blasts: 12,
  trailPoints: 28,
} as const;
export const combatKnockback = {
  strike: 22,
  finish: 32,
  wave: 28,
  deathWave: 42,
  seeker: 24,
  flame: 18,
  limit: 34,
  decay: 4.5,
} as const;
export const combatCooldowns: Record<CombatAction, number> = {
  laser: 3100,
  water: 1120,
  seeker: 6200,
  flame: 1650,
  inferno: infernoAttributes.cooldown,
  meteorstorm: meteorAttributes.cooldown,
  starnet: starNetAttributes.cooldown,
  pulse: calculatorPulseAttributes.cooldown,
  starstorm: 20000,
  nova: 26000,
  dash: 4800,
  crossfire: 23000,
  shield: 7800,
  'electric-burst': 780,
  prism: 9800,
  scan: 10800,
  replicas: 22000,
};
export const laserTiming = { charge: 460, sustain: 1420, fade: 260 } as const;
export const ownerOf: Record<CombatAction, CombatKind> = {
  laser: 'comet',
  water: 'sprout',
  seeker: 'sprout',
  flame: 'ember',
  inferno: 'ember',
  meteorstorm: 'sprout',
  starnet: 'comet',
  pulse: 'calculator',
  starstorm: 'sprout',
  nova: 'comet',
  dash: 'comet',
  crossfire: 'comet',
  shield: 'sprout',
  'electric-burst': 'calculator',
  prism: 'calculator',
  scan: 'calculator',
  replicas: 'calculator',
};
export const clamp = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(b, n));
export function segmentDistance(
  p: CombatPoint,
  a: CombatPoint,
  b: CombatPoint,
) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = clamp(
    ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
/** A ray reaches the viewport edge regardless of cards or distance to the target. */
export function combatRayLength(
  from: CombatPoint,
  angle: number,
  width: number,
  height: number,
) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const tx =
    Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? width : 0) - from.x) / dx;
  const ty =
    Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? height : 0) - from.y) / dy;
  return Math.max(0, Math.min(tx, ty)) + 8;
}
