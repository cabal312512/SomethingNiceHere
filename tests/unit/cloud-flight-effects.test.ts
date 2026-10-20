import { describe, expect, it } from 'vitest';
import {
  CloudFlightEffects,
  cloudFlightLimits,
} from '../../apps/web/src/features/companions/cloud-flight-effects';
import { advanceCompanionParticles } from '../../apps/web/src/features/companions/companion-particle-life';
import type {
  CompanionParticle,
  EffectSample,
} from '../../apps/web/src/features/companions/companion-effects';
const sample: EffectSample = {
  x: 100,
  y: 150,
  w: 70,
  h: 70,
  vx: 100,
  vy: 0,
  flying: true,
};
describe('cloud particle spray', () => {
  it('emits continuously with comparable density at different frame rates and a bounded live population', () => {
    const totals: number[] = [];
    for (const dt of [8, 16, 33]) {
      const effect = new CloudFlightEffects(),
        identity = {},
        particles: CompanionParticle[] = [],
        emitted = new Set<CompanionParticle>();
      let peak = 0;
      for (let t = 0; t < 2000; t += dt) {
        advanceCompanionParticles(particles, dt);
        effect.update(
          particles,
          identity,
          { ...sample, x: 100 + t * 0.1 },
          t,
          () => 0.5,
        );
        for (const p of particles) emitted.add(p);
        peak = Math.max(peak, particles.length);
      }
      expect(peak).toBeGreaterThan(20);
      expect(peak).toBeLessThanOrEqual(cloudFlightLimits.perBody);
      totals.push(emitted.size);
      effect.update(
        particles,
        identity,
        { ...sample, expression: 'sleepy' },
        2010,
        () => 0.5,
      );
      for (let t = 0; t < 700; t += 16)
        advanceCompanionParticles(particles, 16);
      expect(particles).toHaveLength(0);
    }
    expect(Math.max(...totals) - Math.min(...totals)).toBeLessThanOrEqual(3);
  });
  it('leaves emitted particles free, suppresses sleep emission, and never bridges teleport gaps', () => {
    const effect = new CloudFlightEffects(),
      identity = {},
      particles: CompanionParticle[] = [];
    effect.update(particles, identity, sample, 0, () => 0.5);
    const first = particles[0]!,
      origin = first.x;
    advanceCompanionParticles(particles, 16);
    effect.update(particles, identity, { ...sample, x: 102 }, 16, () => 0.5);
    expect(first.x).toBeLessThan(origin);
    const before = particles.length;
    effect.update(
      particles,
      identity,
      { ...sample, expression: 'sleepy' },
      32,
      () => 0.5,
    );
    expect(particles).toHaveLength(before);
    effect.update(particles, identity, { ...sample, x: 1000 }, 48, () => 0.5);
    expect(particles.at(-1)!.x).toBeGreaterThan(950);
    particles.length = 0;
    effect.update(particles, identity, { ...sample, x: 1000 }, 64, () => 0.5);
    expect(particles.length).toBeGreaterThan(0);
  });
});
