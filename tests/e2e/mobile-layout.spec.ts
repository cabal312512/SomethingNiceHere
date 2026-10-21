import { test, expect, type Page } from './fixtures';

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('swiping the home scene background scrolls while entities keep their own touch gestures', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem('snh:desktop-notice-dismissed', '1'),
  );
  await page.goto('/?place=plaza');
  await page.locator('.core-world').waitFor();
  const frame = (await page.locator('.plaza-core').boundingBox())!;
  const x = frame.x + frame.width * 0.22,
    y = frame.y + frame.height * 0.5;
  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 0 }],
  });
  for (let step = 1; step <= 12; step++) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - step * 8, id: 0 }],
    });
    await page.waitForTimeout(16);
  }
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect
    .poll(() => page.locator('.plaza-stage').evaluate((el) => el.scrollTop))
    .toBeGreaterThan(50);
  await expect(page.locator('.core-entity').first()).toHaveCSS(
    'touch-action',
    'none',
  );
  await touch.detach();
});

for (const [width, height] of [
  [320, 568],
  [360, 740],
  [390, 844],
  [430, 932],
]) {
  test(`phone cards and controls remain usable at ${width} × ${height}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: width!, height: height! });
    await page.addInitScript(() => {
      localStorage.setItem('snh:desktop-notice-dismissed', '1');
      localStorage.setItem('snh:page-companions:blocked', 'true');
    });

    await page.goto('/?place=plaza');
    expect(
      (await page.locator('.plaza-core').boundingBox())!.height,
    ).toBeGreaterThanOrEqual(218);
    await page.getByRole('button', { name: '设置', exact: true }).click();
    const settings = page.locator('.plaza-preferences');
    await expect
      .poll(() =>
        settings.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 72 && r.bottom <= innerHeight;
        }),
      )
      .toBe(true);
    await expect(page.locator('.canvas-entry')).toBeVisible();
    const settingsBounds = await settings.evaluate((el) => ({
      overflow: el.scrollWidth > el.clientWidth,
      outside: [...el.querySelectorAll('button,a,input')].some((control) => {
        const r = control.getBoundingClientRect(),
          box = el.getBoundingClientRect();
        return (
          r.left < box.left ||
          r.right > box.right ||
          r.top < box.top ||
          r.bottom > box.bottom
        );
      }),
    }));
    expect(settingsBounds).toEqual({ overflow: false, outside: false });
    await noHorizontalOverflow(page);

    await page.locator('.pocket-button').click();
    await page.getByRole('tab', { name: '注册', exact: true }).click();
    const name = page.getByRole('textbox', { name: '用户名', exact: true });
    await name.fill('phone_layout');
    await expect(name).toHaveCSS('font-size', '16px');
    const captcha = page.locator('.captcha-row');
    await captcha.scrollIntoViewIfNeeded();
    expect(
      await captcha.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page
      .getByRole('button', { name: '注册', exact: true })
      .scrollIntoViewIfNeeded();
    await noHorizontalOverflow(page);

    await page.goto('/?place=journal');
    const feeling = (await page.locator('.j-feeling').boundingBox())!,
      moments = (await page.locator('.j-moments').boundingBox())!;
    expect(moments.y).toBeGreaterThan(feeling.y + feeling.height);
    expect(Math.abs(moments.width - feeling.width)).toBeLessThan(1);
    await page.locator('.j-note textarea').fill('手机上也可以慢慢记录。');
    await page.locator('.j-calendar').scrollIntoViewIfNeeded();
    await expect(page.locator('.j-calendar')).toBeInViewport();
    await noHorizontalOverflow(page);

    await page.goto('/?place=play');
    await page.locator('.workshop-panel-tabs').waitFor();
    for (const [index, selector] of [
      '.workshop-scenes',
      '.workshop-tools-card',
      '.workshop-create-card',
    ].entries()) {
      await page.locator('.workshop-panel-tabs button').nth(index).tap();
      await expect(page.locator(selector)).toBeVisible();
      expect(
        await page
          .locator(selector)
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
    await page.locator('.workshop-panel-tabs button').nth(1).tap();
    await page.locator('.workshop-tool-knife').tap();
    await expect(page.locator('.workshop-tool-knife')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: '返回', exact: true }).tap();
    await expect(page.locator('.plaza-core')).toBeVisible();
    await noHorizontalOverflow(page);

    await page.goto('/?place=canvas');
    for (const label of ['基础', '花样', '便签', '摆件']) {
      await page.getByRole('tab', { name: label, exact: true }).tap();
      const overlap = await page.locator('.canvas-toolbox').evaluate((el) => {
        const content = el
            .querySelector('.canvas-tools-content')!
            .getBoundingClientRect(),
          palette = el
            .querySelector('.canvas-palette')!
            .getBoundingClientRect(),
          tools = el
            .querySelector('.canvas-utility-tools')!
            .getBoundingClientRect();
        return {
          contentPalette:
            content.right > palette.left + 1 &&
            content.left < palette.right - 1 &&
            content.bottom > palette.top + 1 &&
            content.top < palette.bottom - 1,
          paletteTools: palette.bottom > tools.top + 1,
        };
      });
      expect(overlap, label).toEqual({
        contentPalette: false,
        paletteTools: false,
      });
      const frame = (await page.locator('.canvas-main-card').boundingBox())!;
      expect(frame.height).toBeGreaterThanOrEqual(159);
      expect(frame.y + frame.height).toBeLessThanOrEqual(height!);
    }
    await noHorizontalOverflow(page);

    // This is a layout fixture, not a second registration/CAPTCHA integration test.
    await page.route('**/api/account/view', async (route) => {
      const response = await route.fetch();
      const value = await response.json();
      value.account = {
        id: '00000000-0000-4000-8000-000000000001',
        username: 'phone_layout',
        email: null,
        emailVerified: false,
        createdAt: Date.now(),
        passwordChangedAt: Date.now(),
        recoveryUpdatedAt: Date.now(),
      };
      await route.fulfill({ response, json: value });
    });
    await page.goto('/?place=relay&mode=new');
    await page.locator('.relay-new').waitFor();
    await page.locator('.relay-title-input').fill('小小的开头');
    await page.locator('.relay-writing-paper').fill('一只云慢慢飘了过来。');
    await expect(page.locator('.relay-writing-paper')).toHaveCSS(
      'font-size',
      '16px',
    );
    await page.locator('.relay-new-toolbar').scrollIntoViewIfNeeded();
    await expect(page.locator('.relay-new-toolbar')).toBeInViewport();
    await noHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}

test('phone card colliders follow the visible scrollport without phantom ledges', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem('snh:desktop-notice-dismissed', '1'),
  );
  await page.goto('/?place=journal');
  await page.locator('.j-memory').waitFor();
  const geometry = await page.evaluate(async () => {
    // Read the same collector as the real overlay, not a second test implementation.
    const path = '/src/features/companions/page-companions/page-surfaces.ts';
    const { collectPageSurfaces } = await import(/* @vite-ignore */ path);
    const scroller = document.querySelector<HTMLElement>('.journal-stage')!;
    const initial = collectPageSurfaces();
    scroller.scrollTop =
      document.querySelector<HTMLElement>('.j-memory')!.offsetTop - 180;
    const after = collectPageSurfaces();
    const memory = after.find((s: { scene?: string }) => s.scene === 'gacha');
    const top = scroller.getBoundingClientRect().top;
    return {
      beforeGacha: initial.some((s: { scene?: string }) => s.scene === 'gacha'),
      afterGacha: !!memory,
      clipped: after.every(
        (s: { y: number; height: number }) =>
          s.y >= top - 1 && s.y + s.height <= innerHeight,
      ),
    };
  });
  expect(geometry).toEqual({
    beforeGacha: false,
    afterGacha: true,
    clipped: true,
  });
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 568, height: 320 },
]) {
  test(`first visit fits the phone notice at ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    for (const place of ['play', 'canvas']) {
      await page.goto(`/?place=${place}`);
      await expect(page.locator('.mobile-desktop-notice')).toBeVisible();
      const panels = page.locator(
        place === 'play'
          ? '.workshop-stage-card,.workshop-sidebar'
          : '.canvas-toolbox,.canvas-main-card',
      );
      await expect(panels).toHaveCount(2);
      await expect
        .poll(() =>
          panels.evaluateAll((nodes) =>
            nodes.every((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.top >= 44 &&
                r.bottom <= innerHeight + 1 &&
                r.left >= 0 &&
                r.right <= innerWidth
              );
            }),
          ),
        )
        .toBe(true);
      await noHorizontalOverflow(page);
    }
    await page.getByRole('button', { name: '关闭提示', exact: true }).tap();
    await page.reload();
    await expect(page.locator('.mobile-desktop-notice')).toHaveCount(0);
  });
}
