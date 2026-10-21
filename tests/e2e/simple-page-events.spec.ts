import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';

test.use({ hasTouch: true });

test('a pudding greets from a card and remains draggable after the greeting', async ({
  page,
}) => {
  await seedPageEvent(page, 'pudding-hello');
  await page.goto('/?place=canvas');
  const cast = page.locator('.page-companions');
  await expect(cast).toHaveAttribute('data-phase', 'roam');
  await expect(cast.locator('.page-companion-chat')).toHaveText('我在这里！');
  const pudding = cast.locator('.page-companion[data-kind="pudding"]');
  const box = (await pudding.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(1100, 200);
  await page.mouse.up();
  await expect(cast.locator('.page-encounter-test')).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`the star evades 100 times, can finally be caught and disappears after exploding at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await seedPageEvent(page, 'catch-a-star');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    const star = cast.locator('.page-companion[data-kind="comet"]');
    const speech = cast.locator('.page-companion-chat[data-kind="comet"]');
    await expect(speech).toHaveText('来抓我');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 600));
    for (let n = 0; n < 100; n++) {
      const box = (await star.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height * 0.55;
      if (width < 700) await page.touchscreen.tap(x, y);
      else await page.mouse.move(x, y);
      await page.clock.runFor(280);
    }
    await expect(cast).toHaveAttribute('data-event-stage', 'tired');
    const box = (await star.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.55);
    await page.mouse.down();
    await page.clock.runFor(32);
    await expect(speech).toHaveText('你真有毅力。');
    await expect(star.locator('svg')).toHaveAttribute(
      'data-expression',
      'hurt',
    );
    await page.mouse.move(Math.min(width - 40, box.x + 80), box.y + 50);
    await page.mouse.up();
    await page.clock.runFor(2000);
    await expect(cast).toHaveAttribute('data-event-stage', 'exploding');
    await expect(star).toBeHidden();
    await expect(star).toHaveAttribute('data-hp', '0');
    await page.clock.runFor(1700);
    await expect(cast).toHaveAttribute('data-event-stage', 'gone');
    await expect(star).toBeHidden();
    await expect(cast.locator('.page-encounter-test')).toHaveCount(0);
  });
}

test('a quiet pair follows its supporting card within the next frames without teleporting to another card', async ({
  page,
}) => {
  await seedPageEvent(page, 'quiet-pair');
  await page.clock.install();
  await page.goto('/?place=canvas');
  const cast = page.locator('.page-companions');
  await expect(cast).toHaveAttribute('data-event-stage', 'together');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const fire = cast.locator('.page-companion[data-kind="ember"]');
  const before = (await fire.boundingBox())!;
  await page.evaluate(
    ({ x, y }) => {
      const cards = [
        ...document.querySelectorAll<HTMLElement>(
          '.canvas-main-card,.canvas-toolbox',
        ),
      ];
      const support = cards
        .filter((card) => {
          const r = card.getBoundingClientRect();
          return x > r.left && x < r.right;
        })
        .sort(
          (a, b) =>
            Math.abs(a.getBoundingClientRect().top - y) -
            Math.abs(b.getBoundingClientRect().top - y),
        )[0]!;
      support.style.transform = 'translate(20px, 35px)';
    },
    { x: before.x + before.width / 2, y: before.y + before.height },
  );
  await page.clock.runFor(64);
  const after = (await fire.boundingBox())!;
  expect(after.x - before.x).toBeCloseTo(20, 0);
  expect(after.y - before.y).toBeCloseTo(35, 0);
  await expect(cast).toHaveAttribute('data-event-stage', 'together');
});
