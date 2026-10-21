import type { Page } from '@playwright/test';
import type { PageCompanionWorld } from '../../apps/web/src/features/companions/page-companions/world';

/** Capture the existing world through its normal resize path; no test UI or production hook. */
export async function capturePageWorld(page: Page) {
  await page.evaluate(async () => {
    // Read Vite's actual import URL, including its edit timestamp. The fake clock
    // deliberately clears Resource Timing, so that API cannot identify modules here.
    const source = await (
      await fetch('/src/features/companions/page-companions/PageCompanions.tsx')
    ).text();
    const url = source.match(
      /from\s+["']([^"']*\/page-companions\/world\.ts[^"']*)["']/,
    )?.[1];
    if (!url) throw new Error('The page world module import was not found');
    const modules = await Promise.all(
      [url, '/src/features/companions/page-companions/world.ts'].map(
        (path) => import(path),
      ),
    );
    const classes = [
      ...new Set(modules.map((module) => module.PageCompanionWorld)),
    ];
    const originals = classes.map(
      (ctor) => [ctor, ctor.prototype.resize] as const,
    );
    let captured = false;
    try {
      for (const [ctor, resize] of originals)
        ctor.prototype.resize = function (
          this: PageCompanionWorld,
          ...args: Parameters<PageCompanionWorld['resize']>
        ) {
          captured = true;
          Reflect.set(window, 'pageCompanionTestWorld', this);
          return resize.apply(this, args);
        };
      window.dispatchEvent(new Event('resize'));
    } finally {
      for (const [ctor, resize] of originals) ctor.prototype.resize = resize;
    }
    if (!captured)
      throw new Error('The active page companion world was not captured');
  });
}
export async function summonCalculator(
  page: Page,
  interruptPerformance = false,
) {
  await capturePageWorld(page);
  return page.evaluate((interrupt) => {
    const world = Reflect.get(
      window,
      'pageCompanionTestWorld',
    ) as PageCompanionWorld;
    return world.spawnCalculator(interrupt);
  }, interruptPerformance);
}
