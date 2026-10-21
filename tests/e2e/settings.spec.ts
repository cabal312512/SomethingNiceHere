import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

async function settled(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !document.documentElement.matches(
            '.scene-switching,.scene-fallback,.scene-card-switching,.scene-card-fallback',
          ),
      ),
    )
    .toBe(true);
}

for (const width of [1440, 390]) {
  test(`photo keeps canvas coordinates aligned and dims only the clear statement panel at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(45000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await page.addInitScript(() => {
      Math.random = () => 0.15;
    });
    await page.goto('/?place=plaza');
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByRole('button', { name: '版权声明', exact: true }).click();
    const cast = page.locator('.statement-companions');
    await expect(cast).toBeVisible();
    await expect(cast).toHaveAttribute('data-activity', 'photo', {
      timeout: 10000,
    });
    const sizing = await cast.evaluate((el) => {
      const canvas = el.querySelector('canvas')!;
      const r = el.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      return {
        x: Math.abs(canvas.width / dpr - r.width),
        y: Math.abs(canvas.height / dpr - r.height),
      };
    });
    expect(sizing.x).toBeLessThan(1);
    expect(sizing.y).toBeLessThan(1);
    const panel = page.locator('.statement-dialog > .dialog-inner');
    await expect
      .poll(() =>
        panel.evaluate((el) => getComputedStyle(el, '::before').filter),
      )
      .toContain('brightness(0.81)');
    const style = await panel.evaluate((el) => ({
      paper: getComputedStyle(el, '::before').filter,
      opacity: getComputedStyle(el, '::before').opacity,
      text: getComputedStyle(el.querySelector('.dialog-body')!).filter,
    }));
    expect(style.paper).toContain('brightness(0.81)');
    expect(style.paper).not.toContain('blur');
    expect(style.opacity).toBe('1');
    expect(style.text).toBe('none');
    await page.mouse.click(5, 400);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(cast).not.toHaveAttribute('data-activity', 'photo', {
      timeout: 22000,
    });
    await expect
      .poll(() =>
        panel.evaluate((el) => getComputedStyle(el, '::before').filter),
      )
      .toBe('none');
  });
}

test('desktop settings fit their card without scrolling at common window sizes', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await settled(page);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1280, 720],
    [1093, 614],
    [1024, 768],
    [800, 600],
  ]) {
    await page.setViewportSize({ width: width!, height: height! });
    await expect
      .poll(
        () =>
          page.locator('.plaza-preferences').evaluate((panel) => {
            const content = panel.querySelector('.preferences-content')!,
              box = panel.getBoundingClientRect();
            const outside = [
              ...panel.querySelectorAll('button,a,input'),
            ].filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left < box.left ||
                r.right > box.right ||
                r.top < box.top ||
                r.bottom > box.bottom
              );
            });
            return {
              vertical: content.scrollHeight - content.clientHeight,
              horizontal: content.scrollWidth - content.clientWidth,
              outside: outside.length,
            };
          }),
        { message: `Settings must fit at ${width} × ${height}` },
      )
      .toEqual({ vertical: 0, horizontal: 0, outside: 0 });
    if (width === 1280)
      await page
        .locator('.plaza-preferences')
        .screenshot({ path: '.cache/previews/settings-layout-desktop.png' });
  }
});

test('settings merges the two cards, keeps music preferences, and opens the author in place', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?place=plaza');
  const trigger = page.getByRole('button', { name: '设置', exact: true });
  await expect(trigger).toBeVisible();
  expect(await trigger.innerText()).toBe('');
  const settingsBox = (await trigger.boundingBox())!,
    canvasBox = (await page.locator('.canvas-entry').boundingBox())!;
  const unchangedCards = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const observer = new MutationObserver(() => {
          if (
            !document.documentElement.matches(
              '.scene-card-switching,.scene-card-fallback',
            )
          )
            return;
          observer.disconnect();
          resolve(
            [
              '.plaza-core',
              '.plaza-journal',
              '.plaza-game',
              '.plaza-small',
              '.plaza-relay',
            ].map(
              (selector) =>
                getComputedStyle(document.querySelector(selector)!)
                  .viewTransitionName,
            ),
          );
        });
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['class'],
        });
      }),
  );
  await trigger.click();
  expect(await unchangedCards).toEqual([
    'none',
    'none',
    'none',
    'none',
    'none',
  ]);
  const panel = page.locator('.plaza-preferences');
  await expect(panel).toBeVisible();
  await expect(page.locator('.canvas-entry')).toBeHidden();
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeCloseTo(settingsBox.x, 0);
  expect(box.width).toBeCloseTo(
    canvasBox.x + canvasBox.width - settingsBox.x,
    0,
  );
  await expect(panel).not.toContainText('还没有添加音乐');
  await expect(panel.getByRole('switch', { name: '背景音乐' })).toBeChecked();
  await panel.getByRole('switch', { name: '背景音乐' }).click();
  await expect(
    panel.getByRole('switch', { name: '背景音乐' }),
  ).not.toBeChecked();
  await panel.getByRole('switch', { name: '背景音乐' }).click();
  await panel.getByRole('slider', { name: '音乐音量' }).fill('72');
  await expect(panel.getByRole('switch', { name: '背景音乐' })).toBeChecked();
  await panel.getByRole('button', { name: '联系作者', exact: true }).click();
  await expect(panel.locator('img')).toBeVisible();
  await expect(
    panel.getByRole('link', { name: 'X · cabal312512_' }),
  ).toHaveAttribute('href', 'https://x.com/cabal312512_');
  await expect(
    panel.getByRole('link', { name: 'GitHub · cabal312512' }),
  ).toHaveAttribute('href', 'https://github.com/cabal312512');
  await expect(
    panel.getByRole('link', { name: '发送邮件 · user31436@proton.me' }),
  ).toHaveAttribute('href', 'mailto:user31436@proton.me');
  await settled(page);
  await page.screenshot({ path: '.cache/previews/settings-contact.png' });
  await panel.getByRole('button', { name: '返回设置' }).click();
  await expect(panel.getByRole('slider')).toHaveValue('72');
  await page.reload();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await expect(panel.getByRole('slider')).toHaveValue('72');
  await expect(panel.getByRole('switch', { name: '背景音乐' })).toBeChecked();
  await settled(page);
  await page.screenshot({ path: '.cache/previews/settings-expanded.png' });
  await panel.getByRole('button', { name: '收起设置' }).click();
  await expect(page.locator('.canvas-entry')).toBeVisible();
  expect(errors).toEqual([]);
});

test('statement dialogs show ten interactive companions, scroll locally, and restore focus', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '代码与依赖', exact: true }).click();
  const dialog = page.getByRole('dialog'),
    sprites = dialog.locator(
      '.statement-companion:not([data-kind="calculator"])',
    );
  await expect(dialog).toBeVisible();
  await expect(sprites).toHaveCount(10);
  await expect(sprites.last()).toBeVisible();
  await expect(dialog.getByRole('link', { name: /react-dom/ })).toBeVisible();
  const notices = await page.request.get('/licenses/third-party-notices.txt');
  expect(notices.ok()).toBe(true);
  expect(await notices.text()).toContain('Permission is hereby granted');
  // Freeze autonomous flight while acquiring the grip; flyers now pass through
  // the dialog instead of resting on its roof, so a stale box can miss them.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  const sprite = dialog.getByRole('button', { name: '蘑菇', exact: true }),
    rect = (await sprite.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(100, 120, { steps: 4 });
  await page.clock.runFor(32);
  const moved = (await sprite.boundingBox())!;
  expect(Math.abs(moved.x + moved.width / 2 - 100)).toBeLessThan(12);
  await page.mouse.up();
  await page.clock.resume();
  await page.screenshot({ path: '.cache/previews/settings-statement.png' });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '代码与依赖', exact: true }),
  ).toBeFocused();
  await page.getByRole('button', { name: '版权声明', exact: true }).click();
  await expect(dialog).toContainText('All Rights Reserved.');
  await expect(dialog).toContainText('不包含第三方');
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await page.getByRole('button', { name: '音乐署名', exact: true }).click();
  await expect(dialog).not.toContainText('暂未配置');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('settings and the interactive statement fit a phone without page overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  const panel = page.locator('.plaza-preferences');
  await expect(
    panel.getByRole('button', { name: '版权声明', exact: true }),
  ).toBeVisible();
  await settled(page);
  await page.screenshot({ path: '.cache/previews/settings-phone.png' });
  await panel.getByRole('button', { name: '版权声明', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.locator('.statement-companion:not([data-kind="calculator"])').last(),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: '.cache/previews/settings-statement-phone.png',
  });
  await page.keyboard.press('Escape');
  await panel.getByRole('button', { name: '收起设置' }).click();
  await expect(page.locator('.canvas-entry')).toBeVisible();
});
