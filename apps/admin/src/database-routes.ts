export type RoutePoint = { x: number; y: number };
export type RouteNode = RoutePoint & {
  id: string;
  width: number;
  height: number;
};
type Relation = { key: string; from: string; to: string };
type Side = 'left' | 'right' | 'top' | 'bottom';
type Port = {
  node: RouteNode;
  side: Side;
  point: RoutePoint;
  stub: RoutePoint;
};
type Link = { index: number; direction: number; length: number; edge: number };
type Candidate = { state: number; cost: number; score: number };

const clearance = 6;
const stubLength = 10;
const horizontal = (side: Side) => side === 'left' || side === 'right';

function blocked(
  a: RoutePoint,
  b: RoutePoint,
  nodes: RouteNode[],
  padding = clearance,
) {
  return nodes.some((node) => {
    const left = node.x - padding,
      right = node.x + node.width + padding,
      top = node.y - padding,
      bottom = node.y + node.height + padding;
    return a.y === b.y
      ? a.y > top &&
          a.y < bottom &&
          Math.max(a.x, b.x) > left &&
          Math.min(a.x, b.x) < right
      : a.x > left &&
          a.x < right &&
          Math.max(a.y, b.y) > top &&
          Math.min(a.y, b.y) < bottom;
  });
}

function sides(
  a: RouteNode,
  b: RouteNode,
  nodes: RouteNode[],
  width: number,
): [Side, Side] {
  if (a.x !== b.x) return a.x < b.x ? ['right', 'left'] : ['left', 'right'];
  if (a.id !== b.id) {
    const down = a.y < b.y;
    const start = { x: a.x + a.width / 2, y: down ? a.y + a.height : a.y };
    const end = { x: b.x + b.width / 2, y: down ? b.y : b.y + b.height };
    if (
      !blocked(
        start,
        end,
        nodes.filter((node) => node.id !== a.id && node.id !== b.id),
      )
    )
      return down ? ['bottom', 'top'] : ['top', 'bottom'];
  }
  // A long vertical relation uses the outside of its column, past intervening cards.
  const side = a.x + a.width / 2 < width / 2 ? 'left' : 'right';
  return [side, side];
}

function makePort(node: RouteNode, side: Side): Port {
  return { node, side, point: { x: 0, y: 0 }, stub: { x: 0, y: 0 } };
}

function placePorts(ports: Port[]) {
  const groups = new Map<string, Port[]>();
  for (const port of ports) {
    const key = `${port.node.id}:${port.side}`;
    const group = groups.get(key) ?? [];
    group.push(port);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    group.forEach((port, index) => {
      const { node, side } = port;
      const length = horizontal(side) ? node.height : node.width;
      const offset = 10 + ((length - 20) * (index + 1)) / (group.length + 1);
      port.point = horizontal(side)
        ? {
            x: node.x + (side === 'right' ? node.width : 0),
            y: node.y + offset,
          }
        : {
            x: node.x + offset,
            y: node.y + (side === 'bottom' ? node.height : 0),
          };
      port.stub = {
        x:
          port.point.x +
          (side === 'right' ? stubLength : side === 'left' ? -stubLength : 0),
        y:
          port.point.y +
          (side === 'bottom' ? stubLength : side === 'top' ? -stubLength : 0),
      };
    });
  }
}

function coordinates(values: number[], maximum: number) {
  const sorted = [
    ...new Set(values.filter((value) => value >= 0 && value <= maximum)),
  ].sort((a, b) => a - b);
  // Each free corridor gets a centre lane as well as lanes along its two sides.
  return [
    ...new Set([
      ...sorted,
      ...sorted.slice(1).map((value, index) => (value + sorted[index]!) / 2),
    ]),
  ].sort((a, b) => a - b);
}

function push(heap: Candidate[], value: Candidate) {
  heap.push(value);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (heap[parent]!.score <= value.score) break;
    heap[index] = heap[parent]!;
    index = parent;
  }
  heap[index] = value;
}

function pop(heap: Candidate[]) {
  const first = heap[0]!;
  const last = heap.pop()!;
  if (heap.length) {
    let index = 0;
    while (index * 2 + 1 < heap.length) {
      let child = index * 2 + 1;
      if (
        child + 1 < heap.length &&
        heap[child + 1]!.score < heap[child]!.score
      )
        child++;
      if (last.score <= heap[child]!.score) break;
      heap[index] = heap[child]!;
      index = child;
    }
    heap[index] = last;
  }
  return first;
}

function simplify(points: RoutePoint[]) {
  const result: RoutePoint[] = [];
  for (const point of points) {
    const previous = result.at(-1);
    if (previous?.x === point.x && previous.y === point.y) continue;
    const before = result.at(-2);
    if (
      before &&
      previous &&
      ((before.x === previous.x && previous.x === point.x) ||
        (before.y === previous.y && previous.y === point.y))
    )
      result.pop();
    result.push(point);
  }
  return result;
}

function roundedPath(points: RoutePoint[]) {
  const format = (point: RoutePoint) =>
    `${Number(point.x.toFixed(2))},${Number(point.y.toFixed(2))}`;
  let path = `M${format(points[0]!)}`;
  for (let index = 1; index < points.length - 1; index++) {
    const before = points[index - 1]!,
      point = points[index]!,
      after = points[index + 1]!;
    const lengthBefore =
      Math.abs(before.x - point.x) + Math.abs(before.y - point.y);
    const lengthAfter =
      Math.abs(after.x - point.x) + Math.abs(after.y - point.y);
    const radius = Math.min(4, lengthBefore / 2, lengthAfter / 2);
    const approach = {
      x: point.x + ((before.x - point.x) / lengthBefore) * radius,
      y: point.y + ((before.y - point.y) / lengthBefore) * radius,
    };
    const leave = {
      x: point.x + ((after.x - point.x) / lengthAfter) * radius,
      y: point.y + ((after.y - point.y) / lengthAfter) * radius,
    };
    path += `L${format(approach)}Q${format(point)} ${format(leave)}`;
  }
  return `${path}L${format(points.at(-1)!)}`;
}

/** Routes stay outside card bounds; reused corridors cost more to spread parallel links. */
export function routeRelationships(
  nodes: RouteNode[],
  relations: Relation[],
  bounds: { width: number; height: number },
) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const routes = relations.flatMap((relation) => {
    const a = byId.get(relation.from),
      b = byId.get(relation.to);
    if (!a || !b) return [];
    const [fromSide, toSide] = sides(a, b, nodes, bounds.width);
    return [
      {
        ...relation,
        fromPort: makePort(a, fromSide),
        toPort: makePort(b, toSide),
      },
    ];
  });
  const ports = routes.flatMap((route) => [route.fromPort, route.toPort]);
  placePorts(ports);
  const xs = coordinates(
    [
      clearance,
      bounds.width - clearance,
      ...nodes.flatMap((node) => [
        node.x - clearance,
        node.x + node.width + clearance,
      ]),
      ...ports.map((port) => port.stub.x),
    ],
    bounds.width,
  );
  const ys = coordinates(
    [
      clearance,
      bounds.height - clearance,
      ...nodes.flatMap((node) => [
        node.y - clearance,
        node.y + node.height + clearance,
      ]),
      ...ports.map((port) => port.stub.y),
    ],
    bounds.height,
  );
  const points = ys.flatMap((y) => xs.map((x) => ({ x, y })));
  const graph: Link[][] = points.map(() => []);
  let edge = 0;
  for (let index = 0; index < points.length; index++) {
    for (const [next, direction] of [
      [(index % xs.length) + 1 < xs.length ? index + 1 : -1, 1],
      [index + xs.length < points.length ? index + xs.length : -1, 2],
    ]) {
      if (
        next === undefined ||
        next < 0 ||
        direction === undefined ||
        blocked(points[index]!, points[next]!, nodes)
      )
        continue;
      const length =
        Math.abs(points[index]!.x - points[next]!.x) +
        Math.abs(points[index]!.y - points[next]!.y);
      graph[index]!.push({ index: next, direction, length, edge });
      graph[next]!.push({ index, direction, length, edge });
      edge++;
    }
  }
  const occupied = new Uint16Array(edge);
  const at = (point: RoutePoint) =>
    ys.indexOf(point.y) * xs.length + xs.indexOf(point.x);
  return routes.flatMap((route) => {
    const start = at(route.fromPort.stub),
      finish = at(route.toPort.stub);
    const startDirection = horizontal(route.fromPort.side) ? 1 : 2;
    const endDirection = horizontal(route.toPort.side) ? 1 : 2;
    const distances = new Float64Array(points.length * 3).fill(Infinity);
    const previous = new Int32Array(distances.length).fill(-1);
    const previousEdge = new Int32Array(distances.length).fill(-1);
    const heap: Candidate[] = [];
    const initial = start * 3 + startDirection;
    distances[initial] = 0;
    push(heap, { state: initial, cost: 0, score: 0 });
    let end = -1;
    while (heap.length) {
      const current = pop(heap);
      if (current.cost !== distances[current.state]) continue;
      const index = Math.floor(current.state / 3),
        direction = current.state % 3;
      if (index === finish) {
        end = current.state;
        break;
      }
      for (const link of graph[index]!) {
        const state = link.index * 3 + link.direction;
        const bend = direction === link.direction ? 0 : 14;
        const cost =
          current.cost +
          link.length * (1 + occupied[link.edge]! * 2) +
          bend +
          (link.index === finish && link.direction !== endDirection ? 14 : 0);
        if (cost >= distances[state]!) continue;
        distances[state] = cost;
        previous[state] = current.state;
        previousEdge[state] = link.edge;
        const point = points[link.index]!,
          target = points[finish]!;
        push(heap, {
          state,
          cost,
          score:
            cost + Math.abs(point.x - target.x) + Math.abs(point.y - target.y),
        });
      }
    }
    if (end < 0) return [];
    const pathPoints: RoutePoint[] = [];
    for (let state = end; state >= 0; state = previous[state]!) {
      pathPoints.push(points[Math.floor(state / 3)]!);
      if (previousEdge[state]! >= 0) occupied[previousEdge[state]!]!++;
    }
    const result = simplify([
      route.fromPort.point,
      ...pathPoints.reverse(),
      route.toPort.point,
    ]);
    return [
      {
        key: route.key,
        from: route.from,
        to: route.to,
        points: result,
        path: roundedPath(result),
      },
    ];
  });
}
