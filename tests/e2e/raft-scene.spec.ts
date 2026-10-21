import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';

for (const width of [1440, 390]) {
  test(`sea raft completes the squall, shelter and delayed clearing at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await seedCoreScene(page, 'raft');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install();
    await page.goto('/?place=plaza');
    const core = page.locator('.core-world[data-scene="raft"]');
    await expect(core).toBeVisible();
    await core.scrollIntoViewIfNeeded();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000));
    await page.clock.runFor(3500);
    await expect(core.locator('.core-prop-cloud')).toHaveCount(0);
    await expect(core.locator('[data-core-id="sea-raft"]')).toBeVisible();
    await core.screenshot({
      path: `.cache/previews/raft-sailing-${width}.png`,
    });
    await page.clock.runFor(10000);
    await expect(core.locator('[data-core-id="sun"]')).toBeHidden();
    await expect(core).toHaveCSS('--raft-darkness', '1');
    await core.screenshot({ path: `.cache/previews/raft-storm-${width}.png` });
    await page.clock.runFor(18000);
    await expect(core).toHaveAttribute('data-activity', 'done');
    await expect(core.locator('.core-prop-cloud')).toHaveCount(5);
    await expect(core.locator('[data-core-id="sea-sail"]')).toHaveCount(1);
    await expect(core.locator('[data-core-id="sea-sail"]')).toHaveAttribute(
      'data-detached',
      'true',
    );
    await core.screenshot({
      path: `.cache/previews/raft-shelter-${width}.png`,
    });
    await page.clock.runFor(21000);
    await expect(core.locator('[data-core-id="sun"]')).toBeVisible();
    await expect(core).toHaveCSS('--raft-darkness', '0');
    await core.screenshot({ path: `.cache/previews/raft-clear-${width}.png` });
    expect(errors).toEqual([]);
  });
}

test('homepage preview relinquishes its mushroom while the core scene has one, including after resets', async ({
  page,
}) => {
  test.setTimeout(60000);
  await seedCoreScene(page, 'raft');
  await page.goto('/?place=plaza');
  const core = page.locator('.core-world');
  const preview = page.locator('.game-entry-stage');
  await expect(core).toHaveAttribute('data-scene', 'raft');
  await expect(preview.locator('.loading-state')).toHaveCount(0);
  await expect(preview.locator('.workshop-actor')).toHaveCount(0);
  await core.getByRole('button', { name: '随机切换场景' }).click();
  await expect(core).toHaveAttribute('data-scene', 'cloud-room');
  await expect(preview.locator('.workshop-actor')).toHaveCount(1);
  await core.getByRole('button', { name: '随机切换场景' }).click();
  await expect(core).toHaveAttribute('data-scene', 'raft');
  await expect(preview.locator('.workshop-actor')).toHaveCount(0);
  await page.locator('.game-entry-actions button').last().click();
  await expect(preview.locator('.workshop-actor')).toHaveCount(0);
});
