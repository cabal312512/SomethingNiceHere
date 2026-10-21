import { test, expect, type Page } from './fixtures';
import { captchaAnswer } from './captcha-helper';
import type {
  FeatureAvailability,
  ManagedFeature,
} from '../../packages/contracts/src/admin';

async function owner(page: Page) {
  const proof = await (await page.request.get('/api/admin/captcha')).json();
  const response = await page.request.post('/api/admin/login', {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      username: process.env.TEST_ADMIN_USERNAME,
      password: process.env.TEST_ADMIN_PASSWORD,
      challenge: proof.challenge,
      captcha: await captchaAnswer(proof.challenge),
    },
  });
  expect(response.ok()).toBe(true);
  const { csrf } = await response.json();
  return { Origin: new URL(page.url()).origin, 'X-CSRF-Token': csrf };
}
async function availability(page: Page) {
  return (await (
    await page.request.get('/api/admin/features')
  ).json()) as FeatureAvailability;
}
async function setFeature(
  page: Page,
  headers: Record<string, string>,
  id: ManagedFeature,
  enabled: boolean,
) {
  const current = await availability(page);
  if (current[id] === enabled) return;
  const response = await page.request.put(`/api/admin/features/${id}`, {
    headers,
    data: { enabled, previous: current[id] },
  });
  expect(response.ok()).toBe(true);
}
async function restore(
  page: Page,
  headers: Record<string, string>,
  original: FeatureAvailability,
) {
  for (const id of Object.keys(original) as ManagedFeature[])
    await setFeature(page, headers, id, original[id]);
}
async function containedForm(page: Page) {
  expect(
    await page.locator('.account-form[data-mode]').evaluate((form) => {
      const r = form.getBoundingClientRect();
      return [
        ...form.querySelectorAll('input, .account-actions, .captcha-row'),
      ].every((node) => {
        const b = node.getBoundingClientRect();
        return b.left >= r.left - 1 && b.right <= r.right + 1;
      });
    }),
  ).toBe(true);
  const captcha = await page
      .locator('.account-form .captcha-row')
      .boundingBox(),
    actions = await page
      .locator('.account-form .account-actions')
      .boundingBox();
  expect(actions!.y).toBeGreaterThanOrEqual(captcha!.y + captcha!.height);
}

test('grouped administration and native closure cover only the canvas card, with independent small features', async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.goto('/?place=canvas');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const headers = await owner(page),
    original = await availability(page);
  const admin = await context.newPage();
  try {
    await setFeature(page, headers, 'canvas', true);
    await expect(page.locator('.shared-canvas-viewport')).toBeVisible();
    await admin.goto('/admin/');
    await admin.getByRole('button', { name: '功能开放', exact: true }).click();
    await expect(admin.locator('.nav-group-label')).toHaveText([
      '工作概览',
      '内容与审核',
      '功能管理',
      '站点与维护',
    ]);
    await expect(admin.getByRole('switch')).toHaveCount(7);
    await admin
      .getByRole('switch', { name: '一起画开放', exact: true })
      .click();
    const cover = page.locator('.canvas-main-card > .feature-cover');
    await expect(cover).toBeVisible({ timeout: 10000 });
    await expect(
      page.locator('.shared-canvas-stage .feature-cover'),
    ).toHaveCount(1);
    expect(
      await page
        .locator('.canvas-main-card .feature-gate-content')
        .evaluate((el) => (el as HTMLElement).inert),
    ).toBe(true);
    expect(
      await page.locator('.canvas-main-card').evaluate((el) => {
        const card = el.getBoundingClientRect(),
          overlay = el.querySelector('.feature-cover')!.getBoundingClientRect();
        return (
          Math.abs(card.width - overlay.width) <= 2 &&
          Math.abs(card.height - overlay.height) <= 2
        );
      }),
    ).toBe(true);
    await page.screenshot({ path: '.cache/previews/canvas-paused.png' });
    await page.getByRole('button', { name: '返回', exact: true }).click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
    for (const kind of ['borrow', 'found', 'patch', 'letter'] as const) {
      await setFeature(page, headers, kind, false);
      await page.goto(`/?place=garden&corner=${kind}`);
      await expect(
        page.locator(`.corner-${kind} > .feature-cover`),
      ).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.corner')).toHaveCount(4);
      await page.locator('.feature-escape').click();
      await expect(page.locator('.garden-grid:not(.has-focus)')).toBeVisible();
    }
    await admin.getByRole('button', { name: '运营设置', exact: true }).click();
    await expect(admin.getByRole('switch')).toHaveCount(1);
    await expect(
      admin.getByRole('heading', { name: '小功能 · 内容语言分配' }),
    ).toBeVisible();
    await admin.screenshot({
      path: '.cache/previews/admin-settings-grouped.png',
    });
  } finally {
    await restore(page, headers, original);
    await admin.close();
  }
  expect(errors).toEqual([]);
});

test('relay covers the rounded reader and story records; journal leaves its return usable', async ({
  page,
}) => {
  await page.goto('/?place=relay');
  const headers = await owner(page),
    original = await availability(page);
  try {
    await setFeature(page, headers, 'relay', false);
    await expect(page.locator('.relay-main > .feature-cover')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('.relay-library > .feature-cover')).toBeVisible();
    await expect(page.locator('.relay-stage .feature-cover p')).toHaveCount(1);
    expect(
      await page
        .locator('.relay-main > .feature-cover')
        .evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius)),
    ).toBeGreaterThan(15);
    await page.screenshot({ path: '.cache/previews/relay-paused-rounded.png' });
    await page.getByRole('button', { name: '返回', exact: true }).click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
    await setFeature(page, headers, 'journal', false);
    await page.goto('/?place=journal');
    await expect(page.locator('.j-board-card > .feature-cover')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('.j-feeling > .feature-cover')).toBeVisible();
    await expect(page.locator('.j-memory > .feature-cover')).toBeVisible();
    await expect(page.locator('.j-calendar .feature-cover')).toHaveCount(0);
    await page.screenshot({ path: '.cache/previews/journal-paused.png' });
    await page.getByRole('button', { name: '返回', exact: true }).click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
    await setFeature(page, headers, 'journal', true);
    await page.goto('/?place=journal');
    await expect(page.locator('.j-board-card .feature-cover')).toHaveCount(0);
    await expect(page.locator('.j-mood-picker button').first()).toBeEnabled();
  } finally {
    await restore(page, headers, original);
  }
});

test('registration closure preserves login/reset layout and reopening restores registration on desktop and phone', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/?place=pocket');
  const headers = await owner(page),
    original = await availability(page);
  try {
    await setFeature(page, headers, 'registration', true);
    for (const viewport of [
      { width: 1366, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/?place=pocket');
      await page.getByRole('tab', { name: '登录', exact: true }).click();
      await containedForm(page);
      const password = page.getByLabel('密码', { exact: true });
      await password.fill('preserve-login-input');
      const closedState = page.waitForResponse(
        async (r) =>
          r.url().endsWith('/api/site') &&
          (await r.json()).registrationEnabled === false,
      );
      await setFeature(page, headers, 'registration', false);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await closedState;
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await expect(password).toHaveValue('preserve-login-input');
      await setFeature(page, headers, 'registration', true);
      await page.screenshot({
        path: `.cache/previews/account-login-${viewport.width}.png`,
      });
      await page.getByRole('tab', { name: '注册', exact: true }).click();
      await expect(page.locator('.captcha-image img')).toBeVisible();
      await containedForm(page);
      await page.screenshot({
        path: `.cache/previews/account-register-${viewport.width}.png`,
      });
      await setFeature(page, headers, 'registration', false);
      await expect(page.locator('.account-form > .feature-cover')).toBeVisible({
        timeout: 10000,
      });
      await page.getByRole('tab', { name: '登录', exact: true }).click();
      await expect(page.locator('.account-form > .feature-cover')).toHaveCount(
        0,
      );
      await containedForm(page);
      await page
        .getByRole('button', { name: '忘记密码？', exact: true })
        .click();
      await containedForm(page);
      await page
        .getByRole('button', { name: '返回', exact: true })
        .last()
        .click();
      await setFeature(page, headers, 'registration', true);
      await page.getByRole('tab', { name: '注册', exact: true }).click();
      await expect(page.locator('.account-form > .feature-cover')).toHaveCount(
        0,
        { timeout: 10000 },
      );
      await expect(page.locator('.captcha-image img')).toBeVisible();
      await containedForm(page);
    }
  } finally {
    await restore(page, headers, original);
  }
});

test('phone desktop notice stays above the site and dismissal persists through navigation and reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?place=plaza');
  const notice = page.locator('.mobile-desktop-notice');
  await expect(notice).toBeVisible();
  expect(await notice.evaluate((el) => getComputedStyle(el).position)).toBe(
    'fixed',
  );
  const bottom = (await notice.boundingBox())!.height;
  expect(
    (await page.locator('.site-header').boundingBox())!.y,
  ).toBeGreaterThanOrEqual(bottom);
  await page.screenshot({ path: '.cache/previews/mobile-desktop-notice.png' });
  await page.goto('/?place=journal');
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: '关闭提示', exact: true }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.world')).toHaveAttribute('data-ready', 'true');
  await expect(notice).toHaveCount(0);
  await page.goto('/?place=plaza');
  await expect(notice).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 900 });
  expect(
    await page
      .locator('.world')
      .evaluate((el) => getComputedStyle(el).paddingTop),
  ).toBe('0px');
});
