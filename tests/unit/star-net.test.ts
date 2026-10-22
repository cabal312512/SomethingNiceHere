import { describe, expect, it } from 'vitest';
import { StarNets } from '../../apps/web/src/features/companions/combat/star-net';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import { CombatSession } from '../../apps/web/src/features/companions/combat/session';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-particle';
import {
  skillDamage,
  starNetAttributes,
} from '../../packages/contracts/src/entity-attributes';
const bounds = {
  width: 1200,
  height: 800,
  project: (p: { x: number; y: number }) => p,
};
const actor = (
  kind: Combatant['kind'],
  id: string,
  team: number,
): Combatant => ({ kind, id, team, x: 400, y: 350, vx: 0, vy: 0, size: 50 });
function random() {
  let seed = 551;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

describe('comet teleporting laser net', () => {
  it('detonates five nodes in order and sweeps each low-damage wave over the full screen exactly once', () => {
    const nets = new StarNets(),
      owner = actor('comet', 'star', 0),
      rng = random();
    const target = actor('plum', 'corner', 1);
    target.x = 1190;
    target.y = 790;
    nets.start(owner, 0);
    for (let now = 0; now < 1000; now += 16)
      nets.step(
        now,
        [owner],
        [],
        bounds,
        () => true,
        rng,
        [],
        () => {},
      );
    const net = nets.active[0]!;
    net.end = 1000;
    const hits = new Set<number>();
    for (let now = 1000; now < 3400; now += 16)
      nets.step(
        now,
        [owner],
        [target],
        bounds,
        () => true,
        rng,
        [],
        (_target, source, explosion) => {
          if (!explosion) return;
          const index = net.nodes.indexOf(source as (typeof net.nodes)[number]);
          expect(hits.has(index)).toBe(false);
          expect(now).toBeGreaterThanOrEqual(
            1000 + index * starNetAttributes.burstInterval,
          );
          hits.add(index);
        },
      );
    expect(hits.size).toBe(5);
    expect(net.nodes.map((node) => node.wave!.start)).toEqual([
      1000, 1320, 1640, 1960, 2280,
    ]);
    expect(nets.active).toHaveLength(0);
  });
  it('places five well spread legal nodes by teleport, then holds their locations independently of the owner', () => {
    const nets = new StarNets(),
      owner = actor('comet', 'star', 0),
      particles: CompanionParticle[] = [],
      rng = random();
    nets.start(owner, 0);
    const project = (p: { x: number; y: number }) => ({
      x: Math.min(1100, Math.max(100, p.x)),
      y: Math.min(700, Math.max(100, p.y)),
    });
    for (let now = 0; now <= 1800; now += 16) {
      const previous = nets.active[0]!.nodes.length;
      nets.step(
        now,
        [owner],
        [],
        { ...bounds, project },
        () => true,
        rng,
        particles,
        () => {},
      );
      const net = nets.active[0]!;
      if (net.nodes.length > previous) {
        const node = net.nodes.at(-1)!;
        expect({ x: owner.x, y: owner.y }).toEqual({ x: node.x, y: node.y });
        expect(project(node)).toEqual({ x: node.x, y: node.y });
        expect(owner.vx).toBe(0);
      }
      expect(particles.length).toBeLessThanOrEqual(300);
    }
    const net = nets.active[0]!,
      original = net.nodes.map((n) => ({ ...n }));
    expect(net.nodes).toHaveLength(5);
    expect(net.phase).toBe('holding');
    for (let a = 0; a < net.nodes.length; a++)
      for (let b = a + 1; b < net.nodes.length; b++)
        expect(
          Math.hypot(
            net.nodes[a]!.x - net.nodes[b]!.x,
            net.nodes[a]!.y - net.nodes[b]!.y,
          ),
        ).toBeGreaterThan(120);
    owner.x = owner.y = 500;
    nets.step(
      2300,
      [owner],
      [],
      bounds,
      () => true,
      rng,
      particles,
      () => {},
    );
    expect(net.nodes).toEqual(original);
    expect(owner.x).toBe(500);
    expect(net.end).toBe(net.nodes.at(-1)!.start + starNetAttributes.hold);
  });
  it('settles crossing links only once per exposure and explodes each point once with low damage and knockback', () => {
    const health = new CombatVitality(),
      combat = new CompanionCombat(health),
      star = actor('comet', 'star', 0),
      enemy = actor('plum', 'enemy', 1);
    health.ensure('star', 'comet');
    health.ensure('enemy', 'plum');
    combat.request('starnet', star, enemy, 0);
    const net = combat.starNets.active[0]!;
    net.phase = 'holding';
    net.end = 1000;
    net.nodes.push(
      { x: 200, y: 200, start: 0 },
      { x: 600, y: 500, start: 0 },
      { x: 600, y: 200, start: 0 },
      { x: 200, y: 500, start: 0 },
    );
    combat.step(0.016, 16, [star, enemy], [], random(), bounds);
    expect(health.get('enemy')!.hp).toBeCloseTo(
      2500 - skillDamage['net-laser'] * 0.016,
    );
    Object.assign(enemy, { x: 220, y: 200 });
    const before = health.get('enemy')!.hp;
    combat.step(0.016, 1000, [star, enemy], [], random(), bounds);
    expect(net.phase).toBe('bursting');
    expect(health.get('enemy')!.hp).toBeCloseTo(
      before - skillDamage['net-burst'],
    );
    expect(combat.takeImpulse('enemy')!.x).toBeGreaterThan(0);
    const hp = health.get('enemy')!.hp;
    combat.step(0.016, 1016, [star, enemy], [], random(), bounds);
    expect(health.get('enemy')!.hp).toBe(hp);
    for (let now = 1032; now <= 3000; now += 16)
      combat.step(0.016, now, [star, enemy], [], random(), bounds);
    expect(health.get('enemy')!.hp).toBeCloseTo(
      before - skillDamage['net-burst'] * 4,
    );
    expect(combat.starNets.active).toHaveLength(0);
    combat.stop();
  });
  it('honors protection, cancels on a grab and clears all state at ceasefire or removal', () => {
    for (const protection of ['invulnerable', 'shield'] as const) {
      const health = new CombatVitality(),
        combat = new CompanionCombat(health),
        star = actor('comet', 'star', 0),
        enemy = actor('plum', 'enemy', 1);
      health.ensure('star', 'comet');
      health.ensure('enemy', 'plum');
      if (protection === 'invulnerable')
        health.statuses.grantInvulnerability('enemy', 'test', 5000);
      else combat.prisms.grant(enemy, 0);
      combat.request('starnet', star, enemy, 0);
      const net = combat.starNets.active[0]!;
      net.phase = 'holding';
      net.end = 100;
      net.nodes.push(
        { x: 200, y: 350, start: 0 },
        { x: 600, y: 350, start: 0 },
        { x: 400, y: 350, start: 0 },
      );
      combat.step(0.016, 16, [star, enemy], [], random(), bounds);
      combat.step(0.016, 100, [star, enemy], [], random(), bounds);
      expect(health.get('enemy')!.hp).toBe(2500);
      expect(combat.takeImpulse('enemy')).toBeUndefined();
      combat.stop();
      const next = new CompanionCombat(health);
      expect(next.request('starnet', star, enemy, 2000)).toBe(true);
      next.step(0.016, 2016, [star, enemy], [], random(), {
        ...bounds,
        held: 'star',
      });
      expect(next.starNets.placing('star', 2016)).toBe(false);
      next.beginAftermath(2016);
      next.stepAftermath(2400, [star, enemy], [], random());
      expect(next.starNets.active).toHaveLength(0);
      next.stop();
      const last = new CompanionCombat(health);
      expect(last.request('starnet', star, enemy, 27000)).toBe(true);
      last.retireEntity('star');
      expect(last.starNets.active).toHaveLength(0);
      last.stop();
    }
  });
  it('independently selects the new net between the existing comet ultimates without removing them', () => {
    const session = new CombatSession(),
      star = actor('comet', 'star', 0),
      leaf = actor('sprout', 'leaf', 1),
      actors = [star, leaf],
      seen = new Set<string>();
    star.x = 700;
    for (let now = 0; now < 65000; now += 32) {
      session.step(actors, now, 0.032, bounds, [], () => 0.15);
      if (session.combat.starNets.active.length) seen.add('net');
      if (session.combat.meteors.circles.length) seen.add('meteor');
      if (session.combat.auras.some((a) => a.kind === 'nova')) seen.add('nova');
      if (session.combat.dashes.active.some((a) => a.combo))
        seen.add('crossfire');
    }
    expect(seen).toEqual(new Set(['net', 'meteor', 'nova', 'crossfire']));
    session.stop();
    expect(session.combat.starNets.active).toHaveLength(0);
  });
});
