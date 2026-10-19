import { describe, expect, it } from 'vitest';
import { CompanionCombat } from '../../apps/web/src/features/companions/companion-combat';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-particle';
import { CombatFighter } from '../../apps/web/src/features/companions/combat/fighter';
import {
  advanceCombatMotion,
  viewportContact,
} from '../../apps/web/src/features/companions/combat/movement';
import { SproutEvasion } from '../../apps/web/src/features/companions/combat/sprout-evasion';
import { CometDashes } from '../../apps/web/src/features/companions/combat/dashes';
import type { Combatant } from '../../apps/web/src/features/companions/combat/model';
import { PageCardGeometry } from '../../apps/web/src/features/companions/page-companions/card-geometry';

const actor = (x = 500, y = 300): Combatant => ({
  kind: 'sprout',
  x,
  y,
  size: 50,
  vx: 0,
  vy: 0,
  team: 0,
});
const space = {
  width: 1000,
  height: 700,
  reduced: false,
  project: (p: { x: number; y: number }) => p,
};

describe('shared battle movement', () => {
  it('rebounds ordinary velocity and knockback at all four viewport edges', () => {
    for (const [x, y, vx, vy] of [
      [32, 300, -800, 0],
      [968, 300, 800, 0],
      [500, 32, 0, -800],
      [500, 668, 0, 800],
    ]) {
      const a = { ...actor(x, y), vx: vx!, vy: vy! },
        impulse = { x: vx! * 2, y: vy! * 2 };
      advanceCombatMotion(a, impulse, 0.016, space);
      expect(a.x).toBeGreaterThanOrEqual(24.99);
      expect(a.x).toBeLessThanOrEqual(975.01);
      expect(a.y).toBeGreaterThanOrEqual(24.99);
      expect(a.y).toBeLessThanOrEqual(675.01);
      if (vx) {
        expect(a.vx * vx).toBeLessThan(0);
        expect(impulse.x * vx).toBeLessThan(0);
      } else {
        expect(a.vy * vy!).toBeLessThan(0);
        expect(impulse.y * vy!).toBeLessThan(0);
      }
      const contact = { x: a.x, y: a.y };
      advanceCombatMotion(a, impulse, 0.016, space);
      expect(Math.hypot(a.x - contact.x, a.y - contact.y)).toBeGreaterThan(10);
    }
  });
  it('turns a fleeing fighter back into the viewport and still respects isolated scene barriers', () => {
    expect(
      viewportContact(actor(40, 40), { x: -200, y: -200 }, space),
    ).toBeUndefined();
    expect(viewportContact(actor(25, 25), { x: -200, y: -200 }, space)).toEqual(
      { x: 1, y: 1 },
    );
    const cards = new PageCardGeometry();
    cards.resize(1000, 700, [
      { x: 400, y: 100, width: 200, height: 500, blocked: true },
    ]);
    const runner = { ...actor(300, 300), vx: 3000 };
    advanceCombatMotion(runner, { x: 0, y: 0 }, 0.1, {
      ...space,
      project: (p, size) => cards.project(p, size),
    });
    expect(runner.x).toBeLessThan(400 - runner.size * 0.5);
  });
  it('lets a dash rebound and coast inward instead of freezing against the edge', () => {
    const dash = new CometDashes(),
      star = { ...actor(700, 300), kind: 'comet' as const },
      target = { ...actor(950, 300), team: 1 },
      effects = { impact: () => {}, teleport: () => {}, finish: () => {} };
    dash.start(star, target, 0, false);
    dash.step(80, [star, target], space, effects);
    dash.step(280, [star, target], space, effects);
    expect(dash.finishing('comet')).toBe(true);
    expect(star.vx).toBeLessThan(-100);
    const combat = new CompanionCombat();
    combat.dashes.active.push(...dash.active);
    const x = star.x;
    new CombatFighter('comet', 0, () => 0.5).move(
      star,
      [star, target],
      combat,
      296,
      0.016,
      space,
    );
    expect(star.x).toBeLessThan(x);
  });
});

describe('sprout battle retreat', () => {
  it('teleports farther from enemies, reuses leaf portals and keeps an independent cooldown', () => {
    const leaf = actor(),
      enemy = { ...actor(550, 300), kind: 'calculator' as const, team: 1 },
      particles: CompanionParticle[] = [],
      evasion = new SproutEvasion(0, () => 0);
    expect(
      evasion.tryTeleport(leaf, [leaf, enemy], 3499, space, particles, () => 0),
    ).toBe(false);
    expect(
      evasion.tryTeleport(leaf, [leaf, enemy], 3500, space, particles, () => 0),
    ).toBe(true);
    expect(Math.hypot(leaf.x - enemy.x, leaf.y - enemy.y)).toBeGreaterThan(400);
    expect(particles.some((p) => p.portal === 'leaf-in')).toBe(true);
    expect(particles.some((p) => p.portal === 'leaf-out')).toBe(true);
    expect(
      evasion.tryTeleport(leaf, [leaf, enemy], 7000, space, particles, () => 0),
    ).toBe(false);
    expect(evasion.goal(3501)).toEqual({ x: leaf.x, y: leaf.y });
    expect(evasion.goal(4401)).toBeUndefined();
    const other = actor(),
      second = new SproutEvasion(0, () => 0);
    expect(
      second.tryTeleport(
        other,
        [other, enemy],
        3500,
        space,
        particles,
        () => 0,
      ),
    ).toBe(true);
  });
  it('never teleports while held or into a projected destination that gives no clearance', () => {
    const leaf = actor(),
      enemy = { ...actor(550, 300), team: 1 },
      particles: CompanionParticle[] = [],
      brain = new CombatFighter('sprout', 0, () => 0),
      combat = new CompanionCombat();
    brain.move(
      leaf,
      [leaf, enemy],
      combat,
      10000,
      0.016,
      { ...space, held: 'sprout' },
      particles,
    );
    expect(particles).toHaveLength(0);
    const evasion = new SproutEvasion(0, () => 0);
    expect(
      evasion.tryTeleport(
        leaf,
        [leaf, enemy],
        3500,
        {
          ...space,
          project: () => ({ x: 520, y: 300 }),
        },
        particles,
        () => 0,
      ),
    ).toBe(false);
    expect(leaf).toMatchObject({ x: 500, y: 300 });
  });
});
