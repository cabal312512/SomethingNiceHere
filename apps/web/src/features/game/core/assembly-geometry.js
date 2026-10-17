import { Physics } from './physics.js';
const { Body } = Physics;
const TAU = Math.PI * 2;
export function oval(x, y, rx, ry, options = {}) {
  return Body.fromPolygon(
    Array.from({ length: 24 }, (_, i) => ({
      x: x + Math.cos((i / 24) * TAU) * rx,
      y: y + Math.sin((i / 24) * TAU) * ry,
    })),
    options,
  );
}
export function rotateParts(list, angle) {
  if (!list.length) return;
  const origin = list[0].body,
    c = Math.cos(angle),
    s = Math.sin(angle),
    x = origin.x,
    y = origin.y;
  for (const e of list) {
    const b = e.body,
      dx = b.x - x,
      dy = b.y - y;
    b.x = x + dx * c - dy * s;
    b.y = y + dx * s + dy * c;
    b.angle += angle;
    b.sync();
  }
}
export function fitParts(g, list) {
  if (!list.length) return;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const e of list) {
    e.body.sync();
    const q = e.body.aabb;
    minX = Math.min(minX, q.minX);
    maxX = Math.max(maxX, q.maxX);
    minY = Math.min(minY, q.minY);
    maxY = Math.max(maxY, q.maxY);
  }
  const dx = minX < 8 ? 8 - minX : maxX > g.W - 8 ? g.W - 8 - maxX : 0,
    dy =
      minY < g.world.ceiling + 3
        ? g.world.ceiling + 3 - minY
        : maxY > g.H - 18
          ? g.H - 18 - maxY
          : 0;
  for (const e of list) {
    e.body.x += dx;
    e.body.y += dy;
    e.body.sync();
  }
}
