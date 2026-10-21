type Point = { x: number; y: number };
type MovingPoint = Point & { vx: number; vy: number };
type Project = (point: Point, size: number) => Point;

/** Find the first contact, refining it rather than stopping one sampling step early. */
export function traceProjectedTravel(
  from: Point,
  to: Point,
  size: number,
  project: Project,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    steps = Math.min(
      192,
      Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(6, size * 0.3))),
    );
  let safe = { x: from.x, y: from.y };
  for (let n = 1; n <= steps; n++) {
    const point = {
        x: from.x + (dx * n) / steps,
        y: from.y + (dy * n) / steps,
      },
      next = project(point, size);
    if (Math.hypot(next.x - point.x, next.y - point.y) <= 0.01) {
      safe = next;
      continue;
    }
    let low = (n - 1) / steps,
      high = n / steps;
    for (let refine = 0; refine < 8; refine++) {
      const t = (low + high) / 2,
        p = { x: from.x + dx * t, y: from.y + dy * t },
        q = project(p, size);
      if (Math.hypot(q.x - p.x, q.y - p.y) <= 0.01) {
        low = t;
        safe = q;
      } else high = t;
    }
    const hit = { x: from.x + dx * high, y: from.y + dy * high },
      outside = project(hit, size),
      nx = outside.x - hit.x,
      ny = outside.y - hit.y,
      length = Math.hypot(nx, ny) || 1;
    return {
      point: safe,
      fraction: low,
      normal: { x: nx / length, y: ny / length },
    };
  }
  return { point: safe, fraction: 1, normal: undefined };
}

/** Only the velocity into a surface rebounds; tangential motion remains untouched. */
export function reflectMotion(
  body: MovingPoint,
  normal: Point,
  restitution: number,
  impulse?: Point,
) {
  const speed =
    (body.vx + (impulse?.x ?? 0)) * normal.x +
    (body.vy + (impulse?.y ?? 0)) * normal.y;
  if (speed >= 0) return false;
  const own = body.vx * normal.x + body.vy * normal.y;
  const tangent = Math.abs(
      -(body.vx + (impulse?.x ?? 0)) * normal.y +
        (body.vy + (impulse?.y ?? 0)) * normal.x,
    ),
    bounce = -speed < 160 && -speed < tangent * 0.4 ? 0 : restitution;
  body.vx -= (1 + bounce) * own * normal.x;
  body.vy -= (1 + bounce) * own * normal.y;
  if (impulse) {
    const force = impulse.x * normal.x + impulse.y * normal.y;
    impulse.x -= (1 + bounce) * force * normal.x;
    impulse.y -= (1 + bounce) * force * normal.y;
  }
  return bounce > 0;
}

export function advanceProjectedMotion(
  body: MovingPoint,
  impulse: Point,
  dt: number,
  size: number,
  project: Project,
  restitution = 0.72,
  onImpact?: (normalSpeed: number) => void,
) {
  const start = project(body, size);
  body.x = start.x;
  body.y = start.y;
  let remaining = dt;
  let normal: Point | undefined;
  for (let contact = 0; contact < 3 && remaining > 0.00001; contact++) {
    const to = {
        x: body.x + (body.vx + impulse.x) * remaining,
        y: body.y + (body.vy + impulse.y) * remaining,
      },
      hit = traceProjectedTravel(body, to, size, project);
    body.x = hit.point.x;
    body.y = hit.point.y;
    if (!hit.normal) break;
    onImpact?.(
      Math.max(
        0,
        -(
          (body.vx + impulse.x) * hit.normal.x +
          (body.vy + impulse.y) * hit.normal.y
        ),
      ),
    );
    if (reflectMotion(body, hit.normal, restitution, impulse))
      normal = hit.normal;
    remaining *= 1 - hit.fraction;
  }
  return normal;
}
