import { test, expect, type Page } from './fixtures';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, createDecipheriv } from 'node:crypto';
import sharp from 'sharp';
const day = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
async function register(page: Page) {
  const session = await (await page.request.get('/api/session')).json(),
    challenge = await (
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
    ),
    bytes = Buffer.from(challenge.challenge, 'base64url'),
    cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(-16));
  const { answer } = JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(12, -16)),
      cipher.final(),
    ]).toString(),
  );
  const username = 'journal_' + crypto.randomUUID().slice(0, 8);
  const response = await page.request.post('/api/account/register', {
    headers: {
      Origin: new URL(page.url()).origin,
      'X-CSRF-Token': session.csrf,
    },
    data: {
      username,
      password: 'journal-test-password-123',
      merge: true,
      challenge: challenge.challenge,
      captcha: answer,
    },
  });
  expect(response.status()).toBe(201);
  return username;
}
async function stroke(page: Page, tool: string) {
  await page.getByRole('button', { name: tool, exact: true }).click();
  const r = (await page.locator('.j-paper').boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.22, r.y + r.height * 0.23);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.59, r.y + r.height * 0.52, {
    steps: 8,
  });
  await page.mouse.up();
}
for (const size of [
  { width: 1440, height: 1000 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
]) {
  test(`journal cards and tools fit ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/?place=journal');
    await expect(
      page.getByRole('button', { name: '开心', exact: true }),
    ).toBeEnabled();
    const shape = await page.locator('.journal-stage').evaluate((el) => {
      const rect = (s: string) => el.querySelector(s)!.getBoundingClientRect(),
        title = rect('.j-wordmark'),
        board = rect('.j-board-card'),
        memory = rect('.j-memory');
      return {
        docOverflow:
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight,
        cards: [...el.querySelectorAll('.j-card')].map((c) => ({
          overflow:
            c.scrollWidth > c.clientWidth + 2 ||
            c.scrollHeight > c.clientHeight + 2,
        })),
        topAligned:
          Math.abs(board.top - title.top) < 2 &&
          Math.abs(memory.top - title.top) < 2,
      };
    });
    expect(shape.docOverflow).toBe(false);
    expect(shape.cards.every((c) => !c.overflow)).toBe(true);
    if (size.width > 700) expect(shape.topAligned).toBe(true);
    await expect(
      page.locator('.j-heatmap,.j-recent-records,.j-header-actions'),
    ).toHaveCount(0);
    await expect(
      page.getByText('仅自己和管理员可见', { exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: '开心', exact: true }).click();
    const gauge = page.getByRole('slider');
    await gauge.focus();
    await gauge.press('End');
    await expect(gauge).toHaveAttribute('aria-valuenow', '100');
    await gauge.press('ArrowLeft');
    await expect(gauge).toHaveAttribute('aria-valuenow', '99');
    await expect(page.locator('.j-charge')).toHaveText('');
    await page.screenshot({
      path: `.cache/previews/journal-final-${size.width}.png`,
    });
  });
}
test('drawing tools, sticker dragging, undo and private save survive reload and show on the square', async ({
  page,
}) => {
  await page.goto('/?place=journal');
  await register(page);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '保存', exact: true }),
  ).toBeEnabled();
  await page.getByRole('button', { name: '放松', exact: true }).click();
  await page.getByRole('button', { name: '天气 · 雨', exact: true }).click();
  await page.getByRole('button', { name: '听歌', exact: true }).click();
  await page.locator('.j-note textarea').fill('地铁上把昨天那首歌听完了。');
  await expect(page.locator('.j-note textarea')).toHaveAttribute(
    'maxlength',
    '5000',
  );
  for (const tool of ['铅笔', '荧光笔', '直线', '方框', '椭圆'])
    await stroke(page, tool);
  await expect(page.locator('.j-drawing>*')).toHaveCount(5);
  await page.getByRole('button', { name: '贴纸 · 猫', exact: true }).click();
  const sticker = page.locator('.j-stamp'),
    before = (await sticker.boundingBox())!;
  const x = before.x + before.width * 0.36,
    y = before.y + before.height * 0.42;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 72, y + 37, { steps: 8 });
  const during = (await sticker.boundingBox())!;
  expect(Math.abs(during.x - before.x - 72)).toBeLessThan(2);
  expect(Math.abs(during.y - before.y - 37)).toBeLessThan(2);
  expect(Math.abs(during.width - before.width)).toBeLessThan(0.5);
  await page.mouse.up();
  const after = (await sticker.boundingBox())!;
  expect(Math.abs(after.x - during.x)).toBeLessThan(1);
  await page.getByRole('button', { name: '旋转贴纸', exact: true }).click();
  await expect(
    page.getByText('点贴纸放上画纸，拖动可调整位置', { exact: true }),
  ).toHaveCount(0);
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/journal/' + day()) &&
      r.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: '保存', exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.locator('.j-save-state')).toHaveText('已保存');
  await page.reload();
  await expect(page.locator('.j-note textarea')).toHaveValue(
    '地铁上把昨天那首歌听完了。',
  );
  await expect(page.locator('.j-drawing>*')).toHaveCount(5);
  await expect(page.locator('.j-stamp')).toHaveCount(1);
  await expect(page.locator('.habitat-crank')).toBeEnabled();
  await page.locator('.habitat-crank').click({ force: true });
  await expect(page.locator('.entity-companion')).toHaveCount(1);
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(page.locator('.journal-entry-footer')).toContainText('放松');
  await page.screenshot({ path: '.cache/previews/journal-square-saved.png' });
});
test('nine block shapes collide, drag naturally, cap at 50 and preserve a saved arrangement', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/?place=journal');
  await register(page);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '保存', exact: true }),
  ).toBeEnabled();
  await page.getByRole('button', { name: '积木', exact: true }).click();
  for (const name of [
    '方块',
    '小球',
    '三角积木',
    '长条积木',
    '六角积木',
    '菱形积木',
    '胶囊积木',
    '梯形积木',
    '半圆积木',
  ])
    await page
      .getByRole('button', { name: '积木 · ' + name, exact: true })
      .click();
  await expect(page.locator('.j-block')).toHaveCount(9);
  const first = (await page.locator('.j-block').first().boundingBox())!;
  await page.waitForTimeout(650);
  const later = (await page.locator('.j-block').first().boundingBox())!;
  expect(later.y).toBeGreaterThan(first.y + 10);
  const moving = page.locator('.j-block').first(),
    r = (await moving.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 50, r.y - 50, { steps: 7 });
  await page.mouse.up();
  for (let i = 9; i < 50; i++)
    await page
      .getByRole('button', { name: '积木 · 方块', exact: true })
      .click();
  await expect(page.locator('.j-block')).toHaveCount(50);
  await page.getByRole('button', { name: '积木 · 方块', exact: true }).click();
  await expect(page.locator('.j-block')).toHaveCount(50);
  await page.getByRole('button', { name: '暂停物理', exact: true }).click();
  await page.waitForTimeout(100);
  const before = await page.locator('.j-block').evaluateAll((nodes) =>
    nodes.map((n) => ({
      left: (n as HTMLElement).style.left,
      top: (n as HTMLElement).style.top,
      angle: (n as HTMLElement).style.rotate,
    })),
  );
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: '烦躁', exact: true }).click();
  await expect(page.locator('.j-block [data-block-mood]')).toHaveCount(6);
  await expect(page.locator('.j-block [data-block-mood="tense"]')).toHaveCount(
    6,
  );
  expect(
    await page.locator('.j-block').evaluateAll((nodes) =>
      nodes.map((n) => ({
        left: (n as HTMLElement).style.left,
        top: (n as HTMLElement).style.top,
        angle: (n as HTMLElement).style.rotate,
      })),
    ),
  ).toEqual(before);
  const saving = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/journal/' + day()) &&
      r.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const response = await saving;
  expect(response.status()).toBe(200);
  const record = await response.json();
  expect(record.data.blocks).toHaveLength(50);
  await page.reload();
  await expect(page.locator('.j-block')).toHaveCount(50);
  await expect(page.locator('.j-block [data-block-mood="tense"]')).toHaveCount(
    6,
  );
  await page.screenshot({ path: '.cache/previews/journal-blocks-50.png' });
});
test('local eraser removes only the touched ink, undoes and saves with 5000 characters', async ({
  page,
}) => {
  await page.goto('/?place=journal');
  await register(page);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '保存', exact: true }),
  ).toBeEnabled();
  await page.getByRole('button', { name: '直线', exact: true }).click();
  await page.getByRole('button', { name: '笔画粗细 13', exact: true }).click();
  const paper = page.locator('.j-paper'),
    r = (await paper.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.2, r.y + r.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.8, r.y + r.height * 0.5);
  await page.mouse.up();
  const sample = async (x: number) => {
    const { data, info } = await sharp(
      await paper.screenshot({ animations: 'disabled' }),
    )
      .raw()
      .toBuffer({ resolveWithObject: true });
    const offset =
      (Math.floor(info.height * 0.5) * info.width +
        Math.floor(info.width * x)) *
      info.channels;
    return (data[offset]! + data[offset + 1]! + data[offset + 2]!) / 3;
  };
  const ink = await sample(0.5),
    side = await sample(0.3);
  await page.getByRole('button', { name: '局部橡皮', exact: true }).click();
  await page.getByRole('button', { name: '橡皮大小 13', exact: true }).click();
  await page.mouse.click(r.x + r.width * 0.5, r.y + r.height * 0.5);
  await expect(page.locator('.j-drawing mask')).toHaveCount(1);
  expect(await sample(0.5)).toBeGreaterThan(ink + 25);
  expect(Math.abs((await sample(0.3)) - side)).toBeLessThan(10);
  await page.getByRole('button', { name: '撤销一步', exact: true }).click();
  await expect(page.locator('.j-drawing mask')).toHaveCount(0);
  await page.mouse.click(r.x + r.width * 0.5, r.y + r.height * 0.5);
  const note = '今天记一点。'.repeat(1000).slice(0, 5000);
  await page.locator('.j-note textarea').fill(note);
  await expect(page.locator('.j-note small')).toHaveText('5000/5000');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('.j-save-state')).toHaveText('已保存');
  await page.reload();
  await expect(page.locator('.j-note textarea')).toHaveValue(note);
  await expect(page.locator('.j-drawing mask')).toHaveCount(1);
});

test('owner can filter and edit private records and delete with an impact confirmation', async ({
  page,
  browser,
}) => {
  test.skip(
    !process.env.TEST_ADMIN_USERNAME || !process.env.TEST_ADMIN_PASSWORD,
    'Dedicated owner credentials required',
  );
  await page.goto('/?place=journal');
  const username = await register(page);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '保存', exact: true }),
  ).toBeEnabled();
  await page.locator('.j-note textarea').fill('后台查看用的私人记录');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('.j-save-state')).toHaveText('已保存');
  const admin = await browser.newPage();
  try {
    await admin.goto(new URL('/admin/', page.url()).href);
    await admin
      .getByLabel('用户名', { exact: true })
      .fill(process.env.TEST_ADMIN_USERNAME!);
    await admin
      .getByLabel('密码', { exact: true })
      .fill(process.env.TEST_ADMIN_PASSWORD!);
    await admin.getByRole('button', { name: '进入管理台' }).click();
    await admin.getByRole('button', { name: '心情小记', exact: true }).click();
    await admin.getByLabel('用户名', { exact: true }).fill(username);
    await admin.getByRole('button', { name: '筛选', exact: true }).click();
    await expect(admin.locator('.journal-admin-list tbody tr')).toHaveCount(1);
    await admin
      .locator('.journal-admin-list tbody tr')
      .filter({ hasText: username })
      .getByRole('button', { name: day(), exact: true })
      .click();
    await expect(admin.locator('.journal-admin-note textarea')).toHaveValue(
      '后台查看用的私人记录',
    );
    await admin
      .locator('.journal-admin-note textarea')
      .fill('修改后的私人记录');
    await admin.getByRole('button', { name: '保存修改', exact: true }).click();
    await expect(admin.locator('.journal-admin-detail header')).toContainText(
      '版本 1',
    );
    await page.reload();
    await expect(page.locator('.j-note textarea')).toHaveValue(
      '修改后的私人记录',
    );
    await admin.screenshot({ path: '.cache/previews/journal-admin.png' });
    let confirmed = false;
    admin.once('dialog', (dialog) => {
      confirmed = dialog.message().includes('其他日期、公开投稿和账号不受影响');
      void dialog.accept();
    });
    await admin.getByRole('button', { name: '永久删除', exact: true }).click();
    await expect(admin.locator('.journal-admin-list')).toContainText(
      '没有符合条件',
    );
    expect(confirmed).toBe(true);
    await page.reload();
    await expect(page.locator('.j-note textarea')).toHaveValue('');
  } finally {
    await admin.close();
  }
});
