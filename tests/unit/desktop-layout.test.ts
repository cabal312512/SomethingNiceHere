import { afterEach, expect, it, vi } from 'vitest';
import { desktopLayout } from '../../apps/web/src/lib/desktop-layout';
import {
  elementPoint,
  elementSize,
} from '../../apps/web/src/lib/element-space';
import { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';
import { CompanionRain } from '../../apps/web/src/features/settings/companion-rain';

afterEach(() => vi.unstubAllGlobals());

it('keeps the existing desktop, phone and tablet presentation at its original size', () => {
  for (const [width, height] of [
    [1536, 760],
    [1536, 864],
    [1600, 900],
    [1366, 768],
    [960, 1440],
    [390, 844],
  ]) {
    expect(desktopLayout(width!, height!)).toMatchObject({
      active: false,
      scale: 1,
    });
  }
});

it('bounds both dimensions on extremely large and extremely tall desktop windows', () => {
  for (const [width, height] of [
    [2560, 1440],
    [3840, 2160],
    [100000, 100000],
    [100000, 2000],
    [1440, 100000],
  ]) {
    const frame = desktopLayout(width!, height!);
    expect(frame.active).toBe(true);
    expect(frame.scale).toBeLessThanOrEqual(1.6);
    expect(frame.frameHeight).toBeLessThanOrEqual(1440);
    expect(frame.frameWidth).toBeLessThanOrEqual(2880);
    expect(frame.frameHeight).toBeLessThanOrEqual(height!);
  }
  expect(desktopLayout(3840, 2160)).toEqual(desktopLayout(2560, 1440));
});

it('maps a scaled canvas point and its fractional layout size into the same space', () => {
  const garden = {};
  vi.stubGlobal('getComputedStyle', () => ({ zoom: '1.6' }));
  const element = {
    closest: () => garden,
    getBoundingClientRect: () => ({
      left: 600,
      top: 400,
      width: 853.6,
      height: 640.8,
    }),
  } as unknown as HTMLElement;
  const size = elementSize(element);
  expect(size.width).toBeCloseTo(533.5);
  expect(size.height).toBeCloseTo(400.5);
  const p = elementPoint(element, { clientX: 600 + 320, clientY: 400 + 160 });
  expect(p).toEqual({ x: 200, y: 100 });
});

it('scales foreground companions and their collision bodies with the bounded desktop layout, without compounding on repeated measurement', () => {
  const world = new PageCompanionWorld(() => 0.55, 'home');
  const cards = [{ x: 300, y: 200, width: 700, height: 400 }];
  world.resize(1600, 900, cards);
  const baseline = world.actors.map((a) => ({
    size: a.size,
    radius: a.body.circle,
  }));
  // Both dimensions reach the same pre-existing body-size cap, then desktop presentation adds 1.6x.
  world.resize(2560, 1440, cards);
  const enlarged = world.actors.map((a) => ({
    size: a.size,
    radius: a.body.circle,
  }));
  world.resize(3840, 2160, cards);
  for (let i = 0; i < world.actors.length; i++) {
    const actor = world.actors[i]!;
    expect(actor.size).toBeCloseTo(enlarged[i]!.size);
    expect(actor.body.circle).toBeCloseTo(enlarged[i]!.radius);
    expect(actor.size).toBeGreaterThan(baseline[i]!.size * 1.5);
    expect(actor.size / baseline[i]!.size).toBeCloseTo(
      actor.body.circle / baseline[i]!.radius,
    );
  }
  world.resize(1600, 900, cards);
  for (let i = 0; i < world.actors.length; i++) {
    expect(world.actors[i]!.size).toBeCloseTo(baseline[i]!.size);
    expect(world.actors[i]!.body.circle).toBeCloseTo(baseline[i]!.radius);
  }
  world.dispose();
});

it('also bounds the ten-companion scene when desktop presentation grows', () => {
  const world = new CompanionRain(() => 0.55);
  const frame = { x: 300, y: 200, width: 800, height: 500 };
  world.resize(1600, 900, frame);
  const sizes = world.actors.map((a) => a.size);
  world.resize(3840, 2160, frame);
  world.actors.forEach((a, i) => expect(a.size / sizes[i]!).toBeCloseTo(1.6));
  world.resize(7680, 4320, frame);
  world.actors.forEach((a, i) => expect(a.size / sizes[i]!).toBeCloseTo(1.6));
});
