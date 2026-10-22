import { describe, expect, it } from 'vitest';
import {
  CompanionCombat,
  type Combatant,
  type CombatAction,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatFighter } from '../../apps/web/src/features/companions/combat/fighter';
import { dashTiming } from '../../apps/web/src/features/companions/combat/dashes';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-effects';
const leaf: Combatant = {
  kind: 'sprout',
  x: 300,
  y: 300,
  size: 50,
  vx: 0,
  vy: 0,
  team: 0,
};
const fire: Combatant = { ...leaf, kind: 'ember', x: 400 };
const star: Combatant = { ...leaf, kind: 'comet', x: 650, team: 1 };
const viewport = { width: 1000, height: 700 };
describe('composed dash skills and shared defense', () => {
  it('retires targeting when its caster or target leaves without cancelling another caster', () => {
    const combat = new CompanionCombat();
    const caster = { ...star, id: 'star-one' },
      other = { ...star, id: 'star-two' },
      target = { ...leaf, id: 'leaf-one' };
    combat.request('crossfire', caster, target, 0);
    combat.request('crossfire', other, target, 0);
    expect(combat.dashes.active).toHaveLength(2);
    combat.retireEntity('star-one');
    expect(combat.dashes.active.map((d) => d.owner)).toEqual(['star-two']);
    combat.retireEntity('leaf-one');
    expect(combat.dashes.active).toHaveLength(0);
    combat.stop();
  });
  it('ends combo targeting when combat enters its visual aftermath', () => {
    const combat = new CompanionCombat();
    combat.request('crossfire', { ...star }, { ...leaf }, 0);
    combat.beginAftermath(100);
    expect(combat.dashes.active.every((d) => d.phase === 'finish')).toBe(true);
    expect(combat.request('crossfire', { ...star }, { ...leaf }, 101)).toBe(
      false,
    );
    combat.stop();
    expect(combat.dashes.active).toHaveLength(0);
  });
  it('applies sustained flame pressure every contact frame, with shields blocking the push', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [],
      caster = { ...fire },
      target = { ...star, x: 470 };
    combat.request('flame', caster, target, 0);
    for (const now of [100, 116, 132]) {
      combat.step(0.016, now, [caster, target], particles, () => 0.5, viewport);
      expect(combat.takeImpulse('comet')!.x).toBeGreaterThan(0);
    }
    combat.request('shield', { ...leaf }, target, 150);
    // Shielding an enemy is rejected; a caster on the target's team supplies the protection.
    combat.request('shield', { ...leaf, team: 1 }, target, 150);
    combat.step(
      0.016,
      166,
      [{ ...leaf, team: 1 }, caster, target],
      particles,
      () => 0.5,
      viewport,
    );
    expect(combat.takeImpulse('comet')).toBeUndefined();
    combat.stop();
  });
  it('uses the same straight flight for a simple strike without a reticle, teleport or shockwave', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star },
      target = { ...leaf };
    expect(combat.request('dash', caster, target, 0)).toBe(true);
    let hurt = false;
    for (let now = 0; now <= 600; now += 16) {
      combat.step(0.016, now, [caster, target], particles, () => 0.5, viewport);
      hurt ||= combat.feedback(target.kind, now) === 'hurt';
      expect(caster.y).toBeCloseTo(300);
    }
    expect(hurt).toBe(true);
    expect(combat.takeImpulse(target.kind)!.x).toBeLessThan(-900);
    expect(caster.x).toBeLessThan(target.x - target.size * 3);
    expect(combat.waves).toHaveLength(0);
    expect(particles.some((p) => p.portal)).toBe(false);
    expect(combat.dashes.active).toHaveLength(0);
  });
  it('lands twelve rapid strikes from changing directions, speeds up, finishes once and removes the lock', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star },
      target = { ...leaf, x: 480, y: 350 };
    combat.request('crossfire', caster, target, 0);
    let impulses = 0,
      peakWaves = 0;
    const flights: number[] = [],
      starts: {
        x: number;
        y: number;
      }[] = [];
    const seen = new Set<number>();
    const arrivals = new Set<CompanionParticle>();
    for (let now = 0; now < 6000; now += 16) {
      combat.step(0.016, now, [caster, target], particles, () => 0.5, viewport);
      const dash = combat.dashes.active[0];
      if (dash?.phase === 'flight' && !seen.has(dash.index)) {
        seen.add(dash.index);
        flights.push(dash.flightMs);
        starts.push({ ...dash.from });
      }
      if (combat.takeImpulse(target.kind)) impulses++;
      for (const particle of particles)
        if (particle.portal === 'star-in') arrivals.add(particle);
      peakWaves = Math.max(peakWaves, combat.waves.length);
      expect(combat.dashes.traces.length).toBeLessThanOrEqual(8);
      expect(Number.isFinite(caster.x + caster.y + caster.vx + caster.vy)).toBe(
        true,
      );
    }
    // The finishing shockwave adds one outward impulse after the twelve impacts.
    expect(impulses).toBe(dashTiming.hits + 1);
    expect(flights).toHaveLength(dashTiming.hits);
    expect(flights[0]).toBeGreaterThan(flights.at(-1)! * 2);
    expect(
      new Set(starts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)).size,
    ).toBeGreaterThan(9);
    expect(peakWaves).toBe(1);
    expect(arrivals.size).toBe(dashTiming.hits - 1);
    expect(combat.dashes.active).toHaveLength(0);
    expect(combat.waves).toHaveLength(0);
  });
  it('grants only friendly shields, including self, and removes preexisting hurt feedback', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    combat.request('laser', star, leaf, 0);
    combat.step(0.016, 600, [star, leaf, fire], particles);
    expect(combat.feedback(leaf.kind, 600)).toBe('hurt');
    expect(combat.request('shield', leaf, star, 610)).toBe(false);
    expect(combat.request('shield', fire, fire, 610)).toBe(false);
    expect(combat.request('shield', leaf, leaf, 610)).toBe(true);
    expect(combat.feedback(leaf.kind, 610)).toBe('determined');
    expect(combat.flashUntil(leaf.kind)).toBe(0);
    expect(combat.isProtected(leaf.kind, 3210)).toBe(false);
    expect(combat.request('shield', leaf, fire, 8500)).toBe(true);
    expect(combat.isProtected(fire.kind, 8500)).toBe(true);
  });
  for (const action of [
    'laser',
    'water',
    'seeker',
    'flame',
    'starstorm',
    'nova',
    'dash',
    'crossfire',
  ] as CombatAction[]) {
    it(`blocks ${action} through the same hit policy, with no hurt flash or knockback`, () => {
      const combat = new CompanionCombat(),
        particles: CompanionParticle[] = [];
      const caster = {
        ...(action === 'water' || action === 'seeker' || action === 'starstorm'
          ? leaf
          : action === 'flame'
            ? fire
            : star),
      };
      const target = { ...(caster.team ? leaf : star), x: 510, y: 300 };
      caster.x = 400;
      combat.shields.grant(target, target, 0);
      expect(combat.request(action, caster, target, 0)).toBe(true);
      for (let now = 0; now < 2500; now += 16) {
        combat.step(
          0.016,
          now,
          [caster, target],
          particles,
          () => 0.5,
          viewport,
        );
        expect(combat.feedback(target.kind, now)).not.toBe('hurt');
        expect(combat.flashUntil(target.kind)).toBe(0);
        expect(combat.takeImpulse(target.kind)).toBeUndefined();
      }
      expect(combat.shields.active[0]!.impactAt).toBeGreaterThanOrEqual(0);
    });
  }
  it('blocks the full-screen wave while shielded, then allows later hits once protection expires', () => {
    const combat = new CompanionCombat(),
      particles: CompanionParticle[] = [];
    const caster = { ...star },
      target = { ...leaf };
    combat.request('nova', caster, target, 0);
    combat.shields.grant(target, target, 3500);
    combat.step(0.016, 3700, [caster, target], particles, () => 0.5, viewport);
    combat.step(0.016, 4200, [caster, target], particles, () => 0.5, viewport);
    expect(combat.feedback(target.kind, 4200)).not.toBe('hurt');
    expect(combat.takeImpulse(target.kind)).toBeUndefined();
    combat.step(0.016, 6200, [caster, target], particles, () => 0.5, viewport);
    expect(combat.isProtected(target.kind, 6200)).toBe(false);
    expect(combat.request('laser', caster, target, 6200)).toBe(true);
    combat.step(0.016, 6800, [caster, target], particles, () => 0.5, viewport);
    expect(combat.feedback(target.kind, 6800)).toBe('hurt');
  });
  it('lets independently thinking fighters cast overlapping ultimates and clears every new state on peace', () => {
    const combat = new CompanionCombat(),
      actors = [{ ...leaf }, { ...fire }, { ...star }];
    const brains = actors.map((a) => new CombatFighter(a.kind, 0, () => 0.7));
    for (const [i, brain] of brains.entries())
      brain.decide(actors[i]!, actors, combat, 9000);
    expect(combat.meteors.circles.map((a) => a.owner)).toEqual(['sprout']);
    expect(combat.infernos.active.map((a) => a.owner)).toEqual(['ember']);
    expect(combat.dashes.active.some((a) => a.combo)).toBe(true);
    expect(combat.isCasting('sprout', 9000)).toBe(true);
    expect(combat.isCasting('comet', 9000)).toBe(true);
    combat.shields.grant(leaf, fire, 9000);
    combat.stop();
    expect(combat.dashes.active).toHaveLength(0);
    expect(combat.dashes.traces).toHaveLength(0);
    expect(combat.shields.active).toHaveLength(0);
    expect(combat.shields.casts).toHaveLength(0);
    expect(combat.auras).toHaveLength(0);
    expect(combat.waves).toHaveLength(0);
    expect(combat.meteors.circles).toHaveLength(0);
    expect(combat.meteors.meteors).toHaveLength(0);
    expect(combat.infernos.active).toHaveLength(0);
  });
});
