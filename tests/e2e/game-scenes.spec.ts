import { test, expect } from './fixtures';

test('the default village stays intact, its windmill turns and its toys release on touch', async ({
  page,
}) => {
  await page.goto('/?place=play');
  const reports = await page.evaluate(async (modulePath) => {
    const { Game } = await import(modulePath);
    const reports = [];
    for (const [width, height] of [
      [1014, 526],
      [346, 552],
      [650, 220],
    ]) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = `position:fixed;visibility:hidden;width:${width}px;height:${height}px`;
      document.body.append(canvas);
      const game = new Game(canvas);
      try {
        game.pause('test');
        const original = [...game.entities.values()];
        const rotor = original.find((e) => e.villageRotor);
        const angle = rotor.body.angle;
        const fixtures = original.filter(
          (e) => e.sceneAnchored && e.structure !== rotor.structure,
        );
        const positions = new Map(
          fixtures.map((e) => [e.id, { x: e.body.x, y: e.body.y }]),
        );
        game.pauseReasons.clear();
        for (let i = 0; i < 2400; i++) game.step(1 / 120);
        const count = game.entities.size;
        const drift = Math.max(
          ...fixtures.map((e) => {
            const p = positions.get(e.id)!;
            return Math.hypot(e.body.x - p.x, e.body.y - p.y);
          }),
        );
        const fragments = [...game.entities.values()].filter(
          (e) => e.gen,
        ).length;
        const loose = original.filter(
          (e) => e.structure && !e.body.group,
        ).length;
        const rotation = rotor.body.angle - angle;
        const wall = original.find((e) => e.villagePart === 'wall');
        game.wakeStructure(wall);
        const houseReleases = original
          .filter((e) => e.structure === wall.structure)
          .every((e) => !e.sceneAnchored);
        game.wakeStructure(rotor);
        const windmillReleases = original
          .filter((e) => e.villagePart === 'stem' || e.villageRotor)
          .every((e) => !e.sceneAnchored);
        reports.push({
          width,
          before: original.length,
          count,
          drift,
          fragments,
          loose,
          rotation,
          houseReleases,
          windmillReleases,
        });
      } finally {
        game.dispose();
        canvas.remove();
      }
    }
    return reports;
  }, '/src/features/game/core/game.js');
  for (const report of reports) {
    expect(report.count, `default scene at ${report.width}px`).toBe(
      report.before,
    );
    expect(report.fragments).toBe(0);
    expect(report.loose).toBe(0);
    expect(report.drift).toBeLessThan(0.1);
    expect(report.rotation).toBeGreaterThan(6);
    expect(report.houseReleases).toBe(true);
    expect(report.windmillReleases).toBe(true);
  }
});

test('switching from floating sets gravity before constructing the fairground', async ({
  page,
}) => {
  const request = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith('/core/game.js'),
  );
  await page.goto('/?place=play');
  const modulePath = (await request).url();
  await page.locator('.workshop canvas').waitFor();
  await page.evaluate(async (modulePath) => {
    const { Game } = await import(modulePath);
    const load = Game.prototype.loadPreset;
    Game.prototype.loadPreset = function (
      this: { world: { gravity: number } },
      id: string,
    ) {
      if (id === 'carnival')
        document.documentElement.dataset.fairgroundInitialGravity = String(
          this.world.gravity,
        );
      return load.call(this, id);
    };
  }, modulePath);
  for (const name of ['漂浮', '玩具游乐园']) {
    await page.locator('.workshop-bar .glass-choice').click();
    await page.getByRole('option', { name, exact: true }).click();
  }
  await expect(page.locator('html')).toHaveAttribute(
    'data-fairground-initial-gravity',
    '850',
  );
});

test('carnival assemblies survive a full wheel turn in desktop, portrait and landscape', async ({
  page,
}) => {
  await page.goto('/?place=play');
  const reports = await page.evaluate(async (modulePath) => {
    const { Game } = await import(modulePath);
    const reports = [];
    for (const [width, height] of [
      [1014, 526],
      [346, 552],
      [650, 220],
    ]) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = `position:fixed;visibility:hidden;width:${width}px;height:${height}px`;
      document.body.append(canvas);
      const game = new Game(canvas);
      try {
        game.pause('test');
        // This is the transition that used to initialise the fairground in zero gravity.
        game.setGravity(0, 0);
        game.loadPreset('space');
        game.setGravity(0, 850);
        game.loadPreset('carnival');
        const count = game.entities.size;
        game.pauseReasons.clear();
        for (let i = 0; i < 2400; i++) game.step(1 / 120);
        const entities = [...game.entities.values()];
        reports.push({
          width,
          count,
          after: game.entities.size,
          fragments: entities.filter((e) => e.gen > 0).length,
          looseAssemblyParts: entities.filter(
            (e) => e.structure && !e.body.group,
          ).length,
          finite: entities.every((e) =>
            game
              .bodies(e)
              .every((b: { x: number; y: number; vx: number; vy: number }) =>
                Number.isFinite(b.x + b.y + b.vx + b.vy),
              ),
          ),
        });
      } finally {
        game.dispose();
        canvas.remove();
      }
    }
    return reports;
  }, '/src/features/game/core/game.js');
  for (const report of reports) {
    expect(report.after, `entity count at ${report.width}px`).toBe(
      report.count,
    );
    expect(report.fragments).toBe(0);
    expect(report.looseAssemblyParts).toBe(0);
    expect(report.finite).toBe(true);
  }
});

test('scene interactions stay bounded and release their state when scenes change', async ({
  page,
}) => {
  await page.goto('/?place=play');
  const report = await page.evaluate(async (modulePath) => {
    const { Game } = await import(modulePath);
    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'position:fixed;visibility:hidden;width:900px;height:520px';
    document.body.append(canvas);
    const game = new Game(canvas);
    try {
      game.pause('test');
      game.setGravity(0, 0);
      game.loadPreset('space');
      const velocity = () =>
        [...game.entities.values()].reduce(
          (sum, e) =>
            sum +
            game
              .bodies(e)
              .reduce(
                (sum: number, b: { vx: number; vy: number }) =>
                  sum + Math.hypot(b.vx, b.vy),
                0,
              ),
          0,
        );
      const before = velocity();
      game.sceneTap({ x: 450, y: 350 });
      const puffMovesToys = velocity() > before + 10;
      const strings = game.sceneLinks.length;
      game.setGravity(0, 850);
      game.loadPreset('clay');
      const linksAfterSwitch = game.sceneLinks.length;
      for (let i = 0; i < 25; i++) game.sceneTap({ x: 450, y: 90 });
      const stamps = game.world.soft.length;
      const bodies = game.ownedBodyCount();
      canvas.style.width = '320px';
      canvas.style.height = '400px';
      game.resize();
      const fits = [...game.entities.values()].every((e) =>
        game
          .bodies(e)
          .every(
            (b: { x: number; y: number; mass: number }) =>
              Number.isFinite(b.x + b.y + b.mass) &&
              b.x >= 0 &&
              b.x <= game.W &&
              b.y >= 0 &&
              b.y <= game.H,
          ),
      );
      game.clear();
      return {
        puffMovesToys,
        strings,
        linksAfterSwitch,
        stamps,
        bodies,
        fits,
        afterClear: game.entities.size,
      };
    } finally {
      game.dispose();
      canvas.remove();
    }
  }, '/src/features/game/core/game.js');
  expect(report.puffMovesToys).toBe(true);
  expect(report.strings).toBeGreaterThan(0);
  expect(report.linksAfterSwitch).toBe(0);
  expect(report.stamps).toBeGreaterThan(5);
  expect(report.stamps).toBeLessThanOrEqual(9);
  expect(report.bodies).toBeLessThanOrEqual(420);
  expect(report.fits).toBe(true);
  expect(report.afterClear).toBe(0);
});
