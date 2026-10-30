import { test, expect } from './fixtures';
import { pageEventRoll, seedPageEvent } from './scene-setup';

for (const width of [1440, 390]) {
  test(`calculator ambush, shield, single replica and peaceful release at ${width}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await page.addInitScript((initial) => {
      localStorage.setItem('snh:page-companions:peaceful', 'false');
      let roll = initial;
      Object.defineProperty(window, 'encounterRoll', {
        set: (value: number) => {
          roll = value;
        },
      });
      Math.random = () => roll;
    }, pageEventRoll('calculator-ambush'));
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    const calc = cast.locator('.page-companion[data-kind="calculator"]');
    const weapon = calc.locator('.calculator-weapon');
    await expect(cast).toHaveAttribute('data-event', 'calculator-ambush');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(3300);
    await expect(weapon).toHaveAttribute('data-active', 'false');
    await page.screenshot({
      path: `.cache/previews/calculator-entrance-${width}.png`,
    });
    await page.evaluate(() => {
      (window as unknown as { encounterRoll: number }).encounterRoll = 0.8;
    });
    await page.clock.runFor(2200);
    await expect(cast).toHaveAttribute('data-event-stage', 'battling');
    const overlay = cast.locator('.page-combat-foreground');
    await expect(overlay).toHaveCSS('pointer-events', 'none');
    expect(
      await overlay.evaluate((el) => Number(getComputedStyle(el).zIndex)),
    ).toBeGreaterThan(0);
    for (
      let n = 0;
      n < 25 && (await weapon.getAttribute('data-active')) !== 'true';
      n++
    )
      await page.clock.runFor(50);
    await expect(weapon).toHaveAttribute('data-active', 'true');
    await page.screenshot({
      path: `.cache/previews/calculator-burst-${width}.png`,
    });
    await page.evaluate(() => {
      (window as unknown as { encounterRoll: number }).encounterRoll = 0.1;
    });
    for (
      let n = 0;
      n < 20 &&
      !(await cast.getAttribute('data-active-skills'))?.includes('prism');
      n++
    )
      await page.clock.runFor(150);
    await expect(cast).toHaveAttribute('data-active-skills', /prism/);
    await page.clock.runFor(1000);
    await page.screenshot({
      path: `.cache/previews/calculator-shield-${width}.png`,
    });
    // Select the replica branch explicitly; the new pulse now has higher priority on a low roll.
    await page.evaluate(() => {
      (window as unknown as { encounterRoll: number }).encounterRoll = 0.8;
    });
    for (
      let n = 0;
      n < 30 &&
      !(await cast.getAttribute('data-active-skills'))?.includes('replicas');
      n++
    )
      await page.clock.runFor(400);
    await expect(cast).toHaveAttribute('data-active-skills', /replicas/);
    await expect(cast.locator('.page-replica:visible')).toHaveCount(1);
    await page.screenshot({
      path: `.cache/previews/calculator-replica-${width}.png`,
    });
    await calc.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const r = (await calc.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.clock.runFor(32);
    await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
    for (const kind of ['sprout', 'comet', 'calculator'])
      await expect(
        cast.locator(`.page-companion[data-kind="${kind}"] svg`),
      ).toHaveAttribute('data-expression', 'surprised');
    await page.clock.runFor(1100);
    await page.mouse.up();
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    await expect(cast.locator('.page-replica:visible')).toHaveCount(0);
    await expect(cast).toHaveAttribute('data-active-skills', '');
    await expect(weapon).toHaveAttribute('data-active', 'false');
    expect(
      await overlay.evaluate((el) => {
        const canvas = el as HTMLCanvasElement;
        return canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
          .data.some((v, i) => i % 4 === 3 && v !== 0);
      }),
    ).toBe(false);
    expect(errors).toEqual([]);
  });
}
for (const kind of ['sprout', 'comet', 'pebble']) {
  test(`touching ${kind} ends the tug instead of resuming it`, async ({
    page,
  }) => {
    await seedPageEvent(page, 'brothers-tug');
    await page.clock.install();
    await page.goto('/?place=canvas');
    const cast = page.locator('.page-companions');
    await expect(cast).toHaveAttribute('data-event', 'brothers-tug');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.clock.runFor(7200);
    const person = cast.locator(`.page-companion[data-kind="${kind}"]`);
    await person.evaluate((el) => {
      (el as HTMLElement).style.pointerEvents = 'auto';
    });
    const r = (await person.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.clock.runFor(32);
    await expect(cast).toHaveAttribute('data-event-stage', 'surprised');
    for (const name of ['sprout', 'comet', 'pebble'])
      await expect(
        cast.locator(`.page-companion[data-kind="${name}"] svg`),
      ).toHaveAttribute('data-expression', 'surprised');
    await page.clock.runFor(1100);
    await page.mouse.up();
    await page.clock.runFor(4500);
    await expect(cast).toHaveAttribute('data-phase', 'roam');
    for (const name of ['sprout', 'comet', 'pebble'])
      await expect(
        cast.locator(`.page-companion[data-kind="${name}"]`),
      ).toBeVisible();
  });
}
