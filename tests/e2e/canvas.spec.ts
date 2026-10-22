import { test, expect, type Page } from './fixtures';
import { mkdir } from 'node:fs/promises';
import type { PublicCanvasObject } from '../../packages/contracts/src/canvas';

async function enter(page: Page) {
  await page.goto('/?place=canvas');
  await expect(page.locator('.canvas-connection')).toHaveText('已连接');
}
async function art(page: Page) {
  return (await (await page.request.get('/api/canvas/view')).json())
    .objects as PublicCanvasObject[];
}
async function clickPaper(page: Page, x = 0.4, y = 0.35) {
  const b = (await page.locator('.shared-canvas-viewport').boundingBox())!;
  await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
}

test('local ink survives pointer release while server confirmation is delayed and rolls back a rejected stroke', async ({
  page,
}) => {
  let hold = false,
    rejectNext = false,
    rejectedId: string | undefined;
  const held: Array<string | Buffer> = [];
  let release = () => {};
  let reject = () => {};
  await page.routeWebSocket('**/api/canvas/socket', (route) => {
    const server = route.connectToServer();
    route.onMessage((message) => {
      const value = JSON.parse(String(message));
      if (rejectNext && value.action === 'add') {
        rejectNext = false;
        rejectedId = value.requestId;
        reject = () =>
          route.send(
            JSON.stringify({
              type: 'error',
              requestId: value.requestId,
              code: 'CANVAS_FULL',
            }),
          );
      } else server.send(message);
    });
    server.onMessage((message) => {
      if (hold) held.push(message);
      else route.send(message);
    });
    release = () => {
      hold = false;
      for (const message of held.splice(0)) route.send(message);
    };
  });
  await enter(page);
  const canvas = page.locator('.shared-canvas-viewport canvas').first();
  const image = () =>
    canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const stroke = async (y: number) => {
    const b = (await page.locator('.shared-canvas-viewport').boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * y);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.55, b.y + b.height * y + 18, {
      steps: 8,
    });
    await page.mouse.up();
    await page.mouse.move(b.x - 20, b.y - 20);
  };
  const before = await image();
  hold = true;
  await stroke(0.35);
  await expect.poll(image).not.toBe(before);
  const local = await image();
  await expect
    .poll(() => held.some((m) => JSON.parse(String(m)).type === 'ack'))
    .toBe(true);
  expect(await image()).toBe(local);
  release();
  await expect(
    page.getByRole('status').filter({ hasText: '已同步' }),
  ).toHaveText('已同步');
  expect(await image()).toBe(local);
  const saved = await image();
  rejectNext = true;
  await stroke(0.65);
  await expect.poll(image).not.toBe(saved);
  await expect.poll(() => rejectedId).toBeTruthy();
  reject();
  await expect(page.getByRole('alert')).toContainText('画布');
  await expect.poll(image).toBe(saved);
});

test('a note is placed once, rotates, rejects unsafe text privately and syncs to another visitor', async ({
  page,
  browser,
}) => {
  const context = await browser.newContext(),
    other = await context.newPage(),
    received: PublicCanvasObject[] = [];
  other.on('websocket', (ws) =>
    ws.on('framereceived', (frame) => {
      const message = JSON.parse(String(frame.payload));
      if (message.type === 'sync-chunk') received.push(...message.objects);
    }),
  );
  try {
    await enter(page);
    await enter(other);
    const before = await art(page),
      text = '出门时刚好赶上了一阵风。';
    await page.getByRole('tab', { name: '便签', exact: true }).click();
    await expect(
      page.getByText('便签即时检查，通过后才会同步', { exact: true }),
    ).toHaveCount(0);
    await expect(page.locator('.canvas-bottom-status')).toHaveCount(0);
    await page.getByRole('button', { name: '明信片', exact: true }).click();
    await page
      .getByRole('textbox', { name: '写在便签上', exact: true })
      .fill(text);
    await page
      .getByRole('button', { name: '向右旋转', exact: true })
      .click({ clickCount: 3 });
    await page.getByRole('button', { name: '放置便签', exact: true }).click();
    await clickPaper(page, 0.3, 0.28);
    await clickPaper(page, 0.75, 0.2);
    await expect(
      page.getByRole('textbox', { name: '写在便签上', exact: true }),
    ).toHaveValue('');
    await expect
      .poll(async () => (await art(page)).length)
      .toBe(before.length + 1);
    const saved = (await art(page)).find(
      (o) => o.mine && o.body.kind === 'note' && o.body.text === text,
    )!;
    expect(saved.body).toMatchObject({ rotation: 45, style: 'postcard' });
    await expect
      .poll(() => received.some((o) => o.id === saved.id && !o.mine))
      .toBe(true);
    await clickPaper(
      page,
      0.3 +
        40 /
          (await page.locator('.shared-canvas-viewport').boundingBox())!.width,
      0.34,
    );
    await expect(
      page.getByRole('button', { name: '保存修改', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: '向左旋转', exact: true }).click();
    await page.getByRole('button', { name: '保存修改', exact: true }).click();
    await expect
      .poll(async () => (await art(page)).find((o) => o.id === saved.id)?.body)
      .toMatchObject({ rotation: 30 });
    await page.getByRole('button', { name: '向左旋转', exact: true }).click();
    await page.getByRole('button', { name: '保存修改', exact: true }).click();
    await expect
      .poll(async () => (await art(page)).find((o) => o.id === saved.id)?.body)
      .toMatchObject({ rotation: 15 });
    await page.getByRole('button', { name: '另写一张', exact: true }).click();
    const unsafe = 'visit https://spam.example.com now';
    await page
      .getByRole('textbox', { name: '写在便签上', exact: true })
      .fill(unsafe);
    await page.getByRole('button', { name: '放置便签', exact: true }).click();
    await clickPaper(page, 0.7, 0.6);
    await expect(page.getByRole('alert')).toContainText('没有通过自动检查');
    await expect(
      page.getByRole('textbox', { name: '写在便签上', exact: true }),
    ).toHaveValue(unsafe);
    expect(
      (await art(page)).some(
        (o) => o.body.kind === 'note' && o.body.text === unsafe,
      ),
    ).toBe(false);
    expect(
      received.some((o) => o.body.kind === 'note' && o.body.text === unsafe),
    ).toBe(false);
    await other.getByRole('button', { name: '擦自己的', exact: true }).click();
    await clickPaper(other, 0.35, 0.34);
    await expect(other.getByRole('alert')).toContainText('只能擦除');
    expect((await art(page)).some((o) => o.id === saved.id)).toBe(true);
  } finally {
    await context.close();
  }
});

test('owned objects drag smoothly, persist after reload and synchronize without letting visitors move others artwork', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    other = await context.newPage(),
    updates: PublicCanvasObject[] = [];
  other.on('websocket', (ws) =>
    ws.on('framereceived', (frame) => {
      const message = JSON.parse(String(frame.payload));
      if (message.type === 'sync-chunk') updates.push(...message.objects);
    }),
  );
  const dragObject = async (
    target: Page,
    object: PublicCanvasObject,
    dx: number,
    dy: number,
  ) => {
    const box = (await target
        .locator('.shared-canvas-viewport')
        .boundingBox())!,
      x = box.x + box.width / 2 + (object.x + 30 - 6000) * 0.65,
      y = box.y + box.height / 2 + (object.y + 30 - 4000) * 0.65;
    await target.mouse.move(x, y);
    await target.mouse.down();
    await target.mouse.move(x + dx, y + dy, { steps: 12 });
    await target.mouse.up();
  };
  try {
    await enter(page);
    await enter(other);
    for (const [i, name] of ['小屋', '蝴蝶', '小行星'].entries()) {
      await page.getByRole('tab', { name: '摆件', exact: true }).click();
      await page.getByRole('button', { name, exact: true }).click();
      await clickPaper(page, 0.18 + i * 0.24, 0.72);
      await expect
        .poll(async () => (await art(page)).filter((o) => o.mine).length)
        .toBe(i + 1);
      const placed = (await art(page))
        .filter((o) => o.mine)
        .sort((a, b) => b.revision - a.revision)[0]!;
      await page
        .getByRole('button', { name: '选择 / 移动', exact: true })
        .click();
      await dragObject(page, placed, 45, -75);
      await expect
        .poll(
          async () =>
            (await art(page)).find((o) => o.id === placed.id)?.version,
        )
        .toBe(1);
      const moved = (await art(page)).find((o) => o.id === placed.id)!;
      expect(moved.x).toBeCloseTo(placed.x + 45 / 0.65, 0);
      expect(moved.y).toBeCloseTo(placed.y - 75 / 0.65, 0);
      expect(moved.body).toEqual(placed.body);
      await expect
        .poll(() =>
          updates.some(
            (o) =>
              o.id === moved.id &&
              o.version === 1 &&
              o.x === moved.x &&
              !o.mine,
          ),
        )
        .toBe(true);
      await other
        .getByRole('button', { name: '选择 / 移动', exact: true })
        .click();
      await dragObject(other, moved, -40, -40);
      expect((await art(other)).find((o) => o.id === moved.id)).toMatchObject({
        x: moved.x,
        y: moved.y,
        version: 1,
        mine: false,
      });
    }
    const saved = (await art(page)).filter((o) => o.mine);
    await page.reload();
    await expect(page.locator('.canvas-connection')).toHaveText('已连接');
    expect((await art(page)).filter((o) => o.mine)).toEqual(saved);
  } finally {
    await context.close();
  }
});

test('all paper styles and twelve illustrated objects can be placed, persisted and reopened', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await enter(page);
  await page.getByRole('button', { name: '颜色 #e9808a', exact: true }).click();
  await page.getByRole('tab', { name: '便签', exact: true }).click();
  const papers = [
    '胶带便签',
    '折角纸',
    '小票',
    '叶片',
    '云朵纸',
    '明信片',
    '撕边纸',
    '索引卡',
  ];
  for (let i = 0; i < papers.length; i++) {
    await page.getByRole('button', { name: papers[i]!, exact: true }).click();
    await page
      .getByRole('textbox', { name: '写在便签上', exact: true })
      .fill(`${papers[i]}：今天记得带伞。`);
    await page.getByRole('button', { name: '放置便签', exact: true }).click();
    await clickPaper(
      page,
      0.08 + (i % 4) * 0.23,
      0.08 + Math.floor(i / 4) * 0.23,
    );
    await expect(
      page.getByRole('textbox', { name: '写在便签上', exact: true }),
    ).toHaveValue('');
  }
  await page.getByRole('tab', { name: '摆件', exact: true }).click();
  const stamps = [
    '小行星',
    '风筝',
    '小芽',
    '贝壳',
    '星星',
    '纸飞机',
    '气球',
    '风车',
    '蘑菇',
    '小屋',
    '果树',
    '蝴蝶',
  ];
  for (let i = 0; i < stamps.length; i++) {
    const colors = [
      '#397fc5',
      '#e9808a',
      '#e7bb54',
      '#58b597',
      '#7e9fd1',
      '#a297d6',
    ];
    await page
      .getByRole('button', {
        name: `颜色 ${colors[i % colors.length]}`,
        exact: true,
      })
      .click();
    await page.getByRole('button', { name: stamps[i]!, exact: true }).click();
    await clickPaper(
      page,
      0.05 + (i % 6) * 0.16,
      0.63 + Math.floor(i / 6) * 0.18,
    );
  }
  await expect
    .poll(async () => (await art(page)).filter((o) => o.mine).length)
    .toBe(20);
  await mkdir('.cache/previews', { recursive: true });
  await page.screenshot({ path: '.cache/previews/canvas-all-art-desktop.png' });
  await page.reload();
  await expect(page.locator('.canvas-connection')).toHaveText('已连接');
  expect((await art(page)).filter((o) => o.mine)).toHaveLength(20);
});

test('normal and playful brushes, zoom and reconnection work in the real browser', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        Object.defineProperty(window, '__canvasSocket', {
          value: this,
          configurable: true,
        });
      }
    };
  });
  await enter(page);
  const basics = ['钢笔', '铅笔', '荧光笔', '直线', '箭头', '矩形', '椭圆'],
    playful = [
      '丝带',
      '泡泡',
      '花草',
      '星座连线',
      '针脚',
      '拼贴颗粒',
      '棉花云',
      '水波纹',
      '萤光',
    ];
  for (const [tab, names] of [
    ['基础', basics],
    ['花样', playful],
  ] as const) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    for (let i = 0; i < names.length; i++) {
      await page.getByRole('button', { name: names[i]!, exact: true }).click();
      const b = (await page.locator('.shared-canvas-viewport').boundingBox())!;
      await page.mouse.move(b.x + b.width * 0.2, b.y + 25 + i * 35);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.5, b.y + 45 + i * 35, {
        steps: 5,
      });
      await page.mouse.up();
    }
  }
  await expect
    .poll(async () => (await art(page)).filter((o) => o.mine).length)
    .toBe(16);
  await page.getByRole('button', { name: '放大', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '回到画布中心', exact: true }),
  ).toHaveText('81%');
  await context.setOffline(true);
  await page.evaluate(() => Reflect.get(window, '__canvasSocket').close());
  await expect(page.locator('.canvas-connection')).toHaveClass(
    /is-(offline|connecting)/,
  );
  expect(
    await page
      .locator('.canvas-connection')
      .evaluate((el) => getComputedStyle(el).borderStyle),
  ).toBe('solid');
  expect(
    await page
      .locator('.canvas-connection .loading-orbit')
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('loading-orbit');
  await context.setOffline(false);
  await expect(page.locator('.canvas-connection')).toHaveText('已连接', {
    timeout: 20000,
  });
  expect((await art(page)).filter((o) => o.mine)).toHaveLength(16);
});

for (const size of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
]) {
  test(`canvas tools and stage fit ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await enter(page);
    for (const group of ['基础', '花样', '便签', '摆件']) {
      await page.getByRole('tab', { name: group, exact: true }).click();
      const layout = await page
        .locator('.shared-canvas-stage')
        .evaluate((el) => {
          const stage = el.getBoundingClientRect(),
            box = el.querySelector('.canvas-toolbox')!.getBoundingClientRect(),
            header = el
              .querySelector('.shared-canvas-heading')!
              .getBoundingClientRect(),
            paper = el
              .querySelector('.shared-canvas-viewport')!
              .getBoundingClientRect();
          return {
            horizontal: document.documentElement.scrollWidth > innerWidth,
            bottom: paper.bottom <= stage.bottom + 1,
            height: paper.height,
            align: Math.abs(box.top - header.top),
            right: header.left >= box.right,
            overlap: paper.top < box.bottom && paper.left < box.right,
          };
        });
      expect(layout.horizontal).toBe(false);
      expect(layout.bottom).toBe(true);
      expect(layout.overlap).toBe(false);
      expect(layout.height).toBeGreaterThan(
        size.width > 700 && size.height > 500 ? 300 : 110,
      );
      if (size.width > 700) {
        expect(layout.align).toBeLessThan(1);
        expect(layout.right).toBe(true);
      }
      await page.screenshot({
        path: `.cache/previews/canvas-${group}-${size.width}x${size.height}.png`,
      });
    }
  });
}

test('two-finger mobile zoom does not leave an accidental stroke', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    page = await context.newPage();
  try {
    await page.goto(new URL('/?place=canvas', baseURL).href);
    await expect(page.locator('.canvas-connection')).toHaveText('已连接');
    const before = (await art(page)).length,
      box = (await page.locator('.shared-canvas-viewport').boundingBox())!,
      x = box.x + box.width / 2,
      y = box.y + box.height / 2,
      cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: x - 35, y, id: 1 },
        { x: x + 35, y, id: 2 },
      ],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: x - 65, y, id: 1 },
        { x: x + 65, y, id: 2 },
      ],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await expect(
      page.getByRole('button', { name: '回到画布中心', exact: true }),
    ).not.toHaveText('65%');
    expect((await art(page)).length).toBe(before);
  } finally {
    await context.close();
  }
});

test('owner can freeze, save, download, edit and restore the shared canvas', async ({
  page,
  browser,
}) => {
  test.skip(
    !process.env.TEST_ADMIN_USERNAME || !process.env.TEST_ADMIN_PASSWORD,
    'Dedicated owner credentials required',
  );
  await enter(page);
  await page.getByRole('tab', { name: '便签', exact: true }).click();
  await page
    .getByRole('textbox', { name: '写在便签上', exact: true })
    .fill('今天路上没有堵车。');
  await page.getByRole('button', { name: '放置便签', exact: true }).click();
  await clickPaper(page, 0.5, 0.5);
  await expect
    .poll(async () => (await art(page)).filter((o) => o.mine).length)
    .toBe(1);
  const context = await browser.newContext(),
    admin = await context.newPage();
  try {
    await admin.goto(new URL('/admin/', page.url()).href);
    await admin
      .getByLabel('用户名', { exact: true })
      .fill(process.env.TEST_ADMIN_USERNAME!);
    await admin
      .getByLabel('密码', { exact: true })
      .fill(process.env.TEST_ADMIN_PASSWORD!);
    await admin.getByRole('button', { name: '进入管理台' }).click();
    await admin.getByRole('button', { name: '一起画', exact: true }).click();
    await expect(admin.locator('.canvas-admin-heading')).toContainText(
      '件作品',
    );
    await admin.getByRole('button', { name: '冻结修改', exact: true }).click();
    await expect(page.locator('.canvas-freeze-badge')).toBeVisible();
    await admin.getByRole('button', { name: '解除冻结', exact: true }).click();
    await expect(page.locator('.canvas-freeze-badge')).toHaveCount(0);
    await admin.getByLabel('快照名称', { exact: true }).fill('浏览器验证');
    await admin
      .getByRole('button', { name: '保存完整快照', exact: true })
      .click();
    await expect(
      admin.locator('.canvas-snapshot-row').filter({ hasText: '浏览器验证' }),
    ).toBeVisible();
    const row = admin
        .locator('.canvas-snapshot-row')
        .filter({ hasText: '浏览器验证' }),
      download = admin.waitForEvent('download');
    await row.getByRole('button', { name: '下载 JSON', exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(/\.json$/);
    admin.once('dialog', (d) => d.accept());
    await admin.getByRole('button', { name: '清空画布', exact: true }).click();
    await expect.poll(async () => (await art(page)).length).toBe(0);
    admin.once('dialog', (d) => d.accept());
    await row.getByRole('button', { name: '恢复', exact: true }).click();
    await expect
      .poll(async () => (await art(page)).filter((o) => o.mine).length)
      .toBe(1);
    await admin.screenshot({ path: '.cache/previews/canvas-admin.png' });
  } finally {
    await context.close();
  }
});
