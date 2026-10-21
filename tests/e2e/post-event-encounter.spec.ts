import { companionAttributes } from '../../packages/contracts/src/entity-attributes';
import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { summonCalculator } from './page-world';

for (const width of [1440, 390])
  test(`arrival hands off to a real three-versus-one battle at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'bring-a-friend');
    const clockStart = Date.now();
    await page.clock.install({ time: clockStart });
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'bring-a-friend');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await page.clock.runFor(32);
    await expect(layer).toHaveAttribute('data-phase', 'intro');
    expect(await summonCalculator(page)).toBe(false);
    await page.clock.runFor(17000);
    await expect(layer).toHaveAttribute('data-phase', 'roam');
    const calc = layer.locator('.page-companion[data-kind="calculator"]');
    await expect(calc).toBeHidden();
    expect(await summonCalculator(page)).toBe(true);
    await page.clock.runFor(3500);
    await expect(calc).toBeVisible();
    await expect(layer).toHaveAttribute('data-encounter', 'battling');
    await expect(
      layer.locator('.page-companion[data-kind="sprout"]'),
    ).toHaveAttribute('data-hp', String(companionAttributes.sprout.hp));
    await expect(
      layer.locator('.page-companion[data-kind="plum"]'),
    ).toHaveAttribute('data-hp', /^\d+$/);
    await page.screenshot({
      path: `.cache/previews/post-arrival-battle-${width}.png`,
    });
    const fire = layer.locator('.page-companion[data-kind="ember"]');
    await expect(fire).toBeVisible();
    expect(errors).toEqual([]);
  });
