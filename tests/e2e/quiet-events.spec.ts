import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import type { Page, Locator } from '@playwright/test';

async function expectGroundRoaming(page: Page, actor: Locator) {
  const heights = new Set<number>(),
    faces = new Set<string>();
  for (let n = 0; n < 24; n++) {
    await page.clock.runFor(500);
    const sample = await actor.evaluate((el) => ({
      y: Math.round(el.getBoundingClientRect().y),
      face: el.querySelector('svg')!.getAttribute('data-expression')!,
    }));
    heights.add(sample.y);
    faces.add(sample.face);
  }
  expect(heights.size).toBeGreaterThan(3);
  expect(faces.size).toBeGreaterThan(1);
}

for (const width of [1440, 390]) {
  for (const kind of ['ember', 'plum'] as const) {
    test(`quiet pair keeps ${kind} where a short drag ends at ${width}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
      await seedPageEvent(page, 'quiet-pair');
      await page.clock.install();
      await page.goto('/?place=canvas');
      const cast = page.locator('.page-companions');
      await expect(cast).toHaveAttribute('data-event-stage', 'together');
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      const actor = cast.locator(`.page-companion[data-kind="${kind}"]`);
      const original = (await actor.boundingBox())!;
      await page.mouse.move(
        original.x + original.width / 2,
        original.y + original.height / 2,
      );
      await page.mouse.down();
      const dropX = original.x < width / 2 ? width - 70 : 70;
      await page.mouse.move(dropX, 100);
      await page.clock.runFor(64);
      await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
      const held = (await actor.boundingBox())!;
      await page.mouse.up();
      await page.clock.runFor(32);
      const released = (await actor.boundingBox())!;
      expect(Math.abs(released.x - held.x)).toBeLessThan(8);
      expect(Math.abs(released.x - original.x)).toBeGreaterThan(width * 0.25);
      await page.clock.runFor(1000);
      await expect(cast).toHaveAttribute('data-phase', 'roam');
    });
  }
  test(`lantern and moss wait and release together at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'lantern-walk');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'lantern-walk');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(4300);
    await expect(cast).toHaveAttribute('data-event-stage', 'first-wait');
    await page.clock.runFor(5700);
    await expect(cast).toHaveAttribute('data-event-stage', 'second-wait');
    const lamp = cast.locator('.page-companion[data-kind="lantern"]'),
      moss = cast.locator('.page-companion[data-kind="moss"]');
    await expect(lamp).toBeVisible();
    await expect(moss).toBeVisible();
    await page.screenshot({
      path: `.cache/previews/lantern-walk-${width}.png`,
    });
    await moss.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const box = (await moss.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
    await expect(lamp.locator('svg.companion-art')).toHaveAttribute(
      'data-expression',
      'surprised',
    );
    await page.clock.runFor(1000);
    await page.mouse.up();
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await expectGroundRoaming(page, moss);
  });
  test(`quiet pair shares a card edge without drifting at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'quiet-pair');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'quiet-pair');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const positions = () =>
      cast.locator('.page-companion').evaluateAll((nodes) =>
        nodes.map((el) => {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          return { x: m.m41, y: m.m42 };
        }),
      );
    const before = await positions();
    await page.clock.runFor(5500);
    expect(await positions()).toEqual(before);
    const together = await cast.evaluate((root) => {
      const people = [
        ...root.querySelectorAll<HTMLElement>('.page-companion'),
      ].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, foot: r.y + r.height * 0.87 };
      });
      return [
        ...document.querySelectorAll('.canvas-main-card,.canvas-toolbox'),
      ].some((el) => {
        const r = el.getBoundingClientRect();
        return people.every(
          (p) => p.x > r.left && p.x < r.right && Math.abs(p.foot - r.top) < 5,
        );
      });
    });
    expect(together).toBe(true);
    await page.screenshot({ path: `.cache/previews/quiet-pair-${width}.png` });
    const fire = cast.locator('.page-companion[data-kind="ember"]');
    await fire.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const box = (await fire.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(64);
    await expect(
      cast.locator('.page-companion[data-kind="plum"] svg.companion-art'),
    ).toHaveAttribute('data-expression', 'surprised');
    await page.clock.runFor(1000);
    await page.mouse.up();
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await expectGroundRoaming(
      page,
      cast.locator('.page-companion[data-kind="plum"]'),
    );
  });
}

test('the same preference blocks all external page casts, homepage travel, and statement visitors', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem('snh:page-companions:blocked', 'true'),
  );
  for (const place of [
    'plaza',
    'journal',
    'play',
    'canvas',
    'garden',
    'relay',
    'pocket',
  ]) {
    await page.goto('/?place=' + place);
    await expect(page.locator('#main-content')).toBeVisible();
    await expect(page.locator('.page-companions')).toHaveCount(0);
  }
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await expect(
    page.getByRole('switch', { name: '阻止伙伴进入页面', exact: true }),
  ).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: '代码与依赖', exact: true }).click();
  await expect(page.locator('.statement-dialog')).toBeVisible();
  await expect(page.locator('.statement-companions')).toHaveCount(0);
});
