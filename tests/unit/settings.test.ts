import { describe, expect, it, vi } from 'vitest';
import {
  MusicController,
  type MusicTrack,
} from '../../apps/web/src/features/settings/music-controller';
import { CompanionRain } from '../../apps/web/src/features/settings/companion-rain';
import { paintCompanionParticles } from '../../apps/web/src/features/companions/companion-effects';
import { fragmentHidesCracks } from '../../apps/web/src/features/game/core/detail-visibility.js';
const track: MusicTrack = {
  src: '/test-track.wav',
  title: 'Test',
  artist: 'Test',
  source: 'https://example.test/track',
  license: 'Test license',
  licenseUrl: 'https://example.test/license',
};
class FakeAudio extends EventTarget {
  volume = 1;
  loop = false;
  preload = '';
  src = '';
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
}
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
describe('background music lifecycle', () => {
  it('stores controls without constructing an audio element when no track is configured', () => {
    const create = vi.fn(),
      persist = vi.fn();
    const controller = new MusicController(null, create, persist);
    controller.setPreferences({ enabled: true, volume: 0.71 });
    expect(controller.getSnapshot()).toEqual({
      enabled: true,
      volume: 0.71,
      status: 'unavailable',
    });
    expect(create).not.toHaveBeenCalled();
    expect(persist).toHaveBeenCalledWith(
      JSON.stringify({ enabled: true, volume: 0.71 }),
    );
  });
  it('restores, loops, changes volume, retains one player until explicitly paused', async () => {
    const audio = new FakeAudio(),
      create = vi.fn(() => audio as unknown as HTMLAudioElement);
    const controller = new MusicController(track, create);
    controller.restore(JSON.stringify({ enabled: true, volume: 0.4 }));
    await settle();
    expect(audio.loop).toBe(true);
    expect(audio.volume).toBe(0.4);
    expect(controller.getSnapshot().status).toBe('playing');
    expect(audio.pause).not.toHaveBeenCalled();
    controller.setPreferences({ volume: 0.8 });
    await settle();
    expect(create).toHaveBeenCalledOnce();
    expect(audio.volume).toBe(0.8);
    expect(controller.getSnapshot().status).toBe('playing');
    controller.dispose();
    expect(audio.src).toBe('');
  });
  it('does not turn a pending play back on after the user switches it off', async () => {
    const audio = new FakeAudio();
    let resolve!: () => void;
    audio.play.mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const controller = new MusicController(
      track,
      () => audio as unknown as HTMLAudioElement,
    );
    controller.setPreferences({ enabled: true });
    controller.setPreferences({ enabled: false });
    resolve();
    await settle();
    expect(controller.getSnapshot().status).toBe('off');
    expect(audio.pause).toHaveBeenCalled();
  });
  it('recovers from autoplay rejection on the next user gesture', async () => {
    const audio = new FakeAudio();
    audio.play.mockRejectedValueOnce(
      new DOMException('Gesture required', 'NotAllowedError'),
    );
    const controller = new MusicController(
      track,
      () => audio as unknown as HTMLAudioElement,
    );
    controller.setPreferences({ enabled: true });
    await settle();
    expect(controller.getSnapshot().status).toBe('waiting');
    controller.resume();
    await settle();
    expect(controller.getSnapshot().status).toBe('playing');
  });
  it('ignores corrupt storage and clamps restored volume', () => {
    const controller = new MusicController(null);
    controller.restore('{broken');
    expect(controller.getSnapshot().volume).toBe(0.35);
    controller.restore('{"enabled":true,"volume":20}');
    expect(controller.getSnapshot().volume).toBe(1);
  });
});
describe('statement companion physics', () => {
  it('keeps one shared star ribbon with continuous history across rendered frames', () => {
    const rain = new CompanionRain(() => 0.3);
    rain.resize(1200, 800, { x: 280, y: 240, width: 640, height: 400 });
    const particles = rain.particles;
    let history: object | undefined;
    let reusedFrames = 0,
      longestPath = 0;
    for (let i = 0; i < 600; i++) {
      rain.step(1 / 60);
      const living = paintCompanionParticles(null, particles, 1000 / 60);
      expect(living).toBe(particles);
      const ribbons = particles.filter((p) => p.cometTrail);
      expect(ribbons.length).toBeLessThanOrEqual(1);
      if (ribbons.length) {
        if (ribbons[0]!.cometPath === history) reusedFrames++;
        history = ribbons[0]!.cometPath;
        longestPath = Math.max(longestPath, ribbons[0]!.cometPath!.length);
      }
    }
    expect(rain.particles).toBe(particles);
    expect(reusedFrames).toBeGreaterThan(100);
    expect(longestPath).toBeGreaterThan(20);
    expect(particles.filter((p) => p.portal)).toHaveLength(0);
  });
  function create() {
    const rain = new CompanionRain(() => 0.5);
    rain.resize(1200, 800, { x: 280, y: 240, width: 640, height: 400 });
    return rain;
  }
  it('uses the same one-way card roof and flyer exemption in statement dialogs', () => {
    for (const kind of ['moss', 'sprout'] as const) {
      const rain = create(),
        actor = rain.actors.find((a) => a.kind === kind)!;
      actor.spawned = true;
      const b = actor.body;
      rain.world.add(b);
      b.x = 500;
      b.y = 240 - b.circle - 2;
      b.vy = 400;
      b.sync();
      rain.step(0.016);
      if (kind === 'moss') expect(b.y + b.circle).toBeLessThanOrEqual(240);
      else expect(b.y + b.circle).toBeGreaterThan(240);
      b.x = 280 - b.circle - 1;
      b.y = 400;
      b.vx = 500;
      b.vy = 0;
      b.sync();
      rain.step(0.016);
      expect(b.x + b.circle).toBeGreaterThan(280);
    }
  });
  it('introduces all ten progressively and collides with the frame roof', () => {
    const rain = create();
    for (let i = 0; i < 30; i++) rain.step(1 / 60);
    expect(rain.actors.filter((a) => a.spawned).length).toBeLessThan(10);
    for (let i = 0; i < 240; i++) rain.step(1 / 60);
    expect(rain.actors.every((a) => a.spawned)).toBe(true);
    expect(rain.world.bodies).toHaveLength(11);
    expect(rain.actors.some((a) => a.body.y > 120 && a.body.y < 240)).toBe(
      true,
    );
    for (const a of rain.actors)
      expect(Number.isFinite(a.body.x + a.body.y + a.body.vx + a.body.vy)).toBe(
        true,
      );
  });
  it('respawns a fallen companion directly above its falling position without adding bodies', () => {
    const rain = create();
    for (let i = 0; i < 240; i++) rain.step(1 / 60);
    while (rain.activities.locked) rain.step(1 / 60);
    const actor = rain.actors[0]!;
    actor.body.x = 95;
    actor.body.y = 950;
    actor.body.vx = 0;
    actor.body.sync();
    rain.step(1 / 60);
    expect(actor.body.x).toBeCloseTo(95);
    expect(actor.body.y).toBeLessThan(0);
    expect(rain.world.bodies).toHaveLength(11);
  });
  it('keeps staggered entrances on schedule at a low frame rate', () => {
    const rain = create();
    for (let i = 0; i < 15; i++) rain.step(0.2);
    expect(rain.actors.every((actor) => actor.spawned)).toBe(true);
    expect(rain.time).toBe(3000);
  });
  it('gathers all ten on one beat, alternates jumping and accents, and preserves a held grip', () => {
    const rain = new CompanionRain(() => 0.5);
    rain.resize(1200, 800, { x: 280, y: 240, width: 640, height: 400 });
    for (let i = 0; i < 330; i++) rain.step(1 / 60);
    while (rain.activities.locked) rain.step(1 / 60);
    const held = rain.actors[0]!;
    rain.grab(7, held.kind, { x: held.body.x, y: held.body.y });
    rain.move(7, { x: 100, y: 130 }, 16);
    while (!rain.gathering) rain.step(1 / 60);
    expect(rain.gatheringAction).toBe('jump');
    expect(
      rain.actors
        .filter((a) => a.kind !== 'calculator')
        .every((actor) => actor.reactionUntil > rain.time),
    ).toBe(true);
    expect(
      new Set(rain.actors.map((actor) => actor.expression)).size,
    ).toBeGreaterThan(1);
    expect(held.body.x).toBe(100);
    expect(held.body.y).toBe(130);
    expect(
      rain.actors.filter((actor) => actor.body.vy < -150).length,
    ).toBeGreaterThan(5);
    rain.release(7, true);
    while (rain.gathering < 2) rain.step(1 / 60);
    expect(rain.gatheringAction).toBe('accent');
    expect(
      rain.actors
        .filter((a) => a.kind !== 'calculator')
        .every((actor) => actor.reactionUntil > rain.time),
    ).toBe(true);
    expect(rain.world.bodies).toHaveLength(11);
  });
  it('pins the grabbed point immediately and preserves it during a physics step', () => {
    const rain = create();
    for (let i = 0; i < 60; i++) rain.step(1 / 60);
    const actor = rain.actors[0]!,
      b = actor.body;
    rain.grab(7, actor.kind, { x: b.x, y: b.y });
    rain.move(7, { x: 120, y: 130 }, 16);
    expect(b.x).toBe(120);
    expect(b.y).toBe(130);
    rain.step(1 / 60);
    expect(b.x).toBe(120);
    expect(b.y).toBe(130);
    rain.release(7, true);
    expect(rain.grips.size).toBe(0);
    expect(b.vx).toBe(0);
    expect(b.vy).toBe(0);
  });
});
describe('small game debris', () => {
  it('hides cracks on small fragments regardless of pixel density, retaining larger and unbroken objects', () => {
    const context = (scale: number) => ({
      getTransform: () => ({ a: scale, b: 0 }),
    });
    expect(fragmentHidesCracks({ gen: 1 }, 14, 20, context(1), 1)).toBe(true);
    expect(fragmentHidesCracks({ gen: 1 }, 14, 20, context(3), 3)).toBe(true);
    expect(fragmentHidesCracks({ gen: 1 }, 46, 50, context(2), 2)).toBe(false);
    expect(fragmentHidesCracks({ gen: 0 }, 14, 20, context(1), 1)).toBe(false);
  });
});
