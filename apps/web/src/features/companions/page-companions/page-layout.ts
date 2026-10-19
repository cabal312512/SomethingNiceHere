import { collectPageSurfaces } from './page-surfaces';

/** Read stable page geometry together, before writing actor transforms in the frame loop. */
export class PageLayout {
  private changes: MutationObserver;
  constructor(foreground: HTMLElement, invalidate: () => void) {
    this.changes = new MutationObserver((records) => {
      if (records.some((r) => !foreground.contains(r.target))) invalidate();
    });
    this.changes.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'inert', 'open'],
    });
  }
  read() {
    return collectPageSurfaces();
  }
  dispose() {
    this.changes.disconnect();
  }
}
