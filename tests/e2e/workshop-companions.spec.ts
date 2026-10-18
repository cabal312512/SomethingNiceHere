import { test, expect } from './fixtures';

for (const width of [1440, 390])
  test(`workshop companions have one owner and stay outside scene cards at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.goto('/?place=play');
    const foreground = page.locator('.page-companions');
    await expect(foreground).toHaveAttribute('data-mode', 'roam');
    await expect(foreground).toHaveAttribute('data-preset', 'welcome');
    const inside = page.locator('.workshop-actor[data-actor-kind="sprout"]');
    await expect(inside).toBeVisible();
    const identity = await inside.getAttribute('data-companion-id');
    await page.getByRole('button', { name: '漂浮', exact: true }).click();
    await expect(foreground).toHaveAttribute('data-preset', 'space');
    await expect(inside).toHaveCount(0);
    const leaf = foreground.locator(`[data-companion-id="${identity}"]`);
    await expect(leaf).toBeVisible();
    await expect(
      page.locator('.workshop-actor[data-actor-kind="cloud"]'),
    ).toBeVisible();
    await expect(foreground.locator('[aria-label="绵绵"]')).toBeHidden();
    await expect(foreground.locator('[aria-label="星仔"]')).toBeHidden();
    await page.getByRole('button', { name: '玻璃方块', exact: true }).click();
    await expect(foreground.locator('[aria-label="绵绵"]')).toBeVisible();
    await expect(foreground.locator('[aria-label="星仔"]')).toBeHidden();
    await page.getByRole('button', { name: '捏一捏', exact: true }).click();
    await expect(foreground.locator('[aria-label="星仔"]')).toBeVisible();
    await page.waitForTimeout(3600);
    const collisions = await page.evaluate(() => {
      const r = document
        .querySelector('.workshop-stage-card')!
        .getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.page-companion')]
        .filter((el) => getComputedStyle(el).visibility === 'visible')
        .filter((el) => {
          const p = el.getBoundingClientRect();
          return (
            p.right > r.left &&
            p.left < r.right &&
            p.bottom > r.top &&
            p.top < r.bottom
          );
        })
        .map((el) => el.getAttribute('aria-label'));
    });
    expect(collisions).toEqual([]);
    await page.getByRole('button', { name: '小小世界', exact: true }).click();
    await expect(inside).toBeVisible();
    expect(await inside.getAttribute('data-companion-id')).toBe(identity);
    await expect(leaf).toBeHidden();
    const allVisibleIds = await page
      .locator('[data-companion-id]:visible')
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute('data-companion-id')),
      );
    expect(new Set(allVisibleIds).size).toBe(allVisibleIds.length);
    await page.getByRole('button', { name: '玩具游乐园', exact: true }).click();
    await expect(page.locator('.workshop-chat')).toContainText(
      '我们一起坐摩天轮吧',
    );
    await page.screenshot({
      path: `.cache/previews/workshop-companions-${width}.png`,
    });
    const positions = await page
      .locator('.workshop-actor')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().x));
    const stage = await page.locator('.workshop-stage-card').boundingBox();
    expect(positions.every((x) => x < stage!.x + stage!.width * 0.35)).toBe(
      true,
    );
    await expect(page.locator('.workshop-chat')).toContainText('好啊');
    expect(errors).toEqual([]);
  });
