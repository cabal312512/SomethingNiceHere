import { test, expect } from './fixtures';

test('Bug&Patch shortcuts keep four choices after selecting a fixed shortcut', async ({
  page,
}) => {
  await page.goto('/?place=garden&corner=patch');
  const buttons = page.locator('.patch-moods button');
  await expect(buttons).toHaveCount(4);
  await expect(buttons.nth(1)).toBeEnabled();
  await buttons.nth(1).click();
  await expect(buttons).toHaveCount(4);
  await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.active-heading')).toContainText('Bug&Patch');
});

test('custom dates and private delivery work on desktop and phone, including arrival without reload', async ({
  page,
}) => {
  await page.goto('/?place=garden&corner=letter');
  await page.getByRole('button', { name: '写给未来的人', exact: true }).click();
  await page.getByRole('button', { name: '留给自己', exact: true }).click();
  await page.getByRole('button', { name: '自定义时间', exact: true }).click();
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  await page.getByLabel('选择日期和时间', { exact: true }).fill(date);
  // Clicking the selected custom button must not silently erase the schedule.
  await page.getByRole('button', { name: '自定义时间', exact: true }).click();
  await page.locator('.compose-title-entry input').fill('明天留给自己的留言');
  await page
    .locator('.compose-body-entry textarea')
    .fill('看看那件惦记着的事有没有做完。');
  await page.screenshot({ path: '.cache/letter-qa/composer-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '.cache/letter-qa/composer-phone.png' });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const sent = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/contributions') && r.request().method() === 'POST',
  );
  await page.locator('.compose-send').click();
  const submitted = await sent;
  expect(submitted.status()).toBe(201);
  expect(submitted.request().postDataJSON().deliverAt).toBe(
    await page.evaluate((value) => new Date(value).getTime(), date),
  );
  await expect(
    page.getByRole('heading', { name: '已保存给自己的留言' }),
  ).toBeVisible();
  const session = await (await page.request.get('/api/session')).json();
  const response = await page.request.post('/api/contributions', {
    headers: {
      'X-CSRF-Token': session.csrf,
      Origin: new URL(page.url()).origin,
    },
    data: {
      kind: 'letter',
      title: '刚刚到达的留言',
      body: '这是写给自己的一个提醒。',
      letterToSelf: true,
      deliverAt: Date.now() + 5000,
    },
  });
  expect(response.status()).toBe(201);
  await page.goto('/?place=pocket');
  await page
    .locator('.pocket-filter-tabs')
    .getByRole('button', { name: '未来留言', exact: true })
    .click();
  await expect(page.locator('.pocket-post')).toHaveCount(0);
  await expect(
    page.locator('.pocket-post.is-self-letter').first(),
  ).toContainText('刚刚到达的留言');
  await expect(page.locator('.pocket-letter-arrival')).toContainText(
    '给自己的留言已到达',
  );
  await expect(page.locator('.pocket-post')).toHaveCount(1);
  await page.screenshot({ path: '.cache/letter-qa/pocket-phone.png' });
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.screenshot({ path: '.cache/letter-qa/pocket-desktop.png' });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
