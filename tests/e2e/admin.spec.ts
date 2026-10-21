import { test, expect } from './fixtures';
import { captchaAnswer } from './captcha-helper';
test('hidden entry, login, review, controls and logout work together', async ({
  page,
  context,
}) => {
  test.skip(
    !process.env.TEST_ADMIN_USERNAME || !process.env.TEST_ADMIN_PASSWORD,
    'Set dedicated test administrator credentials.',
  );
  const failures: string[] = [];
  context.on('page', (p) =>
    p.on('pageerror', (error) => failures.push(error.message)),
  );
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto('/?place=garden');
  const origin = new URL(page.url()).origin;
  await expect(page.locator('.world')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  const dot = page.getByRole('button', { name: '管理入口', exact: true });
  for (let i = 0; i < 19; i++) await dot.click();
  expect(context.pages()).toHaveLength(1);
  const popupPromise = context.waitForEvent('page');
  await dot.click();
  const admin = await popupPromise;
  admin.on('dialog', (dialog) => void dialog.accept());
  await admin.waitForURL('**/admin/');
  await admin
    .getByLabel('用户名', { exact: true })
    .fill(process.env.TEST_ADMIN_USERNAME!);
  await admin
    .getByLabel('密码', { exact: true })
    .fill(process.env.TEST_ADMIN_PASSWORD!);
  const fresh = admin.waitForResponse((r) =>
    r.url().endsWith('/api/admin/captcha'),
  );
  await admin.getByRole('button', { name: '换一张验证码' }).click();
  const proof = await (await fresh).json();
  await admin
    .getByRole('textbox', { name: '输入图片中的字母和数字' })
    .fill(await captchaAnswer(proof.challenge));
  await admin.getByRole('button', { name: '进入管理台' }).click();
  await expect(
    admin.getByRole('heading', { name: '概览', exact: true }),
  ).toBeVisible();
  const token = await (await context.request.get('/api/session')).json();
  const userHeaders = { Origin: origin, 'X-CSRF-Token': token.csrf };
  const title = `后台浏览器检查 ${Date.now()}`;
  const body = {
    kind: 'found',
    locale: 'zh',
    title,
    body: '窗边的小叶子接住了今天的阳光。',
  };
  const created = await context.request.post('/api/contributions', {
    headers: userHeaders,
    data: body,
  });
  expect(created.status()).toBe(201);
  const id = (await created.json()).id;
  const session = await (
    await context.request.get('/api/admin/session')
  ).json();
  const adminHeaders = { Origin: origin, 'X-CSRF-Token': session.csrf };
  const original = await (
    await context.request.get('/api/admin/controls')
  ).json();
  try {
    await admin
      .getByRole('button', { name: '审核工作台', exact: true })
      .click();
    await admin.getByLabel('搜索关键词或内容 ID').fill(title);
    await admin.getByRole('button', { name: '搜索', exact: true }).click();
    await admin.locator('.record-title').filter({ hasText: title }).click();
    await expect(
      admin.getByRole('complementary', { name: '内容详情' }),
    ).toBeVisible();
    await admin.screenshot({ path: '.cache/previews/admin-review.png' });
    await admin
      .locator('.detail-actions')
      .getByRole('button', { name: '通过', exact: true })
      .click();
    await expect(
      admin.getByRole('status').filter({ hasText: '1 条内容已通过' }),
    ).toBeVisible();
    const mine = await (await context.request.get('/api/mine')).json();
    expect(
      mine.items.find((item: { id: string }) => item.id === id)?.status,
    ).toBe('published');
    await admin.getByRole('button', { name: '运营设置', exact: true }).click();
    await admin.getByRole('switch', { name: '只读模式', exact: true }).click();
    await admin.getByRole('button', { name: '保存设置', exact: true }).click();
    await expect(
      admin.getByRole('status').filter({ hasText: '服务器开关已生效' }),
    ).toBeVisible();
    await admin.getByRole('button', { name: '功能开放', exact: true }).click();
    await admin
      .getByRole('switch', { name: '以后有人会遇见开放', exact: true })
      .click();
    await expect(
      admin.getByRole('switch', { name: '以后有人会遇见开放', exact: true }),
    ).toHaveAttribute('aria-checked', 'false');
    const blocked = await context.request.post('/api/contributions', {
      headers: userHeaders,
      data: body,
    });
    expect(blocked.status()).toBe(403);
    await page.goto('/?place=garden');
    await expect(page.locator('.world')).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('.corner-letter')).toHaveCount(1);
    await admin.getByRole('button', { name: '操作记录', exact: true }).click();
    await admin.getByLabel('搜索操作记录').fill(id);
    await admin.getByRole('button', { name: '搜索', exact: true }).click();
    await expect(
      admin
        .locator('.audit-entry')
        .filter({ hasText: id })
        .filter({ hasText: '通过' }),
    ).toBeVisible();
    await admin.getByRole('button', { name: '概览', exact: true }).click();
    await expect(admin.locator('.metrics')).toBeVisible();
    await admin.setViewportSize({ width: 1366, height: 900 });
    await admin.screenshot({ path: '.cache/previews/admin-overview.png' });
    await admin.setViewportSize({ width: 390, height: 844 });
    expect(
      await admin.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await admin.screenshot({ path: '.cache/previews/admin-mobile.png' });
  } finally {
    const current = await (
      await context.request.get('/api/admin/controls')
    ).json();
    await context.request.put('/api/admin/controls', {
      headers: adminHeaders,
      data: { version: current.version, config: original.config },
    });
    await context.request.delete('/api/me', { headers: userHeaders });
  }
  await admin.getByRole('button', { name: '退出登录', exact: true }).click();
  await expect(
    admin.getByRole('heading', { name: '照看一点好事。' }),
  ).toBeVisible();
  expect((await context.request.get('/api/admin/items')).status()).toBe(403);
  expect(failures).toEqual([]);
});
