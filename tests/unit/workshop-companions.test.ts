import { describe, expect, it } from 'vitest';
import { WorkshopCompanionRoster } from '../../apps/web/src/features/game/workshop-companion-roster';
import { workshopCast } from '../../apps/web/src/features/game/scene-dialogue';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { advanceCometTrail } from '../../apps/web/src/features/companions/comet-paint';
import {
  cloudMotion,
  chooseCloudMotion,
  wakeCloud,
  steerCloud,
  cloudFlightSpeed,
} from '../../apps/web/src/features/companions/cloud-behavior';
import {
  emitCometBlink,
  emitCometTrail,
} from '../../apps/web/src/features/companions/comet-effects';
import {
  paintCompanionParticles,
  type CompanionParticle,
} from '../../apps/web/src/features/companions/companion-effects';
import type { Preset } from '../../apps/web/src/features/game/core/game';
const stage = { x: 24, y: 70, width: 1000, height: 740, blocked: true };
describe('workshop companion ownership and transfers', () => {
  it('randomizes external positions on every scene entry and wakes a sleeping cloud on contact', () => {
    let seed = 187;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const roster = new WorkshopCompanionRoster(),
      world = new PageCompanionWorld(random, 'workshop');
    world.resize(1440, 950, [stage]);
    roster.setScene('clay');
    const positions: number[] = [];
    for (let i = 0; i < 10; i++) {
      world.configureWorkshop(roster);
      positions.push(world.actors[0]!.body.y);
    }
    expect(Math.max(...positions) - Math.min(...positions)).toBeGreaterThan(
      400,
    );
    const cloud = world.actors.find((a) => a.kind === 'cloud')!,
      star = world.actors.find((a) => a.kind === 'comet')!;
    cloud.body.x = 1200;
    cloud.body.y = 500;
    cloud.body.vx = cloud.body.vy = 0;
    cloud.body.sync();
    // Keep other companions away while checking sleep, then use a real drag to wake it.
    for (const [i, actor] of world.actors.entries())
      if (actor !== cloud) {
        actor.body.x = 60 + i * 80;
        actor.body.y = 55;
        actor.body.vx = actor.body.vy = 0;
        actor.reactionUntil = Infinity;
        actor.body.sync();
      }
    cloud.cloud!.mode = 'sleep';
    cloud.reactionUntil = 0;
    for (let i = 0; i < 30; i++) world.step(1 / 60);
    expect(cloud.expression).toBe('sleepy');
    expect(Math.abs(cloud.body.y - 500)).toBeLessThan(3);
    // Approach along the external lane; dragging cannot teleport through a physics frame.
    star.body.x = cloud.body.x - 80;
    star.body.y = cloud.body.y;
    star.body.sync();
    world.grab('comet', { x: star.body.x, y: star.body.y });
    world.move({ x: cloud.body.x, y: cloud.body.y }, 0.016);
    world.step(0.016);
    expect(cloud.cloud!.mode).toBe('float');
    expect(cloud.expression).toBe('surprised');
    world.dispose();
  });
  it('keeps one logical identity while all nine scenes assign exclusive inside/outside ownership', () => {
    const roster = new WorkshopCompanionRoster();
    const leaf = roster.get('sprout');
    for (const preset of Object.keys(workshopCast).filter(
      (p) => p !== 'entry',
    ) as Preset[]) {
      roster.setScene(preset);
      expect(roster.get('sprout')).toBe(leaf);
      expect(leaf.placement).toBe(preset === 'welcome' ? 'inside' : 'outside');
      for (const kind of ['sprout', 'cloud', 'comet'] as const)
        expect(roster.get(kind).placement).toBe(
          workshopCast[preset]!.includes(kind) ? 'inside' : 'outside',
        );
    }
    roster.remember('comet', 'twinkle', 0.7);
    roster.setScene('space');
    expect(roster.get('comet')).toMatchObject({
      expression: 'twinkle',
      tone: 0.7,
      placement: 'inside',
    });
  });
  it('transfers all three flyers in both directions, removing inactive physical adapters', () => {
    const roster = new WorkshopCompanionRoster(),
      world = new PageCompanionWorld(() => 0.2, 'workshop');
    world.resize(1440, 950, [stage]);
    roster.setScene('welcome');
    world.configureWorkshop(roster);
    const cohort = world.actors.filter((a) => a.kind !== 'calculator');
    const ids = cohort.map((a) => roster.get(a.kind).id);
    for (const preset of [
      'space',
      'welcome',
      'glass',
      'clay',
      'orbit',
      'welcome',
    ] as Preset[]) {
      roster.setScene(preset);
      const changes = roster.handoffs.map((h) => ({
        kind: h.kind,
        from: { x: 1200, y: 150 },
        to: h.to === 'inside' ? { x: 600, y: 400 } : undefined,
      }));
      world.configureWorkshop(roster, changes);
      for (const actor of cohort) {
        expect(actor.instance).toBe(roster.get(actor.kind));
        expect(actor.visible).toBe(actor.instance!.placement === 'outside');
        expect(world.physics.bodies.includes(actor.body)).toBe(actor.visible);
      }
      expect(cohort.map((a) => a.instance!.id)).toEqual(ids);
      expect(world.actors.find((a) => a.kind === 'calculator')!.visible).toBe(
        false,
      );
      expect(world.particles.filter((p) => p.portal)).toHaveLength(
        changes.length * 2,
      );
      world.particles.length = 0;
    }
    world.dispose();
  });
  it('prevents random flight, teleport and dragging into the scene card', () => {
    const roster = new WorkshopCompanionRoster(),
      world = new PageCompanionWorld(() => 0.05, 'workshop');
    world.resize(1440, 950, [stage]);
    roster.setScene('clay');
    world.configureWorkshop(roster);
    const safe = () => {
      for (const a of world.actors.filter((a) => a.visible)) {
        const radius = a.size * 0.5;
        expect(
          a.body.x + radius <= stage.x + 0.01 ||
            a.body.x - radius >= stage.x + stage.width - 0.01 ||
            a.body.y + radius <= stage.y + 0.01 ||
            a.body.y - radius >= stage.y + stage.height - 0.01,
        ).toBe(true);
      }
    };
    for (let i = 0; i < 1800; i++) {
      world.step(1 / 60);
      safe();
    }
    const leaf = world.actors[0]!;
    world.grab('sprout', leaf.body);
    world.move({ x: 600, y: 400 }, 0.016);
    world.step(0.016);
    safe();
    world.release();
    world.dispose();
  });
  it('keeps the arrival effect centered on an actor moving inside its scene', () => {
    const roster = new WorkshopCompanionRoster(),
      world = new PageCompanionWorld(() => 0.2, 'workshop');
    world.resize(1440, 950, [stage]);
    roster.setScene('space');
    let target = { x: 650, y: 350 };
    world.configureWorkshop(
      roster,
      [{ kind: 'comet', from: { x: 1200, y: 130 }, to: target }],
      () => target,
    );
    const portal = world.particles.find((p) => p.portal === 'star-in')!;
    target = { x: 720, y: 290 };
    world.step(0.016);
    expect(portal.x).toBe(720);
    expect(portal.y).toBe(290);
    target = { x: 725, y: 288 };
    world.step(0.016);
    expect(portal.x).toBe(725);
    expect(portal.y).toBe(288);
    world.dispose();
  });
});
it('uses one restrained ribbon per emission and distinct departure/arrival portals', () => {
  const particles: CompanionParticle[] = [];
  emitCometTrail(
    particles,
    { x: 200, y: 100, w: 48, h: 48, vx: 1200, vy: 20 },
    100,
    40,
    true,
  );
  expect(particles.filter((p) => p.beam)).toHaveLength(1);
  emitCometTrail(
    particles,
    { x: 260, y: 100, w: 48, h: 48, vx: 1200, vy: 20 },
    140,
    40,
    true,
  );
  expect(particles.filter((p) => p.beam)).toHaveLength(1);
  expect(particles.find((p) => p.beam)!.size).toBeGreaterThan(120);
  emitCometBlink(particles, { x: 20, y: 20 }, { x: 500, y: 300 }, 48);
  expect(particles.filter((p) => p.portal).map((p) => p.portal)).toEqual([
    'star-out',
    'star-in',
  ]);
  const arriving = particles.find((p) => p.delay && !p.portal)!;
  expect(
    (arriving.x - 500) * arriving.vx + (arriving.y - 300) * arriving.vy,
  ).toBeLessThan(0);
  expect(paintCompanionParticles(null, particles, 1000)).toHaveLength(0);
});
it('eases tail turns across the angle wrap and does not snap its length on a speed change', () => {
  const particles: CompanionParticle[] = [];
  emitCometTrail(
    particles,
    { x: 400, y: 300, w: 48, h: 48, vx: -1200, vy: 20 },
    100,
    16,
    true,
  );
  const ribbon = particles.find((p) => p.cometTrail)!;
  const angle = ribbon.beamAngle!,
    size = ribbon.size;
  const target = ribbon.cometTrail;
  emitCometTrail(
    particles,
    { x: 390, y: 300, w: 48, h: 48, vx: -200, vy: -20 },
    116,
    16,
    false,
  );
  expect(ribbon.beamAngle).toBe(angle);
  expect(ribbon.size).toBe(size);
  expect(ribbon.cometTrail).toBe(target);
  advanceCometTrail(ribbon, 16);
  expect(Math.abs(ribbon.beamAngle! - angle)).toBeLessThan(0.05);
  expect(ribbon.size).toBeGreaterThan(ribbon.cometTrail!.length * 0.5);
  expect(ribbon.size).toBeLessThan(size);
  emitCometBlink(particles, { x: 390, y: 300 }, { x: 100, y: 100 }, 48);
  expect(ribbon.cometTrail).toBeUndefined();
  expect(ribbon.life).toBeLessThanOrEqual(140);
});
it('keeps the latest live particles in order without replacing the world buffer', () => {
  const particles: CompanionParticle[] = Array.from(
    { length: 305 },
    (_, x) => ({
      x,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#9ae8dc',
      star: false,
      life: x === 304 ? 8 : 1000,
      max: 1000,
    }),
  );
  const firstRetained = particles[4],
    lastRetained = particles[303];
  expect(paintCompanionParticles(null, particles, 16)).toBe(particles);
  expect(particles).toHaveLength(300);
  expect(particles[0]).toBe(firstRetained);
  expect(particles[299]).toBe(lastRetained);
  expect(particles.every((p) => p.life === 984)).toBe(true);
  paintCompanionParticles(null, particles, 1000);
  expect(particles).toHaveLength(0);
});
it('keeps tail history through a turn rather than rotating its old path', () => {
  const particles: CompanionParticle[] = [];
  for (let i = 0; i < 20; i++) {
    emitCometTrail(
      particles,
      { x: 100 + i * 12, y: 200, w: 48, h: 48, vx: 720, vy: 0 },
      i * 16,
      16,
      true,
    );
    advanceCometTrail(
      particles.find((p) => p.cometTrail)!,
      16,
    );
  }
  const ribbon = particles.find((p) => p.cometTrail)!;
  const oldest = { ...ribbon.cometPath![0]! };
  for (let i = 0; i < 20; i++) {
    emitCometTrail(
      particles,
      { x: 328, y: 200 + i * 12, w: 48, h: 48, vx: 0, vy: 720 },
      320 + i * 16,
      16,
      true,
    );
    advanceCometTrail(ribbon, 16);
  }
  expect(ribbon.cometPath![0]).toEqual(oldest);
  expect(ribbon.cometPath!.some((p) => p.x === 328 && p.y > 200)).toBe(true);
  expect(ribbon.cometPath!.length).toBeLessThanOrEqual(128);
});
it('keeps cloud sleep until a wake interaction and caps shared floating speed', () => {
  const state = cloudMotion(200, 100);
  chooseCloudMotion(state, 10000, 1000, 800, () => 0.02);
  expect(state.mode).toBe('sleep');
  chooseCloudMotion(state, 100000, 1000, 800, () => 0.9);
  expect(state.mode).toBe('sleep');
  wakeCloud(state, 100000);
  expect(state.mode).toBe('float');
  const body = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 600; i++)
    steerCloud(body, { x: 900, y: 800 }, i * 16, 1 / 60);
  expect(Math.hypot(body.vx, body.vy)).toBeLessThanOrEqual(
    cloudFlightSpeed + 0.001,
  );
});
