import { describe, expect, it } from 'vitest';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { CometFlight } from '../../apps/web/src/features/companions/comet-behavior';
import {
  defaultFlyingCompanions,
  companionPartners,
} from '../../packages/contracts/src/companions';
import type { CompanionParticle } from '../../apps/web/src/features/companions/companion-effects';
import {
  choosePageEvent,
  pageEventChoices,
  type PageEventId,
} from '../../apps/web/src/features/companions/page-companions/event-selection';
import { CompanionRope } from '../../apps/web/src/features/companions/companion-rope';
const surface = { x: 250, y: 300, width: 800, height: 600 };
function make(
  width = 1440,
  height = 1000,
  event: PageEventId = 'bring-a-friend',
) {
  let seed = 41;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const world = new PageCompanionWorld(random, 'shared', event);
  world.resize(width, height, [
    width < 700 ? { x: 15, y: 210, width: width - 30, height: 450 } : surface,
  ]);
  return world;
}
function advance(world: PageCompanionWorld, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) world.step(0.016);
}
describe('page-level companion event', () => {
  it('shares the full draw equally across all events, including the quiet outcome', () => {
    const count = pageEventChoices.length * 100;
    const pool = Array.from({ length: count }, (_, i) =>
      choosePageEvent(() => (i + 0.5) / count),
    );
    expect(pool.every(Boolean)).toBe(true);
    for (const { id } of pageEventChoices)
      expect(pool.filter((choice) => choice === id)).toHaveLength(100);
    expect(choosePageEvent(() => 1)).toBe(pageEventChoices.at(-1)!.id);
  });
  it('uses physical tethers only while carrying and gives the star its own line color', () => {
    const world = make();
    advance(world, 3000);
    expect(world.tethers).toHaveLength(1);
    expect(world.tethers[0]!.color).toBe('#b9ffe6');
    advance(world, 4600);
    expect(world.tethers).toHaveLength(0);
    advance(world, 800);
    expect(world.tethers).toHaveLength(1);
    expect(world.tethers[0]!.color).toBe('#bbabef');
    for (let i = 0; i < 80; i++) {
      world.step(0.016);
      expect(world.actors[3]!.body.y).toBeGreaterThan(world.actors[1]!.body.y);
    }
    advance(world, 800);
    expect(world.tethers).toHaveLength(0);
    world.dispose();
  });
  it('lets the passenger lag and swing while keeping the segmented rope bounded', () => {
    const passenger = {
      x: 0,
      y: 80,
      vx: 0,
      vy: 0,
      angle: 0,
      omega: 0,
      sync() {},
    };
    const rope = new CompanionRope({ x: 0, y: 0 }, { x: 0, y: 65 }, '#bbabef');
    let lag = 0,
      maxStretch = 0;
    for (let i = 0; i < 240; i++) {
      const from = { x: Math.sin(i / 60) * 70, y: 0 };
      rope.step(from, passenger, 15, 65, 1 / 60, 300);
      lag = Math.max(lag, Math.abs(from.x - passenger.x));
      maxStretch = Math.max(
        maxStretch,
        Math.hypot(from.x - passenger.x, passenger.y - 15),
      );
      expect(rope.points[0]!.x).toBe(from.x);
    }
    expect(lag).toBeGreaterThan(8);
    expect(maxStretch).toBeLessThan(100);
    expect(rope.points.every((p) => Number.isFinite(p.x + p.y))).toBe(true);
  });
  it('lets flyers cross card ledges while walking companions still land on them', () => {
    const world = make();
    world.phase = 'roam';
    for (const actor of world.actors.filter((a) => a.visible)) {
      actor.reactionUntil = Infinity;
      actor.visible = actor.kind === 'sprout' || actor.kind === 'ember';
    }
    const leaf = world.actors[0]!.body;
    const ember = world.actors[2]!.body;
    for (const [body, x] of [
      [leaf, 400],
      [ember, 700],
    ] as const) {
      body.x = x;
      body.y = 240;
      body.vx = 0;
      body.vy = 300;
      body.sync();
    }
    for (let frame = 0; frame < 24; frame++) world.step(1 / 60);
    expect(leaf.y).toBeGreaterThan(340);
    expect(ember.y).toBeCloseTo(300 - ember.circle);
    world.dispose();
  });
  it('keeps the authored timeline on schedule at a low frame rate', () => {
    const world = make();
    for (let frame = 0; frame < 165; frame++) world.step(0.1);
    expect(world.phase).toBe('roam');
    expect(world.time).toBeCloseTo(16500);
    world.dispose();
  });
  it('keeps the one-second offscreen visit, brings the partner back and hands off to bounded roaming', () => {
    const world = make();
    advance(world, 7200);
    expect(world.actors[1]!.visible).toBe(false);
    expect(world.actors[3]!.visible).toBe(false);
    advance(world, 1100);
    expect(world.actors[1]!.visible).toBe(true);
    expect(world.actors[3]!.visible).toBe(true);
    expect(world.particles.some((p) => p.comet)).toBe(true);
    advance(world, 8200);
    expect(world.phase).toBe('roam');
    const positions = world.actors.map((a) => ({ x: a.body.x, y: a.body.y }));
    advance(world, 18000);
    expect(
      world.actors.some(
        (a, i) =>
          Math.hypot(a.body.x - positions[i]!.x, a.body.y - positions[i]!.y) >
          100,
      ),
    ).toBe(true);
    for (const actor of world.actors.filter((a) => a.visible)) {
      expect(
        Number.isFinite(
          actor.body.x + actor.body.y + actor.body.vx + actor.body.vy,
        ),
      ).toBe(true);
      expect(actor.body.x).toBeGreaterThan(0);
      expect(actor.body.x).toBeLessThan(1440);
      expect(actor.body.y).toBeLessThan(1000);
    }
    expect(world.particles.length).toBeLessThanOrEqual(180);
    world.dispose();
  });
  it('interrupts the script immediately and holds the dragged point through physics steps', () => {
    const world = make();
    advance(world, 3600);
    const leaf = world.actors[0]!;
    world.grab('sprout', { x: leaf.body.x, y: leaf.body.y });
    world.move({ x: 110, y: 140 }, 0.016);
    advance(world, 500);
    expect(world.phase).toBe('interrupted');
    expect(leaf.body.x).toBeCloseTo(110);
    expect(leaf.body.y).toBeCloseTo(140);
    world.release(true);
    advance(world, 2200);
    expect(Math.hypot(leaf.body.x - 110, leaf.body.y - 140)).toBeGreaterThan(5);
    world.dispose();
  });
  it('keeps the full event on phones and adapts safely to orientation changes', () => {
    const world = make(390, 844);
    advance(world, 2000);
    expect(world.phase).toBe('intro');
    expect(
      world.actors.filter((a) => a.visible).every((a) => a.size <= 48),
    ).toBe(true);
    world.resize(844, 390, [{ x: 100, y: 120, width: 600, height: 250 }]);
    advance(world, 3000);
    expect(
      world.actors.every((a) => Number.isFinite(a.body.x + a.body.y)),
    ).toBe(true);
    world.dispose();
  });
});
describe('author-designed shared events', () => {
  for (const kind of ['sprout', 'comet', 'pebble'] as const) {
    it(`ends the tug peacefully when the user touches ${kind}`, () => {
      const w = make(1440, 1000, 'brothers-tug');
      advance(w, 8000);
      w.grab(kind, w.actors.find((a) => a.kind === kind)!.body);
      w.step(0.016);
      expect(w.eventStage).toBe('surprised');
      expect(w.tethers).toHaveLength(0);
      for (const a of w.actors.filter((a) => a.visible && a.kind !== 'tide'))
        expect(a.expression).toBe('surprised');
      advance(w, 1000);
      w.release(true);
      expect(w.phase).toBe('roam');
      advance(w, 6000);
      expect(
        w.actors.filter((a) => a.kind !== 'calculator').every((a) => a.visible),
      ).toBe(true);
      w.dispose();
    });
  }
  it('lets the tug actors overlap gacha scenery while preserving other scene barriers and ordinary isolation', () => {
    const gacha = {
      x: 450,
      y: 250,
      width: 400,
      height: 350,
      blocked: true,
      scene: 'gacha' as const,
    };
    const game = {
      x: 1000,
      y: 200,
      width: 300,
      height: 400,
      blocked: true,
      scene: 'workshop' as const,
    };
    for (const event of ['brothers-tug', 'endless-chase'] as const) {
      const world = make(1440, 1000, event);
      world.resize(1440, 1000, [surface, gacha, game]);
      advance(world, 5000);
      const star = world.actors.find((a) => a.kind === 'comet')!;
      world.grab('comet', star.body);
      world.move({ x: 600, y: 400 }, 0.016);
      world.step(0.016);
      if (event === 'brothers-tug') {
        expect(star.body.x).toBeCloseTo(600);
        expect(star.body.y).toBeCloseTo(400);
      } else
        expect(
          star.body.x < gacha.x ||
            star.body.y < gacha.y ||
            star.body.x > gacha.x + gacha.width ||
            star.body.y > gacha.y + gacha.height,
        ).toBe(true);
      world.move({ x: 1100, y: 400 }, 0.016);
      world.step(0.016);
      expect(
        star.body.x < game.x ||
          star.body.y < game.y ||
          star.body.x > game.x + game.width ||
          star.body.y > game.y + game.height,
      ).toBe(true);
      world.dispose();
    }
  });
  for (const kind of ['sprout', 'ember', 'comet'] as const) {
    it(`ends the battle peacefully when the user interacts with ${kind}`, () => {
      const world = make(1440, 1000, 'companion-battle');
      const fire = world.actors.find((a) => a.kind === 'ember')!;
      const leaf = world.actors.find((a) => a.kind === 'sprout')!;
      expect(fire.body.group).toBe(leaf.body.group);
      advance(world, 2600);
      expect([
        'battling',
        'nova',
        'barrage',
        'crossfire',
        'clashing',
      ]).toContain(world.eventStage);
      const held = world.actors.find((a) => a.kind === kind)!;
      world.grab(kind, held.body);
      world.move({ x: 90, y: 130 }, 0.016);
      advance(world, 300);
      expect(world.eventStage).toBe('surprised');
      expect(
        world.actors
          .filter((a) => a.kind !== 'calculator')
          .every((a) => a.expression === 'surprised' && !a.hitUntil),
      ).toBe(true);
      expect(held.body.x).toBeCloseTo(90);
      world.release(true);
      advance(world, 800);
      expect(world.phase).toBe('roam');
      expect(world.eventStage).toBe('peaceful');
      expect(fire.body.group).toBe(0);
      advance(world, 20000);
      expect(world.phase).toBe('roam');
      expect(
        world.actors
          .filter((a) => a.kind !== 'calculator')
          .every((a) => a.visible && !a.hitUntil),
      ).toBe(true);
      world.dispose();
    });
  }
  for (const width of [390, 1440]) {
    it(`keeps the nonlethal fight active and bounded until user intervention at ${width}`, () => {
      const world = make(width, 1000, 'companion-battle');
      const hurt = new Set<string>();
      for (let frame = 0; frame < 2400; frame++) {
        world.step(1 / 60);
        for (const a of world.actors) {
          if (a.expression === 'hurt') hurt.add(a.kind);
          expect(
            Number.isFinite(a.body.x + a.body.y + a.body.vx + a.body.vy),
          ).toBe(true);
        }
      }
      expect([
        'battling',
        'nova',
        'barrage',
        'crossfire',
        'clashing',
      ]).toContain(world.eventStage);
      expect(world.phase).toBe('intro');
      expect(
        world.actors
          .filter((a) => a.kind !== 'calculator')
          .every((a) => a.visible),
      ).toBe(true);
      expect(world.actors.find((a) => a.kind === 'calculator')!.visible).toBe(
        false,
      );
      expect(hurt.has('comet')).toBe(true);
      expect(hurt.has('sprout') || hurt.has('ember')).toBe(true);
      expect(world.particles.length).toBeLessThanOrEqual(180);
      world.dispose();
    });
  }
  for (const width of [390, 1440]) {
    it(`keeps chasing until interrupted, then releases the cast and arms the encounter at ${width}`, () => {
      const world = make(width, 1000, 'endless-chase');
      advance(world, 400);
      expect(world.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual([
        'comet',
      ]);
      advance(world, 500);
      expect(world.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual([
        'comet',
        'sprout',
      ]);
      advance(world, 700);
      expect(
        world.actors
          .filter((a) => a.kind !== 'calculator')
          .every((a) => a.visible),
      ).toBe(true);
      advance(world, 5000);
      advance(world, 60000);
      expect(world.eventStage).toBe('chasing');
      expect(world.encounter!.enabled).toBe(false);
      expect(world.spawnCalculator()).toBe(false);
      const a = world.actors.find((a) => a.kind === 'cloud')!;
      world.grab(a.kind, a.body);
      world.move({ x: 65, y: 770 }, 0.016);
      advance(world, 1200);
      expect(world.phase).toBe('interrupted');
      expect(world.encounter!.enabled).toBe(true);
      expect(a.body.x).toBeCloseTo(65);
      expect(a.body.y).toBeCloseTo(770);
      world.release(true);
      const from = { x: a.body.x, y: a.body.y };
      world.step(0.016);
      // No teleport back to the track on release.
      expect(Math.hypot(a.body.x - from.x, a.body.y - from.y)).toBeLessThan(30);
      advance(world, 5000);
      expect(Math.hypot(a.body.x - from.x, a.body.y - from.y)).toBeGreaterThan(
        10,
      );
      expect(world.eventStage).toBe('released');
      for (const a of world.actors.filter((a) => a.visible)) {
        expect(
          Number.isFinite(a.body.x + a.body.y + a.body.vx + a.body.vy),
        ).toBe(true);
        expect(a.body.x).toBeGreaterThan(0);
        expect(a.body.x).toBeLessThan(width);
      }
      expect(world.particles.length).toBeLessThanOrEqual(180);
      world.dispose();
    });
    it(`paces the tug, stretches a physical rope and permanently retires the three departing actors at ${width}`, () => {
      const world = make(width, 1000, 'brothers-tug');
      const pebble = world.actors.find((a) => a.kind === 'pebble')!;
      const tide = world.actors.find((a) => a.kind === 'tide')!;
      expect(pebble.body.group).not.toBe(tide.body.group);
      advance(world, 700);
      expect(world.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual([
        'pebble',
        'tide',
      ]);
      expect(pebble.expression).toBe('happy');
      for (const a of [pebble, tide])
        expect(a.body.y + a.size * 0.4).toBeLessThan(
          width < 700 ? 210 : surface.y,
        );
      advance(world, 2000);
      expect(world.eventStage).toBe('whirling');
      expect(pebble.expression).toBe('dizzy');
      expect(world.tethers).toHaveLength(1);
      advance(world, 2000);
      expect(world.eventStage).toBe('whirling');
      expect(world.actors.find((a) => a.kind === 'sprout')!.visible).toBe(true);
      expect(world.actors.find((a) => a.kind === 'sprout')!.expression).toBe(
        'straining',
      );
      expect(world.actors.find((a) => a.kind === 'comet')!.expression).toBe(
        'straining',
      );
      expect(pebble.expression).toBe('surprised');
      advance(world, 4000);
      expect(world.eventStage).toBe('pulling');
      const taut = world.tethers[0]!,
        head = taut.points[0]!,
        end = taut.points[8]!;
      for (const [i, node] of taut.points.entries()) {
        expect(node.x).toBeCloseTo(head.x + ((end.x - head.x) * i) / 8);
        expect(node.y).toBeCloseTo(head.y + ((end.y - head.y) * i) / 8);
      }
      const ropeLength = () => {
        const rope = world.tethers[0]!;
        return Math.hypot(
          rope.points[0]!.x - rope.points[8]!.x,
          rope.points[0]!.y - rope.points[8]!.y,
        );
      };
      const before = ropeLength();
      advance(world, 2000);
      expect(world.eventStage).toBe('pulling');
      expect(ropeLength()).toBeGreaterThan(before + width * 0.09);
      expect(pebble.expression).toBe('surprised');
      expect(
        world.tethers[0]!.points.every((p) => Number.isFinite(p.x + p.y)),
      ).toBe(true);
      advance(world, 1250);
      expect(world.eventStage).toBe('snapped');
      expect(world.tethers).toHaveLength(0);
      advance(world, 4000);
      expect(world.phase).toBe('roam');
      expect(world.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual([
        'tide',
      ]);
      advance(world, 20000);
      expect(world.actors.filter((a) => a.visible).map((a) => a.kind)).toEqual([
        'tide',
      ]);
      expect(world.physics.bodies).not.toContain(pebble.body);
      world.dispose();
    });
  }
  it('lets the uninvolved brother fall and roam immediately after a mid-performance drag', () => {
    const world = make(1440, 1000, 'brothers-tug');
    advance(world, 4000);
    const tide = world.actors.find((a) => a.kind === 'tide')!;
    world.grab('tide', tide.body);
    world.move({ x: 100, y: 400 }, 0.016);
    world.release(true);
    const y = tide.body.y;
    advance(world, 450);
    expect(world.phase).toBe('intro');
    expect(world.eventStage).toBe('whirling');
    expect(world.tethers).toHaveLength(1);
    expect(tide.body.y).toBeGreaterThan(y + 25);
    expect(tide.body.vy).toBeGreaterThan(100);
    advance(world, 2000);
    expect(tide.plan).toBeDefined();
    expect(world.physics.bodies).toContain(tide.body);
    world.dispose();
  });
  it('snatches in a short dash, carries through with momentum and whips the passenger around the carrier', () => {
    const world = make(1440, 1000, 'brothers-tug');
    const star = world.actors.find((a) => a.kind === 'comet')!;
    const pebble = world.actors.find((a) => a.kind === 'pebble')!;
    advance(world, 1056);
    expect(Math.abs(star.body.vx)).toBeGreaterThan(2500);
    const contactX = pebble.body.x;
    advance(world, 320);
    expect(world.eventStage).toBe('snatching');
    expect(star.body.x).toBeLessThan(contactX - 180);
    expect(world.tethers).toHaveLength(1);
    let above = false,
      peakSpeed = 0,
      largestStretch = 0;
    for (let i = 0; i < 240; i++) {
      world.step(1 / 60);
      peakSpeed = Math.max(peakSpeed, Math.hypot(star.body.vx, star.body.vy));
      largestStretch = Math.max(
        largestStretch,
        Math.hypot(star.body.x - pebble.body.x, star.body.y - pebble.body.y),
      );
      if (pebble.body.y < star.body.y - 20) above = true;
      expect(
        Number.isFinite(pebble.body.x + pebble.body.y + pebble.body.angle),
      ).toBe(true);
    }
    expect(above).toBe(true);
    expect(peakSpeed).toBeGreaterThan(3000);
    expect(largestStretch).toBeLessThan(600);
    world.dispose();
  });
  it('uses frequent shared star dashes and particle teleports in the ongoing chase', () => {
    const world = make(1440, 1000, 'endless-chase');
    const star = world.actors.find((a) => a.kind === 'comet')!;
    let teleported = false,
      peakSpeed = 0;
    for (let frame = 0; frame < 1800; frame++) {
      world.step(1 / 60);
      if (world.time > 4000)
        peakSpeed = Math.max(peakSpeed, Math.hypot(star.body.vx, star.body.vy));
      if (world.particles.some((p) => p.portal === 'star-in'))
        teleported = true;
    }
    expect(teleported).toBe(true);
    expect(peakSpeed).toBeGreaterThan(2000);
    expect(world.eventStage).toBe('chasing');
    world.dispose();
  });
});
it('shares the default flyers, partner relation and a single particle teleport per star flight', () => {
  expect(defaultFlyingCompanions).toEqual([
    'sprout',
    'cloud',
    'comet',
    'calculator',
  ]);
  expect(companionPartners.ember).toBe('plum');
  expect(companionPartners.plum).toBe('ember');
  const flight = new CometFlight(),
    particles: CompanionParticle[] = [];
  const body = {
    x: 600,
    y: 400,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    wake() {},
    sync() {},
  };
  const space = { width: 1000, height: 700, floor: 680 };
  flight.update(body, 50, 0, 0.016, space, particles, () => 0.05);
  flight.update(body, 50, 600, 0.016, space, particles, () => 0.05);
  expect(body.x).not.toBe(600);
  expect(particles.filter((p) => p.portal)).toHaveLength(2);
  flight.update(body, 50, 700, 0.016, space, particles, () => 0.05);
  expect(particles.filter((p) => p.portal)).toHaveLength(2);
});
