import { describe, expect, it } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { emitCometTrail } from '../../apps/web/src/features/companions/comet-effects';

function setup(mode: 'shared' | 'workshop' = 'shared') {
  const world = new PageCompanionWorld(() => 0.8, mode, 'pudding-hello');
  world.resize(1200, 800, [
    { x: 40, y: 650, width: 800, height: 130 },
    { x: 400, y: 300, width: 400, height: 300, blocked: true },
  ]);
  world.step(0.016);
  const actor = world.actors.find(
    (a) => a.kind === (mode === 'shared' ? 'pudding' : 'comet'),
  )!;
  Object.assign(actor.body, { x: 100, y: 200, vx: 0, vy: 0 });
  actor.body.sync();
  return { world, actor };
}
describe('page impact feedback and retirement', () => {
  it('places a thrown companion death at the surface rather than its overshoot beyond the screen', () => {
    const { world, actor } = setup();
    world.vitality.get(actor.kind)!.hp = 1;
    Object.assign(actor.body, { x: 22, y: 200, vx: -900, vy: 0 });
    actor.body.sync();
    world.particles.length = 0;
    world.step(0.016);
    expect(actor.visible).toBe(false);
    expect(actor.body.x).toBeGreaterThan(0);
    expect(world.particles).toHaveLength(47);
    for (const p of world.particles) expect(p.x).toBeCloseTo(actor.body.x);
    world.dispose();
  });
  it.each(['screen', 'scene'] as const)(
    'produces health loss, the shared flash window and particles at the actual %s contact',
    (edge) => {
      const { world, actor } = setup();
      const point = edge === 'screen' ? { x: -10, y: 200 } : { x: 600, y: 400 };
      const hp = world.vitality.get(actor.kind)!.hp;
      world.grab(actor.kind, actor.body);
      const before = world.particles.length;
      world.move(point, 0.016);
      expect(world.vitality.get(actor.kind)!.hp).toBeLessThan(hp);
      expect(actor.hitUntil).toBe(world.time + 180);
      expect(actor.expression).toBe('hurt');
      expect(world.particles.length - before).toBe(5);
      for (const particle of world.particles.slice(before)) {
        expect(particle.x).toBeCloseTo(actor.body.x);
        expect(particle.y).toBeCloseTo(actor.body.y);
      }
      world.dispose();
    },
  );
  it.each(['shared', 'workshop'] as const)(
    'plays the same death burst, clears the grip and keeps its origin visible in %s mode',
    (mode) => {
      const { world, actor } = setup(mode);
      world.vitality.get(actor.kind)!.hp = 1;
      world.grab(actor.kind, actor.body);
      if (actor.kind === 'comet')
        emitCometTrail(
          world.particles,
          { ...actor.body, w: actor.size, h: actor.size, vx: 500, vy: 0 },
          world.time,
          16,
          true,
        );
      const before = world.particles.length;
      world.move({ x: -100, y: 200 }, 0.016);
      expect(world.vitality.get(actor.kind)!.hp).toBe(0);
      expect(actor.visible).toBe(false);
      expect(world.isHolding).toBe(false);
      expect(world.physics.bodies).not.toContain(actor.body);
      expect(world.particles.length - before).toBe(47);
      expect(actor.body.x).toBeGreaterThan(0);
      for (const p of world.particles.slice(before))
        expect(p.x).toBeCloseTo(actor.body.x);
      for (const p of world.particles.filter((p) => p.cometTrail))
        expect(p.life).toBe(0);
      world.move({ x: -150, y: 200 }, 0.016);
      expect(world.particles).toHaveLength(before + 47);
      world.dispose();
    },
  );
  it('does not turn slow contact, sliding or invulnerability into a damaging flash', () => {
    const { world, actor } = setup();
    const hp = world.vitality.get(actor.kind)!.hp;
    world.grab(actor.kind, actor.body);
    const before = world.particles.length;
    world.move({ x: -10, y: 200 }, 1);
    expect(world.vitality.get(actor.kind)!.hp).toBe(hp);
    expect(world.particles).toHaveLength(before);
    expect(actor.hitUntil ?? 0).toBeLessThanOrEqual(world.time);
    world.move({ x: actor.body.x, y: 210 }, 0.016);
    expect(world.vitality.get(actor.kind)!.hp).toBe(hp);
    world.vitality.statuses.grantInvulnerability(actor.kind, 'story');
    Object.assign(actor.body, { x: 100, y: 200 });
    actor.body.sync();
    world.release(true);
    world.grab(actor.kind, actor.body);
    world.move({ x: -10, y: 200 }, 0.016);
    expect(world.vitality.get(actor.kind)!.hp).toBe(hp);
    world.dispose();
  });
  it('retains the death wave of a manually defeated idle calculator without needing an active battle', () => {
    const world = new PageCompanionWorld(() => 0.8, 'home');
    world.resize(1200, 800, []);
    expect(world.spawnCalculator()).toBe(true);
    for (let n = 0; n < 45; n++) world.step(0.016);
    expect(world.encounter!.battling).toBe(false);
    const calculator = world.actors.find((a) => a.kind === 'calculator')!;
    Object.assign(calculator.body, { x: 100, y: 200, vx: 0, vy: 0 });
    calculator.body.sync();
    world.vitality.get('calculator')!.hp = 1;
    world.grab('calculator', calculator.body);
    world.move({ x: -10, y: 200 }, 0.016);
    expect(calculator.visible).toBe(false);
    expect(world.encounter!.foregroundActive).toBe(true);
    for (let n = 0; n < 250; n++) world.step(0.016);
    expect(world.encounter!.foregroundActive).toBe(false);
    world.dispose();
  });
});
