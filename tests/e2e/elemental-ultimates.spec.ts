import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';
import { capturePageWorld } from './page-world';
import type { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';

for (const width of [1440, 390]) {
  test(`health-protected leaf still flashes and reacts to a calculator bullet at ${width}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'companion-battle');
    await page.clock.install();
    await page.goto('/?place=journal');
    const layer = page.locator('.page-companions');
    await expect(layer).toHaveAttribute('data-event', 'companion-battle');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await page.clock.runFor(2300);
    await page.mouse.click(10, 10);
    await page.clock.runFor(900);
    await capturePageWorld(page);
    const before = await page.evaluate(() => {
      const world = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      const leaf = world.actors.find((a) => a.kind === 'sprout')!;
      const calc = world.actors.find((a) => a.kind === 'calculator')!;
      const encounter = world.encounter!,
        combat = encounter.combat;
      combat.shields.clear();
      combat.prisms.clear();
      const unit = combat.calculators.unit({
        ...calc.body,
        kind: calc.kind,
        id: calc.kind,
        size: calc.size,
        team: 1,
      });
      unit.bolts.clear();
      const from = { x: leaf.body.x - leaf.size * 0.6, y: leaf.body.y };
      unit.bolts.launch(from, leaf.body, calc.size, world.time, from, {
        shockProbability: 0,
        random: () => 0.9,
      });
      const bolt = unit.bolts.bolts.at(-1)!;
      bolt.owner = 'calculator';
      bolt.team = 1;
      return { hp: encounter.vitality.get('sprout')!.hp, time: world.time };
    });
    await page.clock.runFor(32);
    const leaf = layer.locator('.page-companion[data-kind="sprout"]');
    await expect(leaf).toHaveClass(/is-hit/);
    await expect(leaf.locator('svg')).toHaveAttribute(
      'data-expression',
      'hurt',
    );
    const after = await page.evaluate(() => {
      const world = Reflect.get(
        window,
        'pageCompanionTestWorld',
      ) as PageCompanionWorld;
      const combat = world.encounter!.combat;
      return {
        hp: world.encounter!.vitality.get('sprout')!.hp,
        flash: combat.flashUntil('sprout'),
        impact: combat.calculators.units
          .get('calculator')!
          .bolts.impacts.some((hit) => hit.entity === 'sprout'),
      };
    });
    expect(after.hp).toBe(before.hp);
    expect(after.flash).toBeGreaterThan(before.time);
    expect(after.impact).toBe(true);
    expect(errors).toEqual([]);
  });
}

for (const width of [1440, 390]) {
  test(`invisible 16px corner summons only an eligible encounter at ${width}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seedPageEvent(page, 'companion-battle');
    await page.clock.install();
    await page.goto('/?place=journal');
    const layer = page.locator('.page-companions'),
      button = layer.locator('.page-corner-summon');
    await expect(layer).toHaveAttribute('data-event', 'companion-battle');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await expect(button).toBeDisabled();
    await expect(button).toHaveCSS('pointer-events', 'none');
    await page.clock.runFor(2300);
    await expect(button).toBeEnabled();
    expect(await button.boundingBox()).toEqual({
      x: 0,
      y: 0,
      width: 16,
      height: 16,
    });
    await expect(button).toHaveCSS('opacity', '0');
    await page.mouse.click(10, 10);
    await page.clock.runFor(900);
    await expect(layer).toHaveAttribute('data-encounter', 'battling');
    await expect(
      layer.locator('.page-companion[data-kind="calculator"]'),
    ).toBeVisible();
    await expect(button).toBeDisabled();
    await expect(button).toHaveCSS('pointer-events', 'none');
    expect(errors).toEqual([]);
  });
}

test('unsupported visit has no active calculator corner', async ({ page }) => {
  await seedPageEvent(page, 'catch-a-star');
  await page.goto('/?place=journal');
  await expect(page.locator('.page-companions')).toHaveAttribute(
    'data-event',
    'catch-a-star',
  );
  await expect(page.locator('.page-corner-summon')).toHaveCount(0);
});

test('paralysis cancels a live meteor storm, shows sustained pain and electricity, and lets the leaf fall', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seedPageEvent(page, 'companion-battle');
  await page.clock.install();
  await page.goto('/?place=journal');
  const layer = page.locator('.page-companions');
  await expect(layer).toHaveAttribute('data-event', 'companion-battle');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.clock.runFor(2000);
  await page.mouse.click(10, 10);
  await page.clock.runFor(900);
  await capturePageWorld(page);
  const before = await page.evaluate(() => {
    const world = Reflect.get(
      window,
      'pageCompanionTestWorld',
    ) as PageCompanionWorld;
    const leaf = world.actors.find((a) => a.kind === 'sprout')!;
    Object.assign(leaf.body, { x: 200, y: 120, vx: 100, vy: -100 });
    const sample = {
      ...leaf.body,
      id: 'sprout',
      kind: 'sprout' as const,
      team: 0,
      size: leaf.size,
    };
    const combat = world.encounter!.combat;
    combat.meteors.start(sample, world.time - 2200);
    combat.step(0.016, world.time, [sample], [], () => 0.6, {
      width: innerWidth,
      height: innerHeight,
    });
    const stars = combat.meteors.meteors.length;
    combat.paralyze(sample, world.time);
    // This direct skill injection bypasses the session's normal sample-to-body commit.
    Object.assign(leaf.body, { vx: sample.vx, vy: sample.vy });
    return { y: leaf.body.y, stars, remaining: combat.meteors.circles.length };
  });
  expect(before.stars).toBeGreaterThan(0);
  expect(before.remaining).toBe(0);
  await page.clock.runFor(240);
  const leaf = layer.locator('.page-companion[data-kind="sprout"]');
  await expect(leaf).toHaveAttribute('data-paralyzed', 'true');
  await expect(leaf.locator('svg')).toHaveAttribute('data-expression', 'hurt');
  const falling = await page.evaluate(() => {
    const world = Reflect.get(
      window,
      'pageCompanionTestWorld',
    ) as PageCompanionWorld;
    return world.actors.find((a) => a.kind === 'sprout')!.body.y;
  });
  expect(falling).toBeGreaterThan(before.y);
  await page.clock.runFor(2000);
  await expect(leaf.locator('svg')).toHaveAttribute('data-expression', 'hurt');
  await page.screenshot({ path: '.cache/elemental-skills/paralysis-page.png' });
  await page.clock.runFor(3900);
  await expect(leaf).toHaveAttribute('data-paralyzed', 'false');
  expect(errors).toEqual([]);
});
