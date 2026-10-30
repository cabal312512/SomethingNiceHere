import { companionAttributes } from '../../packages/contracts/src/entity-attributes';
import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';
import { solidCompanionBounds } from './companion-geometry';
import { summonCalculator } from './page-world';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('snh:page-companions:peaceful', 'false'),
  );
});

for (const width of [1440, 390]) {
  test(`a single test intruder battles only the outside workshop cohort at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    const clockStart = Date.now();
    await page.clock.install({ time: clockStart });
    await page.goto('/?place=play');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-preset', 'welcome');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    expect(await summonCalculator(page)).toBe(true);
    expect(await summonCalculator(page)).toBe(false);
    await page.clock.runFor(900);
    const calc = layer.locator('.page-companion[data-kind="calculator"]');
    await expect(calc).toBeVisible();
    await expect(calc).toHaveCount(1);
    await expect(
      layer.locator('.page-companion[data-kind="sprout"]'),
    ).toBeHidden();
    await expect(
      page.locator('.workshop-actor[data-actor-kind="sprout"]'),
    ).toBeVisible();
    await page
      .getByRole('button', { name: '捏一捏', exact: true })
      .press('Enter');
    await page.clock.runFor(3500);
    await expect(layer).toHaveAttribute('data-encounter', 'battling');
    await expect(
      layer.locator('.page-companion[data-kind="sprout"]'),
    ).toHaveAttribute('data-hp', String(companionAttributes.sprout.hp));
    const positions: { x: number; y: number }[] = [];
    for (let n = 0; n < 8; n++) {
      await page.clock.runFor(320);
      const box = (await calc.boundingBox())!;
      positions.push({ x: box.x, y: box.y });
    }
    expect(
      Math.max(
        ...positions.map((p) =>
          Math.hypot(p.x - positions[0]!.x, p.y - positions[0]!.y),
        ),
      ),
    ).toBeGreaterThan(width < 700 ? 12 : 25);
    const frame = (await page.locator('.workshop-stage-card').boundingBox())!;
    for (const actor of await layer.locator('.page-companion:visible').all()) {
      const p = await actor.evaluate(solidCompanionBounds);
      expect(
        p.right <= frame.x + 3 ||
          p.left >= frame.x + frame.width - 3 ||
          p.bottom <= frame.y + 3 ||
          p.top >= frame.y + frame.height - 3,
      ).toBe(true);
    }
    await page.screenshot({
      path: `.cache/previews/page-encounter-${width}.png`,
    });
    await page
      .getByRole('button', { name: '小小世界', exact: true })
      .press('Enter');
    await page.clock.runFor(800);
    await expect(
      layer.locator('.page-companion[data-kind="sprout"]'),
    ).toBeHidden();
    await expect(
      page.locator('.workshop-actor[data-actor-kind="sprout"]'),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}
test('home intruder waits outside without waking the core actors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await seedCoreScene(page, 'meadow');
  const clockStart = Date.now();
  await page.clock.install({ time: clockStart });
  await page.goto('/?place=plaza');
  await expect(
    page.locator('.page-companions[data-page="plaza"]'),
  ).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  expect(await summonCalculator(page)).toBe(true);
  await page.clock.runFor(1800);
  const home = page.locator('.page-companions[data-page="plaza"]');
  await expect(
    home.locator('.page-companion[data-kind="calculator"]'),
  ).toBeVisible();
  const calc = home.locator('.page-companion[data-kind="calculator"]'),
    before = (await calc.boundingBox())!;
  await page.clock.runFor(6000);
  const after = (await calc.boundingBox())!;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1);
  await expect(home).toHaveAttribute('data-encounter', 'idle');
  await expect(
    home.locator('.page-companion[data-kind="sprout"]'),
  ).toBeHidden();
  expect(errors).toEqual([]);
});
