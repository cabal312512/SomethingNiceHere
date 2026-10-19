import type { PageSurface } from './card-geometry';

const cardSelector = [
  '.j-card',
  '.workshop-stage-card',
  '.workshop-card',
  '.canvas-main-card',
  '.canvas-toolbox',
  '.relay-reading-card',
  '.relay-new',
  '.relay-library',
  '.workspace-card',
  '.corner',
  '.plaza-card',
  '.game-entry-stage',
  '.j-memory',
].join(',');
const sceneSelector =
  '.workshop-stage-card,.j-memory,.plaza-core,.game-entry-stage';

/** Every page uses the same DOM-to-physics classification, independent of the current event. */
export function collectPageSurfaces(
  root: ParentNode = document,
): PageSurface[] {
  return [...root.querySelectorAll<HTMLElement>(cardSelector)]
    .filter((e) => e.offsetWidth && !e.closest('[inert]'))
    .map((e) => {
      const r = e.getBoundingClientRect();
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        blocked: e.matches(sceneSelector),
        scene: e.matches('.j-memory')
          ? 'gacha'
          : e.matches('.workshop-stage-card')
            ? 'workshop'
            : e.matches('.plaza-core')
              ? 'core'
              : e.matches('.game-entry-stage')
                ? 'preview'
                : undefined,
      };
    });
}
