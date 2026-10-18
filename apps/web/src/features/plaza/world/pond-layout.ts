/** One asymmetric contour for the drawing, collisions, banks and wet surface. */
type PondLayout = {
  left: number;
  right: number;
  wetLeft: number;
  wetRight: number;
  water: number;
  bed: number;
};
const geometryCache = new Map<number, PondLayout>();
function bowl(t: number, depth: number) {
  const u = t - 0.12 * Math.sin(Math.PI * t);
  return (
    Math.sin(Math.PI * u) * (depth + 17) +
    2.5 * Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI)
  );
}
function shoreline(depth: number, right: boolean) {
  let lo = right ? 0.7 : 0,
    hi = right ? 1 : 0.3;
  for (let n = 0; n < 14; n++) {
    const mid = (lo + hi) / 2;
    if (bowl(mid, depth) > 12 === right) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export function pondLayout(height: number): PondLayout {
  const cached = geometryCache.get(height);
  if (cached) return cached;
  const depth = Math.min(48, height * 0.1),
    left = 300,
    right = 775;
  const layout = {
    left,
    right,
    wetLeft: left + (right - left) * shoreline(depth, false),
    wetRight: left + (right - left) * shoreline(depth, true),
    water: height - depth,
    bed: height - 3,
  };
  if (geometryCache.size >= 4)
    geometryCache.delete(geometryCache.keys().next().value!);
  geometryCache.set(height, layout);
  return layout;
}
export function pondGround(height: number, x: number) {
  const { left, right, water } = pondLayout(height),
    bank = water - 12;
  if (x > left && x < right)
    return bank + bowl((x - left) / (right - left), height - water);
  const hill = 78 * Math.exp(-(((x - 74) / 138) ** 2));
  return bank - hill + Math.sin(x * 0.025) * 2.5 + Math.sin(x * 0.054) * 1.4;
}
export function pondContour(height: number) {
  return `M0 ${pondGround(height, 0)}${Array.from({ length: 100 }, (_, n) => `L${(n + 1) * 10} ${pondGround(height, (n + 1) * 10)}`).join('')}`;
}
export function pondDockLayout(height: number) {
  const x = 350,
    w = 150,
    h = 78,
    left = x - w / 2;
  // Land the underside of the deck on the bank; only the piles enter the soil.
  const bottom = pondGround(height, left + (7 / 240) * w) - 1;
  const y = bottom + (0.5 - 47 / 140) * h;
  // Keep all bracing over the water. The visible piles stop at the sloping bed.
  const posts = [135, 211].map((px) => ({
    x: px,
    bottom:
      70 + ((pondGround(height, left + (px / 240) * w) - y - 0.5) / h) * 140,
  }));
  return {
    x,
    y,
    w,
    h,
    left,
    right: x + w / 2,
    top: y + (25 / 140 - 0.5) * h,
    posts,
  };
}
