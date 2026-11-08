import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { capturePageWorld } from './page-world';
import type { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';

for (const width of [1440, 390]) {
  test(`sprout follows again after a real drag at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await seedPageEvent(page, 'sprout-follow');
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'sprout-follow');
    await capturePageWorld(page);
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.mouse.move(width * 0.75, 400);
    await page.clock.runFor(5000);
    await expect(layer).toHaveAttribute('data-event-stage', 'following');
    const leaf = layer.locator('[data-kind="sprout"].page-companion');
    const rect = (await leaf.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.mouse.move(100, 650);
    await page.clock.runFor(500);
    const held = await page.evaluate(() => {
      const w = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      return {
        held: w.isHolding,
        x: w.actors[0]!.body.x,
        y: w.actors[0]!.body.y,
      };
    });
    expect(held.held).toBe(true);
    expect(Math.abs(held.x - 100)).toBeLessThan(8);
    expect(Math.abs(held.y - 650)).toBeLessThan(8);
    await page.mouse.up();
    await page.mouse.move(width * 0.75, 300);
    await page.clock.runFor(4000);
    await expect(layer).toHaveAttribute('data-phase', 'intro');
    await expect(layer).toHaveAttribute('data-event-stage', 'following');
    const resumed = await page.evaluate(() => {
      const w = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      return { x: w.actors[0]!.body.x, y: w.actors[0]!.body.y };
    });
    expect(Math.hypot(resumed.x - width * 0.75, resumed.y - 300)).toBeLessThan(
      280,
    );
    await page.screenshot({
      path: `.cache/previews/page-visitors-follow-${width}.png`,
    });
  });

  test(`mushroom waits, watches from the corner and releases on interaction at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await seedPageEvent(page, 'mushroom-watch');
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'mushroom-watch');
    await capturePageWorld(page);
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    const mushroom = layer.locator('[data-kind="moss"].page-companion');
    await expect(mushroom).toBeHidden();
    // Advance the real event's active-time steps without painting three minutes of frames.
    await page.evaluate(() => {
      const w = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      while (w.time < 181000) w.step(0.25);
    });
    await page.mouse.move(width * 0.85, 130);
    await page.clock.runFor(2200);
    await expect(layer).toHaveAttribute('data-event-stage', 'watching');
    await expect(mushroom).toBeVisible();
    await expect(mushroom).toHaveAttribute('data-gaze', 'true');
    const rect = (await mushroom.boundingBox())!;
    expect(rect.x).toBeLessThan(60);
    expect(rect.y).toBeGreaterThan(750);
    const look = await mushroom
      .locator('.companion-eyes')
      .evaluate((el) => getComputedStyle(el).translate);
    expect(look).not.toBe('none');
    expect(parseFloat(look)).toBeGreaterThan(0);
    await page.screenshot({
      path: `.cache/previews/page-visitors-mushroom-${width}.png`,
    });
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.mouse.move(width * 0.5, 180);
    await page.clock.runFor(100);
    await expect(layer).toHaveAttribute('data-phase', 'roam');
    await expect(mushroom).toHaveAttribute('data-gaze', 'false');
    await page.mouse.up();
  });

  test(`physical bumping stops on a real drag at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await seedPageEvent(page, 'playful-bumps');
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'playful-bumps');
    await capturePageWorld(page);
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.evaluate(() => {
      const w = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      const original = w.physics.onImpact;
      Reflect.set(window, 'pageVisitorImpacts', 0);
      w.physics.onImpact = (...args) => {
        Reflect.set(
          window,
          'pageVisitorImpacts',
          Reflect.get(window, 'pageVisitorImpacts') + 1,
        );
        original?.(...args);
      };
    });
    await page.clock.runFor(4500);
    await expect(layer).toHaveAttribute('data-event-stage', 'bumping');
    expect(
      await page.evaluate(() => Reflect.get(window, 'pageVisitorImpacts')),
    ).toBeGreaterThanOrEqual(2);
    const fire = layer.locator('[data-kind="ember"].page-companion');
    await expect(fire.locator(':scope > svg')).toHaveAttribute(
      'data-expression',
      /^(happy|excited|wink)$/,
    );
    await page.screenshot({
      path: `.cache/previews/page-visitors-bumps-${width}.png`,
    });
    const rect = (await fire.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.clock.runFor(100);
    await expect(layer).toHaveAttribute('data-phase', 'roam');
    await expect(layer).toHaveAttribute('data-event-stage', 'released');
    await page.mouse.up();
  });
}

test('quiet draw adds no actors and stops its animation loop', async ({
  page,
}) => {
  await seedPageEvent(page, 'none');
  await page.goto('/?place=canvas');
  const layer = page.locator('.page-companions');
  await expect(layer).toHaveAttribute('data-event', 'none');
  await expect(layer).toHaveAttribute('data-phase', 'roam');
  await expect(layer.locator('.page-companion')).toHaveCount(0);
  await capturePageWorld(page);
  const time = await page.evaluate(
    () =>
      (Reflect.get(window, 'pageCompanionTestWorld') as PageCompanionWorld)
        .time,
  );
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.clock.runFor(1000);
  expect(
    await page.evaluate(
      () =>
        (Reflect.get(window, 'pageCompanionTestWorld') as PageCompanionWorld)
          .time,
    ),
  ).toBe(time);
});
