import { test, expect } from './fixtures';

for (const width of [1440, 390]) {
  test(`the star nova rotates, accelerates, releases a screen wave and finishes at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.addInitScript(() => {
      Math.random = () => 0.7;
    });
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'companion-battle');
    await expect(cast).toHaveAttribute('data-phase', 'intro');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(19000);
    await expect(cast).toHaveAttribute('data-event-stage', 'nova');
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-ring-${width}.png`,
    });
    await page.clock.runFor(1700);
    await expect(cast).toHaveAttribute('data-event-stage', 'nova');
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-fast-${width}.png`,
    });
    await page.clock.runFor(950);
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-wave-${width}.png`,
    });
    await page.clock.runFor(1900);
    await expect(cast).toHaveAttribute('data-event-stage', 'battling');
    expect(errors).toEqual([]);
  });
  test(`battle attacks, feedback and interaction ceasefire work at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.addInitScript(() => {
      Math.random = () => 0.7;
    });
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'companion-battle');
    await expect(cast).toHaveAttribute('data-phase', 'intro');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(2600);
    await expect(cast).toHaveAttribute('data-event-stage', 'battling');
    await expect(cast.locator('.page-companion')).toHaveCount(3);
    await page.screenshot({
      path: `.cache/previews/companion-battle-opening-${width}.png`,
    });
    await page.clock.runFor(3100);
    await page.screenshot({
      path: `.cache/previews/companion-battle-seeker-${width}.png`,
    });
    await page.clock.runFor(1600);
    await page.screenshot({
      path: `.cache/previews/companion-battle-burst-${width}.png`,
    });
    await page.clock.runFor(3000);
    await expect(cast).toHaveAttribute('data-event-stage', 'barrage');
    await page.screenshot({
      path: `.cache/previews/companion-battle-starstorm-${width}.png`,
    });
    const fire = cast.locator('[data-kind="ember"]');
    await fire.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const rect = (await fire.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
    for (const kind of ['sprout', 'ember', 'comet'])
      await expect(cast.locator(`[data-kind="${kind}"] svg`)).toHaveAttribute(
        'data-expression',
        'surprised',
      );
    await page.screenshot({
      path: `.cache/previews/companion-battle-peace-${width}.png`,
    });
    await page.mouse.up();
    await page.clock.runFor(1300);
    await expect(cast).toHaveAttribute('data-event-stage', 'peaceful');
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await page.clock.runFor(10000);
    await expect(cast).toHaveAttribute('data-event-stage', 'peaceful');
    expect(errors).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test('the star can cross the gacha card during the tug without being projected to its edge', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await page.clock.install();
  await page.goto('/?place=journal');
  const cast = page.locator('.page-companions');
  await expect(cast).toHaveAttribute('data-event', 'brothers-tug');
  await expect(cast).toHaveAttribute('data-phase', 'intro');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.clock.runFor(5000);
  const gacha = (await page.locator('.j-memory').boundingBox())!;
  const star = cast.locator('[data-kind="comet"]');
  await star.evaluate((el) => {
    (el as HTMLElement).style.pointerEvents = 'auto';
  });
  const rect = (await star.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  const target = {
    x: gacha.x + gacha.width / 2,
    y: gacha.y + gacha.height / 2,
  };
  await page.mouse.move(target.x, target.y);
  await page.clock.runFor(64);
  const dragged = (await star.boundingBox())!;
  expect(Math.abs(dragged.x + dragged.width / 2 - target.x)).toBeLessThan(4);
  expect(Math.abs(dragged.y + dragged.height / 2 - target.y)).toBeLessThan(4);
  await page.screenshot({ path: '.cache/previews/tug-over-gacha.png' });
  await page.mouse.up();
});
