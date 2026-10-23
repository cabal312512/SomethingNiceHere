/** Change the rest shape under either a grip or contact, without slow idle creep. */
export function moldClay(soft, dt) {
  const rate = 1 - Math.exp(-dt * (soft.molding ? 60 : 38));
  let signedArea = 0;
  for (let i = 0; i < soft.nodes.length; i++) {
    const a = soft.nodes[i],
      b = soft.nodes[(i + 1) % soft.nodes.length];
    signedArea += a.x * b.y - a.y * b.x;
  }
  const currentArea = Math.abs(signedArea * 0.5);
  // Strong compression can compact putty; it must not inflate back like a balloon.
  if (currentArea < soft.restArea * 0.95)
    soft.restArea +=
      (Math.max(soft.referenceArea * 0.45, currentArea) - soft.restArea) *
      (1 - Math.exp(-dt * 16));
  for (const link of soft.links) {
    const distance = Math.hypot(link.a.x - link.b.x, link.a.y - link.b.y),
      yieldLength = Math.max(0.12, link.rest * 0.008),
      change = distance - link.rest;
    if (Math.abs(change) <= yieldLength) continue;
    const target = Math.max(
      link.reference * 0.4,
      Math.min(link.reference * 2, distance),
    );
    link.rest += (target - link.rest) * rate;
  }
}

/** A finger carries a patch of putty rather than pulling three isolated mesh points. */
export function pinClay(soft, grip) {
  let x = 0,
    y = 0;
  for (const point of grip.weights) {
    x += point.body.x * point.w;
    y += point.body.y * point.w;
  }
  const dx = grip.target.x - x,
    dy = grip.target.y - y,
    distance = Math.hypot(dx, dy),
    move = Math.min(1, (soft.radius * 0.18) / Math.max(distance, 0.001)),
    reach = soft.radius * 0.9;
  for (const body of soft.bodies) {
    const d2 = (body.x - x) ** 2 + (body.y - y) ** 2,
      influence = Math.exp(-d2 / (reach * reach));
    body.x += dx * move * influence;
    body.y += dy * move * influence;
    body.wake();
  }
  constrainClay(soft);
}

/** Preserve a solid patch: bounded local stretch and non-inverted centre triangles. */
export function constrainClay(soft) {
  const center = soft.center,
    nodes = soft.nodes,
    minArea = (soft.restArea / nodes.length) * 0.1;
  for (let iter = 0; iter < 3; iter++) {
    for (const link of soft.links) {
      const dx = link.b.x - link.a.x,
        dy = link.b.y - link.a.y,
        d = Math.hypot(dx, dy),
        target = Math.max(
          link.reference * 0.3,
          Math.min(link.reference * 2.2, d),
        );
      if (Math.abs(d - target) < 0.001) continue;
      const correction = ((d - target) / Math.max(d, 0.001)) * 0.5;
      link.a.x += dx * correction;
      link.a.y += dy * correction;
      link.b.x -= dx * correction;
      link.b.y -= dy * correction;
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i],
        b = nodes[(i + 1) % nodes.length],
        signed =
          ((a.x - center.x) * (b.y - center.y) -
            (a.y - center.y) * (b.x - center.x)) *
          0.5;
      if (signed >= minArea) continue;
      const ax = (b.y - center.y) * 0.5,
        ay = (center.x - b.x) * 0.5,
        bx = (center.y - a.y) * 0.5,
        by = (a.x - center.x) * 0.5,
        cx = -ax - bx,
        cy = -ay - by,
        sum = ax * ax + ay * ay + bx * bx + by * by + cx * cx + cy * cy,
        correction = Math.min(1, (minArea - signed) / Math.max(sum, 0.001));
      a.x += ax * correction;
      a.y += ay * correction;
      b.x += bx * correction;
      b.y += by * correction;
      center.x += cx * correction;
      center.y += cy * correction;
    }
    for (const node of nodes) {
      const dx = node.x - center.x,
        dy = node.y - center.y,
        distance = Math.hypot(dx, dy),
        limit = soft.referenceReach * 1.8;
      if (distance <= limit) continue;
      node.x = center.x + (dx * limit) / distance;
      node.y = center.y + (dy * limit) / distance;
    }
  }
}

export function clayContourCrosses(nodes) {
  const side = (a, b, p) =>
    (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i],
      b = nodes[(i + 1) % nodes.length];
    for (let j = i + 2; j < nodes.length; j++) {
      if (i === 0 && j === nodes.length - 1) continue;
      const c = nodes[j],
        d = nodes[(j + 1) % nodes.length];
      if (
        side(a, b, c) * side(a, b, d) < -0.001 &&
        side(c, d, a) * side(c, d, b) < -0.001
      )
        return true;
    }
  }
  return false;
}

/** Dissipate deformation, preserving the body's shared translation and rotation. */
export function settleClay(soft, dt) {
  let mass = 0,
    x = 0,
    y = 0,
    vx = 0,
    vy = 0;
  for (const body of soft.bodies) {
    mass += body.mass;
    x += body.x * body.mass;
    y += body.y * body.mass;
    vx += body.vx * body.mass;
    vy += body.vy * body.mass;
  }
  x /= mass;
  y /= mass;
  vx /= mass;
  vy /= mass;
  let momentum = 0,
    inertia = 0;
  for (const body of soft.bodies) {
    const dx = body.x - x,
      dy = body.y - y;
    momentum += (dx * (body.vy - vy) - dy * (body.vx - vx)) * body.mass;
    inertia += (dx * dx + dy * dy) * body.mass;
  }
  const spin = momentum / Math.max(inertia, 0.001),
    keep = Math.exp(-24 * dt);
  for (const body of soft.bodies) {
    const rigidVX = vx - spin * (body.y - y),
      rigidVY = vy + spin * (body.x - x);
    body.vx = rigidVX + (body.vx - rigidVX) * keep;
    body.vy = rigidVY + (body.vy - rigidVY) * keep;
  }
}
