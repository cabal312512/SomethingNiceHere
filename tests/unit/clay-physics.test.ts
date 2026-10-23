import { describe, expect, it } from 'vitest';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';

const dt = 1 / 120;
const square = [
  { x: 260, y: 395 },
  { x: 340, y: 395 },
  { x: 340, y: 475 },
  { x: 260, y: 475 },
];
function dimensions(soft: InstanceType<typeof Physics.SoftBody>) {
  const xs = soft.nodes.map((body) => body.x),
    ys = soft.nodes.map((body) => body.y);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

describe('clay deformation', () => {
  it('keeps a broad shape after another object presses it, without a hand grip', () => {
    const world = new Physics.World(600, 500),
      clay = new Physics.SoftBody(square, { plastic: true }),
      press = Physics.Body.rectangle(300, 365, 210, 20, { static: true });
    world.addSoft(clay);
    world.add(press);
    for (let n = 0; n < 180; n++) {
      press.y = 365 + Math.min(n / 120, 1) * 67;
      press.sync();
      world.step(dt);
    }
    const pressed = dimensions(clay);
    world.remove(press);
    world.gravity = 0;
    for (const body of clay.bodies) body.vx = body.vy = 0;
    for (let n = 0; n < 360; n++) world.step(dt);
    const settled = dimensions(clay);
    expect(pressed.w).toBeGreaterThan(90);
    expect(settled.w).toBeGreaterThan(90);
    expect(settled.h).toBeLessThan(65);
    expect(
      Math.abs(settled.h - pressed.h),
      JSON.stringify({ pressed, settled }),
    ).toBeLessThan(10);
    expect(
      clay.bodies.every((b) => Number.isFinite(b.x + b.y + b.vx + b.vy)),
    ).toBe(true);
  });

  it('absorbs a moving object instead of creating a rebound', () => {
    const world = new Physics.World(600, 500),
      clay = new Physics.SoftBody(square, { plastic: true }),
      weight = Physics.Body.rectangle(300, 330, 60, 20, {
        bounce: 1,
        density: 3,
      });
    world.addSoft(clay);
    world.add(weight);
    weight.vy = 300;
    let hit = false,
      rebound = 0;
    world.onImpact = (a, b) => {
      if (a === weight || b === weight) hit = true;
    };
    for (let n = 0; n < 240; n++) {
      world.step(dt);
      if (hit) rebound = Math.min(rebound, weight.vy);
    }
    expect(hit).toBe(true);
    expect(rebound).toBeGreaterThan(-35);
    expect(dimensions(clay).w).toBeGreaterThan(85);
  });

  it('is easy to stretch by hand and holds the resulting shape after release', () => {
    const world = new Physics.World(600, 600),
      clay = new Physics.SoftBody(square, { plastic: true });
    world.gravity = 0;
    world.addSoft(clay);
    clay.molding = true;
    clay.grips = [
      { weights: clay.gripAt({ x: 265, y: 435 }), target: { x: 230, y: 435 } },
      { weights: clay.gripAt({ x: 335, y: 435 }), target: { x: 370, y: 435 } },
    ];
    for (let n = 0; n < 120; n++) world.step(dt);
    expect(dimensions(clay).w).toBeGreaterThan(135);
    clay.grips = [];
    clay.molding = false;
    for (let n = 0; n < 360; n++) world.step(dt);
    expect(dimensions(clay).w).toBeGreaterThan(130);
    expect(clay.bodies.every((body) => body.bounce === 0)).toBe(true);
  });

  it('settles without spreading indefinitely, while elastic soft bodies retain their bounce', () => {
    const world = new Physics.World(600, 500),
      clay = new Physics.SoftBody(square, { plastic: true }),
      jelly = new Physics.SoftBody(square);
    world.addSoft(clay);
    for (let n = 0; n < 1200; n++) world.step(dt);
    const initial = dimensions(clay);
    for (let n = 0; n < 1200; n++) world.step(dt);
    const later = dimensions(clay);
    expect(later.w).toBeLessThan(initial.w * 1.1);
    expect(later.h).toBeGreaterThan(25);
    expect(jelly.bodies.every((body) => body.bounce > 0)).toBe(true);
    expect(jelly.plastic).toBe(false);
  });

  it('stays a solid contour during rapid dragging and a held second finger', () => {
    const world = new Physics.World(600, 600),
      clay = new Physics.SoftBody(square, { plastic: true });
    world.gravity = 0;
    world.addSoft(clay);
    const moving = {
        weights: clay.gripAt({ x: 335, y: 435 }),
        target: { x: 335, y: 435 },
      },
      fixed = {
        weights: clay.gripAt({ x: 265, y: 435 }),
        target: { x: 265, y: 435 },
      };
    clay.molding = true;
    clay.grips = [moving, fixed];
    const side = (
      a: { x: number; y: number },
      b: { x: number; y: number },
      p: { x: number; y: number },
    ) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    for (let n = 0; n < 360; n++) {
      moving.target = {
        x: 330 + Math.cos(n / 16) * 170,
        y: 345 + Math.sin(n / 13) * 150,
      };
      world.step(dt);
      // The game also pins after collision resolution, not just inside SoftBody.solve.
      for (let iter = 0; iter < 3; iter++) {
        clay.pin(moving);
        clay.pin(fixed);
      }
      const points = clay.polygon();
      for (let a = 0; a < points.length; a++)
        for (let b = a + 2; b < points.length; b++) {
          if (a === 0 && b === points.length - 1) continue;
          const first = points[a]!,
            second = points[(a + 1) % points.length]!,
            third = points[b]!,
            fourth = points[(b + 1) % points.length]!;
          expect(
            side(first, second, third) * side(first, second, fourth) < -0.001 &&
              side(third, fourth, first) * side(third, fourth, second) < -0.001,
          ).toBe(false);
        }
      expect(dimensions(clay).w).toBeLessThan(220);
      expect(dimensions(clay).h).toBeLessThan(220);
    }
  });
});
