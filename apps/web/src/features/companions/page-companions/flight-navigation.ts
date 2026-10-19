import { type PagePoint, type PageRect } from './obstacles';
import { boxContact, type CompanionContact } from '../companion-contact';

type Edge = { to: number; distance: number };
type Topology = { blocks: PageRect[]; points: PagePoint[]; edges: Edge[][] };
type Route = {
  key: string;
  goal: PagePoint;
  at: number;
  points: PagePoint[];
  pocket: boolean;
};
const distance = (a: PagePoint, b: PagePoint) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const inside = (p: PagePoint, r: PageRect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/** Test the segment interior; following a clearance edge or touching its corner is safe. */
function visible(a: PagePoint, b: PagePoint, blocks: readonly PageRect[]) {
  for (const r of blocks) {
    let enter = 0,
      exit = 1,
      misses = false;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    if (Math.abs(dx) < 1e-8) misses = a.x <= r.x || a.x >= r.x + r.width;
    else {
      const first = (r.x - a.x) / dx,
        last = (r.x + r.width - a.x) / dx;
      enter = Math.max(enter, Math.min(first, last));
      exit = Math.min(exit, Math.max(first, last));
    }
    if (Math.abs(dy) < 1e-8) misses ||= a.y <= r.y || a.y >= r.y + r.height;
    else {
      const first = (r.y - a.y) / dy,
        last = (r.y + r.height - a.y) / dy;
      enter = Math.max(enter, Math.min(first, last));
      exit = Math.min(exit, Math.max(first, last));
    }
    if (!misses && exit - enter > 1e-7 && exit > 1e-7 && enter < 1 - 1e-7)
      return false;
  }
  return true;
}

/** A small visibility graph per sprite clearance; moving actors keep their own short-lived routes. */
export class FlightNavigation {
  private width = 1;
  private height = 1;
  private version = -1;
  private regions: readonly PageRect[] = [];
  private withoutGacha: readonly PageRect[] = [];
  private topologies = new Map<string, Topology>();
  private routes = new WeakMap<object, Route>();
  resize(
    width: number,
    height: number,
    regions: readonly PageRect[],
    withoutGacha: readonly PageRect[],
    version: number,
  ) {
    if (this.version === version) return;
    this.version = version;
    this.width = width;
    this.height = height;
    this.regions = regions;
    this.withoutGacha = withoutGacha;
    this.topologies.clear();
    this.routes = new WeakMap();
  }
  private topology(
    key: string,
    size: number,
    passesGacha: boolean,
    contact: CompanionContact,
  ) {
    let topology = this.topologies.get(key);
    if (topology) return topology;
    const l = contact.left * size,
      r = contact.right * size,
      t = contact.top * size,
      b = contact.bottom * size,
      margin = 2;
    const blocks = (passesGacha ? this.withoutGacha : this.regions).map(
      (r) => ({
        x: r.x - contact.right * size,
        y: r.y - contact.bottom * size,
        width: r.width + l + contact.right * size,
        height: r.height + t + b,
      }),
    );
    const points: PagePoint[] = [];
    for (const x of [l + 1, this.width - r - 1])
      for (const y of [t + 1, this.height - b - 1])
        if (!blocks.some((r) => inside({ x, y }, r))) points.push({ x, y });
    for (const block of blocks)
      for (const x of [block.x - margin, block.x + block.width + margin])
        for (const y of [block.y - margin, block.y + block.height + margin]) {
          const p = { x, y };
          if (
            x >= l &&
            x <= this.width - r &&
            y >= t &&
            y <= this.height - b &&
            !blocks.some((b) => inside(p, b))
          )
            points.push(p);
        }
    const edges: Edge[][] = points.map(() => []);
    for (let a = 0; a < points.length; a++)
      for (let b = a + 1; b < points.length; b++)
        if (visible(points[a]!, points[b]!, blocks)) {
          const d = distance(points[a]!, points[b]!);
          edges[a]!.push({ to: b, distance: d });
          edges[b]!.push({ to: a, distance: d });
        }
    topology = { blocks, points, edges };
    if (this.topologies.size >= 24)
      this.topologies.delete(this.topologies.keys().next().value!);
    this.topologies.set(key, topology);
    return topology;
  }
  next(
    identity: object,
    from: PagePoint,
    goal: PagePoint,
    size: number,
    now: number,
    passesGacha = false,
    blockedGoal = false,
    contact: CompanionContact = boxContact,
  ): PagePoint {
    const key = `${passesGacha ? 1 : 0}:${size.toFixed(2)}:${contact.left},${contact.right},${contact.top},${contact.bottom}`;
    const graph = this.topology(key, size, passesGacha, contact);
    const blocks = graph.blocks;
    let route = this.routes.get(identity);
    const pressed = blockedGoal && distance(from, goal) < 2,
      committed =
        blockedGoal &&
        route?.pocket &&
        distance(from, route.points.at(-1) ?? from) > Math.max(5, size * 0.2);
    if (!pressed && !committed && visible(from, goal, blocks)) {
      this.routes.delete(identity);
      return goal;
    }
    if (
      !route ||
      route.key !== key ||
      (!route.pocket && now - route.at > 650) ||
      (route.pocket &&
        distance(from, route.points.at(-1) ?? from) <
          Math.max(5, size * 0.2)) ||
      !visible(from, route.points[0] ?? goal, blocks) ||
      (!route.pocket && now - route.at > 200 && distance(goal, route.goal) > 48)
    ) {
      route = {
        key,
        goal: { ...goal },
        at: now,
        ...this.find(from, goal, graph, blocks, pressed),
      };
      this.routes.set(identity, route);
    }
    while (
      route.points.length > 1 &&
      distance(from, route.points[0]!) < Math.max(5, size * 0.15) &&
      visible(from, route.points[1]!, blocks)
    )
      route.points.shift();
    return route.points[0] ?? from;
  }
  private find(
    from: PagePoint,
    goal: PagePoint,
    graph: Topology,
    blocks: readonly PageRect[],
    leaveContact = false,
  ) {
    const nodes = [...graph.points, from, goal],
      start = nodes.length - 2;
    let end = nodes.length - 1;
    const edges = graph.edges.map((list) => [...list]);
    edges.push([], []);
    for (const dynamic of [start, end])
      for (let n = 0; n < dynamic; n++)
        if (visible(nodes[dynamic]!, nodes[n]!, blocks)) {
          const d = distance(nodes[dynamic]!, nodes[n]!);
          edges[dynamic]!.push({ to: n, distance: d });
          edges[n]!.push({ to: dynamic, distance: d });
        }
    const costs = nodes.map(() => Infinity),
      previous = nodes.map(() => -1),
      seen = new Set<number>();
    costs[start] = 0;
    for (let n = 0; n < nodes.length; n++) {
      let nearest = -1;
      for (let i = 0; i < nodes.length; i++)
        if (!seen.has(i) && (nearest < 0 || costs[i]! < costs[nearest]!))
          nearest = i;
      if (nearest < 0 || !Number.isFinite(costs[nearest]!)) break;
      if (nearest === end) break;
      seen.add(nearest);
      for (const edge of edges[nearest]!)
        if (costs[nearest]! + edge.distance < costs[edge.to]!) {
          costs[edge.to] = costs[nearest]! + edge.distance;
          previous[edge.to] = nearest;
        }
    }
    const pocket = leaveContact || !Number.isFinite(costs[end]!);
    if (pocket) {
      // A card can divide a small viewport into disconnected pockets. Keep
      // moving within this pocket instead of repeatedly aiming through it.
      let best = -Infinity,
        alternative = -1;
      for (let n = 0; n < graph.points.length; n++)
        if (Number.isFinite(costs[n]!) && distance(from, nodes[n]!) > 16) {
          const score =
            distance(from, nodes[n]!) - distance(goal, nodes[n]!) * 0.15;
          if (score > best) {
            best = score;
            alternative = n;
          }
        }
      if (alternative < 0) return { points: [], pocket };
      end = alternative;
    }
    const path: PagePoint[] = [];
    for (let node = end; node !== start && node >= 0; node = previous[node]!)
      path.unshift(nodes[node]!);
    return { points: path, pocket };
  }
}
