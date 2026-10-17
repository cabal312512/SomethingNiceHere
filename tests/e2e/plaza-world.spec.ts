import { test, expect } from './fixtures';
import { mkdir } from 'node:fs/promises';

for (const scene of ['meadow', 'beach'] as const) {
  for (const size of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    test(`interactive ${scene} scene fits ${size.width}x${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.addInitScript(
        (value) => {
          Math.random = () => value;
          localStorage.setItem('snh:plaza-visits:v1', '3');
        },
        scene === 'meadow' ? 0.25 : 0.5,
      );
      await page.goto('/?place=plaza');
      const core = page.locator('.core-world');
      await expect(core).toHaveAttribute('data-scene', scene);
      await expect(core.locator('.core-companion')).toHaveCount(
        scene === 'meadow' ? 4 : 3,
      );
      await expect(
        core.getByRole('button', { name: '随机切换场景' }),
      ).toBeVisible();
      await expect(page.locator('.plaza-exit-seam')).toHaveCount(0);
      const buttonOverSun = await core.evaluate((el) => {
        const button = el
          .querySelector('.core-scene-switch')!
          .getBoundingClientRect();
        const sun = el
          .querySelector('[data-core-id="sun"]')!
          .getBoundingClientRect();
        return (
          button.left < sun.right &&
          button.right > sun.left &&
          button.top < sun.bottom &&
          button.bottom > sun.top
        );
      });
      expect(buttonOverSun).toBe(false);
      await page.waitForTimeout(2300);
      const geometry = await core.evaluate((el) => ({
        width: el.clientWidth,
        height: el.clientHeight,
        scroll:
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight,
        hiddenArt: [...el.querySelectorAll<HTMLElement>('.core-entity')]
          .filter((e) => {
            const a = e.getBoundingClientRect(),
              b = el.getBoundingClientRect();
            return (
              a.bottom < b.top ||
              a.top > b.bottom ||
              a.right < b.left ||
              a.left > b.right
            );
          })
          .map((e) => e.dataset.coreId),
      }));
      expect(geometry.scroll).toBe(false);
      expect(geometry.hiddenArt).toEqual([]);
      expect(geometry.height).toBeGreaterThan(100);
      await mkdir('.cache/previews', { recursive: true });
      await page.screenshot({
        path: `.cache/previews/world-${scene}-${size.width}.png`,
      });
      if (size.width > 900) {
        const id = scene === 'meadow' ? 'house' : 'boat';
        const prop = core.locator(`[data-core-id="${id}"]`),
          before = await prop.boundingBox();
        await page.mouse.move(
          before!.x + before!.width / 2,
          before!.y + before!.height / 2,
        );
        await page.mouse.down();
        await page.mouse.move(
          before!.x + before!.width / 2 + 45,
          before!.y + before!.height / 2 - 45,
          { steps: 10 },
        );
        const moved = await prop.boundingBox();
        expect(moved!.y).toBeLessThan(before!.y - 30);
        await page.mouse.up();
        const actor = core.locator('[data-core-id="actor-sprout"]');
        await expect(actor).toHaveAttribute('data-arrival', 'present');
        await actor.focus();
        await page.keyboard.press('Enter');
        await expect(actor.locator('.companion-art')).toHaveAttribute(
          'data-expression',
          'happy',
        );
        await page.screenshot({
          path: `.cache/previews/world-${scene}-drag.png`,
        });
      }
    });
  }
}

test('a temporary account visit preserves the selected scene and disturbed props', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(() => {
    Math.random = () => 0.25;
  });
  await page.goto('/?place=plaza');
  const house = page.locator('[data-core-id="house"]');
  await expect(house).toBeVisible();
  const a = await house.boundingBox();
  await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
  await page.mouse.down();
  await page.mouse.move(a!.x + a!.width / 2 + 70, a!.y + a!.height / 2 - 80, {
    steps: 12,
  });
  // Holding still releases without throwing, so the prop settles in its new spot.
  await page.waitForTimeout(180);
  await page.mouse.up();
  await page.waitForTimeout(700);
  const shifted = await house.boundingBox();
  await page.locator('.pocket-button').click();
  await expect(page.locator('.pocket-stage')).toBeVisible();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(house).toBeVisible();
  const restored = await house.boundingBox();
  expect(Math.abs(restored!.x - shifted!.x)).toBeLessThan(16);
  expect(restored!.x).toBeGreaterThan(a!.x + 12);
  await expect(page.locator('.core-world')).toHaveAttribute(
    'data-scene',
    'meadow',
  );
});
