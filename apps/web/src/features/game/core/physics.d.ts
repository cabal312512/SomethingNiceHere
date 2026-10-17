export type PhysicsPoint = { x: number; y: number };
export class Body {
  constructor(
    x: number,
    y: number,
    vertices: PhysicsPoint[],
    options?: {
      radius?: number;
      bounce?: number;
      friction?: number;
      density?: number;
      static?: boolean;
    },
  );
  static rectangle(
    x: number,
    y: number,
    w: number,
    h: number,
    options?: {
      bounce?: number;
      friction?: number;
      density?: number;
      static?: boolean;
    },
  ): Body;
  static circle(
    x: number,
    y: number,
    r: number,
    options?: {
      bounce?: number;
      friction?: number;
      density?: number;
      static?: boolean;
    },
  ): Body;
  static fromPolygon(
    points: PhysicsPoint[],
    options?: {
      bounce?: number;
      friction?: number;
      density?: number;
      static?: boolean;
    },
  ): Body;
  static compound(
    x: number,
    y: number,
    parts: PhysicsPoint[][],
    options?: {
      bounce?: number;
      friction?: number;
      density?: number;
      static?: boolean;
    },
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
  group: number;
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
  radius: number;
  restArea: number;
  polygon(): PhysicsPoint[];
  setKinematic(value: boolean): void;
  solve(dt: number): void;
}
export const Physics: {
  Body: typeof Body;
  World: typeof World;
  SoftBody: typeof SoftBody;
};
