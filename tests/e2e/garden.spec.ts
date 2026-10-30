import { test, expect } from './fixtures';
import { mkdir } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ request }) => {
  await expect
    .poll(async () => (await request.get('/api/health')).status())
    .toBe(200);
});

test('visitor tags are uploaded for manual review and remain unavailable after a reload', async ({
  page,
}) => {
  await page.goto('/?place=garden&corner=borrow');
  await page
    .getByRole('button', { name: '现在的我: 闲着没事', exact: true })
    .click();
  await page
    .getByRole('textbox', { name: '搜索词条', exact: true })
    .fill('电量见底');
  await page.getByRole('button', { name: '添加标签', exact: true }).click();
  await expect(
    page.getByText('新标签会上传供管理员审核，通过后全站共用。', {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: '关联分类: 暂不归类', exact: true })
    .click();
  await page
    .locator('.choice-popover')
    .last()
    .getByRole('option', { name: '有点累', exact: true })
    .click();
  await page.getByRole('button', { name: '提交审核', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    '已提交，审核通过后大家都可以使用。',
  );
  await expect(
    page.getByRole('option', { name: '电量见底', exact: true }),
  ).toHaveCount(0);
  await page.screenshot({ path: '.cache/previews/tag-proposal-desktop.png' });
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: '现在的我: 闲着没事', exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole('button', { name: '现在的我: 闲着没事', exact: true })
    .click();
  await page
    .getByRole('textbox', { name: '搜索词条', exact: true })
    .fill('电量见底');
  await expect(
    page.getByRole('option', { name: '电量见底', exact: true }),
  ).toHaveCount(0);
});

test.afterEach(async ({ page, context }) => {
  if (!(await context.cookies()).some((cookie) => cookie.name === 'snh_dev'))
    return;
  await page.evaluate(async () => {
    const session = await fetch('/api/session');
    if (!session.ok) return;
    const { csrf } = await session.json();
    await fetch('/api/me', {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': csrf },
    });
  });
});

test('entrance, garden focus and receipt work without a login screen', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '有一点好事',
  );
  await mkdir('.cache/previews', { recursive: true });
  await page.screenshot({
    path: '.cache/previews/entrance-desktop.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: '进来坐坐', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('小广场');
  await page.screenshot({
    path: '.cache/previews/garden-desktop.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: '去看看 · 活动推荐' }).click();
  await expect(page.locator('.result-body')).not.toBeEmpty();
  await page.getByRole('button', { name: '我去试试', exact: true }).click();
  await expect(page.locator('.focus-timer')).toBeVisible();
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '继续', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: '我试过了，留张回执', exact: true })
    .click();
  await page
    .getByLabel('几张小回执', { exact: true })
    .fill('给老歌留了五分钟，感觉轻松了一点。');
  await page
    .getByRole('button', { name: '把这一点光还回来', exact: true })
    .click();
  await expect(page.locator('.success-note')).toContainText('谢谢你');
  await page.screenshot({
    path: '.cache/previews/borrow-desktop.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(page.locator('.plaza-grid')).toBeVisible();
  expect(errors).toEqual([]);
});

test('clean contributions publish automatically and can be removed by their owner', async ({
  page,
}) => {
  await page.goto('/?place=garden');
  await page.getByRole('button', { name: '去看看 · 日常分享' }).click();
  await page.getByRole('button', { name: '留下一个', exact: true }).click();
  await page.getByLabel('给它一个小标题').fill('E2E 今天的小发现');
  await page
    .getByLabel('把那一刻写下来')
    .fill('树影刚好落在了杯子上，像一张小小的地图。');
  await page.getByRole('button', { name: '收进小展厅', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '已经放好啦。' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page.reload();
  await page
    .getByRole('button', { name: '我的小口袋', exact: true })
    .first()
    .click();
  await page.locator('.workspace-posts').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('heading', { name: 'E2E 今天的小发现' }),
  ).toBeVisible();
  await expect(page.locator('.pocket-post-status')).toContainText('已通过审核');
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await page.getByRole('button', { name: '确认删除？', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'E2E 今天的小发现' }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('all four corners, locale switching and lazy game work on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?place=garden');
  await page.getByRole('button', { name: '去看看 · 日常分享' }).click();
  await expect(page.locator('.result-body')).not.toBeEmpty();
  await page
    .getByRole('button', { name: '放进哪间展厅: 通勤路上', exact: true })
    .click();
  await page.getByRole('textbox', { name: '搜索词条' }).fill('做饭');
  const findingFood = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/discover' &&
      url.searchParams.get('kind') === 'found' &&
      url.searchParams.get('category') === 'custom:做饭吃喝' &&
      response.ok()
    );
  });
  await page.getByRole('option', { name: '做饭吃喝', exact: true }).click();
  const food = (await (await findingFood).json()).item;
  expect(food.categoryTags ?? [food.category]).toContain('custom:做饭吃喝');
  await expect(page.locator('.result-body')).toHaveText(food.body);
  await page.getByRole('button', { name: '下个展厅', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '家人长辈', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '去看看 · Bug&Patch' }).click();
  await expect(page.locator('.bug-line')).toBeVisible();
  await expect(page.locator('.patch-recipe')).toHaveCount(0);
  await page
    .getByRole('button', { name: '拆开这个补丁', exact: true })
    .first()
    .click();
  await expect(page.locator('.patch-recipe .result-body')).not.toBeEmpty();
  await page.getByRole('button', { name: '去看看 · 未来留言' }).click();
  await expect(page.locator('.letter-sheet')).toHaveCount(0);
  await page
    .getByRole('button', { name: '拆开这封信', exact: true })
    .first()
    .click();
  await expect(page.locator('.letter-salutation')).toBeVisible();
  await page.getByRole('button', { name: '语言', exact: true }).click();
  const findingLetter = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/discover' &&
      url.searchParams.get('kind') === 'letter' &&
      url.searchParams.get('locale') === 'en' &&
      response.ok()
    );
  });
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'English', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.active-heading')).toContainText(
    'Future messages',
  );
  await page
    .getByRole('button', { name: 'Open this letter', exact: true })
    .first()
    .click();
  const letter = (await (await findingLetter).json()).item;
  expect(letter.kind).toBe('letter');
  await expect(page.locator('.result-body')).toHaveText(letter.body);
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: '日本語', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await expect(page.locator('.garden-grid')).not.toHaveClass(/has-focus/);
  await page.evaluate(async () => {
    let previous = '';
    let stable = 0;
    for (let frame = 0; frame < 180 && stable < 8; frame++) {
      await new Promise(requestAnimationFrame);
      const geometry = JSON.stringify(
        Array.from(document.querySelectorAll('.corner')).map((element) => {
          const box = element.getBoundingClientRect();
          return [box.x, box.y, box.width, box.height].map(Math.round);
        }),
      );
      stable = geometry === previous ? stable + 1 : 0;
      previous = geometry;
    }
  });
  await page.screenshot({
    path: '.cache/previews/garden-mobile-ja.png',
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.goto('/ja/?place=plaza');
  await page.locator('.game-entry-arrow').click();
  const playSpace = page.getByRole('application', { name: '自由に遊ぶ' });
  await playSpace.focus();
  await page.keyboard.press('Space');
  await expect(
    page.locator('.workshop-stage-card canvas[role="application"]'),
  ).toBeVisible();
  await expect(page.locator('#main-content')).toHaveAttribute(
    'aria-busy',
    'false',
  );
  await page.keyboard.press('Escape');
  await expect(page.locator('.workshop')).not.toBeVisible();
});

test('keyboard workspace return and 200 percent text remain usable', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await expect(page.locator('.pocket-workspace')).toBeVisible();
  await expect(page.locator('.pocket-button')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: '我的小口袋', exact: true }),
  ).toBeFocused();
  await expect(page.locator('.entrance')).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('glass choices search, page and present compact tag proposals without native menus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?place=garden&corner=borrow');
  await page
    .getByRole('button', { name: '现在的我: 闲着没事', exact: true })
    .click();
  await expect(page.getByRole('option')).toHaveCount(6);
  await page.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(
    page.getByRole('option', { name: '心情不错', exact: true }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: '搜索词条' }).fill('慢慢等风');
  await page.getByRole('button', { name: '添加标签', exact: true }).click();
  const input = page.getByRole('textbox', { name: '标签名称', exact: true });
  await expect(input).toHaveValue('慢慢等风');
  await page.screenshot({ path: '.cache/previews/tag-proposal-mobile.png' });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator('select')).toHaveCount(0);
  await page.getByRole('button', { name: '提交审核', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    '已提交',
  );
});

test('pocket export recovers ownership after cookies are cleared', async ({
  page,
  context,
}) => {
  await page.goto('/?place=garden&corner=found');
  await page.getByRole('button', { name: '留下一个', exact: true }).click();
  await page.getByLabel('给它一个小标题').fill('E2E 可以找回的小口袋');
  await page
    .getByLabel('把那一刻写下来')
    .fill('换一个浏览器以后，这条投稿仍然应该属于原来的小口袋。');
  await page.getByRole('button', { name: '收进小展厅', exact: true }).click();
  await page.getByRole('button', { name: '知道了', exact: true }).click();
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await page.locator('.workspace-profile').scrollIntoViewIfNeeded();
  await page
    .getByRole('button', { name: '我来自: 大致地区', exact: true })
    .click();
  await page.getByRole('option', { name: '自己填写', exact: true }).click();
  await page
    .getByRole('textbox', { name: '自己填写', exact: true })
    .fill('月球背面');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await page.locator('.workspace-data').scrollIntoViewIfNeeded();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出备份', exact: true }).click();
  const download = await downloading;
  await mkdir('.cache/e2e', { recursive: true });
  await download.saveAs('.cache/e2e/pocket-backup.json');
  const data = JSON.parse(
    await readFile('.cache/e2e/pocket-backup.json', 'utf8'),
  );
  expect(data.contributions).toHaveLength(1);
  expect(data.profile.origin.label).toBe('月球背面');
  expect(data.recoveryKey).toMatch(/^[a-f0-9]{64}$/);
  await context.clearCookies();
  await page.reload();
  await expect(page.locator('.pocket-workspace')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'E2E 可以找回的小口袋' }),
  ).toHaveCount(0);
  await page.locator('.workspace-data').scrollIntoViewIfNeeded();
  await page
    .locator('input[type="file"]')
    .setInputFiles('.cache/e2e/pocket-backup.json');
  await page
    .getByRole('button', { name: '找回原来的小口袋', exact: true })
    .click();
  await page.locator('.workspace-posts').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('heading', { name: 'E2E 可以找回的小口袋' }),
  ).toBeVisible();
  await page.locator('.workspace-profile').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('textbox', { name: '自己填写', exact: true }),
  ).toHaveValue('月球背面');
});

test('four languages and constrained viewports keep the outer canvas fixed', async ({
  page,
}) => {
  const discovering = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/discover' &&
      url.searchParams.get('kind') === 'patch' &&
      response.ok()
    );
  });
  await page.goto('/ko/?place=garden&corner=patch');
  const { item } = await (await discovering).json();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  // Interface language stays Korean even when discovery selects another language.
  expect(item.locale).toMatch(/^(zh|en|ja|ko|other)$/);
  await expect(page.locator('.bug-line')).toHaveText(item.bug);
  await page
    .getByRole('button', { name: '패치 열기', exact: true })
    .first()
    .click();
  await page
    .getByRole('button', { name: '이 방법이 도움이 돼요', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: '작은 방법을 담았어요', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.focus-timer')).toHaveCount(0);
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/?place=garden');
    await expect(page.locator('.garden-grid')).toBeVisible();
    for (const name of ['活动推荐', 'Bug&Patch', '日常分享', '未来留言']) {
      if (
        !(await page
          .getByRole('button', { name: `去看看 · ${name}`, exact: true })
          .isVisible())
      ) {
        await page.getByRole('button', { name: '返回', exact: true }).click();
      }
      await page
        .getByRole('button', { name: `去看看 · ${name}`, exact: true })
        .click();
      const fixed = await page.evaluate(async () => {
        for (let i = 0; i < 12; i++) {
          await new Promise(requestAnimationFrame);
          if (
            document.documentElement.scrollHeight > innerHeight ||
            document.documentElement.scrollWidth > innerWidth ||
            scrollY !== 0
          )
            return false;
        }
        return true;
      });
      expect(fixed).toBe(true);
    }
  }
});
