import { test, expect } from './fixtures';
import {
  emptyHabitat,
  companionCatalog,
} from '../../packages/contracts/src/companions';

test('a collected calculator hovers quietly and has a single-sentence introduction', async ({
  page,
}) => {
  const state = emptyHabitat();
  state.draws = 1;
  state.members = [
    {
      id: crypto.randomUUID(),
      kind: 'calculator',
      hp: companionCatalog.calculator.hp,
      x: 750,
      y: 280,
      angle: 0,
    },
  ];
  await page.addInitScript((state) => {
    const d = new Date(),
      day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    sessionStorage.setItem(
      `snh-habitat-preview:${day}`,
      JSON.stringify({
        id: crypto.randomUUID(),
        accountId: crypto.randomUUID(),
        day,
        state,
        version: 0,
        updatedAt: Date.now(),
      }),
    );
    localStorage.setItem('snh:page-companions:blocked', 'true');
  }, state);
  await page.goto('/?place=journal');
  const calculator = page.locator('.habitat-entity[data-kind="calculator"]');
  await expect(calculator).toBeVisible();
  await expect(page.locator('.habitat-profile p')).toHaveText(
    '这是一个计算器。',
  );
  await expect(page.locator('.habitat-personality')).toHaveCount(0);
  const before = (await calculator.boundingBox())!;
  await page.waitForTimeout(2500);
  const after = (await calculator.boundingBox())!;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2);
  await calculator.scrollIntoViewIfNeeded();
  await page
    .locator('.j-habitat')
    .screenshot({ path: '.cache/previews/habitat-calculator.png' });
});
