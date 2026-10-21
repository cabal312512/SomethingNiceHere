import { test, expect } from './fixtures';
import { seedCoreScene } from './scene-setup';

for (const size of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`underground base has a complete, interactive room at ${size.width}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize(size);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedCoreScene(page, 'burrow');
    await page.goto('/?place=plaza');
    const core = page.locator('.core-world');
    await expect(core).toHaveAttribute('data-scene', 'burrow');
    await expect(core.locator('.core-companion')).toHaveCount(4);
    for (const id of [
      'shelf',
      'mushroom-crate',
      'barrel',
      'seed-sack',
      'jar-mint',
      'stored-mushroom-0',
      'hatch',
      'pendant',
      'table',
      'left-bench',
      'right-bench',
      'left-ledge-0',
      'left-ledge-1',
      'left-book-blue',
      'left-book-coral',
      'left-book-lilac',
      'left-herb-pot',
      'left-watering-can',
      'left-herb-jar',
      'floor-barrel',
      'surface-mushroom',
      'surface-mushroom-lilac',
      'surface-stone',
      'barrel-lower',
    ])
      await expect(core.locator(`[data-core-id="${id}"]`)).toBeVisible();
    await expect(core.locator('[data-core-id="partition"]')).toHaveCount(0);
    await expect(
      core.locator(
        '[data-core-id="surface-pot"], [data-core-id="surface-crate"]',
      ),
    ).toHaveCount(0);
    const frameTop = async (id: string) =>
      (await core
        .locator(`[data-core-id="${id}"] .burrow-picture-frame`)
        .boundingBox())!.y;
    expect(
      Math.abs((await frameTop('base-map')) - (await frameTop('wall-picture'))),
    ).toBeLessThan(1);
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `.cache/previews/burrow-${size.width}.png` });
    if (size.width === 1440) {
      await expect(core.locator('[data-speaker="actor-moss"]')).toContainText(
        '！',
        {
          timeout: 20000,
        },
      );
      await core.screenshot({ path: '.cache/previews/burrow-welcome.png' });
      const lantern = (await core
          .locator('[data-core-id="actor-lantern"]')
          .boundingBox())!,
        crate = (await core
          .locator('[data-core-id="mushroom-crate"]')
          .boundingBox())!;
      expect(lantern.x + lantern.width).toBeLessThan(crate.x);
      const contacts = await core.evaluate((root) => {
        const art = (id: string) => {
          const svg = root.querySelector<SVGSVGElement>(
            `[data-core-id="${id}"] .core-object-art svg`,
          )!;
          const rect = svg.getBoundingClientRect(),
            box = svg.getBBox();
          return {
            top: rect.y + (box.y * rect.height) / 200,
            bottom: rect.y + ((box.y + box.height) * rect.height) / 200,
          };
        };
        return {
          table: art('table'),
          plate: art('plate'),
          mushroom: art('welcome-mushroom'),
        };
      });
      expect(Math.abs(contacts.plate.bottom - contacts.table.top)).toBeLessThan(
        1.5,
      );
      expect(contacts.mushroom.bottom).toBeGreaterThan(contacts.plate.top);
      expect(contacts.mushroom.bottom).toBeLessThan(contacts.plate.bottom + 1);
      const hingeError = await core.evaluate((root) => {
        const svg = root.querySelector<SVGSVGElement>(
          '[data-core-id="hatch"] svg',
        )!;
        const centre = new DOMPoint(16, 100).matrixTransform(
          svg.getScreenCTM()!,
        );
        const pin = root
          .querySelector('.burrow-entry-pivot')!
          .getBoundingClientRect();
        return Math.hypot(
          centre.x - (pin.x + pin.width / 2),
          centre.y - (pin.y + pin.height / 2),
        );
      });
      expect(hingeError).toBeLessThan(1);
      await expect(
        core.locator('[data-core-id="actor-sprout"] .companion-art'),
      ).toHaveAttribute('data-expression', 'glowing');
      await core.screenshot({ path: '.cache/previews/burrow-closing.png' });
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-core-id="hatch"]')
            ?.classList.contains('is-hit'),
        undefined,
        { timeout: 9000 },
      );
      await core.screenshot({ path: '.cache/previews/burrow-door-impact.png' });
    }
    const jar = core.locator('[data-core-id="jar-mint"]'),
      before = (await jar.boundingBox())!,
      shelf = (await core.locator('[data-core-id="shelf"]').boundingBox())!;
    await page.mouse.move(
      before.x + before.width / 2,
      before.y + before.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(before.x - 20, before.y - 30, { steps: 10 });
    const after = (await jar.boundingBox())!;
    expect(after.y).toBeLessThan(before.y - 15);
    await page.mouse.up();
    expect(
      (await core.locator('[data-core-id="shelf"]').boundingBox())!.x,
    ).toBeCloseTo(shelf.x, 0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (size.width === 1440) {
      const lamp = core.locator('[data-core-id="pendant"]'),
        rect = (await lamp.boundingBox())!;
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        rect.x + rect.width / 2 + 45,
        rect.y + rect.height / 2 + 105,
        { steps: 8 },
      );
      await page.waitForTimeout(650);
      await expect(lamp).not.toHaveAttribute('data-detached', 'true');
      await page.waitForTimeout(1250);
      await expect(lamp).toHaveAttribute('data-detached', 'true');
      await page.mouse.up();
      await page.waitForTimeout(350);
      await core.screenshot({ path: '.cache/previews/burrow-broken-lamp.png' });
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [1440, 390]) {
  for (const track of ['welcome', 'doorway'] as const) {
    test(`underground ${track} interaction leaves the other performance running at ${width}px`, async ({
      page,
    }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await seedCoreScene(page, 'burrow');
      await page.clock.install();
      await page.goto('/?place=plaza');
      const core = page.locator('.core-world[data-scene="burrow"]');
      await expect(core).toBeVisible();
      await core.scrollIntoViewIfNeeded();
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      await page.clock.runFor(1800);
      const target = core.locator(
        `[data-core-id="actor-${track === 'welcome' ? 'moss' : 'pebble'}"]`,
      );
      const box = (await target.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await page.clock.runFor(8500);
      await expect(core).toHaveAttribute('data-activity', 'playing');
      if (track === 'welcome') {
        await expect(
          core.locator('[data-core-id="actor-sprout"] .companion-art'),
        ).toHaveAttribute('data-expression', 'glowing');
        const angle = await core
          .locator('[data-core-id="hatch"]')
          .evaluate((node) => {
            const matrix = new DOMMatrix(getComputedStyle(node).transform);
            return Math.abs(Math.atan2(matrix.m12, matrix.m11));
          });
        expect(angle).toBeLessThan(0.1);
      } else {
        await expect(
          core.locator('[data-core-id="actor-moss"] .companion-art'),
        ).toHaveAttribute('data-expression', 'looking');
        await expect(
          core.locator('[data-core-id="actor-lantern"] .companion-art'),
        ).toHaveAttribute('data-expression', 'shy');
      }
    });
  }
}
