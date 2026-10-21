import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';

for (const width of [1440, 390]) {
  test(`sky introduction pauses while sprout is held and resumes at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await seedCoreScene(page, 'sky');
    await page.clock.install();
    await page.goto('/?place=plaza');
    const core = page.locator('.core-world');
    const leaf = core.locator('[data-core-id="actor-sprout"]');
    await expect(core).toHaveAttribute('data-scene', 'sky');
    await expect(leaf).toBeVisible();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await page.clock.runFor(5000);
    await leaf.scrollIntoViewIfNeeded();
    const box = (await leaf.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(10000);
    await expect(core.locator('[data-core-id="actor-comet"]')).toHaveCount(0);
    await expect(core.locator('[data-core-id="sky-screen"]')).toHaveCount(1);
    // A paused introduction should not continue highlighting later cards behind the held actor.
    await expect(page.locator('[data-tour-lit="true"]')).toHaveCount(0);
    await page.mouse.up();
    await page.clock.runFor(3000);
    await expect(page.locator('[data-tour-lit="true"]').first()).toBeVisible();
    await expect(leaf).toBeVisible();
    await page.screenshot({ path: `.cache/previews/sky-resumed-${width}.png` });
  });
}
