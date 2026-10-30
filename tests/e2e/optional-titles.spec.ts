import { test, expect } from './fixtures';

test('untitled content keeps its body and source badge without an empty heading', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/discover?**', async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    if (data.item) {
      data.item.title = '';
      data.item.body = '今天出门忘带伞了，在便利店等了十分钟，雨就停了。';
      data.item.seed = false;
      data.item.userSubmitted = true;
    }
    await route.fulfill({ response, json: data });
  });
  for (const viewport of [
    { width: 1536, height: 864 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    for (const kind of ['borrow', 'patch', 'found', 'letter']) {
      await page.goto(`/?place=garden&corner=${kind}`);
      if (kind === 'patch') await page.locator('.patch-unseal').click();
      if (kind === 'letter') await page.locator('.envelope-seal').click();
      const reading = page
        .locator('.reading-body')
        .filter({ has: page.locator('.result-body') });
      await expect(reading.locator('.result-body')).toHaveText(
        '今天出门忘带伞了，在便利店等了十分钟，雨就停了。',
      );
      await expect(reading.locator('h3')).toHaveCount(0);
      await expect(reading.locator('.user-content-label')).toHaveText(
        '真人投稿',
      );
      await expect(reading).not.toHaveAttribute('aria-label', '');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    }
  }
  expect(errors).toEqual([]);
});

test('a visitor can submit without a title and read it in their pocket', async ({
  page,
  baseURL,
}) => {
  // This test writes and cleans up a disposable visitor on a local test server.
  expect(new URL(baseURL!).hostname).toMatch(/^(127\.0\.0\.1|localhost)$/);
  await page.goto('/?place=garden&corner=found');
  await page.getByRole('button', { name: '留下一个', exact: true }).click();
  const title = page.getByRole('textbox', {
    name: '标题（选填）',
    exact: true,
  });
  await expect(title).toHaveValue('');
  expect(await title.getAttribute('required')).toBeNull();
  const body = `在楼下买早餐，老板多给了一根油条。${Date.now()}`;
  await page.getByLabel('把那一刻写下来').fill(body);
  const sent = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/contributions') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '收进小展厅', exact: true }).click();
  const response = await sent;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON().title).toBe('');
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page
    .getByRole('button', { name: '我的小口袋', exact: true })
    .first()
    .click();
  const post = page.locator('.pocket-post').filter({ hasText: body });
  await expect(post).toBeVisible();
  await expect(post.locator('h4')).toHaveCount(0);
  await page.evaluate(async () => {
    const { csrf } = await (await fetch('/api/session')).json();
    const result = await fetch('/api/me', {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': csrf },
    });
    if (!result.ok) throw new Error('Disposable visitor cleanup failed');
  });
});
