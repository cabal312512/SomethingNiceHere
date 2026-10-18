import { describe, expect, it } from 'vitest';
import {
  CompanionCombat,
  combatCooldowns,
  combatLimits,
  combatRayLength,
  novaTiming,
  type Combatant,
  type CombatAction,
} from '../../apps/web/src/features/companions/companion-combat';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-effects';

const leaf: Combatant = {
  kind: 'sprout',
  x: 350,
  y: 300,
  vx: 0,
  vy: 0,
  size: 50,
  team: 0,
};
const fire: Combatant = { ...leaf, kind: 'ember', x: 500 };
const star: Combatant = { ...leaf, kind: 'comet', x: 800, team: 1 };

describe('explicit companion combat abilities', () => {
  it('requires an appropriate caster and enemy, enforces cooldown and cannot restart after peace', () => {
    const combat = new CompanionCombat();
    expect(combat.attacks).toHaveLength(0);
    expect(combat.request('laser', leaf, star, 0)).toBe(false);
    expect(combat.request('water', leaf, fire, 0)).toBe(false);
    expect(combat.request('laser', star, leaf, 0)).toBe(true);
    expect(combat.request('laser', star, leaf, combatCooldowns.laser - 1)).toBe(
      false,
    );
    expect(combat.request('laser', star, leaf, combatCooldowns.laser)).toBe(
      true,
    );
    combat.stop();
    expect(combat.attacks).toHaveLength(0);
    expect(combat.request('laser', star, leaf, 10000)).toBe(false);
  });
  it('charges before firing and sends the ray through every opponent to the viewport edge', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star, x: 100, y: 100 },
      a = { ...leaf, x: 400, y: 100 },
      b = { ...fire, x: 1300, y: 100 };
    combat.request('laser', caster, a, 0);
    combat.step(0.016, 200, [caster, a, b], particles);
    expect(combat.feedback('sprout', 200)).toBe('excited');
    combat.step(0.016, 520, [caster, a, b], particles);
    expect(combat.feedback('sprout', 520)).toBe('hurt');
    expect(combat.feedback('ember', 520)).toBe('hurt');
    expect(combat.feedback('comet', 520)).toBe('excited');
    expect(combatRayLength(caster, 0, 1440, 1000)).toBe(1348);
    expect(combatRayLength(caster, Math.PI / 2, 1440, 1000)).toBeCloseTo(908);
    expect(combat.feedback('sprout', 1000)).toBe('excited');
  });
  it('delivers water volleys with small splash damage, without friendly fire, and expires missed drops', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...leaf, x: 0, y: 0 },
      enemy = { ...star, x: 100, y: 0 };
    const nearby = { ...fire, x: 120, y: 15, team: 1 };
    combat.request('water', caster, enemy, 0, () => 0.5);
    expect(combat.attacks).toHaveLength(20);
    for (let t = 0; t < 200; t += 16)
      combat.step(0.016, t, [caster, enemy, nearby], particles);
    expect(combat.feedback('comet', 200)).toBe('hurt');
    expect(combat.feedback('ember', 200)).toBe('hurt');
    expect(combat.feedback('sprout', 200)).toBe('excited');
    const missed = new CompanionCombat(),
      distant = { ...star, x: 5000 };
    missed.request('water', leaf, distant, 0);
    for (let t = 0; t <= 2000; t += 16)
      missed.step(0.016, t, [leaf, distant], particles);
    expect(missed.attacks).toHaveLength(0);
    expect(missed.feedback('comet', 2000)).toBe('excited');
  });
  it('guides a halo star into a moving, teleporting target and produces a large burst', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const target = { ...star };
    combat.request('seeker', leaf, target, 0);
    let hit = false;
    for (let t = 0; t < 2300; t += 16) {
      target.x =
        t < 1100 ? 900 + Math.sin(t / 70) * 200 : 150 + Math.sin(t / 80) * 100;
      target.y = 300 + Math.cos(t / 80) * 200;
      target.vx = 1200;
      combat.step(0.016, t, [leaf, target], particles);
      hit ||= combat.feedback('comet', t) === 'hurt';
    }
    expect(hit).toBe(true);
    expect(combat.attacks).toHaveLength(0);
    expect(
      combat.blasts.some((b) => b.kind === 'seeker' && b.radius > 100),
    ).toBe(true);
  });
  it('keeps a sustained laser locked to a moving target and refreshes hit feedback during irradiation', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star, x: 100, y: 100 },
      target = { ...leaf, x: 400, y: 100 };
    combat.request('laser', caster, target, 0);
    target.x = 500;
    target.y = 400;
    combat.step(0.016, 600, [caster, target], particles);
    expect(combat.attacks[0]!.angle).toBeCloseTo(Math.atan2(300, 400));
    target.x = 200;
    target.y = 700;
    combat.step(0.016, 1600, [caster, target], particles);
    expect(combat.attacks[0]!.angle).toBeCloseTo(Math.atan2(600, 100));
    expect(combat.feedback('sprout', 1800)).toBe('hurt');
    combat.stop();
    expect(combat.attacks).toHaveLength(0);
  });
  it('uses a wide flame cone but cannot burn a distant target', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...fire, x: 0, y: 0 },
      near = { ...star, x: 210, y: 75 };
    const far = { ...leaf, x: 600, y: 100, team: 1 };
    combat.request('flame', caster, near, 0);
    combat.step(0.016, 120, [caster, near, far], particles);
    expect(combat.feedback('comet', 120)).toBe('hurt');
    expect(combat.feedback('sprout', 120)).toBe('excited');
  });
  it('temporarily replaces water with a dense, bounded homing-star storm and fully clears it on ceasefire', () => {
    const counts: number[] = [];
    for (const reduced of [false, true]) {
      const combat = new CompanionCombat(),
        particles: CompanionParticle[] = [];
      const spawned = new Set<object>();
      expect(
        combat.request('starstorm', leaf, star, 0, () => 0.5, reduced),
      ).toBe(true);
      expect(combat.isCasting('sprout', 100)).toBe(true);
      expect(combat.request('water', leaf, star, 100)).toBe(false);
      for (let now = 0; now < 6200; now += 16) {
        combat.step(
          0.016,
          now,
          [leaf, fire, star],
          particles,
          () => 0.5,
          reduced,
        );
        for (const shot of combat.attacks)
          if ('storm' in shot && shot.storm) spawned.add(shot);
        expect(combat.attacks.length).toBeLessThanOrEqual(combatLimits.attacks);
      }
      expect(spawned.size).toBeGreaterThan(reduced ? 60 : 150);
      counts.push(spawned.size);
      expect(combat.feedback('comet', 6200)).toBe('hurt');
      expect(combat.isCasting('sprout', 7000)).toBe(false);
      expect(combat.request('water', leaf, star, 7000)).toBe(true);
      combat.stop();
      combat.step(0.016, 7100, [leaf, fire, star], particles);
      expect(combat.auras).toHaveLength(0);
      expect(combat.attacks).toHaveLength(0);
      expect(combat.blasts).toHaveLength(0);
    }
    expect(counts[0]!).toBeGreaterThan(counts[1]! * 1.5);
  });
  it('bounds projectiles, explosion effects and trail histories in a long running fight', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const target = { ...star };
    for (let frame = 0; frame < 6000; frame++) {
      const now = frame * 16;
      target.x = 750 + Math.sin(now / 170) * 350;
      target.y = 350 + Math.cos(now / 230) * 200;
      for (const action of [
        'laser',
        'water',
        'seeker',
        'flame',
        'starstorm',
        'nova',
      ] as CombatAction[]) {
        const caster =
          action === 'laser' ? target : action === 'flame' ? fire : leaf;
        combat.request(
          action,
          caster,
          action === 'laser' ? leaf : target,
          now,
          () => 0.5,
        );
      }
      combat.step(0.016, now, [leaf, fire, target], particles, () => 0.5);
      expect(combat.attacks.length).toBeLessThanOrEqual(combatLimits.attacks);
      expect(combat.blasts.length).toBeLessThanOrEqual(combatLimits.blasts);
      expect(combat.waves.length).toBeLessThanOrEqual(1);
      for (const shot of combat.attacks) {
        expect(Number.isFinite(shot.x + shot.y + shot.angle)).toBe(true);
        if ('trail' in shot)
          expect(shot.trail.length).toBeLessThanOrEqual(
            combatLimits.trailPoints,
          );
      }
    }
  });
  it('accelerates the radial laser ring, detonates once, and sends a wave across the full viewport', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star, x: 650, y: 450 };
    const left = { ...leaf, x: 30, y: 30 },
      right = { ...fire, x: 1410, y: 970 };
    const actors = [caster, left, right],
      viewport = { width: 1440, height: 1000 };
    expect(combat.request('nova', caster, left, 0)).toBe(true);
    expect(combat.request('laser', caster, left, 100)).toBe(false);
    const aura = combat.auras[0]!;
    if (aura.kind !== 'nova') throw new Error('nova aura missing');
    combat.step(0.016, 900, actors, particles, () => 0.5, false, viewport);
    const slow = aura.angle;
    combat.step(0.016, 1000, actors, particles, () => 0.5, false, viewport);
    const slowStep = aura.angle - slow;
    combat.step(0.016, 3000, actors, particles, () => 0.5, false, viewport);
    const fast = aura.angle;
    combat.step(0.016, 3100, actors, particles, () => 0.5, false, viewport);
    expect(aura.angle - fast).toBeGreaterThan(slowStep * 4);
    expect(novaTiming.rays).toBe(14);
    combat.step(0.016, 3700, actors, particles, () => 0.5, false, viewport);
    expect(aura.detonated).toBe(true);
    expect(combat.waves).toHaveLength(1);
    const wave = combat.waves[0]!;
    expect(wave.radius).toBeGreaterThan(Math.hypot(1440 - 650, 1000 - 450));
    for (let now = 3716; now < 4940; now += 16)
      combat.step(0.016, now, actors, particles, () => 0.5, false, viewport);
    expect(wave.hit.has('sprout')).toBe(true);
    expect(wave.hit.has('ember')).toBe(true);
    expect(wave.hit.has('comet')).toBe(false);
    const leftImpulse = combat.takeImpulse(left.kind)!;
    const rightImpulse = combat.takeImpulse(right.kind)!;
    expect(leftImpulse.x).toBeLessThan(0);
    expect(leftImpulse.y).toBeLessThan(0);
    expect(rightImpulse.x).toBeGreaterThan(0);
    expect(rightImpulse.y).toBeGreaterThan(0);
    expect(Math.hypot(leftImpulse.x, leftImpulse.y)).toBeGreaterThan(
      left.size * 20,
    );
    expect(Math.hypot(rightImpulse.x, rightImpulse.y)).toBeGreaterThan(
      right.size * 20,
    );
    combat.step(0.016, 4950, actors, particles, () => 0.5, false, viewport);
    expect(combat.takeImpulse(left.kind)).toBeUndefined();
    expect(combat.takeImpulse(right.kind)).toBeUndefined();
    combat.stop();
    combat.step(0.016, 5000, actors, particles, () => 0.5, false, viewport);
    expect(combat.waves).toHaveLength(0);
    expect(combat.auras).toHaveLength(0);
  });
});
