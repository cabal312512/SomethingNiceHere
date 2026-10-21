import { describe, expect, it, vi } from 'vitest';
import { PhotoConstellation } from '../../apps/web/src/features/settings/photo-constellation';
import * as paint from '../../apps/web/src/features/companions/companion-combat-paint';

vi.mock(
  '../../apps/web/src/features/companions/companion-combat-paint',
  () => ({
    paintSeekerProjectile: vi.fn(),
    paintSeekerImpact: vi.fn(),
    paintSproutMagicCircle: vi.fn(),
  }),
);

describe('photo constellation lifecycle', () => {
  const context = { save() {}, restore() {} } as CanvasRenderingContext2D;
  const frame = (time: number, width = 1200) => ({
    time,
    dt: 0.016,
    start: 0,
    width,
    height: 800,
    caster: { x: width / 2 - 240, y: 384, size: 68 },
  });
  it('launches progressively, stops the shared circle with the final volley and bounds every trail', () => {
    const constellation = new PhotoConstellation();
    constellation.step(frame(900));
    expect(constellation.stars).toHaveLength(0);
    constellation.step(frame(2200));
    expect(constellation.stars.length).toBeGreaterThan(20);
    expect(constellation.stars.length).toBeLessThan(30);
    constellation.paint(context);
    expect(paint.paintSproutMagicCircle).toHaveBeenLastCalledWith(
      context,
      expect.objectContaining({ x: 360, y: 384, end: 3400 }),
      2200,
    );
    vi.mocked(paint.paintSproutMagicCircle).mockClear();
    for (let t = 2216; t < 12000; t += 16) constellation.step(frame(t));
    constellation.paint(context);
    expect(paint.paintSproutMagicCircle).not.toHaveBeenCalled();
    expect(constellation.stars).toHaveLength(48);
    expect(constellation.stars.every((s) => s.trail.length <= 12)).toBe(true);
    constellation.clear();
    expect(constellation.stars).toHaveLength(0);
    vi.mocked(paint.paintSeekerProjectile).mockClear();
    constellation.paint(context);
    expect(paint.paintSeekerProjectile).not.toHaveBeenCalled();
  });
  it.each([390, 1200])(
    'holds a compact circular wave at width %s and explodes all stars on the same beat',
    (width) => {
      const constellation = new PhotoConstellation();
      for (let t = 0; t <= 10000; t += 16) constellation.step(frame(t, width));
      const stars = constellation.stars;
      const spanX =
        Math.max(...stars.map((s) => s.x)) - Math.min(...stars.map((s) => s.x));
      const spanY =
        Math.max(...stars.map((s) => s.y)) - Math.min(...stars.map((s) => s.y));
      expect(spanX / spanY).toBeGreaterThan(0.8);
      expect(spanX / spanY).toBeLessThan(1.25);
      expect(spanX).toBeLessThan(Math.min(width * 0.85, 800 * 0.85));
      const distances = stars.map((s) =>
        Math.hypot(s.x - width / 2, s.y - 400),
      );
      expect(Math.max(...distances) / Math.min(...distances)).toBeGreaterThan(
        1.1,
      );
      const before = stars.map((s) => [s.x, s.y]);
      constellation.explode(10000);
      constellation.step(frame(10300, width));
      vi.mocked(paint.paintSeekerImpact).mockClear();
      constellation.paint(context);
      expect(stars.map((s) => [s.x, s.y])).toEqual(before);
      expect(paint.paintSeekerImpact).toHaveBeenCalledTimes(stars.length);
      for (const call of vi.mocked(paint.paintSeekerImpact).mock.calls)
        expect(call[2]).toBeCloseTo(300 / 850);
      constellation.step(frame(10900, width));
      vi.mocked(paint.paintSeekerImpact).mockClear();
      constellation.paint(context);
      expect(paint.paintSeekerImpact).not.toHaveBeenCalled();
      constellation.clear();
    },
  );
});
