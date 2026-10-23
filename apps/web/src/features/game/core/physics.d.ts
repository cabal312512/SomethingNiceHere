export type PhysicsPoint = { x: number; y: number };
export type BodyOptions = {
  bounce?: number;
  friction?: number;
  density?: number;
  static?: boolean;
  group?: number;
  externalBounds?: boolean;
};
export class Body {
  constructor(
    x: number,
    y: number,
    vertices: PhysicsPoint[],
    options?: BodyOptions & { radius?: number },
  );
  static rectangle(
    x: number,
    y: number,
    w: number,
    h: number,
    options?: BodyOptions,
  ): Body;
  static circle(x: number, y: number, r: number, options?: BodyOptions): Body;
  static fromPolygon(points: PhysicsPoint[], options?: BodyOptions): Body;
  static compound(
    x: number,
    y: number,
    parts: PhysicsPoint[][],
    options?: BodyOptions,
  ): Body;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  circle: number;
  area: number;
  mass: number;
  local: PhysicsPoint[];
  localParts: PhysicsPoint[][] | null;
  static: boolean;
  invMass: number;
  invInertia: number;
  sleeping: boolean;
  bounce: number;
  group: number;
  externalBounds: boolean;
  aabb: { minX: number; minY: number; maxX: number; maxY: number };
  sync(): void;
  scale(factor: number): void;
  visualMetrics(): { w: number; h: number; r: number };
  overlapsCircle(x: number, y: number, radius: number): boolean;
  renderPolygon(): PhysicsPoint[];
  wake(): void;
  force(x: number, y: number, point?: PhysicsPoint): void;
  impulse(x: number, y: number): void;
}
export class World {
  constructor(w: number, h: number);
  bodies: Body[];
  soft: SoftBody[];
  bounds: Body[];
  gravity: number;
  gravityX: number;
  ceiling: number;
  floorInset: number;
  contain(body: Body): void;
  onImpact:
    ((a: Body, b: Body, speed: number, point: PhysicsPoint) => void) | null;
  resize(w: number, h: number): void;
  add(body: Body): Body;
  addSoft(body: SoftBody): void;
  removeSoft(body: SoftBody): void;
  remove(body: Body): void;
  step(dt: number): void;
  clear(): void;
}
export class SoftBody {
  constructor(points: PhysicsPoint[], options?: { plastic?: boolean });
  nodes: Body[];
  bodies: Body[];
  center: Body;
  kinematic: boolean;
  plastic: boolean;
  molding: boolean;
  grips: {
    weights: { body: Body; w: number }[];
    target: PhysicsPoint;
  }[];
  radius: number;
  restArea: number;
  referenceArea: number;
  referenceReach: number;
  polygon(): PhysicsPoint[];
  gripAt(point: PhysicsPoint): { body: Body; w: number }[];
  pin(grip: {
    weights: { body: Body; w: number }[];
    target: PhysicsPoint;
  }): void;
  setKinematic(value: boolean): void;
  solve(dt: number): void;
}
export const Physics: {
  Body: typeof Body;
  World: typeof World;
  SoftBody: typeof SoftBody;
};
