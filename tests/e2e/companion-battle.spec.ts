import { test, expect } from './fixtures';
import { pageEventRoll, seedPageEvent } from './scene-setup';
import type { Page, Locator } from '@playwright/test';
async function waitForStage(
  page: Page,
  cast: Locator,
  stage: string,
  limit = 16000,
) {
  for (let elapsed = 0; elapsed < limit; elapsed += 250) {
    if ((await cast.getAttribute('data-event-stage')) === stage) return;
    await page.clock.runFor(250);
  }
  await expect(cast).toHaveAttribute('data-event-stage', stage);
}

async function seedBattle(page: Page) {
  await page.addInitScript((initial) => {
    localStorage.setItem('snh:page-companions:peaceful', 'false');
    let value = initial;
    Object.defineProperty(window, 'battleRandom', {
      set: (next: number) => {
        value = next;
      },
    });
    Math.random = () => value;
  }, pageEventRoll('companion-battle'));
}

for (const width of [1440, 390]) {
  test(`independent nova and meteor rain overlap and release a screen wave at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await seedBattle(page);
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'companion-battle');
    await expect(cast).toHaveAttribute('data-phase', 'intro');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.evaluate(() => {
      (window as unknown as { battleRandom: number }).battleRandom = 0.3;
    });
    await waitForStage(page, cast, 'clashing');
    await expect(cast).toHaveAttribute('data-active-skills', /nova/);
    await expect(cast).toHaveAttribute('data-active-skills', /meteorstorm/);
    await page.clock.runFor(650);
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-ring-${width}.png`,
    });
    await page.clock.runFor(2200);
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-fast-${width}.png`,
    });
    await page.clock.runFor(1100);
    await page.screenshot({
      path: `.cache/previews/companion-battle-nova-wave-${width}.png`,
    });
    await waitForStage(page, cast, 'battling', 7000);
    expect(errors).toEqual([]);
  });
  test(`rapid crossfire overlaps the leaf ultimate and interaction ends every skill at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await seedBattle(page);
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'companion-battle');
    await expect(cast).toHaveAttribute('data-phase', 'intro');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.evaluate(() => {
      (window as unknown as { battleRandom: number }).battleRandom = 0.8;
    });
    await page.clock.runFor(2600);
    await expect(cast).toHaveAttribute('data-event-stage', 'battling');
    await expect(cast.locator('.page-companion:visible')).toHaveCount(3);
    await page.screenshot({
      path: `.cache/previews/companion-battle-opening-${width}.png`,
    });
    await page.clock.runFor(3100);
    await page.screenshot({
      path: `.cache/previews/companion-battle-seeker-${width}.png`,
    });
    await page.clock.runFor(1600);
    await page.screenshot({
      path: `.cache/previews/companion-battle-burst-${width}.png`,
    });
    await waitForStage(page, cast, 'clashing');
    await expect(cast).toHaveAttribute('data-active-skills', /crossfire/);
    await expect(cast).toHaveAttribute('data-active-skills', /meteorstorm/);
    await page.clock.runFor(650);
    await page.screenshot({
      path: `.cache/previews/companion-battle-starstorm-${width}.png`,
    });
    const fire = cast.locator('.page-companion[data-kind="ember"]');
    await fire.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const rect = (await fire.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
    await expect(cast).toHaveAttribute('data-active-skills', '');
    for (const kind of ['sprout', 'ember', 'comet'])
      await expect(
        cast.locator(`.page-companion[data-kind="${kind}"] svg`),
      ).toHaveAttribute('data-expression', 'surprised');
    await page.screenshot({
      path: `.cache/previews/companion-battle-peace-${width}.png`,
    });
    await page.mouse.up();
    await page.clock.runFor(1300);
    await expect(cast).toHaveAttribute('data-event-stage', 'peaceful');
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await page.clock.runFor(10000);
    await expect(cast).toHaveAttribute('data-event-stage', 'peaceful');
    expect(errors).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test('the star can cross the gacha card during the tug without being projected to its edge', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await seedPageEvent(page, 'brothers-tug');
  await page.clock.install();
  await page.goto('/?place=journal');
  const cast = page.locator('.page-companions');
  await expect(cast).toHaveAttribute('data-event', 'brothers-tug');
  await expect(cast).toHaveAttribute('data-phase', 'intro');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.clock.runFor(5000);
  const gacha = (await page.locator('.j-memory').boundingBox())!;
  const star = cast.locator('.page-companion[data-kind="comet"]');
  await star.evaluate((el) => {
    (el as HTMLElement).style.pointerEvents = 'auto';
  });
  const rect = (await star.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  const target = {
    x: gacha.x + gacha.width / 2,
    y: gacha.y + gacha.height / 2,
  };
  await page.mouse.move(target.x, target.y);
  await page.clock.runFor(64);
  const dragged = (await star.boundingBox())!;
  expect(Math.abs(dragged.x + dragged.width / 2 - target.x)).toBeLessThan(4);
  expect(Math.abs(dragged.y + dragged.height / 2 - target.y)).toBeLessThan(4);
  await page.screenshot({ path: '.cache/previews/tug-over-gacha.png' });
  await page.mouse.up();
});
