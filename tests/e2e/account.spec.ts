import { test, expect, type Page } from './fixtures';
import { readFile, mkdir } from 'node:fs/promises';
import { createHash, createDecipheriv } from 'node:crypto';
import { resolve } from 'node:path';

test.beforeEach(async ({ request }) => {
  await expect
    .poll(async () => (await request.get('/api/health')).status())
    .toBe(200);
});
// Read the test server's local secret; never add a CAPTCHA bypass to the product.
async function solve(page: Page) {
  const ready = page.waitForResponse((r) =>
    r.url().includes('/api/account/captcha?'),
  );
  await page.getByRole('button', { name: '换一张', exact: true }).click();
  const { challenge } = await (await ready).json();
  const { SESSION_SECRET } = JSON.parse(
    await readFile(
      resolve(process.env.DATA_DIR ?? '.cache/e2e-data', 'secrets.json'),
      'utf8',
    ),
  );
  const key = Buffer.from(
    createHash('sha256')
      .update('captcha-key:' + SESSION_SECRET)
      .digest('hex')
      .slice(0, 32),
  );
  const bytes = Buffer.from(challenge, 'base64url');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(-16));
  const clear = Buffer.concat([
    cipher.update(bytes.subarray(12, -16)),
    cipher.final(),
  ]);
  const { answer } = JSON.parse(clear.toString());
  await page
    .getByRole('textbox', { name: '输入图片中的字母和数字' })
    .fill(answer);
}
async function publish(page: Page, title: string) {
  return page.evaluate(async (title) => {
    const { csrf } = await (await fetch('/api/session')).json();
    const r = await fetch('/api/contributions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify({
        kind: 'found',
        locale: 'zh',
        title,
        body: '阳光从窗边经过，留下了一点好心情。',
      }),
    });
    if (!r.ok) throw Error('Cannot create browser fixture');
    return (await r.json()).id;
  }, title);
}
async function fixed(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight,
    ),
  ).toBe(true);
  expect(
    await page
      .locator('.dialog-pocket')
      .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
  ).toBe(true);
  expect(
    await page
      .locator('.pocket-dashboard')
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  ).toBe(true);
}

test('optional registration upgrades guest posts; login offers merging and email stays contact-only', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?place=garden');
  const first = await publish(page, '账号测试：窗边的阳光');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await page.getByRole('tab', { name: '注册', exact: true }).click();
  const username = 'pocket_' + Date.now().toString(36);
  await page
    .getByRole('textbox', { name: '用户名', exact: true })
    .fill(username);
  await page
    .locator('.account-form input[type=password]')
    .nth(0)
    .fill('browser-test-password-123');
  await page
    .locator('.account-form input[type=password]')
    .nth(1)
    .fill('browser-test-password-123');
  await solve(page);
  await page.getByRole('button', { name: '注册', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: username, exact: true }),
  ).toBeVisible();
  await expect(page.getByText('无法用于验证', { exact: true })).toBeVisible();
  await expect(page.getByText('未验证', { exact: true })).toHaveCount(0);
  await expect(page.locator('.account-recovery-code code')).toContainText(
    /^[a-f0-9]{64}$/,
  );
  await page.getByRole('button', { name: '我已保存', exact: true }).click();
  await fixed(page);
  await mkdir('.cache/previews', { recursive: true });
  await page.screenshot({ path: '.cache/previews/pocket-account-desktop.png' });
  await page.getByRole('button', { name: '我的投稿', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '账号测试：窗边的阳光' }),
  ).toBeVisible();
  const own = await page.evaluate(async () =>
    (await (await fetch('/api/mine')).json()).items.map(
      (i: { id: string }) => i.id,
    ),
  );
  expect(own).toContain(first);
  await page.getByRole('button', { name: '账号', exact: true }).click();
  await page.getByRole('button', { name: '退出登录', exact: true }).click();
  await expect(
    page.getByRole('tab', { name: '登录', exact: true }),
  ).toBeVisible();
  const second = await publish(page, '账号测试：独立的小口袋');
  await page
    .getByRole('textbox', { name: '用户名', exact: true })
    .fill(username);
  await page
    .locator('.account-form input[type=password]')
    .fill('browser-test-password-123');
  await solve(page);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '本设备还有一个匿名小口袋' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: '合并到当前账号', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '本设备还有一个匿名小口袋' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: '我的投稿', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '账号测试：独立的小口袋' }),
  ).toBeVisible();
  const ids = await page.evaluate(async () =>
    (await (await fetch('/api/mine')).json()).items.map(
      (i: { id: string }) => i.id,
    ),
  );
  expect(ids).toEqual(expect.arrayContaining([first, second]));
  await page.getByRole('button', { name: '账号', exact: true }).click();
  await page.getByRole('button', { name: '注销账号', exact: true }).click();
  await page
    .locator('.account-close input[type=password]')
    .fill('browser-test-password-123');
  await page.getByLabel('同时永久删除我的数据', { exact: true }).check();
  await page.getByRole('button', { name: '确认注销', exact: true }).click();
  await expect(
    page.getByRole('tab', { name: '登录', exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile pocket has complete controls and keeps outer layout fixed in four languages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?place=garden');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await expect(
    page.getByRole('textbox', { name: '用户名', exact: true }),
  ).toBeVisible();
  await fixed(page);
  await mkdir('.cache/previews', { recursive: true });
  await page.screenshot({ path: '.cache/previews/pocket-account-mobile.png' });
  await page.getByRole('button', { name: '个人资料', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '我来自: 大致地区' }),
  ).toBeVisible();
  await fixed(page);
  await page.screenshot({ path: '.cache/previews/pocket-profile-mobile.png' });
  for (const [lang, login] of [
    ['en', 'Sign in'],
    ['ja', 'ログイン'],
    ['ko', '로그인'],
  ]) {
    await page.goto('/' + lang + '/?place=garden');
    await page.locator('.pocket-button').click();
    await expect(
      page.getByRole('tab', { name: login!, exact: true }),
    ).toBeVisible();
    await fixed(page);
  }
});
