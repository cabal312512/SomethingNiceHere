import { test, expect } from './fixtures';

test('cover title has descender clearance and both provided audio files decode', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.entrance h1')).toBeVisible();
  await page.waitForTimeout(1400);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    const clearance = await page
      .locator('.title-line')
      .first()
      .evaluate((line) => {
        const style = getComputedStyle(line);
        return parseFloat(style.paddingBottom) / parseFloat(style.fontSize);
      });
    expect(clearance).toBeGreaterThanOrEqual(0.19);
    await page
      .locator('.entrance-copy')
      .screenshot({ path: `.cache/previews/cover-title-${width}.png` });
  }
  const metadata = await page.evaluate(async () => {
    return Promise.all(
      ['/music/first-light-particles.opus', '/music/vaporware.mp3'].map(
        (src) =>
          new Promise<{ src: string; duration: number; error?: number }>(
            (resolve) => {
              // Real browser decoding, independent of the transport's mocked tests.
              const audio = document.createElement('audio');
              audio.preload = 'metadata';
              audio.onloadedmetadata = () => {
                resolve({ src, duration: audio.duration });
                audio.removeAttribute('src');
                audio.load();
              };
              audio.onerror = () =>
                resolve({ src, duration: 0, error: audio.error?.code });
              audio.src = src;
            },
          ),
      ),
    );
  });
  for (const entry of metadata) {
    expect(entry.error).toBeUndefined();
    expect(entry.duration).toBeGreaterThan(30);
  }
});

test('settings controls the shared delayed player and all three statement buttons request one interlude', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    type TestAudio = EventTarget & {
      src: string;
      volume: number;
      currentTime: number;
      plays: number;
      pauses: number;
    };
    const audio: TestAudio[] = [];
    Object.assign(window, { musicTestAudio: audio });
    window.Audio = class extends EventTarget {
      src = '';
      volume = 1;
      loop = false;
      preload = '';
      currentTime = 0;
      plays = 0;
      pauses = 0;
      constructor() {
        super();
        audio.push(this);
      }
      play() {
        this.plays++;
        return Promise.resolve();
      }
      pause() {
        this.pauses++;
      }
      load() {}
    } as unknown as typeof Audio;
  });
  await page.clock.install();
  await page.goto('/?place=plaza');
  await expect(
    page.getByRole('button', { name: '设置', exact: true }),
  ).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const audio = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          musicTestAudio: {
            src: string;
            volume: number;
            currentTime: number;
            plays: number;
            pauses: number;
            loop: boolean;
          }[];
        }
      ).musicTestAudio.map((a) => ({
        src: a.src,
        volume: a.volume,
        currentTime: a.currentTime,
        plays: a.plays,
        pauses: a.pauses,
        loop: a.loop,
      })),
    );
  expect(await audio()).toEqual([]);
  await page
    .getByRole('button', { name: '设置', exact: true })
    .click({ force: true });
  await page.clock.runFor(1200);
  const toggle = page.getByRole('switch', { name: '背景音乐', exact: true });
  await expect(toggle).toBeChecked();
  await toggle.click({ force: true });
  await expect(toggle).not.toBeChecked();
  await toggle.click({ force: true });
  await page.clock.runFor(100);
  expect((await audio())[0]!.volume).toBe(0);
  await page.clock.runFor(20000);
  expect((await audio())[0]!.volume).toBeCloseTo(0.35);
  expect((await audio())[0]!.loop).toBe(true);
  const beforeBackground = await audio();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(400);
  expect((await audio())[0]!.pauses).toBe(beforeBackground[0]!.pauses);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const dialog = page.getByRole('dialog');
  for (const [index, name] of [
    '代码与依赖',
    '音乐署名',
    '版权声明',
  ].entries()) {
    await page
      .getByRole('button', { name, exact: true })
      .click({ force: true });
    await page.clock.runFor(1000);
    const state = await audio();
    expect(state).toHaveLength(2);
    expect(state[0]!.volume).toBe(0);
    expect(state[1]!.volume).toBeCloseTo(0.35);
    expect(state[1]!.loop).toBe(false);
    expect(state[1]!.plays).toBe(1);
    await page.evaluate(() => {
      (
        window as unknown as { musicTestAudio: { currentTime: number }[] }
      ).musicTestAudio[1]!.currentTime = 22;
    });
    if (index === 1) {
      await expect(dialog).toContainText('Yoiyami');
      await expect(dialog).toContainText('The Cynic Project');
      await expect(
        dialog.getByRole('link', { name: 'CC0 1.0 Universal', exact: true }),
      ).toHaveCount(2);
      await dialog.screenshot({ path: '.cache/previews/music-credits.png' });
    }
    await dialog
      .getByRole('button', { name: '关闭', exact: true })
      .click({ force: true });
    await page.clock.runFor(200);
  }
  expect((await audio())[1]!.currentTime).toBe(22);
  await page.evaluate(() => {
    (
      window as unknown as { musicTestAudio: EventTarget[] }
    ).musicTestAudio[1]!.dispatchEvent(new Event('ended'));
  });
  await page.clock.runFor(100);
  expect((await audio())[0]!.volume).toBeCloseTo(0.35);
  await page
    .getByRole('button', { name: '版权声明', exact: true })
    .click({ force: true });
  await page.clock.runFor(1000);
  expect((await audio())[1]!.plays).toBe(2);
  expect((await audio())[1]!.currentTime).toBe(0);
  expect(errors).toEqual([]);
});
