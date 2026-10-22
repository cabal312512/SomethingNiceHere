import { describe, expect, it } from 'vitest';
import {
  CompanionCombat,
  type Combatant,
} from '../../apps/web/src/features/companions/companion-combat';
import { CombatSession } from '../../apps/web/src/features/companions/combat/session';
import { CombatVitality } from '../../apps/web/src/features/companions/combat/vitality';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import {
  sproutOrbitPose,
  projectSproutOrbit,
} from '../../apps/web/src/features/companions/combat/sprout-orbits';
const space = {
  width: 1200,
  height: 800,
  project: (p: { x: number; y: number }) => p,
};
const actor = (kind: Combatant['kind'], id: string, team = 0): Combatant => ({
  kind,
  id,
  team,
  x: 250,
  y: 180,
  vx: 150,
  vy: -150,
  size: 50,
});
function seeded() {
  let seed = 703;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
describe('shared paralysis control and interruption', () => {
  it('preserves the final-pulse launch, tumbles while airborne, and lands without resuming flight', () => {
    const session = new CombatSession(),
      leaf = actor('sprout', 'leaf');
    leaf.y = 450;
    expect(session.combat.paralyze(leaf, 0, { x: 50, y: 450 })).toBe(true);
    const initial = { x: leaf.x, y: leaf.y };
    expect(leaf.vx).toBeGreaterThan(900);
    expect(leaf.vy).toBeLessThan(-500);
    for (let now = 16; now <= 240; now += 16)
      session.step([leaf], now, 0.016, space, [], () => 0.9);
    expect(leaf.x).toBeGreaterThan(initial.x + 150);
    expect(leaf.y).toBeLessThan(initial.y - 80);
    expect(Math.abs(session.angle(leaf, 240))).toBeGreaterThan(Math.PI);
    expect(session.combat.attacks).toHaveLength(0);
    for (let now = 256; now < 3000; now += 16)
      session.step([leaf], now, 0.016, space, [], () => 0.9);
    expect(leaf.y).toBe(775);
    expect(leaf.vy).toBe(0);
    expect(session.combat.isParalyzed('leaf', 2999)).toBe(true);
    const lastAngle = session.angle(leaf, 2999);
    expect(
      Math.abs(session.orient(leaf, lastAngle, 3000, 0.016) - lastAngle),
    ).toBeLessThan(0.1);
    session.stop();
  });
  it('stops every species for exactly 3 seconds, falls without hovering or bouncing, then permits attacks again', () => {
    const session = new CombatSession(),
      enemy = actor('calculator', 'enemy', 1),
      actors = (['sprout', 'comet', 'ember', 'cloud', 'pebble'] as const).map(
        (kind) => actor(kind, kind),
      );
    enemy.x = 1000;
    for (const a of actors) {
      expect(session.combat.paralyze(a, 0)).toBe(true);
      expect(a.vx).toBe(0);
      expect(a.vy).toBe(0);
    }
    for (let now = 16; now < 3000; now += 16) {
      session.step([...actors, enemy], now, 0.016, space, [], () => 0.9);
      for (const a of actors) {
        expect(a.x).toBe(250);
        expect(a.vy).toBeGreaterThanOrEqual(0);
        expect(session.combat.feedback(a.id!, now)).toBe('hurt');
      }
    }
    for (const a of actors) expect(a.y).toBeGreaterThan(700);
    const star = actors[1]!;
    expect(session.combat.request('laser', star, enemy, 2999)).toBe(false);
    expect(session.combat.isParalyzed('comet', 3000)).toBe(false);
    expect(session.combat.request('laser', star, enemy, 3000)).toBe(true);
    session.stop();
  });
  it('explodes released seeker and meteor stars in place, removes both seals and leaves other casters intact', () => {
    const combat = new CompanionCombat(),
      leaf = actor('sprout', 'leaf'),
      other = actor('sprout', 'other'),
      enemy = actor('comet', 'enemy', 1);
    enemy.x = 1000;
    other.y = 450;
    combat.request('starstorm', leaf, enemy, 0);
    combat.launchSeeker(leaf, enemy, 0);
    combat.meteors.start(leaf, 0);
    combat.request('seeker', other, enemy, 0);
    const rng = seeded();
    for (let now = 16; now <= 2300; now += 16)
      combat.step(0.016, now, [leaf, other, enemy], [], rng, space);
    expect(combat.launchSeeker(other, enemy, 2300)).toBe(true);
    const marks = [
      ...combat.attacks.filter((a) => a.owner === 'leaf'),
      ...combat.meteors.meteors.filter((a) => a.owner === 'leaf'),
    ].map((p) => ({ x: p.x, y: p.y }));
    expect(marks.length).toBeGreaterThan(10);
    expect(combat.paralyze(leaf, 2300)).toBe(true);
    expect(combat.meteors.circles).toHaveLength(0);
    expect(combat.meteors.meteors).toHaveLength(0);
    expect(combat.auras.some((a) => a.owner === 'leaf')).toBe(false);
    expect(combat.attacks.some((a) => a.owner === 'leaf')).toBe(false);
    expect(combat.attacks.some((a) => a.owner === 'other')).toBe(true);
    expect(combat.interruptions.effects).toHaveLength(marks.length);
    expect(
      combat.interruptions.effects.map((p) => ({ x: p.x, y: p.y })),
    ).toEqual(expect.arrayContaining(marks));
    expect(combat.launchSeeker(leaf, enemy, 2400)).toBe(false);
    expect(combat.request('water', leaf, enemy, 2400)).toBe(false);
    combat.step(0.016, 3000, [leaf, other, enemy], [], rng, space);
    expect(combat.interruptions.effects).toHaveLength(0);
    expect(combat.isParalyzed('leaf', 3000)).toBe(true);
    expect(combat.launchSeeker(leaf, enemy, 5300)).toBe(true);
    combat.stop();
  });
  it('cancels continuous dashes and all laser nodes, detonating the nodes together without launching attack waves', () => {
    const combat = new CompanionCombat(),
      star = actor('comet', 'star'),
      enemy = actor('sprout', 'enemy', 1);
    combat.starNets.start(star, 0);
    const net = combat.starNets.active[0]!;
    net.phase = 'holding';
    for (let n = 0; n < 5; n++)
      net.nodes.push({
        x: 120 + n * 200,
        y: 150 + (n % 2) * 350,
        start: n * 170,
      });
    combat.dashes.start(star, enemy, 0, true);
    combat.dashes.traces.push({
      owner: 'star',
      from: star,
      to: enemy,
      size: 50,
      start: 200,
      combo: true,
    });
    combat.releaseWave(star, 0, [star, enemy], space);
    expect(combat.paralyze(star, 1000)).toBe(true);
    expect(combat.dashes.active).toHaveLength(0);
    expect(combat.dashes.traces).toHaveLength(0);
    expect(combat.starNets.active).toHaveLength(0);
    expect(combat.waves).toHaveLength(0);
    expect(combat.interruptions.effects).toHaveLength(5);
    expect(
      combat.interruptions.effects.every(
        (e) => e.start === 1000 && e.color === 'purple' && e.large,
      ),
    ).toBe(true);
    combat.step(0.016, 1200, [star, enemy], [], seeded(), space);
    expect(combat.waves).toHaveLength(0);
    combat.stop();
    expect(combat.interruptions.effects).toHaveLength(0);
  });
  it('stops a focused fire channel and removes only its guard, preserving unrelated buffs and HP protection', () => {
    const health = new CombatVitality(),
      combat = new CompanionCombat(health),
      fire = actor('ember', 'fire'),
      enemy = actor('comet', 'enemy', 1);
    health.ensure('fire', 'ember');
    health.ensure('enemy', 'comet');
    combat.buffs.add('fire', 'verdant', 0);
    health.statuses.grantInvulnerability('fire', 'story', 5000);
    combat.request('inferno', fire, enemy, 0);
    expect(combat.paralyze(fire, 100)).toBe(true);
    expect(combat.infernos.active).toHaveLength(0);
    expect(combat.buffs.has('fire', 'inferno-guard', 100)).toBe(false);
    expect(combat.buffs.has('fire', 'verdant', 100)).toBe(true);
    expect(health.statuses.isInvulnerable('fire', 100)).toBe(true);
    combat.stop();
  });
  it('keeps a real page leaf grounded and in pain even if the calculator dies before paralysis expires', () => {
    const world = new PageCompanionWorld(() => 0.3, 'home');
    world.resize(1200, 800, []);
    world.enterHome({ x: 400, y: 180 });
    world.spawnCalculator();
    const advance = (duration: number) => {
      for (let t = 0; t < duration; t += 16) world.step(0.016);
    };
    advance(1000);
    const leaf = world.actors.find((a) => a.kind === 'sprout')!;
    leaf.body.x = 200;
    leaf.body.y = 150;
    leaf.body.vx = 100;
    leaf.body.vy = -100;
    const now = world.time;
    const sample = {
      ...leaf.body,
      kind: leaf.kind,
      id: leaf.kind,
      size: leaf.size,
      team: 0,
    };
    expect(world.encounter!.combat.paralyze(sample, now)).toBe(true);
    // Direct skill injection bypasses the session's normal sample-to-body commit.
    Object.assign(leaf.body, { vx: sample.vx, vy: sample.vy });
    advance(800);
    expect(leaf.body.y).toBeGreaterThan(280);
    expect(leaf.expression).toBe('hurt');
    world.encounter!.combat.prisms.clear();
    world.encounter!.combat.shields.clear();
    world.encounter!.vitality.apply(
      'calculator',
      { kind: 'collision', amount: 1e6 },
      world.time,
    );
    advance(600);
    expect(leaf.expression).toBe('hurt');
    expect(leaf.body.vy).toBeGreaterThanOrEqual(0);
    expect(world.encounter!.combat.isParalyzed('sprout', world.time)).toBe(
      true,
    );
    advance(1800);
    expect(world.encounter!.combat.isParalyzed('sprout', world.time)).toBe(
      false,
    );
    world.dispose();
  });
  it('keeps every rotating thin ring open at all sampled viewing angles', () => {
    for (let now = 0; now < 600000; now += 1273)
      for (let plane = 0; plane < 3; plane++) {
        const pose = sproutOrbitPose(now, plane, 60),
          points = Array.from({ length: 64 }, (_, n) =>
            projectSproutOrbit(pose, (n * Math.PI) / 32),
          );
        let xx = 0,
          xy = 0,
          yy = 0;
        for (const p of points) {
          xx += p.x * p.x;
          xy += p.x * p.y;
          yy += p.y * p.y;
        }
        const discriminant = Math.hypot(xx - yy, 2 * xy),
          major = xx + yy + discriminant,
          minor = xx + yy - discriminant;
        expect(Math.sqrt(minor / major)).toBeGreaterThan(0.3);
      }
  });
});
