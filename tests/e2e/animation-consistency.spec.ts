import { test, expect } from './fixtures';

for (const width of [1440, 390]) {
  test(`full animations stay active across system motion preferences at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    // The OS preference is deliberately emulated only here to guard against reintroducing a second mode.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?place=plaza');
    const gear = page.locator('.settings-main-gear');
    await expect(gear).toBeAttached();
    const read = () =>
      gear.evaluate((node) => {
        const style = getComputedStyle(node);
        return {
          name: style.animationName,
          duration: style.animationDuration,
          state: style.animationPlayState,
        };
      });
    await expect
      .poll(read)
      .toEqual({
        name: 'settings-gear-turn',
        duration: '26s',
        state: 'running',
      });
    const core = await page.locator('.core-world').elementHandle();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect
      .poll(read)
      .toEqual({
        name: 'settings-gear-turn',
        duration: '26s',
        state: 'running',
      });
    expect(await core!.evaluate((node) => node.isConnected)).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}
