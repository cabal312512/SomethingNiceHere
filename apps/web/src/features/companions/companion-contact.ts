/** Normalised solid-art extents from the sprite centre; glow and trails are excluded. */
export type CompanionContact = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};
export const boxContact: CompanionContact = {
  left: 0.5,
  right: 0.5,
  top: 0.5,
  bottom: 0.5,
};

/** Measured once per mounted artwork, so a drawing change also changes its contact envelope. */
export function measureCompanionContact(
  svg: SVGSVGElement,
): CompanionContact | undefined {
  const solids = [
    ...svg.querySelectorAll<SVGGraphicsElement>('[data-companion-solid]'),
  ];
  if (!solids.length) return;
  const view = svg.viewBox.baseVal,
    scale = 1 / Math.max(view.width, view.height);
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const inverse = svg.getCTM()?.inverse();
  for (const solid of solids) {
    const b = solid.getBBox(),
      stroke =
        (Number.parseFloat(getComputedStyle(solid).strokeWidth) || 0) / 2;
    const matrix = solid.getCTM(),
      transform = inverse && matrix ? inverse.multiply(matrix) : undefined;
    for (const x of [b.x - stroke, b.x + b.width + stroke])
      for (const y of [b.y - stroke, b.y + b.height + stroke]) {
        const point = transform
          ? new DOMPoint(x, y).matrixTransform(transform)
          : { x, y };
        left = Math.min(left, point.x);
        right = Math.max(right, point.x);
        top = Math.min(top, point.y);
        bottom = Math.max(bottom, point.y);
      }
  }
  const cx = view.x + view.width / 2,
    cy = view.y + view.height / 2;
  return {
    left: (cx - left) * scale,
    right: (right - cx) * scale,
    top: (cy - top) * scale,
    bottom: (bottom - cy) * scale,
  };
}
