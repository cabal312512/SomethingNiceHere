import { test, expect } from './fixtures';

test('garden and fairground fixtures have room around neighbouring structures across aspect ratios', async ({
  page,
}) => {
  await page.goto('/?place=play');
  const reports = await page.evaluate(async () => {
    const gamePath = '/src/features/game/core/game.js',
      physicsPath = '/src/features/game/core/physics.js';
    const { Game } = await import(gamePath);
    const { Physics } = await import(physicsPath);
    const reports = [];
    for (const [width, height] of [
      [1014, 526],
      [346, 552],
      [650, 220],
    ]) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText =
        'position:fixed;visibility:hidden;width:' +
        width +
        'px;height:' +
        height +
        'px';
      document.body.append(canvas);
      const game = new Game(canvas);
      game.pause('test');
      try {
        for (const scene of ['welcome', 'carnival']) {
          game.loadPreset(scene);
          game.pauseReasons.clear();
          let contacts = 0;
          for (let n = 0; n <= 2400; n++) {
            if (n % 240 === 0) {
              const fixtures = [...game.entities.values()].filter(
                (e) => e.sceneAnchored,
              );
              for (let a = 0; a < fixtures.length; a++)
                for (let b = a + 1; b < fixtures.length; b++) {
                  const first = fixtures[a],
                    second = fixtures[b];
                  if (
                    first.structure === second.structure ||
                    game.villageConnections?.get(first.structure) ===
                      second.structure
                  )
                    continue;
                  if (
                    (Physics.contact(first.body, second.body)?.depth ?? 0) > 1
                  )
                    contacts++;
                }
            }
            if (n < 2400) game.step(1 / 120);
          }
          reports.push({ width, scene, contacts });
        }
      } finally {
        game.dispose();
        canvas.remove();
      }
    }
    return reports;
  });
  for (const report of reports)
    expect(report.contacts, report.scene + ' at ' + report.width + 'px').toBe(
      0,
    );
});

test('the opening breaks only the balloon, furniture stays intact and releases on touch', async ({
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
          (e) =>
            e.sceneAnchored &&
            e.structure !== rotor.structure &&
            !e.structure.startsWith('village-balloon'),
        );
        const positions = new Map(
          fixtures.map((e) => [e.id, { x: e.body.x, y: e.body.y }]),
        );
        game.pauseReasons.clear();
        let peakFragments = 0;
        for (let i = 0; i < 2400; i++) {
          game.step(1 / 120);
          if (i % 120 === 0)
            peakFragments = Math.max(
              peakFragments,
              [...game.entities.values()].filter((e) => e.gen > 0).length,
            );
        }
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
        const loose = fixtures.filter((e) => !e.body.group).length;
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
          peakFragments,
          loose,
          rotation,
          houseReleases,
          windmillReleases,
          balloonBroken: game.actorWorld.cues.has('balloon-broken'),
          actors: game.actorWorld.actors.length,
        });
      } finally {
        game.dispose();
        canvas.remove();
      }
    }
    return reports;
  }, '/src/features/game/core/game.js');
  for (const report of reports) {
    expect(report.balloonBroken, `opening at ${report.width}px`).toBe(true);
    expect(report.actors).toBe(7);
    expect(report.peakFragments).toBeGreaterThan(0);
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
  await page.locator('.workshop-stage canvas').waitFor();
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
    await page
      .locator('.workshop-scene-grid')
      .getByRole('button', { name, exact: true })
      .click();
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
        const swings = new Map(
          [...game.entities.values()]
            .filter((e) => e.buildDetail?.role === 'swing-seat')
            .map((e) => [e.id, { x: e.body.x, y: e.body.y }]),
        );
        game.pauseReasons.clear();
        for (let i = 0; i < 2400; i++) game.step(1 / 120);
        const entities = [...game.entities.values()];
        reports.push({
          width,
          count,
          swings: swings.size,
          swingsMoved: entities.filter(
            (e) =>
              swings.has(e.id) &&
              Math.hypot(
                e.body.x - swings.get(e.id)!.x,
                e.body.y - swings.get(e.id)!.y,
              ) > 5,
          ).length,
          swingTilt: Math.max(
            0,
            ...entities
              .filter((e) => swings.has(e.id))
              .map((e) => Math.abs(e.body.angle)),
          ),
          floatingFlowerOrMushroom: entities.some(
            (e) =>
              e.eggPart?.type === 'flower' || e.eggPart?.type === 'mushroom',
          ),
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
    expect(report.swings).toBe(3);
    expect(report.swingsMoved).toBeGreaterThan(0);
    expect(report.swingTilt).toBeLessThan(0.001);
    expect(report.floatingFlowerOrMushroom).toBe(false);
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

test('castle stays built and the floating opening tears one jelly into two playable halves', async ({
  page,
}) => {
  await page.goto('/?place=play');
  await page.locator('.workshop-stage canvas').waitFor();
  const reports = await page.evaluate(async (path) => {
    const { Game } = await import(path),
      reports = [];
    for (const [width, height] of [
      [1014, 526],
      [346, 552],
      [650, 220],
    ]) {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = `position:fixed;visibility:hidden;width:${width}px;height:${height}px`;
      document.body.append(canvas);
      const game = new Game(canvas);
      game.pause('test');
      try {
        game.loadPreset('castle');
        const original = [...game.entities.values()].filter(
            (e) => e.sceneCastle,
          ),
          positions = original.map((e) => ({ x: e.body.x, y: e.body.y }));
        game.pauseReasons.clear();
        for (let n = 0; n < 3600; n++) game.step(1 / 120);
        const castleIntact = original.every(
          (e, n) =>
            game.entities.has(e.id) &&
            e.sceneAnchored &&
            Math.hypot(e.body.x - positions[n]!.x, e.body.y - positions[n]!.y) <
              0.01,
        );
        game.wakeStructure(original[0]);
        const canRelease = original.every(
          (e) => !e.sceneAnchored && !e.body.static,
        );
        game.setGravity(0, 0);
        game.loadPreset('space');
        const moon = [...game.entities.values()].find(
          (e) => e.sceneToy === 'moon',
        );
        const origin = { x: moon.soft.center.x, y: moon.soft.center.y };
        let centerDrift = 0;
        const lines: string[] = [];
        for (let n = 0; n < 960; n++) {
          game.step(1 / 120);
          if (game.entities.has(moon.id))
            centerDrift = Math.max(
              centerDrift,
              Math.hypot(
                moon.soft.center.x - origin.x,
                moon.soft.center.y - origin.y,
              ),
            );
          for (const e of game.actorWorld.actors)
            if (e.actor.bubble && !lines.includes(e.actor.bubble))
              lines.push(e.actor.bubble);
        }
        const halves = [...game.entities.values()].filter(
            (e) => e.sceneToy === 'floating-half',
          ),
          grips = game.grips.size,
          releasedAndFlying = game.actorWorld.actors.every(
            (e: { actor: { scriptPose?: unknown; scatterUntil: number } }) =>
              !e.actor.scriptPose && e.actor.scatterUntil > game.time,
          );
        const finite = game.world.bodies.every(
          (b: { x: number; y: number; vx: number; vy: number }) =>
            Number.isFinite(b.x + b.y + b.vx + b.vy),
        );
        game.loadPreset('space');
        for (let n = 0; n < 350; n++) game.step(1 / 120);
        game.actorWorld.interact(game.actorWorld.actors[0], 'grab');
        const interrupted =
          game.actorWorld.opening.finished && game.grips.size === 0;
        game.loadPreset('welcome');
        const sprout = game.actorWorld.actors.find(
          (e: { actorKind: string }) => e.actorKind === 'sprout',
        );
        game.damage(
          sprout,
          100000,
          { x: sprout.body.x, y: sprout.body.y },
          'bomb',
        );
        const killable = !game.entities.has(sprout.id);
        game.clear();
        reports.push({
          width,
          castleIntact,
          canRelease,
          halves: halves.length,
          grips,
          finite,
          centerDrift,
          releasedAndFlying,
          lines,
          interrupted,
          killable,
          empty: game.entities.size === 0,
        });
      } finally {
        game.dispose();
        canvas.remove();
      }
    }
    return reports;
  }, '/src/features/game/core/game.js');
  for (const r of reports) {
    expect(r.castleIntact, `castle at ${r.width}px`).toBe(true);
    expect(r.canRelease).toBe(true);
    expect(r.halves).toBe(2);
    expect(r.grips).toBe(0);
    expect(r.finite).toBe(true);
    expect(r.centerDrift).toBeLessThan(0.1);
    expect(r.releasedAndFlying).toBe(true);
    expect(r.lines).toEqual(['我抓住这里', '一起用力！']);
    expect(r.interrupted).toBe(true);
    expect(r.killable).toBe(true);
    expect(r.empty).toBe(true);
  }
});

test('all nine scenes continue simulating and rendering after their opening cues', async ({
  page,
}) => {
  await page.goto('/?place=play');
  await page.locator('.workshop-stage canvas').waitFor();
  const reports = await page.evaluate(async (path) => {
    const { Game } = await import(path);
    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'position:fixed;visibility:hidden;width:1000px;height:540px';
    document.body.append(canvas);
    const game = new Game(canvas),
      reports = [];
    game.pause('test');
    try {
      for (const scene of [
        'welcome',
        'glass',
        'jelly',
        'balls',
        'castle',
        'space',
        'clay',
        'orbit',
        'carnival',
      ]) {
        game.setGravity(0, ['space', 'orbit'].includes(scene) ? 0 : 850);
        game.loadPreset(scene);
        game.pauseReasons.clear();
        let worstStep = 0;
        for (let n = 0; n < 900; n++) {
          const before = performance.now();
          game.step(1 / 120);
          if (n % 12 === 0) game.renderer.draw(game.time);
          worstStep = Math.max(worstStep, performance.now() - before);
        }
        reports.push({
          scene,
          worstStep,
          finite: game.world.bodies.every(
            (b: { x: number; y: number; vx: number; vy: number }) =>
              Number.isFinite(b.x + b.y + b.vx + b.vy),
          ),
        });
      }
    } finally {
      game.dispose();
      canvas.remove();
    }
    return reports;
  }, '/src/features/game/core/game.js');
  expect(reports).toHaveLength(9);
  for (const report of reports) {
    expect(report.finite, report.scene).toBe(true);
    expect(report.worstStep, report.scene).toBeLessThan(200);
  }
});
