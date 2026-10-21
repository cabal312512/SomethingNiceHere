import { describe, expect, it } from 'vitest';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';
import { pinRigidBody } from '../../apps/web/src/features/game/core/rigid-grip.js';

describe('shared game physics', () => {
  it('keeps reused collision workspaces equivalent to fresh ones through resizing, removal and reset', () => {
    const make = () => {
      const world = new Physics.World(450, 350);
      for (let n = 0; n < 18; n++) {
        const body =
          n % 2
            ? Physics.Body.circle(
                35 + (n % 6) * 60,
                40 + Math.floor(n / 6) * 55,
                15,
              )
            : Physics.Body.rectangle(
                35 + (n % 6) * 60,
                40 + Math.floor(n / 6) * 55,
                32,
                23,
              );
        body.vx = n % 2 ? -70 : 100;
        world.add(body);
      }
      return world;
    };
    const warm = make(),
      cold = make(),
      hits = [[], []] as number[][][];
    [warm, cold].forEach((world, index) => {
      world.onImpact = (_a, _b, speed, point) =>
        hits[index]!.push([speed, point.x, point.y]);
    });
    for (let frame = 0; frame < 600; frame++) {
      for (const world of [warm, cold]) {
        if (frame === 100) world.resize(410, 320);
        if (frame === 180) world.bodies[2]!.scale(1.3);
        if (frame === 260) world.remove(world.bodies[3]!);
        if (frame === 400) {
          world.clear();
          world.add(Physics.Body.circle(60, 50, 20));
        }
        if (frame % 120 === 0) world.bodies[0]!.impulse(60, -200);
      }
      Reflect.set(cold, '_cells', new Map());
      Reflect.set(cold, '_cellLists', []);
      Reflect.set(cold, '_collisionPairs', []);
      Reflect.set(cold, '_seenPairs', new Set());
      warm.step(1 / 120);
      cold.step(1 / 120);
      const state = (world: typeof warm) =>
        world.bodies.map((b) => [
          b.x,
          b.y,
          b.vx,
          b.vy,
          b.angle,
          b.omega,
          Reflect.get(b, 'sleep'),
          b.sleeping,
        ]);
      expect(state(warm)).toEqual(state(cold));
      expect(Reflect.get(warm, 'pairs')).toBe(Reflect.get(cold, 'pairs'));
      expect(hits[0]).toEqual(hits[1]);
      hits[0]!.length = hits[1]!.length = 0;
    }
    warm.clear();
    expect(Reflect.get(warm, '_cells').size).toBe(0);
    expect(Reflect.get(warm, '_cellLists')).toHaveLength(0);
    expect(Reflect.get(warm, '_collisionPairs')).toHaveLength(0);
  });

  it('pins the grabbed point immediately, including a rotated body', () => {
    const body = Physics.Body.rectangle(25, 30, 20, 12);
    body.angle = Math.PI / 3;
    const grip = {
      body,
      local: { x: 4, y: -2 },
      target: { x: 91, y: 72 },
      velocity: { x: 100, y: -25 },
    };
    pinRigidBody(grip);
    expect(
      body.x +
        grip.local.x * Math.cos(body.angle) -
        grip.local.y * Math.sin(body.angle),
    ).toBeCloseTo(91);
    expect(
      body.y +
        grip.local.x * Math.sin(body.angle) +
        grip.local.y * Math.cos(body.angle),
    ).toBeCloseTo(72);
    expect([body.vx, body.vy]).toEqual([100, -25]);
  });

  it('scales all compound geometry proportionally and reversibly', () => {
    const body = Physics.Body.compound(40, 50, [
      [
        { x: -10, y: -10 },
        { x: 0, y: -10 },
        { x: 0, y: 10 },
        { x: -10, y: 10 },
      ],
      [
        { x: 0, y: 0 },
        { x: 15, y: 0 },
        { x: 15, y: 10 },
        { x: 0, y: 10 },
      ],
    ]);
    body.angle = 0.75;
    body.sync();
    const original = {
      parts: structuredClone(body.localParts),
      mass: body.mass,
      area: body.area,
      inertia: body.invInertia,
      metrics: body.visualMetrics(),
    };
    body.scale(0.6);
    expect(body.visualMetrics().w / body.visualMetrics().h).toBeCloseTo(
      original.metrics.w / original.metrics.h,
    );
    body.scale(1 / 0.6);
    expect(body.localParts).toEqual(original.parts);
    expect(body.mass).toBeCloseTo(original.mass);
    expect(body.area).toBeCloseTo(original.area);
    expect(body.invInertia).toBeCloseTo(original.inertia);
    expect(body.angle).toBe(0.75);
  });

  it('holds a scripted jelly still and restores ordinary physics when interrupted', () => {
    const world = new Physics.World(400, 300);
    const jelly = new Physics.SoftBody([
      { x: 150, y: 90 },
      { x: 250, y: 90 },
      { x: 250, y: 170 },
      { x: 150, y: 170 },
    ]);
    world.addSoft(jelly);
    const mass = jelly.nodes[0]!.invMass;
    jelly.setKinematic(true);
    const positions = jelly.bodies.map(({ x, y }) => ({ x, y }));
    for (let n = 0; n < 240; n++) world.step(1 / 120);
    expect(jelly.bodies.map(({ x, y }) => ({ x, y }))).toEqual(positions);
    jelly.setKinematic(false);
    expect(jelly.nodes[0]!.invMass).toBe(mass);
    expect(jelly.bodies.every((body) => !body.static)).toBe(true);
    const y = jelly.center.y;
    for (let n = 0; n < 30; n++) world.step(1 / 120);
    expect(jelly.center.y).toBeGreaterThan(y + 5);
  });

  it('bounds the spatial grid before processing invalid or extreme coordinates', () => {
    const world = new Physics.World(400, 300);
    const bodies = [
      Physics.Body.circle(20, 40, 8),
      Physics.Body.circle(50, 80, 12),
    ];
    for (const body of bodies) world.add(body);
    bodies[0]!.x = Infinity;
    bodies[1]!.x = 1e30;
    world.step(1 / 120);
    expect(
      bodies.every((body) =>
        Number.isFinite(body.x + body.y + body.vx + body.vy),
      ),
    ).toBe(true);
    expect(bodies.every((body) => body.x >= 5 && body.x <= 395)).toBe(true);
  });
});
