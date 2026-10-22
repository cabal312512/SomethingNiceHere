import { test, expect } from './fixtures';

test('the first three document visits include reloads, and manual scene switching stays available', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Math.random = () => 0.2;
  });
  await page.goto('/?place=plaza');
  await expect(page).toHaveTitle('Something Nice Here');
  const world = page.locator('.core-world');
  await expect(world).toHaveAttribute('data-scene', 'meadow');
  const change = world.getByRole('button', { name: '随机切换场景' });
  expect(await change.innerText()).toBe('');
  await page.evaluate(() => {
    Math.random = () => 0.1;
  });
  await change.click();
  await expect(world).toHaveAttribute('data-scene', 'beach');
  await expect(world.locator('[data-core-id="castle"]')).toBeVisible();
  await page.reload();
  await expect(world).toHaveAttribute('data-scene', 'meadow');
  expect(
    await page.evaluate(() => localStorage.getItem('snh:plaza-visits:v1')),
  ).toBe('2');
  for (let visit = 3; visit <= 4; visit++) {
    await page.goto('/?place=plaza');
    await expect(world).toHaveAttribute(
      'data-scene',
      visit <= 3 ? 'meadow' : 'beach',
    );
    expect(
      await page.evaluate(() => localStorage.getItem('snh:plaza-visits:v1')),
    ).toBe(String(visit));
  }
  await page.evaluate(() => {
    Math.random = () => 0.1;
  });
  await change.click();
  await expect(world).toHaveAttribute('data-scene', 'meadow');
  await expect(world.locator('[data-core-id="mill"]')).toBeVisible();
  await page.locator('.plaza-small .plaza-text-button').click();
  await expect(page.locator('.small-return')).toBeVisible();
  await page.locator('.small-return').click();
  await expect(world).toHaveAttribute('data-scene', 'beach');
  expect(
    await page.evaluate(() => localStorage.getItem('snh:plaza-visits:v1')),
  ).toBe('4');
  await page.screenshot({ path: '.cache/previews/core-scene-switch.png' });
  expect(errors).toEqual([]);
});

test('license reading is UTF-8 and credits the creator’s MIT game', async ({
  page,
}) => {
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '代码与依赖', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toContainText('puchi-workshop · MIT · cabal312512');
  await expect(dialog).not.toContainText('许可信息未');
  const popup = page.waitForEvent('popup');
  await dialog.getByRole('link', { name: '查看完整许可文本' }).click();
  const notices = await popup;
  await expect(notices.locator('pre')).toContainText(
    'Copyright (c) 2026 cabal312512',
  );
  const text = await notices.locator('pre').innerText();
  expect(text).not.toMatch(/鈹|�/);
  expect(await notices.evaluate(() => document.characterSet)).toBe('UTF-8');
  await notices.close();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '版权声明', exact: true }).click();
  await expect(dialog).toContainText('作者使用的头像的相关权利归原权利人所有');
});
