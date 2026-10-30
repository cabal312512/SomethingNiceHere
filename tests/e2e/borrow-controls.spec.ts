import { test, expect } from './fixtures';

test('borrow presets stay aligned and both footer actions receive clicks', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let discoveries = 0;
  let long = false;
  await page.route('**/api/discover?**', (route) => {
    discoveries++;
    return route.fulfill({
      json: {
        item: {
          id: `12345678-1234-4234-8234-${String(discoveries).padStart(12, '0')}`,
          kind: 'borrow',
          locale: 'zh',
          seed: true,
          title: '窗边的一阵风',
          body: '打开窗，晚风吹过桌面的纸。慢一点也可以。'.repeat(
            long ? 24 : 1,
          ),
          moods: ['tired'],
          category: 'pretty',
          condition: 'any',
          minutes: 15,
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
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    long = false;
    await page.setViewportSize(viewport);
    await page.goto('/?place=garden&corner=borrow');
    const preset = page
      .locator('.time-presets')
      .getByRole('button', { name: '15', exact: true });
    await preset.click();
    await expect(preset).toHaveAttribute('aria-pressed', 'true');
    const footer = page.locator('.ticket-stage .experience-footer');
    await expect(footer.locator('button').first()).toBeEnabled();
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const rect = (selector: string) =>
              document.querySelector(selector)!.getBoundingClientRect();
            const dial = rect('.time-dial');
            const presets = rect('.time-presets');
            const panel = rect('.feature-panel');
            const main = document
              .querySelector('.ticket-main')
              ?.getBoundingClientRect();
            const action = document
              .querySelector('.ticket-main .experience-actions')
              ?.getBoundingClientRect();
            if (!main || !action) return false;
            const aligned =
              innerWidth <= 600 ||
              Math.abs(
                dial.x + dial.width / 2 - presets.x - presets.width / 2,
              ) < 1;
            const reachable = [
              ...document.querySelectorAll(
                '.ticket-stage .experience-footer button',
              ),
            ].every((button) => {
              const r = button.getBoundingClientRect();
              return (
                r.top >= panel.top &&
                r.bottom <= panel.bottom &&
                (
                  [
                    [0.1, 0.2],
                    [0.5, 0.5],
                    [0.9, 0.8],
                  ] as const
                ).every(([x, y]) =>
                  button.contains(
                    document.elementFromPoint(
                      r.x + r.width * x,
                      r.y + r.height * y,
                    ),
                  ),
                )
              );
            });
            return (
              aligned &&
              reachable &&
              action.top >= main.top &&
              action.bottom <= main.bottom + 1 &&
              document.documentElement.scrollHeight === innerHeight
            );
          }),
        {
          message: `aligned, unobstructed controls at ${viewport.width}×${viewport.height}`,
        },
      )
      .toBe(true);
    const before = discoveries;
    long = true;
    await footer.locator('button').first().click();
    await expect.poll(() => discoveries).toBeGreaterThan(before);
    await expect
      .poll(() =>
        page
          .locator('.reading-body')
          .evaluate(
            (el) => el.clientHeight >= 50 && el.scrollHeight > el.clientHeight,
          ),
      )
      .toBe(true);
    await footer.locator('button').last().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
