import { collectPageSurfaces, pageCardSelector } from './page-surfaces';

/** Follow card layout while it animates; actor styles never invalidate the scene. */
export class PageLayout {
  private changes: MutationObserver;
  private sizes: ResizeObserver;
  private cards = new Set<HTMLElement>();
  constructor(foreground: HTMLElement, invalidate: () => void) {
    this.sizes = new ResizeObserver(invalidate);
    this.changes = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            !foreground.contains(r.target) &&
            (r.attributeName !== 'style' ||
              (r.target instanceof Element &&
                r.target.matches(pageCardSelector))),
        )
      )
        invalidate();
    });
    this.changes.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'inert', 'open', 'style'],
    });
  }
  read() {
    const present = new Set(
      document.querySelectorAll<HTMLElement>(pageCardSelector),
    );
    for (const card of this.cards)
      if (!present.has(card)) this.sizes.unobserve(card);
    for (const card of present)
      if (!this.cards.has(card)) this.sizes.observe(card);
    this.cards = present;
    return collectPageSurfaces();
  }
  dispose() {
    this.changes.disconnect();
    this.sizes.disconnect();
    this.cards.clear();
  }
}
