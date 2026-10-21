import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';

for (const width of [1440, 390]) {
  test(`cloud patrol seats the passenger, moves slowly and releases on interaction at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await seedPageEvent(page, 'cloud-patrol');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'cloud-patrol');
    await expect(cast).toHaveAttribute('data-event-stage', 'patrolling');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const cloud = cast.locator('.page-companion[data-kind="cloud"]'),
      leaf = cast.locator('.page-companion[data-kind="sprout"]');
    const contact = async () => {
      const c = (await cloud.boundingBox())!,
        l = (await leaf.boundingBox())!;
      expect(c.width / l.width).toBeCloseTo(1.4);
      expect(l.x + l.width / 2).toBeCloseTo(c.x + c.width / 2, 1);
      // Actual painted surfaces overlap slightly at the seat, despite SVG box padding.
      const cloudTop = c.y + (c.height * 28) / 110,
        leafBottom = l.y + (l.height * 95) / 110;
      expect(Math.abs(leafBottom - cloudTop)).toBeLessThan(2);
      return c;
    };
    const first = await contact();
    await page.clock.runFor(3500);
    const moved = await contact();
    expect(Math.hypot(moved.x - first.x, moved.y - first.y)).toBeGreaterThan(
      20,
    );
    await page.screenshot({
      path: `.cache/previews/cloud-patrol-${width}.png`,
    });
    await cloud.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const box = (await cloud.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.65);
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await expect(cast).toHaveAttribute('data-event-stage', 'released');
    await page.mouse.move(width * 0.5, 410);
    await page.clock.runFor(64);
    await page.mouse.up();
    await page.clock.runFor(1800);
    await expect(cast).toHaveAttribute('data-event-stage', 'released');
    expect(errors).toEqual([]);
  });
}
