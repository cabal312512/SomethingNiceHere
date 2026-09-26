import { test, expect } from '@playwright/test';

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
]) {
  test(`reading and controls stay inside the stage at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    let long = false;
    await page.route('**/api/discover?**', async (route) => {
      const kind = new URL(route.request().url()).searchParams.get('kind');
      await route.fulfill({
        json: {
          item: {
            id: '12345678-1234-4234-8234-123456789000',
            kind,
            locale: 'zh',
            seed: true,
            title: '窗边的一阵风',
            body: long
              ? '打开窗，晚风吹过桌面的纸。慢一点也可以，给自己留一点空白。'.repeat(
                  19,
                )
              : '打开窗，晚风吹过桌面的纸。慢一点也可以。',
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
      });
    });
    await page.route('**/api/content/*/stats', (route) =>
      route.fulfill({ json: { borrowed: 1, completed: 0, receipts: [] } }),
    );
    for (long of [false, true]) {
      for (const kind of ['borrow', 'found', 'patch', 'letter']) {
        await page.goto(`/?place=garden&corner=${kind}`);
        if (kind === 'patch') {
          await expect(page.locator('.bug-line')).toBeVisible();
          await page.locator('.patch-unseal').click();
          await expect(page.locator('.patch-recipe')).toHaveCSS('opacity', '1');
        }
        if (kind === 'letter') {
          await expect(page.locator('.letter-moment')).toBeVisible();
          await page.locator('.envelope-seal').click();
          await expect(page.locator('.letter-sheet')).toHaveCSS('opacity', '1');
        }
        await expect(page.locator('.reading-body')).toBeVisible();
        const layout = await page.evaluate(() => {
          const panel = document.querySelector<HTMLElement>('.feature-panel')!;
          const region = panel.getBoundingClientRect();
          const reading = document.querySelector<HTMLElement>('.reading-body')!;
          const footer = document
            .querySelector<HTMLElement>('.experience-footer,.gallery-bottom')!
            .getBoundingClientRect();
          const controls = [
            ...panel.querySelectorAll<HTMLElement>(
              '.experience-footer button,.gallery-bottom button,.letter-moment button,.patch-helpful button,.experience-actions button',
            ),
          ]
            .filter((el) => el.offsetHeight)
            .map((el) => {
              const r = el.getBoundingClientRect();
              return r.top >= region.top - 1 && r.bottom <= region.bottom + 1;
            });
          return {
            fixed:
              panel.scrollHeight <= panel.clientHeight + 1 &&
              document.documentElement.scrollHeight === innerHeight,
            footerVisible:
              footer.top >= region.top && footer.bottom <= region.bottom + 1,
            readable: reading.clientHeight >= 50,
            readingFits: reading.scrollHeight <= reading.clientHeight + 1,
            controls: controls.every(Boolean),
          };
        });
        expect(layout, `${kind}, long=${long}`).toMatchObject({
          fixed: true,
          footerVisible: true,
          readable: true,
          controls: true,
        });
        if (!long && viewport.height >= 700)
          expect(layout.readingFits, kind).toBe(true);
        if (long) {
          const reading = page.locator('.reading-body');
          await reading.focus();
          await page.keyboard.press('End');
          await expect
            .poll(() =>
              reading.evaluate(
                (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 2,
              ),
            )
            .toBe(true);
        }
      }
    }
  });
}
