import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { summonCalculator } from './page-world';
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
    await expect(
      page.getByRole('button', { name: '三人大战', exact: true }),
    ).toHaveCount(0);
    await page.clock.runFor(2000);
    await expect(
      page.getByRole('button', { name: '召来小电', exact: true }),
    ).toHaveCSS('opacity', '0');
    expect(await summonCalculator(page, true)).toBe(true);
    await page.clock.runFor(650);
    await expect(layer).toHaveAttribute('data-encounter', 'battling');
    await expect(
      layer.locator('.page-companion[data-kind="comet"]'),
    ).toBeVisible();
    await page.evaluate(() => {
      const world = Reflect.get(window, 'pageCompanionTestWorld') as PageWorld;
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
      const world = Reflect.get(window, 'pageCompanionTestWorld') as PageWorld;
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
