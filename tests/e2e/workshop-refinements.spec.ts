import { test, expect } from './fixtures';
const defaults = {
  积木: '方形',
  玻璃: '六边形',
  弹力球: '圆形',
  木块: '方形',
  软糖: '圆形',
  黏土: '圆形',
  海绵: '方形',
  弹珠: '圆形',
  冰晶: '六边形',
};
test('workshop keeps the page gutter at normal, large and mobile viewport sizes', async ({
  page,
}) => {
  await page.goto('/?place=play');
  await expect(page.locator('.workshop-stage canvas')).toBeVisible();
  for (const [width, height] of [
    [1536, 760],
    [1440, 900],
    [2560, 1440],
    [3840, 2160],
    [390, 844],
    [650, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.locator('.workshop').evaluate((element) => {
          const box = element.getBoundingClientRect();
          return innerHeight - box.bottom;
        }),
      )
      .toBeGreaterThanOrEqual(width > 700 ? 40 : height < 500 ? 7 : 15);
    const bounds = await page.locator('.workshop').boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(8);
    expect(bounds!.y + bounds!.height).toBeLessThan(height);
  }
});
test('desktop maker fits the established viewport and each material resets its default shape', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1536, height: 760 });
  await page.goto('/?place=play');
  const card = page.locator('.workshop-create-card'),
    body = card.locator('.workshop-create-body');
  await expect(
    card.getByRole('button', { name: '冰晶', exact: true }),
  ).toBeVisible();
  const bounds = await body.evaluate((e) => ({
    height: e.clientHeight,
    scroll: e.scrollHeight,
  }));
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.height);
  const actions = (await card
      .locator('.workshop-extra-actions')
      .boundingBox())!,
    materials = (await card.locator('.workshop-material-grid').boundingBox())!;
  expect(actions.y + actions.height).toBeLessThanOrEqual(materials.y);
  for (const [name, shape] of Object.entries(defaults)) {
    await card.getByRole('button', { name: '三角', exact: true }).click();
    await card.getByRole('button', { name, exact: true }).click();
    await expect(
      card.getByRole('button', { name: shape, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  }
  for (const height of [760, 864, 1080]) {
    await page.setViewportSize({ width: 1536, height });
    const layout = await body.evaluate((e) => {
      const form = e.querySelector('form')!;
      return {
        height: e.clientHeight,
        scroll: e.scrollHeight,
        bottomGap:
          e.getBoundingClientRect().bottom -
          form.getBoundingClientRect().bottom,
      };
    });
    expect(layout.scroll).toBeLessThanOrEqual(layout.height);
    expect(layout.bottomGap).toBeLessThanOrEqual(12);
  }
  expect(errors).toEqual([]);
});

test('surprise bloom locks during the show and resets cleanly', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1536, height: 760 });
  await page.goto('/?place=play');
  const card = page.locator('.workshop-create-card');
  await card.getByRole('tab', { name: '小惊喜', exact: true }).click();
  await expect(
    card.getByRole('button', { name: '拼装机器人', exact: true }),
  ).toHaveCount(0);
  await expect(
    card.getByRole('button', { name: '水晶雪球', exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole('button', { name: '水母灯', exact: true }),
  ).toBeVisible();
  const bloom = card.getByRole('button', { name: '绽放', exact: true });
  await bloom.click();
  await expect(bloom).toBeDisabled();
  await expect(bloom).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect(bloom).toBeEnabled();
  await expect(bloom).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});
