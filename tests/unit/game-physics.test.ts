import { describe, expect, it } from 'vitest';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';
import { pinRigidBody } from '../../apps/web/src/features/game/core/rigid-grip.js';

describe('shared game physics', () => {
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
