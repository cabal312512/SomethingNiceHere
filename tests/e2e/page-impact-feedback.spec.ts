import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';

for (const width of [1440, 390]) {
  test(`dragging into an edge flashes, paints particles and ends in a visible death burst at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await seedPageEvent(page, 'pudding-hello');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    const pudding = layer.locator('.page-companion[data-kind="pudding"]');
    await expect(layer).toHaveAttribute('data-phase', 'roam');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 600));
    const box = (await pudding.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
    await page.mouse.down();
    await page.mouse.move(150, 250);
    await page.clock.runFor(260);
    const before = Number(await pudding.getAttribute('data-hp'));
    await page.mouse.move(-50, 250);
    await page.clock.runFor(16);
    expect(Number(await pudding.getAttribute('data-hp'))).toBeLessThan(before);
    await expect(pudding).toHaveClass(/is-hit/);
    await expect(pudding.locator('svg.companion-art')).toHaveCSS(
      'animation-name',
      'companion-hit-flash',
    );
    const painted = () =>
      layer
        .locator('canvas')
        .first()
        .evaluate((canvas) => {
          const c = canvas as HTMLCanvasElement;
          const r = c.getBoundingClientRect();
          const scale = c.width / r.width;
          const pixels = c
            .getContext('2d')!
            .getImageData(
              0,
              Math.floor(160 * scale),
              Math.ceil(120 * scale),
              Math.ceil(180 * scale),
            ).data;
          let count = 0;
          for (let i = 3; i < pixels.length; i += 4)
            if (pixels[i]! > 0) count++;
          return count;
        });
    expect(await painted()).toBeGreaterThan(0);
    await page.screenshot({
      path: `.cache/previews/page-edge-hit-${width}.png`,
    });
    for (
      let n = 0;
      n < 35 && Number(await pudding.getAttribute('data-hp')) > 0;
      n++
    ) {
      await page.mouse.move(150, 250);
      await page.clock.runFor(260);
      await page.mouse.move(-50, 250);
      await page.clock.runFor(16);
    }
    await expect(pudding).toHaveAttribute('data-hp', '0');
    await expect(pudding).toBeHidden();
    expect(await painted()).toBeGreaterThan(0);
    await page.screenshot({
      path: `.cache/previews/page-edge-death-${width}.png`,
    });
    await page.mouse.up();
  });
}
