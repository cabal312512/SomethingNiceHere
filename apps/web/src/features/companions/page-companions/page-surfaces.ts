import type { PageSurface } from './card-geometry';

export const pageCardSelector = [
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
type Clip = { x: boolean; y: boolean; box: DOMRect };

/** A scrolled card only participates where it is actually visible. Preserve its
 * real top edge: clipping must never invent a walking ledge at a scrollport. */
function visibleCard(element: HTMLElement, clips: Map<HTMLElement, Clip>) {
  const r = element.getBoundingClientRect();
  let left = Math.max(0, r.left),
    top = Math.max(0, r.top),
    right = Math.min(document.documentElement.clientWidth, r.right),
    bottom = Math.min(innerHeight, r.bottom);
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    let clip = clips.get(parent);
    if (!clip) {
      const style = getComputedStyle(parent);
      clip = {
        x: /auto|scroll|hidden|clip/.test(style.overflowX),
        y: /auto|scroll|hidden|clip/.test(style.overflowY),
        box: parent.getBoundingClientRect(),
      };
      clips.set(parent, clip);
    }
    const { box } = clip;
    if (clip.x) {
      left = Math.max(left, box.left);
      right = Math.min(right, box.right);
    }
    if (clip.y) {
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
  }
  if (right <= left || bottom <= top) return null;
  const blocked = element.matches(sceneSelector);
  if (!blocked && r.top < top - 1) return null;
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    blocked,
  };
}

/** Every page uses the same DOM-to-physics classification, independent of the current event. */
export function collectPageSurfaces(
  root: ParentNode = document,
): PageSurface[] {
  const clips = new Map<HTMLElement, Clip>();
  return [...root.querySelectorAll<HTMLElement>(pageCardSelector)]
    .filter((e) => e.offsetWidth && !e.closest('[inert]'))
    .flatMap((e) => {
      const r = visibleCard(e, clips);
      if (!r) return [];
      return [
        {
          ...r,
          identity: e,
          scene: e.matches('.j-memory')
            ? 'gacha'
            : e.matches('.workshop-stage-card')
              ? 'workshop'
              : e.matches('.plaza-core')
                ? 'core'
                : e.matches('.game-entry-stage')
                  ? 'preview'
                  : undefined,
        } satisfies PageSurface,
      ];
    });
}
