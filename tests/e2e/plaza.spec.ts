import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, createDecipheriv } from 'node:crypto';

for (const size of [
  { width: 1440, height: 1000 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
]) {
  test(`square uses the whole stage and compact entries fit ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?place=plaza');
    await expect(page.locator('.plaza-card')).toHaveCount(7);
    await expect(page.locator('.plaza-little')).toHaveCount(4);
    const bounds = await page.locator('.plaza-grid').evaluate((el) => {
      const area = el.getBoundingClientRect();
      return {
        overflow:
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight,
        cards: [...el.querySelectorAll('.plaza-card')].map((c) => {
          const r = c.getBoundingClientRect();
          return {
            inside:
              r.top >= area.top - 1 &&
              r.left >= area.left - 1 &&
              r.right <= area.right + 1 &&
              r.bottom <= area.bottom + 1,
            height: r.height,
          };
        }),
        height: area.height,
      };
    });
    expect(bounds.overflow).toBe(false);
    expect(bounds.cards.every((c) => c.inside)).toBe(true);
    const overlap = await page.locator('.plaza-relay').evaluate((el) => {
      const arrow = el
        .querySelector('.plaza-round-arrow')!
        .getBoundingClientRect();
      const plane = el
        .querySelector('.relay-folded-plane')!
        .getBoundingClientRect();
      return (
        plane.left < arrow.right &&
        plane.right > arrow.left &&
        plane.top < arrow.bottom &&
        plane.bottom > arrow.top
      );
    });
    expect(overlap, 'paper plane must leave the arrow a clear area').toBe(
      false,
    );
    if (size.width > 900)
      expect(bounds.cards[3]!.height / bounds.height).toBeLessThan(0.34);
    await mkdir('.cache/previews', { recursive: true });
    await page.screenshot({
      path: `.cache/previews/plaza-${size.width}x${size.height}.png`,
    });
    await page.locator('.plaza-little-found').click();
    await expect(page.locator('.gallery-experience')).toBeVisible();
    await page
      .locator('.active-heading')
      .getByRole('button', { name: '返回', exact: true })
      .click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
    await page.locator('.plaza-relay').click();
    await expect(page.locator('.relay-surface')).toBeVisible();
    await expect(
      page.getByRole('button', { name: '登录后参与', exact: true }).first(),
    ).toBeVisible();
    expect(
      await page
        .locator('.relay-surface')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({
      path: `.cache/previews/relay-empty-${size.width}x${size.height}.png`,
    });
    await page.locator('.relay-return').click();
    await expect(page.locator('.plaza-grid')).toBeVisible();
  });
}

async function register(page: Page, suffix: string) {
  const session = await (await page.request.get('/api/session')).json();
  const challenge = await (
    await page.request.get('/api/account/captcha?purpose=register')
  ).json();
  const secrets = JSON.parse(
    await readFile(
      resolve(process.env.DATA_DIR ?? '.cache/e2e-data', 'secrets.json'),
      'utf8',
    ),
  );
  const key = Buffer.from(
    createHash('sha256')
      .update('captcha-key:' + secrets.SESSION_SECRET)
      .digest('hex')
      .slice(0, 32),
  );
  const bytes = Buffer.from(challenge.challenge, 'base64url');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(-16));
  const { answer } = JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(12, -16)),
      cipher.final(),
    ]).toString(),
  );
  const result = await page.request.post('/api/account/register', {
    headers: {
      Origin: new URL(page.url()).origin,
      'X-CSRF-Token': session.csrf,
    },
    data: {
      username: 'relay_' + suffix + '_' + Date.now().toString(36),
      password: 'relay-test-password-12345',
      merge: true,
      challenge: challenge.challenge,
      captcha: answer,
    },
  });
  expect(result.status()).toBe(201);
  await page.goto('/?place=relay');
}

test('square status distinguishes personal invitations, writing, guests and failures; start opens the editor directly', async ({
  page,
}) => {
  test.setTimeout(60000);
  let mode = 'empty';
  const accountId = '11111111-1111-4111-8111-111111111111';
  const story = {
    id: '22222222-2222-4222-8222-222222222222',
    title: '接力测试',
    locale: 'zh',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    version: 1,
    state: 'waiting',
    maxTurns: 0,
    turnCount: 0,
    turnOffset: 0,
    startedByMe: false,
    joinedByMe: false,
    turns: [],
    participants: 1,
  };
  await page.route('**/api/account/view', (route) =>
    route.fulfill({
      json: { account: mode === 'guest' ? null : { id: accountId } },
    }),
  );
  await page.route('**/api/relay/view', (route) =>
    mode === 'error'
      ? route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE' } } })
      : route.fulfill({
          json: {
            settings: { enabled: mode !== 'paused' },
            serverNow: Date.now(),
            willing: false,
            stories: [story],
            mine: [],
            assignments:
              mode === 'invited' || mode === 'writing'
                ? [
                    {
                      story,
                      lease: {
                        id: '33333333-3333-4333-8333-333333333333',
                        accountId,
                        phase: mode === 'writing' ? 'writing' : 'invited',
                        expiresAt: Date.now() + 120000,
                        extended: false,
                      },
                    },
                  ]
                : [],
          },
        }),
  );
  await page.route(/\/api\/relay\/stories(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: { items: [story], total: 1, page: 1, pages: 1, pageSize: 18 },
    }),
  );
  await page.route(/\/api\/relay\/stories\/[a-f\d-]+(?:\?.*)?$/, (route) =>
    route.fulfill({ json: { story, page: 1, pages: 1, pageSize: 40 } }),
  );
  const appearances = new Set<string>();
  for (const [state, label] of [
    ['empty', '暂未收到'],
    ['invited', '1 棒待接'],
    ['writing', '有待续写'],
    ['guest', '登录查看'],
    ['paused', '接力暂停'],
    ['error', '读取失败'],
  ]) {
    mode = state!;
    await page.goto('/?place=plaza');
    const status = page.locator('.relay-entry-status');
    await expect(status).toHaveClass(new RegExp('is-' + state));
    await expect(status).toContainText(label!);
    // The state label updates before its background-color transition finishes.
    await status.evaluate(async (el) => {
      const transitions = el
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition);
      await Promise.all(
        transitions.map((animation) => animation.finished.catch(() => {})),
      );
    });
    appearances.add(
      await status.evaluate((el) => getComputedStyle(el).background),
    );
  }
  expect(appearances.size).toBe(6);
  mode = 'invited';
  await page.goto('/?place=plaza');
  await expect(page.locator('.relay-entry-status')).toHaveClass(/is-invited/);
  await mkdir('.cache/previews', { recursive: true });
  await page
    .locator('.plaza-relay')
    .screenshot({ path: '.cache/previews/relay-entry-invited.png' });
  await expect(page.locator('.plaza-relay')).not.toContainText(
    '和其他人轮流续写一个故事',
  );
  await expect(page.locator('.plaza-relay button button')).toHaveCount(0);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    const fit = await page.locator('.relay-entry-actions').evaluate((el) => {
      const area = el.getBoundingClientRect();
      return [...el.querySelectorAll('button')].every((button) => {
        const b = button.getBoundingClientRect();
        return (
          b.left >= area.left - 1 &&
          b.right <= area.right + 1 &&
          b.bottom <= area.bottom + 1
        );
      });
    });
    expect(fit).toBe(true);
    await page
      .locator('.plaza-relay')
      .screenshot({ path: `.cache/previews/relay-entry-invited-${width}.png` });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator('.relay-entry-start').click();
  await expect(page).toHaveURL(/place=relay&mode=new/);
  await expect(
    page.getByLabel('给故事起个名字', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.relay-new')).toBeVisible();
  await expect(page.locator('.relay-compose-heading')).toHaveCount(0);
  await expect(page.locator('.relay-quota-badge')).toHaveCount(0);
  await page.getByLabel('给故事起个名字', { exact: true }).fill('楼下的猫');
  await page
    .getByLabel('从这里开始……', { exact: true })
    .fill('门口放着一张纸，压住纸的是一只猫爪。');
  for (const size of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await page.waitForFunction(
      ({ width, height }) => innerWidth === width && innerHeight === height,
      size,
    );
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    const paper = await page.locator('.relay-new').evaluate((el) => {
      const box = el.getBoundingClientRect();
      return {
        writingHeight: el.querySelector('textarea')!.clientHeight,
        pageOverflow:
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight,
        fits:
          box.left >= 0 &&
          box.right <= innerWidth + 1 &&
          box.top >= 0 &&
          box.bottom <= innerHeight + 1 &&
          [
            ...el.querySelectorAll(
              '.relay-compose-sheet,.relay-new-toolbar,.relay-draft-note',
            ),
          ].every((child) => {
            const b = child.getBoundingClientRect();
            return (
              b.left >= box.left &&
              b.right <= box.right + 1 &&
              b.top >= box.top &&
              b.bottom <= box.bottom + 1
            );
          }),
      };
    });
    expect(paper.fits).toBe(true);
    expect(paper.pageOverflow).toBe(false);
    expect(paper.writingHeight).toBeGreaterThan(
      size.width > 700 && size.height > 620 ? 200 : 40,
    );
    await page.screenshot({
      path: `.cache/previews/relay-new-paper-${size.width}x${size.height}.png`,
    });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('.relay-story-heading')).toHaveCount(0);
  await page.locator('.relay-return').click();
  await page.locator('.relay-entry-status').click();
  await expect(page).not.toHaveURL(/mode=new/);
  await expect(page.locator('.relay-turn-heading')).toContainText(
    '有一棒交给你',
  );
});

test('two registered people pass one story through the real UI, including a pocket return', async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?place=relay');
  await register(page, 'first');
  await page.goto('/?place=plaza');
  await page.locator('.relay-entry-start').click();
  await expect(page).toHaveURL(/place=relay&mode=new/);
  await page.getByLabel('给故事起个名字', { exact: true }).fill('猫的纸条');
  await page
    .getByLabel('从这里开始……', { exact: true })
    .fill('楼下的猫今天叼来一张纸，放在了我的门口。');
  await expect(
    page.getByLabel('从这里开始……', { exact: true }),
  ).toHaveAttribute('maxlength', '5000');
  await expect(
    page.getByRole('button', { name: '匿名发表', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '显示昵称', exact: true }).click();
  await page.getByRole('button', { name: '交给下一位', exact: true }).click();
  await expect(page.locator('.relay-story-heading h2')).toHaveText('猫的纸条');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await page
    .locator('.workspace-overview')
    .getByRole('button', { name: '返回', exact: true })
    .click();
  await expect(page.locator('.relay-story-heading h2')).toHaveText('猫的纸条');
  const context = await browser.newContext();
  const second = await context.newPage();
  try {
    await second.goto(new URL('/?place=relay', page.url()).href);
    await register(second, 'second');
    await second
      .getByRole('checkbox', { name: '愿意接一棒', exact: true })
      .check();
    await expect(second.locator('.relay-turn-heading')).toContainText(
      '有一棒交给你',
    );
    await second
      .getByRole('button', { name: '接过这一棒', exact: true })
      .click();
    await second
      .getByLabel('接着写……', { exact: true })
      .fill('翻过来一看，上面是隔壁的字：帮我劝劝它，别再来偷袜子了。');
    await expect(second.locator('.relay-turn-heading time')).toContainText(
      /[23]天/,
    );
    await expect
      .poll(() =>
        second.evaluate(() =>
          Object.entries(localStorage).some(
            ([key, value]) =>
              key.startsWith('snh-relay-draft:v2:') &&
              value.includes('别再来偷袜子'),
          ),
        ),
      )
      .toBe(true);
    await second.reload();
    await expect(second.getByLabel('接着写……', { exact: true })).toHaveValue(
      '翻过来一看，上面是隔壁的字：帮我劝劝它，别再来偷袜子了。',
    );
    await mkdir('.cache/previews', { recursive: true });
    for (const size of [
      { width: 1366, height: 768 },
      { width: 390, height: 844 },
      { width: 320, height: 568 },
      { width: 844, height: 390 },
    ]) {
      await second.setViewportSize(size);
      await second.waitForFunction(
        ({ width, height }) => innerWidth === width && innerHeight === height,
        size,
      );
      const fit = await second.locator('.relay-surface').evaluate((el) => {
        const a = el.getBoundingClientRect();
        const sendText = document.createRange();
        sendText.selectNodeContents(
          el.querySelector('.relay-write-actions .relay-primary')!.firstChild!,
        );
        return {
          sendLines: sendText.getClientRects().length,
          headerWidth: el
            .querySelector('.relay-header')!
            .getBoundingClientRect().width,
          controlsWidth: el
            .querySelector('.relay-side-controls')!
            .getBoundingClientRect().width,
          headerTop: el.querySelector('.relay-header')!.getBoundingClientRect()
            .top,
          readerTop: el
            .querySelector('.relay-reading-card')!
            .getBoundingClientRect().top,
          readingHeight: el.querySelector('.relay-scroll-paper')!.clientHeight,
          overflow:
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight,
          cards: [
            ...el.querySelectorAll(
              '.relay-header,.relay-side-controls,.relay-library,.relay-reading-card,.relay-turn-desk',
            ),
          ].map((card) => {
            const b = card.getBoundingClientRect();
            return (
              b.left >= a.left - 1 &&
              b.right <= a.right + 1 &&
              b.top >= a.top - 1 &&
              b.bottom <= a.bottom + 1
            );
          }),
        };
      });
      expect(fit.overflow).toBe(false);
      expect(fit.sendLines).toBe(1);
      expect(Math.abs(fit.headerWidth - fit.controlsWidth)).toBeLessThan(2);
      if (size.width > 700)
        expect(Math.abs(fit.headerTop - fit.readerTop)).toBeLessThan(2);
      expect(fit.readingHeight).toBeGreaterThan(
        size.width > 700 && size.height > 620 ? 200 : 40,
      );
      expect(fit.cards.every(Boolean)).toBe(true);
      await expect(second.getByText('按顺序阅读', { exact: true })).toHaveCount(
        0,
      );
      await expect(second.locator('.relay-reader-top')).toHaveCount(0);
      await second.screenshot({
        path: `.cache/previews/relay-writing-${size.width}x${size.height}.png`,
      });
    }
    await second.setViewportSize({ width: 1366, height: 768 });
    await second
      .getByRole('button', { name: '交给下一位', exact: true })
      .click();
    await expect(second.locator('.relay-paragraph')).toHaveCount(2);
    const footers = second.locator('.relay-paragraph footer');
    await expect(footers.first().locator('strong')).toContainText(
      'relay_first',
    );
    await expect(footers.nth(1).locator('strong')).toHaveCount(0);
    await page
      .locator('.relay-library-heading')
      .getByRole('button', { name: '刷新', exact: true })
      .click();
    await expect(page.locator('.relay-paragraph')).toHaveCount(2);
    await page
      .getByRole('checkbox', { name: '愿意接一棒', exact: true })
      .check();
    await expect(page.locator('.relay-turn-heading')).toContainText(
      '有一棒交给你',
    );
    await page.getByRole('button', { name: '接过这一棒', exact: true }).click();
    await page
      .getByLabel('接着写……', { exact: true })
      .fill('第二天，门口多了两只配不成一对的袜子。');
    await page.getByRole('button', { name: '交给下一位', exact: true }).click();
    await expect(page.locator('.relay-paragraph')).toHaveCount(3);
    await expect(second.locator('.relay-story-list')).toContainText('猫的纸条');
    await page.screenshot({ path: '.cache/previews/relay-story-desktop.png' });
    await second.setViewportSize({ width: 390, height: 844 });
    await second.screenshot({ path: '.cache/previews/relay-story-mobile.png' });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('locale switching and pocket return preserve the square', async ({
  page,
}) => {
  for (const [path, title] of [
    ['/en/', 'The square'],
    ['/ja/', '小さな広場'],
    ['/ko/', '작은 광장'],
  ]) {
    await page.goto(path + '?place=plaza');
    await expect(page.locator('.plaza-core h1')).toHaveText(title!);
    await expect(page.locator('.plaza-little')).toHaveCount(4);
  }
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '我的小口袋', exact: true }).click();
  await expect(page.locator('.pocket-workspace')).toBeVisible();
  await page
    .locator('.workspace-overview')
    .getByRole('button', { name: '返回', exact: true })
    .click();
  await expect(page.locator('.plaza-grid')).toBeVisible();
});

test('owner can change relay settings and approve a submitted opening', async ({
  page,
  browser,
}) => {
  test.skip(
    !process.env.TEST_ADMIN_USERNAME || !process.env.TEST_ADMIN_PASSWORD,
    'Dedicated owner credentials required.',
  );
  await page.goto('/admin/');
  await page
    .getByLabel('用户名', { exact: true })
    .fill(process.env.TEST_ADMIN_USERNAME!);
  await page
    .getByLabel('密码', { exact: true })
    .fill(process.env.TEST_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: '进入管理台' }).click();
  await page.getByRole('button', { name: '下一句接力', exact: true }).click();
  await page.getByLabel('每一棒人工审核', { exact: true }).check();
  await page.getByLabel('每人同时接力数', { exact: true }).fill('2');
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/admin/relay') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '保存设置', exact: true }).click();
  expect((await saved).ok()).toBe(true);
  const context = await browser.newContext();
  const author = await context.newPage();
  try {
    await author.goto(new URL('/?place=relay', page.url()).href);
    await register(author, 'review');
    await author
      .getByRole('button', { name: '写个开头', exact: true })
      .first()
      .click();
    await author
      .getByLabel('给故事起个名字', { exact: true })
      .fill('等审核的故事');
    await author
      .getByLabel('从这里开始……', { exact: true })
      .fill('公交站的椅子上放着一把没有主人的伞。');
    await author
      .getByRole('button', { name: '交给下一位', exact: true })
      .click();
    await expect(author.locator('.relay-feedback')).toContainText('审核通过后');
    await page
      .locator('.relay-admin-toolbar')
      .getByRole('button', { name: '刷新', exact: true })
      .click();
    await page
      .locator('.relay-admin-list')
      .getByRole('button')
      .filter({ hasText: '等审核的故事' })
      .click();
    await expect(page.locator('.relay-admin-turn')).toContainText('待审核');
    await page.getByRole('button', { name: '通过并继续', exact: true }).click();
    await expect(page.locator('.relay-admin-turn')).toContainText('公开');
    page.on('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: '编辑本段', exact: true }).click();
    await page
      .getByLabel('第 1 段正文', { exact: true })
      .fill('公交站的椅子上留了一把蓝色雨伞。');
    await page
      .getByRole('button', { name: '保存正文（保留状态）', exact: true })
      .click();
    await expect(page.locator('.relay-admin-body')).toContainText('蓝色雨伞');
    await page.screenshot({ path: '.cache/previews/relay-admin.png' });
    await author.reload();
    await expect(author.locator('.relay-story-list')).toContainText(
      '等审核的故事',
    );
    await expect(author.locator('.relay-paragraph')).toContainText('蓝色雨伞');
    await page.getByRole('button', { name: '删除本段', exact: true }).click();
    await expect(page.locator('.relay-admin-turn')).toContainText('已删除');
    await author.reload();
    await expect(author.locator('.relay-story-list')).toContainText(
      '等审核的故事',
    );
    await expect(author.locator('.relay-paragraph')).toContainText(
      '这一段已被删除',
    );
  } finally {
    await context.close();
    await page.getByLabel('每一棒人工审核', { exact: true }).uncheck();
    await page.getByLabel('每人同时接力数', { exact: true }).fill('0');
    await page.getByRole('button', { name: '保存设置', exact: true }).click();
  }
});
