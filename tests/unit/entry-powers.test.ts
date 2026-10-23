import { describe, expect, it, vi } from 'vitest';
import { EntryToolSequence } from '../../apps/web/src/features/game/core/entry-tool-sequence.js';
import {
  bloom,
  storm,
} from '../../apps/web/src/features/game/core/workshop-powers.js';
import { Effects } from '../../apps/web/src/features/game/core/effects.js';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';

function setup() {
  const world = new Physics.World(320, 180);
  world.ceiling = 5;
  world.floorInset = 6;
  const game = {
    W: 320,
    H: 180,
    time: 0,
    paused: false,
    preset: 'entry',
    world,
    fx: new Effects(180),
    random: () => 0.4,
    audio: { init: vi.fn() },
    onChange: vi.fn(),
    explode: vi.fn<(x: number, y: number, power: number) => void>(),
  };
  const sequence = new EntryToolSequence(game);
  function advance(seconds: number) {
    for (let i = 0; i < Math.ceil(seconds * 120); i++) {
      game.time += 1 / 120;
      sequence.step(1 / 120);
      game.fx.update(1 / 120, game.H);
    }
  }
  return { game, sequence, advance };
}

describe('entry showcases share full workshop powers', () => {
  it('releases a nearby authored structure before applying wind force', () => {
    const { game } = setup(),
      body = Physics.Body.circle(120, 100, 10);
    body.static = true;
    body.invMass = body.invInertia = 0;
    game.world.add(body);
    const entity = { id: 1, body, sceneAnchored: true };
    const host = {
      ...game,
      entities: new Map([[1, entity]]),
      position: () => body,
      wakeStructure: vi.fn(() => {
        body.static = false;
        body.invMass = 1 / body.mass;
        entity.sceneAnchored = false;
      }),
    };
    storm(host, { x: 100, y: 100 }, 1 / 120);
    expect(host.wakeStructure).toHaveBeenCalledWith(entity);
    expect(entity.sceneAnchored).toBe(false);
    expect(
      Math.hypot(Reflect.get(body, 'fx'), Reflect.get(body, 'fy')),
    ).toBeGreaterThan(0);
  });
  it('emits exactly ten distributed blooms, rejects repeat clicks, then unlocks after the light finishes', () => {
    const { game, sequence, advance } = setup();
    expect(sequence.start('megabomb')).toBe(true);
    expect(sequence.start('megabomb')).toBe(false);
    advance(1.1);
    expect(game.explode).toHaveBeenCalledTimes(10);
    const points = game.explode.mock.calls.map(([x, y]) => [x, y]);
    expect(new Set(points.map(([x]) => x)).size).toBe(5);
    expect(new Set(points.map(([, y]) => y)).size).toBe(2);
    for (const [x, y, power] of game.explode.mock.calls) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(game.W);
      expect(y).toBeGreaterThan(game.world.ceiling);
      expect(y).toBeLessThan(game.H - game.world.floorInset);
      expect(power).toBe(1.8);
    }
    expect(sequence.active.megabomb).toBe(true);
    advance(1.2);
    expect(sequence.active.megabomb).toBe(false);
    expect(game.fx.blooms).toHaveLength(0);
    expect(sequence.start('megabomb')).toBe(true);
  });
  it('travels two complete orbits, acts on real bodies, and clears both sequences on reset', () => {
    const { game, sequence, advance } = setup();
    const body = Physics.Body.circle(70, 80, 10);
    game.world.add(body);
    const winds = vi.spyOn(game.fx, 'wind');
    expect(sequence.start('storm')).toBe(true);
    expect(sequence.start('storm')).toBe(false);
    advance(5.2);
    expect(
      Math.hypot(Reflect.get(body, 'fx'), Reflect.get(body, 'fy')),
    ).toBeGreaterThan(0);
    const angles = winds.mock.calls.map(([x, y]) =>
      Math.atan2((y - 89.5) / (169 * 0.34), (x - 160) / (320 * 0.38)),
    );
    let rotation = 0;
    for (let i = 1; i < angles.length; i++)
      rotation += Math.atan2(
        Math.sin(angles[i]! - angles[i - 1]!),
        Math.cos(angles[i]! - angles[i - 1]!),
      );
    expect(rotation).toBeGreaterThan(Math.PI * 3.9);
    expect(rotation).toBeLessThan(Math.PI * 4.01);
    expect(sequence.active.storm).toBe(true);
    advance(0.8);
    expect(sequence.active.storm).toBe(false);
    expect(game.fx.winds).toHaveLength(0);
    sequence.start('storm');
    sequence.start('megabomb');
    sequence.clear();
    expect(sequence.active).toEqual({ megabomb: false, storm: false });
    const count = game.explode.mock.calls.length;
    advance(3);
    expect(game.explode).toHaveBeenCalledTimes(count);
  });
  it('uses the original explosion damage strength and original storm force, with bounded and disposable light layers', () => {
    const { game } = setup();
    bloom(game, { x: 30, y: 50 });
    expect(game.explode).toHaveBeenLastCalledWith(30, 50, 1.8);
    const body = Physics.Body.circle(120, 100, 10);
    game.world.add(body);
    storm(game, { x: 100, y: 100 }, 1 / 30);
    expect(Reflect.get(body, 'fx')).toBeCloseTo(-100 * body.mass);
    expect(Reflect.get(body, 'fy')).toBeCloseTo(1580 * body.mass);
    for (let i = 0; i < 200; i++) {
      game.fx.bloom(10, 10, 90);
      game.fx.wind(10, 10, 50, 0);
    }
    expect(game.fx.blooms.length).toBeLessThanOrEqual(12);
    expect(game.fx.winds.length).toBeLessThanOrEqual(24);
    game.fx.clear();
    expect(game.fx.blooms).toHaveLength(0);
    expect(game.fx.winds).toHaveLength(0);
    game.paused = true;
    expect(new EntryToolSequence(game).start('storm')).toBe(false);
  });
});
