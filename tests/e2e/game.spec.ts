import { test, expect } from './fixtures';

import type { Game } from '../../apps/web/src/features/game/core/game';
import type { Body } from '../../apps/web/src/features/game/core/physics';
type EntryEngine = Game & {
  W: number;
  H: number;
  dpr: number;
  entities: Map<
    number,
    {
      id: number;
      body: Body;
      material: string;
      hp: number;
      actorKind?: string;
      actor?: { w: number };
    }
  >;
  grips: Map<
    number,
    {
      body: Body;
      local: { x: number; y: number };
      target: { x: number; y: number };
    }
  >;
  pauseReasons: Set<string>;
  step(dt: number): void;
};
declare global {
  interface Window {
    __entryGame: EntryEngine;
  }
}
test('the entry reuses the game runtime with immediate grips and proportional resizing', async ({
  page,
}) => {
  const errors: string[] = [];
  let modulePath = '';
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => {
    if (/\/src\/features\/game\/core\/game\.js(?:\?|$)/.test(request.url()))
      modulePath = request.url();
  });
  await page.goto('/?place=plaza');
  const entry = page.locator('.game-entry'),
    canvas = entry.locator('canvas');
  await expect(
    entry.getByRole('img', { name: '蘑菇', exact: true }),
  ).toBeVisible();
  await page.evaluate(async (path) => {
    const { Game } = await import(path),
      step = Game.prototype.step;
    Game.prototype.step = function (this: EntryEngine, dt: number) {
      if (
        (this as EntryEngine & { canvas: HTMLCanvasElement }).canvas.closest(
          '.game-entry',
        )
      )
        window.__entryGame = this;
      return step.call(this, dt);
    };
  }, modulePath);
  await expect.poll(() => page.evaluate(() => !!window.__entryGame)).toBe(true);
  await expect(entry.locator('.game-entry-mini-card')).toHaveCount(2);
  await expect(page.locator('.header .game-button')).toHaveCount(0);
  const initial = await page.evaluate(() => {
    const game = window.__entryGame;
    game.loadPreset('entry');
    game.pause('test');
    game.pauseReasons.clear();
    const toy = [...game.entities.values()].find((e) => !e.actorKind)!;
    const moss = [...game.entities.values()].find(
      (e) => e.actorKind === 'moss',
    )!;
    return {
      count: game.entities.size,
      width: moss.actor!.w,
      x: toy.body.x,
      y: toy.body.y,
    };
  });
  expect(initial.count).toBe(8);
  expect(initial.width).toBeGreaterThan(36);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + initial.x, box.y + initial.y);
  await page.mouse.down();
  await page.mouse.move(box.x + initial.x + 35, box.y + initial.y - 22);
  const dragError = await page.evaluate(() => {
    const grip = [...window.__entryGame.grips.values()][0]!;
    const b = grip.body,
      c = Math.cos(b.angle),
      s = Math.sin(b.angle);
    return Math.hypot(
      b.x + grip.local.x * c - grip.local.y * s - grip.target.x,
      b.y + grip.local.x * s + grip.local.y * c - grip.target.y,
    );
  });
  expect(dragError).toBeLessThan(0.1);
  await page.mouse.up();
  const safe = await page.evaluate(() => {
    const game = window.__entryGame;
    const hp = [...game.entities.values()].map((e) => [e.id, e.hp]);
    for (let n = 0; n < 1800; n++) game.step(1 / 120);
    return hp.every(([id, value]) => game.entities.get(id!)?.hp === value);
  });
  expect(safe).toBe(true);
  const replenished = await page.evaluate(() => {
    const game = window.__entryGame;
    game.loadPreset('entry');
    const first = [...game.entities.keys()][0],
      moss = [...game.entities.values()].find((e) => e.actorKind === 'moss')!;
    let peakSpeed = 0;
    for (let i = 0; i < 7200; i++) {
      game.step(1 / 120);
      peakSpeed = Math.max(peakSpeed, Math.abs(moss.body.vx));
    }
    game.renderOnce();
    return {
      count: game.entities.size,
      replaced: !game.entities.has(first!),
      moss: game.entities.has(moss.id),
      peakSpeed,
      finite: [...game.entities.values()].every((e) =>
        Number.isFinite(e.body.x + e.body.y + e.body.vx + e.body.vy),
      ),
    };
  });
  expect(replenished.count).toBe(18);
  expect(replenished.replaced).toBe(true);
  expect(replenished.moss).toBe(true);
  expect(replenished.finite).toBe(true);
  expect(replenished.peakSpeed).toBeGreaterThan(120);
  await entry.screenshot({
    path: '.cache/previews/game-entry-random-toys.png',
  });
  await entry.getByRole('button', { name: '重新摆好', exact: true }).click();
  await entry.getByRole('button', { name: '炸弹', exact: true }).click();
  await canvas.click({ position: { x: initial.x, y: initial.y - 8 } });
  const blasted = await page.evaluate(() => {
    const game = window.__entryGame;
    for (let n = 0; n < 140; n++) game.step(1 / 120);
    return {
      count: game.entities.size,
      moss: [...game.entities.values()].some((e) => e.actorKind === 'moss'),
    };
  });
  expect(blasted.count).not.toBe(9);
  expect(blasted.moss).toBe(true);
  await entry.getByRole('button', { name: '重新摆好', exact: true }).click();
  for (let n = 0; n < 8; n++)
    await entry.getByRole('button', { name: '添一些', exact: true }).click();
  expect(
    await page.evaluate(
      () =>
        new Set(
          [...window.__entryGame.entities.values()].map((e) => e.material),
        ).size,
    ),
  ).toBeGreaterThanOrEqual(5);
  for (let n = 0; n < 20; n++)
    await entry.getByRole('button', { name: '添一些', exact: true }).click();
  expect(
    await page.evaluate(() => window.__entryGame.entities.size),
  ).toBeLessThanOrEqual(18);
  await entry.getByRole('button', { name: '重新摆好', exact: true }).click();
  const geometry = () =>
    page.evaluate(() => {
      const game = window.__entryGame,
        body = [...game.entities.values()][0]!.body,
        metrics = body.visualMetrics();
      return { ratio: metrics.w / metrics.h, width: metrics.w, dpr: game.dpr };
    });
  const original = await geometry();
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 1440, height: 1000 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        canvas.evaluate((e: HTMLCanvasElement) =>
          Math.abs(
            e.width -
              Math.round(
                e.getBoundingClientRect().width * window.__entryGame.dpr,
              ),
          ),
        ),
      )
      .toBe(0);
    expect((await geometry()).ratio).toBeCloseTo(original.ratio, 4);
  }
  expect((await geometry()).width).toBeCloseTo(original.width, 1);
  await page.evaluate(() => window.__entryGame.resume('test'));
  await entry.getByRole('button', { name: '小游戏', exact: true }).click();
  await expect(page.locator('.workshop canvas')).toBeVisible();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(entry).toBeVisible();
  await expect(entry.locator('.game-entry-arrow')).toBeFocused();
  expect(errors).toEqual([]);
});

test('workshop cards expose tools, creation, gravity and responsive navigation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?place=plaza');
  await page.getByRole('button', { name: '小游戏', exact: true }).click();
  await expect(page.locator('.workshop .workshop-actor')).toHaveCount(7);
  await expect(page.locator('.workshop .workshop-chat')).toHaveText(
    '这里的东西都可以随意破坏哦。',
  );
  for (const name of ['光束', '漩涡', '绽放', '旋风', '重敲']) {
    const button = page
      .locator('.workshop-tool-grid')
      .getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page
      .locator('.workshop canvas')
      .click({ position: { x: 160, y: 150 } });
  }
  await page.getByRole('tab', { name: '重力', exact: true }).click();
  const stick = page.getByRole('slider', { name: '重力', exact: true });
  await stick.focus();
  await page.keyboard.press('Home');
  await expect(stick).toHaveAttribute('aria-valuenow', '0');
  const box = (await stick.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2);
  await page.mouse.up();
  await expect(stick).toHaveAttribute('aria-valuenow', '2');
  await page.getByRole('button', { name: '恢复向下重力', exact: true }).click();
  await expect(stick).toHaveAttribute('aria-valuenow', '1');
  await page.getByRole('button', { name: '重力归零', exact: true }).click();
  await expect(stick).toHaveAttribute('aria-valuenow', '0');
  await page.getByRole('tab', { name: '物件', exact: true }).click();
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect(page.locator('.workshop .workshop-actor')).toHaveCount(0);
  const auto = page.getByRole('switch', { name: '自动添加', exact: true });
  await auto.click();
  await expect(auto).toBeChecked();
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect(auto).not.toBeChecked();
  await page.getByRole('button', { name: '添一些', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await page
    .locator('.workshop-scene-grid')
    .getByRole('button', { name: '捏一捏', exact: true })
    .click();
  const placed = await page
    .locator('.workshop .workshop-actor')
    .evaluateAll((nodes) =>
      nodes.every((e) => {
        const m = new DOMMatrix(getComputedStyle(e).transform);
        return m.e > 15 && m.f > 15;
      }),
    );
  expect(placed, 'actors must be placed immediately even when paused').toBe(
    true,
  );
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        page.locator('.workshop').evaluate((el) => {
          const root = el.getBoundingClientRect(),
            c = el.querySelector('canvas')!.getBoundingClientRect();
          return (
            root.bottom <= innerHeight + 1 &&
            root.left >= 0 &&
            root.right <= innerWidth + 1 &&
            c.height > 130 &&
            document.documentElement.scrollHeight <= innerHeight &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
      )
      .toBe(true);
    await page.locator('.workshop-create-card').scrollIntoViewIfNeeded();
    await page.getByRole('tab', { name: '重力', exact: true }).click();
    await page.getByRole('button', { name: '重力归零', exact: true }).click();
    await expect(stick).toHaveAttribute('aria-valuenow', '0');
    expect(
      await stick.evaluate((e) => {
        const r = e.getBoundingClientRect(),
          k = e.querySelector('.gravity-knob')!.getBoundingClientRect();
        return (
          Math.abs(r.x + r.width / 2 - k.x - k.width / 2) < 1 &&
          Math.abs(r.y + r.height / 2 - k.y - k.height / 2) < 1
        );
      }),
    ).toBe(true);
    await page.getByRole('tab', { name: '物件', exact: true }).click();
    await page.getByRole('button', { name: '随机加', exact: true }).click();
    await page.locator('.workshop-tools-card').scrollIntoViewIfNeeded();
    await page
      .locator('.workshop-tool-grid')
      .getByRole('button', { name: '抓扯', exact: true })
      .click();
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.plaza-grid')).toBeVisible();
  await expect(page.locator('.workshop')).toHaveCount(0);
  await page.getByRole('button', { name: '小游戏', exact: true }).click();
  await expect(page.locator('.workshop .workshop-actor')).toHaveCount(7);
  expect(errors).toEqual([]);
});

test('mobile tilt permission, sensor input and denied fallback', async ({
  browser,
}) => {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    }),
    page = await context.newPage();
  await page.addInitScript(() =>
    Object.defineProperty(window, 'DeviceOrientationEvent', {
      configurable: true,
      value: class {
        static requestPermission() {
          return Promise.resolve('granted');
        }
      },
    }),
  );
  await page.goto(
    (process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4321') +
      '/?place=play',
  );
  await page.locator('.workshop-create-card').scrollIntoViewIfNeeded();
  await page.getByRole('tab', { name: '重力', exact: true }).click();
  const tilt = page.getByRole('button', { name: '倾斜感应', exact: true }),
    stick = page.getByRole('slider', { name: '重力', exact: true });
  await tilt.click();
  await page.evaluate(async () => {
    for (let i = 0; i < 24; i++) {
      const e = new Event('deviceorientation');
      Object.defineProperties(e, { beta: { value: 0 }, gamma: { value: 70 } });
      window.dispatchEvent(e);
      await new Promise(requestAnimationFrame);
    }
  });
  await expect(page.locator('.gravity-stick')).toHaveClass(/is-sensing/);
  await expect
    .poll(() => stick.getAttribute('aria-valuetext'))
    .toMatch(/^\d{2}°/);
  await page.getByRole('button', { name: '重力归零', exact: true }).click();
  await expect(stick).toHaveAttribute('aria-valuenow', '0');
  await page.evaluate(() => {
    (
      window.DeviceOrientationEvent as unknown as {
        requestPermission: () => Promise<string>;
      }
    ).requestPermission = () => Promise.resolve('denied');
  });
  await tilt.click();
  await expect(page.locator('.workshop-sensor-notice')).toContainText(
    '未开启感应',
  );
  await expect(stick).toBeVisible();
  await context.close();
});
