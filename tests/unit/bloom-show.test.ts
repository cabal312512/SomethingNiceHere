import { describe, it, expect, vi } from 'vitest';
import { BloomShow } from '../../apps/web/src/features/game/core/bloom-show.js';
import { Effects } from '../../apps/web/src/features/game/core/effects.js';
import { Physics } from '../../apps/web/src/features/game/core/physics.js';

function setup() {
  const game = {
    W: 900,
    H: 600,
    time: 0,
    paused: false,
    preset: 'welcome',
    world: new Physics.World(900, 600),
    fx: new Effects(400),
    random: () => 0.5,
    audio: { init: vi.fn() },
    onChange: vi.fn(),
    explode: vi.fn(),
  };
  return { game, show: new BloomShow(game) };
}
describe('workshop bloom show', () => {
  it('quickly spreads 144 shared blooms across the playfield then lets the tail finish', () => {
    const { game, show } = setup();
    expect(show.start()).toBe(true);
    for (let n = 0; n < 720; n++) {
      game.time = n / 120;
      show.step();
      game.fx.update(1 / 120, game.H);
    }
    expect(game.explode).toHaveBeenCalledTimes(144);
    const points = game.explode.mock.calls;
    expect(Math.min(...points.map(([x]) => x))).toBeLessThan(100);
    expect(Math.max(...points.map(([x]) => x))).toBeGreaterThan(800);
    expect(
      Math.max(...points.map(([, y]) => y)) -
        Math.min(...points.map(([, y]) => y)),
    ).toBeGreaterThan(350);
    expect(game.fx.blooms.length).toBeLessThanOrEqual(28);
    expect(show.active).toBe(true);
    game.time = 7.3;
    show.step();
    expect(show.active).toBe(false);
  });
  it('prevents stacking, pauses emission and clears the sequence on reset', () => {
    const { game, show } = setup();
    show.start();
    expect(show.start()).toBe(false);
    game.paused = true;
    game.time = 1;
    show.step();
    expect(game.explode).not.toHaveBeenCalled();
    game.paused = false;
    show.clear();
    show.step();
    expect(show.active).toBe(false);
    expect(game.explode).not.toHaveBeenCalled();
    expect(show.start()).toBe(true);
  });
  it('keeps the ordinary tool budget and caps even an oversized requested effect budget', () => {
    const effects = new Effects(400);
    for (let n = 0; n < 100; n++) effects.bloom(n, 50, 80);
    expect(effects.blooms).toHaveLength(12);
    effects.clear();
    for (let n = 0; n < 100; n++) effects.bloom(n, 50, 80, 1000);
    expect(effects.blooms).toHaveLength(32);
  });
});
