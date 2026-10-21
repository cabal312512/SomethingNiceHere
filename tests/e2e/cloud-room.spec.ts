import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';

for (const width of [1440, 390]) {
  test(`cloud collection room lights up and survives early star interaction at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await seedCoreScene(page, 'cloud-room');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install();
    await page.goto('/?place=plaza');
    const core = page.locator('.core-world');
    await expect(core).toHaveAttribute('data-scene', 'cloud-room');
    const star = core.locator('[data-core-id="actor-comet"]');
    await expect(star).toBeAttached();
    await core.scrollIntoViewIfNeeded();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await page.clock.runFor(3500);
    await expect(core.locator('.core-prop-cloud')).toHaveCount(14);
    await expect(core.locator('[data-constellation]')).toHaveCount(10);
    await core.screenshot({
      path: `.cache/previews/cloud-room-unlit-${width}.png`,
    });
    await star.click({ force: true });
    await page.clock.runFor(16500);
    await expect(core.locator('.dream-elixir')).toHaveAttribute(
      'data-lit',
      'true',
    );
    await expect(core.locator('[data-core-id="dream-empty-hook"]')).toHaveCount(
      0,
    );
    await page.clock.runFor(8500);
    await expect(core.locator('.dream-constellations')).toHaveClass(
      /is-sky-lit/,
    );
    expect(
      await core
        .locator('.dream-constellation-star')
        .evaluateAll((stars) =>
          stars.every((star) => Number(getComputedStyle(star).opacity) > 0.98),
        ),
    ).toBe(true);
    expect(
      await core
        .locator('.dream-star-breathe')
        .evaluateAll(
          (stars) =>
            new Set(
              stars.map((star) => getComputedStyle(star).animationDuration),
            ).size,
        ),
    ).toBeGreaterThan(1);
    await expect(
      core.locator('.core-prop-dream-jar .dream-vessel[data-lit="true"]'),
    ).toHaveCount(13);
    await core.screenshot({
      path: `.cache/previews/cloud-room-lit-${width}.png`,
    });
    expect(errors).toEqual([]);
  });
}

test('cloud room can be relit by dragging the bottle to the surviving hook after interruption', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await seedCoreScene(page, 'cloud-room');
  await page.clock.install();
  await page.goto('/?place=plaza');
  const core = page.locator('.core-world');
  await expect(core).toHaveAttribute('data-scene', 'cloud-room');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.clock.runFor(3500);
  await core.locator('[data-core-id="actor-pudding"]').click({ force: true });
  await page.clock.runFor(32);
  const bottle = core.locator('[data-core-id="dream-elixir"]');
  const box = (await bottle.boundingBox())!,
    hook = (await core
      .locator('[data-core-id="dream-empty-hook"]')
      .boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    target = {
      x: hook.x + hook.width / 2,
      y: hook.y + hook.height / 2 + box.height * 0.43,
    };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Use the clear central lane, avoiding the lower hanging collections.
  for (let n = 1; n <= 10; n++) {
    await page.clock.runFor(130);
    await page.mouse.move(from.x + ((target.x - from.x) * n) / 10, from.y);
  }
  for (let n = 1; n <= 18; n++) {
    await page.clock.runFor(130);
    await page.mouse.move(target.x, from.y + ((target.y - from.y) * n) / 18);
  }
  await page.clock.runFor(32);
  await page.mouse.up();
  await expect(core.locator('.dream-elixir')).toHaveAttribute(
    'data-lit',
    'true',
  );
  await page.clock.runFor(8500);
  await expect(
    core.locator('.core-prop-dream-jar .dream-vessel[data-lit="true"]'),
  ).toHaveCount(13);
});
