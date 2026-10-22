import { afterEach, expect, it, vi } from 'vitest';
import { desktopLayout } from '../../apps/web/src/lib/desktop-layout';
import {
  elementPoint,
  elementSize,
} from '../../apps/web/src/lib/element-space';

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
