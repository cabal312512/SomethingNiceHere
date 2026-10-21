import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { summonCalculator } from './page-world';

for (const width of [1440, 390]) {
  for (const event of ['endless-chase', 'brothers-tug'] as const) {
    test(`${event} plays smoothly across the real page at ${width}`, async ({
      page,
    }) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize({
        width,
        height: width === 1440 ? 1000 : 844,
      });
      await seedPageEvent(page, event);
      const clockStart = new Date('2026-10-18T00:00:00Z');
      await page.clock.install({ time: clockStart });
      await page.goto('/?place=canvas');
      const cast = page.locator('.page-companions');
      await expect(cast).toHaveAttribute('data-event', event);
      await expect(cast).toHaveAttribute('data-phase', 'intro');
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      if (event === 'endless-chase') {
        await page.clock.runFor(9000);
        await expect(cast).toHaveAttribute('data-event-stage', 'chasing');
        const cloud = cast.locator('.page-companion[data-kind="cloud"]');
        await cloud.evaluate((el) => {
          (el as HTMLElement).style.pointerEvents = 'auto';
        });
        const rect = (await cloud.boundingBox())!;
        await page.mouse.move(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        );
        await page.mouse.down();
        await page.mouse.move(85, 125);
        await page.clock.runFor(1000);
        const held = (await cloud.boundingBox())!;
        expect(Math.abs(held.x + held.width / 2 - 85)).toBeLessThan(6);
        await page.mouse.up();
        await page.clock.runFor(5000);
        expect(await cloud.boundingBox()).not.toEqual(held);
        await expect(cast).toHaveAttribute('data-event-stage', 'released');
        expect(await summonCalculator(page)).toBe(true);
        await page.screenshot({
          path: `.cache/previews/endless-chase-${width}.png`,
        });
      } else {
        await page.clock.runFor(3300);
        await expect(cast).toHaveAttribute('data-event-stage', 'whirling');
        await page.screenshot({
          path: `.cache/previews/brothers-tug-whipping-${width}.png`,
        });
        await page.clock.runFor(1300);
        await expect(cast).toHaveAttribute('data-event-stage', 'whirling');
        for (const kind of ['comet', 'sprout'])
          await expect(
            cast.locator(`.page-companion[data-kind="${kind}"] svg`),
          ).toHaveAttribute('data-expression', 'straining');
        await page.screenshot({
          path: `.cache/previews/brothers-tug-ambush-${width}.png`,
        });
        await page.clock.runFor(3400);
        await expect(cast).toHaveAttribute('data-event-stage', 'pulling');
        await page.screenshot({
          path: `.cache/previews/brothers-tug-early-${width}.png`,
        });
        await page.clock.runFor(2500);
        await expect(cast).toHaveAttribute('data-event-stage', 'pulling');
        await page.screenshot({
          path: `.cache/previews/brothers-tug-stretched-${width}.png`,
        });
        for (
          let step = 0;
          step < 40 &&
          (await cast.getAttribute('data-event-stage')) !== 'snapped';
          step++
        )
          await page.clock.runFor(50);
        await expect(cast).toHaveAttribute('data-event-stage', 'snapped');
        await page.screenshot({
          path: `.cache/previews/brothers-tug-recoil-${width}.png`,
        });
        await page.clock.runFor(3500);
        await expect(cast).toHaveAttribute('data-phase', 'roam');
        await expect(
          cast.locator('.page-companion[data-kind="tide"]'),
        ).toBeVisible();
        for (const kind of ['pebble', 'comet', 'sprout'])
          await expect(
            cast.locator(`.page-companion[data-kind="${kind}"]`),
          ).toBeHidden();
        await page.screenshot({
          path: `.cache/previews/brothers-tug-ended-${width}.png`,
        });
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(errors).toEqual([]);
    });
  }
  test(`page companions enter above the real cards, roam and release input at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.addInitScript(() => {
      Math.random = () => 0.1;
    });
    await page.goto('/?place=plaza');
    await expect(page.locator('.plaza-grid')).toBeVisible();
    await expect(page.locator('.page-companions')).toHaveAttribute(
      'data-page',
      'plaza',
    );
    await expect(page.locator('.page-companions')).not.toHaveAttribute(
      'data-event',
      /.+/,
    );
    await expect(page.locator('.page-companion:visible')).toHaveCount(0);
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toBeVisible();
    await expect(cast).toHaveAttribute('data-page', 'canvas');
    await expect(
      cast.locator('.page-companion:not([data-kind="calculator"])'),
    ).toHaveCount(4);
    await expect(
      cast.locator('.page-companion[data-kind="calculator"]'),
    ).toBeHidden();
    await page.clock.install();
    await page.clock.runFor(3000);
    await page.screenshot({
      path: `.cache/previews/page-companions-${width}.png`,
    });
    expect(
      await cast.evaluate((el) => getComputedStyle(el).pointerEvents),
    ).toBe('none');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.clock.runFor(5400);
    await page.screenshot({
      path: `.cache/previews/page-companions-tether-return-${width}.png`,
    });
    await page.clock.runFor(8400);
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    const leaf = cast.locator('[data-actor="0"]');
    const before = await leaf.getAttribute('style');
    await page.clock.runFor(2600);
    expect(await leaf.getAttribute('style')).not.toBe(before);
    await page.screenshot({
      path: `.cache/previews/page-companions-roam-${width}.png`,
    });
    await page.clock.resume();
    await page.getByRole('button', { name: '返回', exact: true }).click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
    await expect(cast).toHaveAttribute('data-page', 'plaza');
    await expect(cast.locator('.page-companion:visible')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('a quiet event remains present at the end of the full event draw', async ({
  page,
}) => {
  await seedPageEvent(page, 'quiet-pair');
  await page.goto('/?place=canvas');
  await expect(page.locator('.canvas-main-card')).toBeVisible();
  await expect(page.locator('.page-companions')).toHaveAttribute(
    'data-event',
    'quiet-pair',
  );
  await expect(
    page.getByRole('button', { name: '返回', exact: true }),
  ).toBeEnabled();
});

test('the page companion preference persists and full energy radiates outside its shell', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Math.random = () => 0.1;
  });
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  const block = page.getByRole('switch', {
    name: '阻止伙伴进入页面',
    exact: true,
  });
  await expect(block).toHaveAttribute('aria-checked', 'false');
  await block.click();
  await expect(block).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await expect(block).toHaveAttribute('aria-checked', 'true');
  await page.goto('/?place=canvas');
  await expect(page.locator('.canvas-main-card')).toBeVisible();
  await expect(page.locator('.page-companions')).toHaveCount(0);
  // A preference changed in another tab immediately releases the page runtime.
  await page.evaluate(() => {
    const key = 'snh:page-companions:blocked';
    localStorage.setItem(key, 'false');
    dispatchEvent(new StorageEvent('storage', { key, newValue: 'false' }));
  });
  await expect(page.locator('.page-companions')).toBeVisible();
  await page.evaluate(() => {
    const key = 'snh:page-companions:blocked';
    localStorage.setItem(key, 'true');
    dispatchEvent(new StorageEvent('storage', { key, newValue: 'true' }));
  });
  await expect(page.locator('.page-companions')).toHaveCount(0);
  await page.goto('/?place=journal');
  const energy = page.getByRole('slider', { name: '精力', exact: true });
  await energy.focus();
  await page.keyboard.press('End');
  await expect(energy).toHaveAttribute('aria-valuenow', '100');
  const motes = page.locator('.j-charge-radiance > i');
  await expect(motes).toHaveCount(14);
  expect(
    await motes.first().evaluate((el) => ({
      animation: getComputedStyle(el).animationName,
      outsideShell: !el.closest('.j-charge-body'),
    })),
  ).toEqual({ animation: 'j-charge-radiate', outsideShell: true });
  await energy.screenshot({ path: '.cache/previews/energy-full-shell.png' });
  await page
    .locator('.j-feeling')
    .screenshot({ path: '.cache/previews/energy-full-card.png' });
  await page.keyboard.press('ArrowLeft');
  await expect(energy).toHaveAttribute('aria-valuenow', '99');
  await expect(motes).toHaveCount(0);
});
