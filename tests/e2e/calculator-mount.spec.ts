import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';

test('pond calculator uses the shared weapon only while charging and firing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await seedCoreScene(page, 'pond');
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto('/?place=plaza');
  const core = page.locator('.core-world');
  await expect(core).toHaveAttribute('data-scene', 'pond');
  const weapon = core.locator(
    '[data-core-id="actor-calculator"] .calculator-weapon',
  );
  await expect(weapon).toHaveAttribute('data-active', 'false');
  for (
    let n = 0;
    n < 40 && (await weapon.getAttribute('data-active')) !== 'true';
    n++
  )
    await page.clock.runFor(250);
  await expect(weapon).toHaveAttribute('data-active', 'true');
  await expect(weapon).toBeVisible();
  await page.screenshot({ path: '.cache/previews/pond-calculator-weapon.png' });
  await page.clock.runFor(6000);
  await expect(weapon).toHaveAttribute('data-active', 'false');
});
