export type PageRect = { x: number; y: number; width: number; height: number };
export type PagePoint = { x: number; y: number };
export type ContactPadding = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** Keep the complete sprite outside scene cards, including during a drag or blink. */
export function outsideScenes(
  point: PagePoint,
  radius: number | ContactPadding,
  regions: PageRect[],
  width: number,
  height: number,
): PagePoint {
  const p =
      typeof radius === 'number'
        ? { left: radius, right: radius, top: radius, bottom: radius }
        : radius,
    clampX = (n: number) => Math.max(p.left, Math.min(width - p.right, n)),
    clampY = (n: number) => Math.max(p.top, Math.min(height - p.bottom, n));
  let result = { x: clampX(point.x), y: clampY(point.y) };
  for (const r of regions) {
    const left = r.x - p.right,
      right = r.x + r.width + p.left,
      top = r.y - p.bottom,
      bottom = r.y + r.height + p.top;
    if (
      result.x <= left ||
      result.x >= right ||
      result.y <= top ||
      result.y >= bottom
    )
      continue;
    const choices = [
      { x: left, y: result.y },
      { x: right, y: result.y },
      { x: result.x, y: top },
      { x: result.x, y: bottom },
    ].filter(
      (p) =>
        p.x >= (typeof radius === 'number' ? radius : radius.left) &&
        p.x <= width - (typeof radius === 'number' ? radius : radius.right) &&
        p.y >= (typeof radius === 'number' ? radius : radius.top) &&
        p.y <= height - (typeof radius === 'number' ? radius : radius.bottom),
    );
    choices.sort(
      (a, b) =>
        Math.hypot(a.x - result.x, a.y - result.y) -
        Math.hypot(b.x - result.x, b.y - result.y),
    );
    result = choices[0] ?? {
      x: clampX(right),
      y: clampY(top),
    };
  }
  return result;
}
