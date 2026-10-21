import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { summonCalculator } from './page-world';

for (const width of [1440, 390]) {
  test(`painted companions remain grabbable above controls at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'bring-a-friend');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'bring-a-friend');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(3000);
    const leaf = cast.locator('.page-companion[data-kind="sprout"]'),
      box = (await leaf.boundingBox())!,
      center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.evaluate(({ x, y }) => {
      const button = document.createElement('button');
      button.id = 'layout-regression-control';
      button.textContent = 'test control';
      Object.assign(button.style, {
        position: 'fixed',
        left: `${x - 60}px`,
        top: `${y - 40}px`,
        width: '120px',
        height: '80px',
        zIndex: '79',
      });
      button.onclick = () => {
        button.dataset.clicked = 'true';
      };
      document.body.append(button);
    }, center);
    await page.clock.runFor(32);
    const current = (await leaf.boundingBox())!;
    await page.mouse.move(
      current.x + current.width / 2,
      current.y + current.height * 0.6,
    );
    await page.mouse.down();
    const destination = {
      x: Math.min(width - 45, Math.max(45, center.x + 100)),
      y: 390,
    };
    await page.mouse.move(destination.x, destination.y);
    await page.clock.runFor(32);
    const held = (await leaf.boundingBox())!;
    expect(Math.abs(held.x + held.width / 2 - destination.x)).toBeLessThan(8);
    await page.mouse.up();
    await expect(
      page.locator('#layout-regression-control'),
    ).not.toHaveAttribute('data-clicked');
    await page.mouse.click(center.x - 55, center.y - 35);
    await expect(page.locator('#layout-regression-control')).toHaveAttribute(
      'data-clicked',
      'true',
    );
    await page
      .locator('#layout-regression-control')
      .evaluate((el) => el.remove());
    for (const tag of ['input', 'textarea', 'div']) {
      await page.evaluate((tag) => {
        const field = document.createElement(tag);
        field.id = 'companion-focus-check';
        if (tag === 'div') field.contentEditable = 'true';
        document.body.append(field);
        field.focus();
      }, tag);
      await page.clock.runFor(160);
      await expect(cast).toBeVisible();
      await expect(leaf).toBeVisible();
      await page
        .locator('#companion-focus-check')
        .evaluate((el) => el.remove());
    }
  });
}

test('workshop actors can be grabbed over scene controls and stop an encounter', async ({
  page,
}) => {
  await page.goto('/?place=play');
  const layer = page.locator('.page-companions');
  await expect(layer).toHaveAttribute('data-preset', 'welcome');
  await page.getByRole('button', { name: '捏一捏', exact: true }).click();
  await expect(layer).toHaveAttribute('data-preset', 'clay');
  const leaf = layer.locator('.page-companion[data-kind="sprout"]');
  await expect(leaf).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const control = page
      .getByRole('group', { name: '场景', exact: true })
      .getByRole('button', { name: '软糖', exact: true }),
    ui = (await control.boundingBox())!,
    box = (await leaf.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(ui.x + ui.width / 2, ui.y + ui.height / 2);
  await page.clock.runFor(32);
  await page.mouse.up();
  const placed = (await leaf.boundingBox())!;
  await page.mouse.move(
    placed.x + placed.width / 2,
    placed.y + placed.height * 0.6,
  );
  await page.mouse.down();
  // Stay above the independent physics frame; this checks grabbing over UI,
  // not dragging through the scene's intentionally solid boundary.
  await page.mouse.move(1130, 90);
  await page.clock.runFor(32);
  const grabbed = (await leaf.boundingBox())!;
  expect(Math.abs(grabbed.x + grabbed.width / 2 - 1130)).toBeLessThan(10);
  await page.mouse.up();
  await expect(layer).toHaveAttribute('data-preset', 'clay');
  expect(await summonCalculator(page)).toBe(true);
  await page.clock.runFor(1800);
  await expect(layer).toHaveAttribute('data-encounter', 'battling');
  const body = (await leaf.boundingBox())!;
  await page.mouse.click(body.x + body.width / 2, body.y + body.height * 0.6);
  await page.clock.runFor(32);
  await expect(layer).toHaveAttribute('data-encounter', 'idle');
  await page.clock.runFor(4500);
  await expect(layer).toHaveAttribute('data-encounter', 'idle');
});
