import { test, expect } from './fixtures';
import { registerJournalAccount } from './register-helper';

test('large desktops keep every workspace proportional, centered and bounded', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const viewport of [
    { width: 2560, height: 1440 },
    { width: 3840, height: 2160 },
    { width: 7680, height: 4320 },
  ]) {
    await page.setViewportSize(viewport);
    for (const place of [
      'plaza',
      'garden',
      'journal',
      'play',
      'canvas',
      'relay',
    ]) {
      await page.goto(`/?place=${place}`);
      const garden = page.locator('.garden');
      await expect(garden).toHaveCSS('zoom', '1.6');
      const frame = await garden.boundingBox();
      expect(frame!.width).toBeCloseTo(2304, 0);
      expect(frame!.height).toBeCloseTo(1286.4, 0);
      expect(frame!.x + frame!.width / 2).toBeCloseTo(viewport.width / 2, 0);
      const world = await page.locator('.world').boundingBox();
      expect(world!.height).toBe(1440);
      expect(world!.y + world!.height / 2).toBe(viewport.height / 2);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight,
        ),
      ).toBe(false);
      if (place === 'garden') {
        const clock = (await page.locator('.clock-motif').boundingBox())!;
        expect(clock.width / clock.height).toBeCloseTo(1, 3);
      }
      if (place === 'plaza') {
        const arrows = await page
          .locator(
            '.plaza-round-arrow,.plaza-text-button,.canvas-entry-arrow,.game-entry-arrow',
          )
          .evaluateAll((nodes) =>
            nodes.map((n) => {
              const r = n.getBoundingClientRect();
              return { w: r.width, h: r.height };
            }),
          );
        expect(arrows).toHaveLength(5);
        for (const arrow of arrows) {
          expect(arrow.w).toBeCloseTo(49.6, 0);
          expect(arrow.h).toBeCloseTo(46.4, 0);
        }
      }
    }
  }
  expect(errors).toEqual([]);
});

test('a large desktop journal keeps both blocks and the capsule machine under the pointer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.goto('/?place=journal');
  await registerJournalAccount(page);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '保存', exact: true }),
  ).toBeEnabled();
  await page.getByRole('button', { name: '积木', exact: true }).click();
  await page.getByRole('button', { name: '积木 · 方块', exact: true }).click();
  const block = page.locator('.j-block').first();
  await expect(block).toBeVisible();
  const r = (await block.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 64, r.y + r.height / 2 + 80);
  await expect
    .poll(async () => (await block.boundingBox())!.x - r.x)
    .toBeCloseTo(64, 0);
  await page.mouse.up();
  const machine = page.locator('.entity-machine'),
    m = (await machine.boundingBox())!;
  await page.mouse.move(m.x + m.width * 0.2, m.y + m.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(m.x + m.width * 0.2 + 80, m.y + m.height * 0.5 + 64);
  await expect
    .poll(async () => (await machine.boundingBox())!.x - m.x)
    .toBeCloseTo(80, 0);
  await page.mouse.up();
});

test('the scaled shared canvas puts ink under the pointer before committing it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 3840, height: 2160 });
  const drafts: Array<{ x: number; y: number; body: { kind: string } }> = [];
  page.on('websocket', (socket) =>
    socket.on('framesent', (frame) => {
      const value = JSON.parse(String(frame.payload));
      if (value.type === 'draft' && value.object) drafts.push(value.object);
    }),
  );
  await page.goto('/?place=canvas');
  await expect(page.locator('.canvas-connection')).toHaveText('已连接');
  const viewport = page.locator('.shared-canvas-viewport'),
    r = (await viewport.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2 + 160, r.y + r.height / 2 + 80);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 192, r.y + r.height / 2 + 96, {
    steps: 4,
  });
  await expect.poll(() => drafts.length).toBeGreaterThan(0);
  expect(drafts[0]!.x).toBeCloseTo(6000 + 100 / 0.65, 0);
  expect(drafts[0]!.y).toBeCloseTo(4000 + 50 / 0.65, 0);
  // Cancel the uncommitted gesture; this test does not add artwork to the room.
  await viewport.dispatchEvent('pointercancel');
  await page.mouse.up();
});

test('large desktop feature panels keep their reading and navigation inside each card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.route('**/api/discover?**', (route) =>
    route.fulfill({
      json: {
        item: {
          id: '12345678-1234-4234-8234-123456789000',
          kind: new URL(route.request().url()).searchParams.get('kind'),
          locale: 'zh',
          seed: true,
          title: '窗边的一阵风',
          body: '打开窗，晚风吹过桌面的纸。慢一点也可以。',
          bug: '忙了一天，想停一会儿。',
          moods: ['tired'],
          category: 'pretty',
          condition: 'any',
          minutes: 10,
          cost: 0,
          outdoors: false,
          energy: 'low',
          createdAt: Date.now(),
          availableAt: 0,
        },
      },
    }),
  );
  await page.route('**/api/content/*/stats', (route) =>
    route.fulfill({ json: { borrowed: 1, completed: 0, receipts: [] } }),
  );
  for (const kind of ['borrow', 'found', 'patch', 'letter']) {
    await page.goto(`/?place=garden&corner=${kind}`);
    if (kind === 'patch') await page.locator('.patch-unseal').click();
    if (kind === 'letter') await page.locator('.envelope-seal').click();
    await expect(page.locator('.reading-body')).toBeVisible();
    const fits = await page.locator('.feature-panel').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [
        ...el.querySelectorAll(
          '.experience-footer button,.gallery-bottom button,.letter-moment button,.patch-helpful button,.experience-actions button',
        ),
      ]
        .filter((button) => (button as HTMLElement).offsetHeight)
        .every((button) => {
          const b = button.getBoundingClientRect();
          return (
            b.x >= r.x - 1 &&
            b.right <= r.right + 1 &&
            b.y >= r.y - 1 &&
            b.bottom <= r.bottom + 1
          );
        });
    });
    expect(fits, kind).toBe(true);
  }
  await page.locator('.pocket-button').click();
  await expect(page.locator('.pocket-stage')).toBeVisible();
  await expect(page.locator('.pocket-stage')).toHaveCSS('zoom', '1.6');
});
