import { test, expect } from './fixtures';

test('glass play space replaces the garden, tools are unlocked and gravity is adjustable', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?place=garden');
  await page.getByRole('button', { name: '让心情浮一会儿' }).click();
  await expect(page.locator('.workshop canvas')).toBeVisible();
  await expect(page.locator('.garden-grid')).toHaveCount(0);
  for (const name of ['光束', '漩涡', '绽放', '旋风', '重敲']) {
    const button = page
      .locator('.workshop-desktop-tools')
      .getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const canvas = page.locator('.workshop canvas');
    await canvas.click({ position: { x: 160, y: 150 } });
  }
  const stick = page.getByRole('slider', { name: '重力', exact: true });
  await stick.focus();
  await page.keyboard.press('Home');
  await expect(stick).toHaveAttribute('aria-valuenow', '0');
  const box = (await stick.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2);
  await page.mouse.up();
  await expect(stick).toHaveAttribute('aria-valuenow', '2');
  await page.getByRole('button', { name: '恢复向下重力' }).click();
  await expect(stick).toHaveAttribute('aria-valuenow', '1');
  await page.getByRole('button', { name: '重力归零', exact: true }).click();
  await expect(stick).toHaveAttribute('aria-valuenow', '0');
  await expect(
    page.getByRole('button', { name: '晃一晃', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: '清空', exact: true }).click();
  const empty = await page
    .locator('canvas')
    .evaluate((el: HTMLCanvasElement) => el.toDataURL().length);
  await page.getByRole('button', { name: '随机加', exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator('canvas')
        .evaluate((el: HTMLCanvasElement) => el.toDataURL().length),
    )
    .not.toBe(empty);
  await page.getByRole('button', { name: '清空', exact: true }).click();
  const auto = page.getByRole('switch', { name: '自动添加', exact: true });
  await auto.click();
  await expect(auto).toBeChecked();
  await expect
    .poll(() =>
      page
        .locator('canvas')
        .evaluate((el: HTMLCanvasElement) => el.toDataURL().length),
    )
    .not.toBe(empty);
  await auto.click();
  await expect(auto).not.toBeChecked();
  await auto.click();
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect(auto).not.toBeChecked();
  await page.getByRole('button', { name: '添一些', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '添一些', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  const populated = await page
    .locator('canvas')
    .evaluate((el: HTMLCanvasElement) => el.toDataURL().length);
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator('canvas')
        .evaluate((el: HTMLCanvasElement) => el.toDataURL().length),
    )
    .not.toBe(populated);
  await page.getByRole('button', { name: '重新摆好', exact: true }).click();
  await page.screenshot({ path: '.cache/previews/game-desktop.png' });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const frame = document
            .querySelector('.workshop-panel')!
            .getBoundingClientRect();
          const canvas = document
            .querySelector('.workshop canvas')!
            .getBoundingClientRect();
          return (
            frame.bottom <= innerHeight &&
            frame.x >= 0 &&
            frame.right <= innerWidth &&
            canvas.height > 110 &&
            document.documentElement.scrollHeight === innerHeight
          );
        }),
      )
      .toBe(true);
    await page.getByRole('button', { name: '工具', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '抓扯', exact: true })
      .click();
    await auto.click();
    await expect(auto).toBeChecked();
    await auto.click();
    await page.getByRole('button', { name: '随机加', exact: true }).click();
    await page.getByRole('button', { name: '重力归零', exact: true }).click();
    await expect(stick).toHaveAttribute('aria-valuenow', '0');
    expect(
      await stick.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const knob = el.querySelector('.gravity-knob')!.getBoundingClientRect();
        return (
          Math.abs(box.x + box.width / 2 - knob.x - knob.width / 2) < 1 &&
          Math.abs(box.y + box.height / 2 - knob.y - knob.height / 2) < 1
        );
      }),
    ).toBe(true);
    expect(
      await page.locator('.workshop-rail').evaluate((el) =>
        [...el.querySelectorAll('button,[role="switch"]')]
          .filter((button) => (button as HTMLElement).offsetWidth > 0)
          .every((button) => {
            const r = button.getBoundingClientRect();
            return (
              r.bottom <= innerHeight &&
              button.contains(
                document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                ),
              )
            );
          }),
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '.cache/previews/game-mobile.png' });
  await page
    .locator('.workshop-bar')
    .getByRole('button', { name: '回到小天地', exact: true })
    .click();
  await expect(page.locator('.garden-grid')).toBeVisible();
  await expect(page.locator('.workshop')).toHaveCount(0);
  await page.getByRole('button', { name: '让心情浮一会儿' }).click();
  await expect(page.locator('.workshop canvas')).toBeVisible();
  await expect(page.locator('#main-content')).toHaveAttribute(
    'aria-busy',
    'false',
  );
  await page.keyboard.press('Escape');
  await expect(page.locator('.garden-grid')).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile tilt permission, sensor input and denied fallback', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'DeviceOrientationEvent', {
      configurable: true,
      value: class {
        static requestPermission() {
          return Promise.resolve('granted');
        }
      },
    });
  });
  await page.goto(
    `${process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4321'}/?place=play`,
  );
  const tilt = page.getByRole('button', { name: '倾斜感应', exact: true });
  await tilt.click();
  await page.evaluate(async () => {
    for (let i = 0; i < 24; i++) {
      const event = new Event('deviceorientation');
      Object.defineProperties(event, {
        beta: { value: 0 },
        gamma: { value: 70 },
      });
      window.dispatchEvent(event);
      await new Promise(requestAnimationFrame);
    }
  });
  await expect(page.locator('.gravity-stick')).toHaveClass(/is-sensing/);
  await expect
    .poll(() => page.getByRole('slider').getAttribute('aria-valuetext'))
    .toMatch(/^\d{2}°/);
  await page.getByRole('button', { name: '重力归零', exact: true }).click();
  await expect(page.locator('.gravity-stick')).not.toHaveClass(/is-sensing/);
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '0');
  await page.evaluate(() => {
    (
      window.DeviceOrientationEvent as unknown as {
        requestPermission: () => Promise<string>;
      }
    ).requestPermission = () => Promise.resolve('denied');
  });
  await tilt.click();
  await expect(page.locator('.workshop-sensor-notice')).toContainText(
    '未开启感应',
  );
  await expect(page.getByRole('slider')).toBeVisible();
  await context.close();
});
