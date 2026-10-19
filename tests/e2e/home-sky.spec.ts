import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';
import type { Page } from '@playwright/test';
import { solidCompanionBounds } from './companion-geometry';

async function advanceUntil(
  page: Page,
  ready: () => Promise<boolean>,
  limit = 6000,
) {
  const step = limit > 10000 ? 500 : 200;
  for (let elapsed = 0; elapsed < limit; elapsed += step) {
    if (await ready()) return;
    await page.clock.runFor(step);
  }
  expect(await ready()).toBe(true);
}

async function openSky(page: Page, width = 1440) {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
  await seedCoreScene(page, 'sky');
  await page.clock.install({ time: new Date('2026-10-18T00:00:00Z') });
  await page.goto('/?place=plaza');
  const core = page.locator('.core-world');
  await expect(core).toHaveAttribute('data-scene', 'sky');
  await expect(core.locator('[data-core-id="sky-screen"]')).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  return core;
}

for (const width of [1440, 390])
  test(`sky tour, shared highlights, balloon layout and the star laser work at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const core = await openSky(page, width);
    await page.clock.runFor(650);
    await expect(core.locator('.core-chat')).toHaveText('我来介绍一下吧');
    const overlaps = await core.evaluate((root) => {
      const clouds = [
        ...root.querySelectorAll<HTMLElement>('.core-prop-cloud'),
      ].map((el) => el.getBoundingClientRect());
      return [
        ...root.querySelectorAll<HTMLElement>('.core-prop-sky-balloon'),
      ].some((el) => {
        const r = el.getBoundingClientRect();
        return clouds.some(
          (c) =>
            r.left < c.right &&
            r.right > c.left &&
            r.top < c.bottom &&
            r.bottom > c.top,
        );
      });
    });
    expect(overlaps).toBe(false);
    await advanceUntil(
      page,
      async () =>
        (await page.locator('.plaza-core').getAttribute('data-tour-lit')) ===
        'true',
    );
    await expect(page.locator('.plaza-core')).toHaveAttribute(
      'data-tour-lit',
      'true',
    );
    await expect(core.locator('[data-home-tour="core"]')).toHaveAttribute(
      'data-tour-lit',
      'true',
    );
    await core.screenshot({ path: `.cache/previews/sky-tour-${width}.png` });
    for (const target of [
      'journal',
      'game',
      'relay',
      'canvas',
      'small',
      'settings',
      'pocket',
    ]) {
      await advanceUntil(
        page,
        async () =>
          (await core
            .locator(`[data-home-tour="${target}"]`)
            .getAttribute('data-tour-lit')) === 'true',
      );
      await expect(
        core.locator(`[data-home-tour="${target}"]`),
      ).toHaveAttribute('data-tour-lit', 'true');
      const selector =
        target === 'pocket' ? '.pocket-button' : `.plaza-${target}`;
      await expect(page.locator(selector)).toHaveAttribute(
        'data-tour-lit',
        'true',
      );
      if (target === 'canvas') {
        await expect(core.locator('.core-chat')).toHaveText(
          '这个是全服共用的实时画布',
        );
        await advanceUntil(
          page,
          async () =>
            (await core.locator('.core-chat').allTextContents()).join('') ===
            '不要搞破坏哦',
        );
      }
    }
    await advanceUntil(
      page,
      async () =>
        (await core.locator('[data-core-id="actor-comet"]').count()) > 0,
    );
    await page.clock.runFor(900);
    await expect(core.locator('[data-core-id="actor-comet"]')).toBeVisible();
    await core.screenshot({ path: `.cache/previews/sky-laser-${width}.png` });
    await page.clock.runFor(4000);
    await expect(core).toHaveAttribute('data-activity', 'done');
    await expect(core.locator('[data-core-id="sky-screen"]')).toHaveCount(0);
    await expect(core.locator('[data-core-id="actor-comet"]')).toHaveCount(0);
    await expect(page.locator('[data-tour-lit="true"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

test('interrupting the glass introduction removes highlights and prevents the star entrance', async ({
  page,
}) => {
  test.setTimeout(90000);
  const core = await openSky(page);
  await page.clock.runFor(3500);
  await core.locator('[data-core-id="sky-screen"]').press('ArrowDown');
  await expect(core).toHaveAttribute('data-activity', 'interrupted');
  await expect(core.locator('.core-chat')).toHaveText('啊');
  await expect(page.locator('[data-tour-lit="true"]')).toHaveCount(0);
  await page.clock.runFor(32000);
  await expect(core.locator('[data-core-id="actor-comet"]')).toHaveCount(0);
});

test('the star can be caught before it leaves and remains in the core scene', async ({
  page,
}) => {
  test.setTimeout(90000);
  const core = await openSky(page);
  await advanceUntil(
    page,
    async () =>
      (await core.locator('[data-core-id="actor-comet"]').count()) > 0,
    35000,
  );
  await page.clock.runFor(900);
  const star = core.locator('[data-core-id="actor-comet"]');
  await expect(star).toBeVisible();
  const box = (await star.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(core.locator('.core-chat')).toHaveText('被逮到了..');
  await expect(star.locator('svg')).toHaveAttribute(
    'data-expression',
    'disappointed',
  );
  await page.mouse.move(box.x - 35, box.y + 40);
  await page.mouse.up();
  await page.clock.runFor(7000);
  await expect(star).toBeVisible();
  await expect(core).toHaveAttribute('data-activity', 'done');
});

test('the homepage sprout transfers once, respects both scene boundaries and returns without a duplicate', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.addInitScript(() => {
    Math.random = () => 0.1;
  });
  await page.clock.install({ time: new Date('2026-10-18T00:00:00Z') });
  await page.goto('/?place=plaza');
  const core = page.locator('.core-world'),
    inside = core.locator('[data-core-id="actor-sprout"]'),
    outside = page.locator(
      '.page-companions[data-page="plaza"] [data-kind="sprout"]',
    );
  await expect(core).toHaveAttribute('data-scene', 'meadow');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await advanceUntil(page, async () => await outside.isVisible(), 48000);
  await page.clock.runFor(600);
  await expect(outside).toBeVisible();
  await expect(inside).toBeHidden();
  for (const selector of ['.journal-entry', '.settings-entrance']) {
    const card = (await page.locator(selector).boundingBox())!,
      start = (await outside.boundingBox())!;
    await page.mouse.move(
      start.x + start.width / 2,
      start.y + start.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
    await page.clock.runFor(120);
    await page.mouse.up();
    await page.clock.runFor(32);
    await expect(outside.locator(':scope > svg')).toHaveCSS(
      'pointer-events',
      'visiblepainted',
    );
    const onCard = (await outside.boundingBox())!;
    await page.mouse.move(
      onCard.x + onCard.width / 2,
      onCard.y + onCard.height / 2,
    );
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(
      page.locator('.page-companions[data-page="plaza"]'),
    ).toHaveAttribute('data-presence', 'held');
    await page.mouse.up();
    await expect(core).toBeVisible();
  }
  for (const selector of ['.plaza-core', '.game-entry-stage']) {
    const r = (await page.locator(selector).boundingBox())!,
      actor = (await outside.boundingBox())!;
    await page.mouse.move(
      actor.x + actor.width / 2,
      actor.y + actor.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.clock.runFor(200);
    const held = await outside.evaluate(solidCompanionBounds);
    expect(
      held.right <= r.x + 3 ||
        held.left >= r.x + r.width - 3 ||
        held.bottom <= r.y + 3 ||
        held.top >= r.y + r.height - 3,
    ).toBe(true);
    await page.mouse.up();
    await page.clock.runFor(50);
    await expect(
      page.locator('.page-companions[data-page="plaza"]'),
    ).toHaveAttribute('data-presence', 'outside');
  }
  await page.screenshot({ path: '.cache/previews/home-sprout-outside.png' });
  await advanceUntil(page, async () => await inside.isVisible(), 32000);
  await expect(inside).toBeVisible();
  await expect(outside).toBeHidden();
});
