import { expect, it } from 'vitest';
import {
  routeRelationships,
  type RouteNode,
} from '../../apps/admin/src/database-routes';

it('routes long and parallel relationships around intervening cards, including added tables', () => {
  const nodes: RouteNode[] = [
    ['sessions', 0, 0],
    ['content', 1, 0],
    ['borrows', 2, 0],
    ['credentials', 0, 1],
    ['accounts', 0, 2],
    ['auth_sessions', 0, 3],
    ['reports', 2, 1],
    ['receipts', 2, 2],
    ['extra', 1, 4],
  ].map(([id, column, row]) => ({
    id: String(id),
    x: 22 + Number(column) * 285,
    y: 20 + Number(row) * 90,
    width: 230,
    height: 70,
  }));
  const relations = [
    ['receipts', 'borrows'],
    ['reports', 'borrows'],
    ['reports', 'content'],
    ['borrows', 'sessions'],
    ['content', 'sessions'],
    ['content', 'sessions'],
    ['auth_sessions', 'sessions'],
    ['credentials', 'sessions'],
    ['extra', 'accounts'],
    ['extra', 'borrows'],
  ].map(([from, to], index) => ({ key: String(index), from: from!, to: to! }));
  const bounds = { width: 860, height: 480 };
  const routes = routeRelationships(nodes, relations, bounds);
  expect(routes).toHaveLength(relations.length);
  expect(routeRelationships(nodes, relations, bounds)).toEqual(routes);
  expect(routes[4]!.points[0]).not.toEqual(routes[5]!.points[0]);
  expect(routes[4]!.points.at(-1)).not.toEqual(routes[5]!.points.at(-1));
  for (const route of routes) {
    expect(route.path).not.toMatch(/NaN|Infinity/);
    for (let index = 1; index < route.points.length; index++) {
      const a = route.points[index - 1]!,
        b = route.points[index]!;
      expect(a.x === b.x || a.y === b.y).toBe(true);
      for (const node of nodes) {
        const penetrates =
          a.y === b.y
            ? a.y > node.y &&
              a.y < node.y + node.height &&
              Math.max(a.x, b.x) > node.x &&
              Math.min(a.x, b.x) < node.x + node.width
            : a.x > node.x &&
              a.x < node.x + node.width &&
              Math.max(a.y, b.y) > node.y &&
              Math.min(a.y, b.y) < node.y + node.height;
        expect(
          penetrates,
          `${route.from} → ${route.to} crosses ${node.id}`,
        ).toBe(false);
      }
    }
  }
});
