export type PageRect = { x: number; y: number; width: number; height: number };
export type PagePoint = { x: number; y: number };

/** Keep the complete sprite outside scene cards, including during a drag or blink. */
export function outsideScenes(
  point: PagePoint,
  radius: number,
  regions: PageRect[],
  width: number,
  height: number,
): PagePoint {
  const clamp = (n: number, max: number) =>
    Math.max(radius, Math.min(max - radius, n));
  let result = { x: clamp(point.x, width), y: clamp(point.y, height) };
  for (const r of regions) {
    const left = r.x - radius,
      right = r.x + r.width + radius,
      top = r.y - radius,
      bottom = r.y + r.height + radius;
    if (
      result.x <= left ||
      result.x >= right ||
      result.y <= top ||
      result.y >= bottom
    )
      continue;
    const choices = [
      { x: left - 1, y: result.y },
      { x: right + 1, y: result.y },
      { x: result.x, y: top - 1 },
      { x: result.x, y: bottom + 1 },
    ].filter(
      (p) =>
        p.x >= radius &&
        p.x <= width - radius &&
        p.y >= radius &&
        p.y <= height - radius,
    );
    choices.sort(
      (a, b) =>
        Math.hypot(a.x - result.x, a.y - result.y) -
        Math.hypot(b.x - result.x, b.y - result.y),
    );
    result = choices[0] ?? {
      x: clamp(right + 1, width),
      y: clamp(top - 1, height),
    };
  }
  return result;
}
