import { toyPartCounts } from './toy-kits.js';

/** Reserve actual empty space at emission time; queued toys may have moved since the click. */
export function findSpawnPosition(game, item) {
  const half = toyPartCounts[item.material]
      ? Math.min(item.size * 2, game.W * 0.48, (game.H - 50) * 0.8) * 0.65
      : item.size * 0.67,
    houseWidth = Math.min(item.size * 2.2, game.W * 0.4),
    halfX = item.material === 'house' ? houseWidth * 0.64 : half,
    above = item.material === 'house' ? houseWidth * 1.06 : half,
    below = item.material === 'house' ? 1 : half,
    gap = ['jelly', 'clay', 'foam'].includes(item.material) ? 4 : 3,
    minX = halfX + 8,
    maxX = game.W - halfX - 8,
    minY = (game.world.ceiling ?? 36) + above + 4,
    maxY = game.H - (game.world.floorInset ?? 15) - below - 4;
  if (maxX < minX || maxY < minY) return null;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value)),
    preferred = { x: clamp(item.x, minX, maxX), y: clamp(item.y, minY, maxY) },
    bounds = game.world.bodies.map((body) => body.aabb);
  // The nodes surround a filled membrane; its interior is occupied too.
  for (const soft of game.world.soft) {
    const box = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    };
    for (const node of soft.nodes) {
      box.minX = Math.min(box.minX, node.aabb.minX);
      box.minY = Math.min(box.minY, node.aabb.minY);
      box.maxX = Math.max(box.maxX, node.aabb.maxX);
      box.maxY = Math.max(box.maxY, node.aabb.maxY);
    }
    bounds.push(box);
  }
  const clear = ({ x, y }) =>
    bounds.every(
      (b) =>
        x + halfX + gap <= b.minX ||
        x - halfX - gap >= b.maxX ||
        y + below + gap <= b.minY ||
        y - above - gap >= b.maxY,
    );
  if (clear(preferred)) return preferred;
  const columns = Math.max(
      1,
      Math.floor((maxX - minX) / (halfX * 2 + gap)) + 1,
    ),
    rows = Math.max(1, Math.floor((maxY - minY) / (above + below + gap)) + 1),
    candidates = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++)
      candidates.push({
        x: columns === 1 ? (minX + maxX) / 2 : minX + col * (halfX * 2 + gap),
        y: rows === 1 ? (minY + maxY) / 2 : minY + row * (above + below + gap),
      });
  const distance = (p) => (p.x - preferred.x) ** 2 + (p.y - preferred.y) ** 2;
  candidates.sort((a, b) => distance(a) - distance(b));
  return candidates.find(clear) ?? null;
}
