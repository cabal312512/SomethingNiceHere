import {
  companionCatalog,
  type CompanionKind,
} from '@snh/contracts/companions';
import {
  emitCompanionAccent,
  emitCompanionBurst,
  emitSproutSplash,
  type CompanionParticle,
  type EffectSample,
} from './companion-effects';

/** Presentation windows use milliseconds, independent of a world's physics clock. */
export function companionHitWindow(now: number) {
  return { flashUntil: now + 180, hurtUntil: now + 420 };
}
type Sample = EffectSample & { color?: string };

/** Physical impacts share the same species feedback in every world. Skill impacts retain their own art. */
export function emitCompanionHit(
  particles: CompanionParticle[],
  kind: CompanionKind,
  sample: Sample,
  now: number,
  random: () => number = Math.random,
) {
  if (kind === 'sprout')
    emitSproutSplash(particles, sample.x, sample.y, sample.w, random);
  else
    emitCompanionBurst(
      particles,
      sample.x,
      sample.y,
      sample.color ?? companionCatalog[kind].color,
      5,
      Math.max(0.8, sample.w / 50),
      random,
    );
  return companionHitWindow(now);
}

/** Retirement visuals do not depend on whether a combat session exists. */
export function emitCompanionDeath(
  particles: CompanionParticle[],
  kind: CompanionKind,
  sample: Sample,
  random: () => number = Math.random,
) {
  if (kind === 'comet')
    for (const particle of particles)
      if (particle.cometTrail) particle.life = 0;
  emitCompanionBurst(
    particles,
    sample.x,
    sample.y,
    sample.color ?? companionCatalog[kind].color,
    42,
    Math.max(0.8, sample.w / 50),
    random,
  );
  if (kind === 'cloud')
    emitCompanionAccent(
      particles,
      kind,
      sample,
      Math.max(1, sample.w / 38),
      random,
    );
}
