import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import type { PageCompanionWorld as PageWorld } from '../../apps/web/src/features/companions/page-companions/world';

for (const width of [1440, 390]) {
  test(`summoning an intruder during the three-way event leaves no reticle after death at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'companion-battle');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'companion-battle');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    // Capture only this test's simulation through its existing summon method.
    await page.evaluate(async () => {
      const source = '/src/features/companions/page-companions/world.ts';
      const { PageCompanionWorld } = await import(source);
      const summon = PageCompanionWorld.prototype.spawnCalculator;
      PageCompanionWorld.prototype.spawnCalculator = function (
        this: PageWorld,
        ...args: Parameters<PageWorld['spawnCalculator']>
      ) {
        Reflect.set(window, 'retirementTestWorld', this);
        return summon.apply(this, args);
      };
    });
    await expect(
      page.getByRole('button', { name: '三人大战', exact: true }),
    ).toHaveCount(0);
    await page.clock.runFor(2000);
    await expect(
      page.getByRole('button', { name: '召来小电', exact: true }),
    ).toBeEnabled();
    await page.getByRole('button', { name: '召来小电', exact: true }).click();
    await page.clock.runFor(650);
    await expect(layer).toHaveAttribute('data-encounter', 'battling');
    await expect(layer.locator('[data-kind="comet"]')).toBeVisible();
    await page.evaluate(() => {
      const world = Reflect.get(window, 'retirementTestWorld') as PageWorld;
      const sample = (kind: 'comet' | 'calculator', team: number) => {
        const a = world.actors.find((a) => a.kind === kind)!;
        return {
          kind,
          team,
          size: a.size,
          x: a.body.x,
          y: a.body.y,
          vx: 0,
          vy: 0,
        };
      };
      world.encounter!.combat.dashes.clear();
      world.encounter!.combat.dashes.start(
        sample('comet', 0),
        sample('calculator', 1),
        world.time,
        true,
      );
    });
    await page.clock.runFor(64);
    const foreground = layer.locator('canvas.page-combat-foreground');
    const pixels = () =>
      foreground.evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
        return count;
      });
    expect(await pixels()).toBeGreaterThan(0);
    await page.evaluate(() => {
      const world = Reflect.get(window, 'retirementTestWorld') as PageWorld;
      const encounter = world.encounter!;
      encounter.combat.shields.clear();
      encounter.combat.prisms.clear();
      for (const kind of ['comet', 'calculator'])
        encounter.vitality.apply(
          kind,
          { kind: 'collision', amount: 1e6 },
          world.time,
        );
    });
    await page.clock.runFor(2400);
    await expect(layer).toHaveAttribute('data-encounter', 'idle');
    expect(await pixels()).toBe(0);
  });
}
