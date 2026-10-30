import type { Page } from '@playwright/test';
import {
  pageEventChoices,
  type PageEventId,
} from '../../apps/web/src/features/companions/page-companions/event-selection';
import {
  coreScenes,
  type CoreScene,
} from '../../apps/web/src/features/plaza/world/scenes';
import {
  introductoryVisits,
  visitCountKey,
} from '../../apps/web/src/features/plaza/world/scene-visits';

/** Choose the middle of a scene's actual random interval, even when the roster grows. */
export async function seedCoreScene(page: Page, scene: CoreScene) {
  await page.addInitScript(
    ({ roll, visits, key }) => {
      localStorage.setItem(key, String(visits));
      Math.random = () => roll;
    },
    {
      roll: (coreScenes.indexOf(scene) + 0.5) / coreScenes.length,
      visits: introductoryVisits,
      key: visitCountKey,
    },
  );
}
export function pageEventRoll(event: PageEventId) {
  return (
    (pageEventChoices.findIndex((choice) => choice.id === event) + 0.5) /
    pageEventChoices.length
  );
}
export async function seedPageEvent(page: Page, event: PageEventId) {
  await page.addInitScript((roll) => {
    localStorage.setItem('snh:page-companions:peaceful', 'false');
    Math.random = () => roll;
  }, pageEventRoll(event));
}
