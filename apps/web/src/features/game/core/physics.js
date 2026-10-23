// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.
import { math } from './config.js';
import {
  moldClay,
  settleClay,
  pinClay,
  constrainClay,
  clayContourCrosses,
} from './clay-plasticity.js';

const { clamp } = math;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
let nextID = 1;

function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++)
    s += cross(poly[i], poly[(i + 1) % poly.length]);
  return s * 0.5;
}
function centroid(poly) {
  let a = 0,
    x = 0,
    y = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      k = cross(p, q);
    a += k;
    x += (p.x + q.x) * k;
    y += (p.y + q.y) * k;
  }
  if (Math.abs(a) < 0.0001)
    return {
      x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
      y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
    };
  return { x: x / (3 * a), y: y / (3 * a) };
}
function pointIn(poly, p) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}
function hull(points) {
  const a = points
    .map((p) => ({ x: p.x, y: p.y }))
    .sort((p, q) => p.x - q.x || p.y - q.y);
  if (a.length < 4) return a;
  const turn = (a, b, c) =>
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
    lo = [],
    hi = [];
  for (const p of a) {
    while (lo.length > 1 && turn(lo.at(-2), lo.at(-1), p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = a.length - 1; i >= 0; i--) {
    const p = a[i];
    while (hi.length > 1 && turn(hi.at(-2), hi.at(-1), p) <= 0) hi.pop();
    hi.push(p);
  }
  lo.pop();
  hi.pop();
  return lo.concat(hi);
}
function clipHalf(poly, a, b, positive) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    sign = positive ? 1 : -1;
  const side = (p) => sign * (dx * (p.y - a.y) - dy * (p.x - a.x));
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      sp = side(p),
      sq = side(q);
    if (sp >= -1e-6) out.push({ x: p.x, y: p.y });
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out.filter(
    (p, i) => !i || Math.hypot(p.x - out[i - 1].x, p.y - out[i - 1].y) > 0.05,
  );
}
function split(poly, a, b, minArea = 40) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l2 = dx * dx + dy * dy;
  if (l2 < 16) return null;
  // 必须确实穿过实体两侧，不能用无限延长线切到手指没有划过的东西。
  const hits = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      ex = q.x - p.x,
      ey = q.y - p.y;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-7) continue;
    const t = ((p.x - a.x) * ey - (p.y - a.y) * ex) / den;
    const u = ((p.x - a.x) * dy - (p.y - a.y) * dx) / den;
    if (
      t >= -0.001 &&
      t <= 1.001 &&
      u >= 0 &&
      u <= 1 &&
      !hits.some((h) => Math.abs(h - t) < 0.001)
    )
      hits.push(t);
  }
  if (hits.length < 2) return null;
  const left = clipHalf(poly, a, b, true),
    right = clipHalf(poly, a, b, false);
  if (
    left.length < 3 ||
    right.length < 3 ||
    Math.abs(area(left)) < minArea ||
    Math.abs(area(right)) < minArea
  )
    return null;
  return [left, right];
}
function resample(poly, n) {
  const lengths = poly.map((p, i) =>
    Math.hypot(
      p.x - poly[(i + 1) % poly.length].x,
      p.y - poly[(i + 1) % poly.length].y,
    ),
  );
  const total = lengths.reduce((a, b) => a + b, 0),
    out = [];
  for (let j = 0; j < n; j++) {
    let s = (j * total) / n,
      i = 0;
    while (i < lengths.length - 1 && s > lengths[i]) s -= lengths[i++];
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      t = s / (lengths[i] || 1);
    out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  }
  return out;
}

class Body {
  constructor(x, y, vertices, options = {}) {
    this.id = nextID++;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.omega = 0;
    this.fx = 0;
    this.fy = 0;
    this.torque = 0;
    this.static = !!options.static;
    this.circle = options.radius || 0;
    this.local = vertices || [];
    this.localParts = options.parts || null;
    this.parts = null;
    this.area = this.circle
      ? Math.PI * this.circle * this.circle
      : (this.localParts || [this.local]).reduce(
          (sum, polygon) => sum + Math.abs(area(polygon)),
          0,
        );
    this.mass = Math.max(0.06, (this.area / 1200) * (options.density || 1));
    this.invMass = this.static ? 0 : 1 / this.mass;
    let inertia = this.mass * (this.circle * this.circle) * 0.5;
    if (!this.circle) {
      let numerator = 0,
        denominator = 0;
      for (const polygon of this.localParts || [this.local]) {
        let polygonNumerator = 0,
          polygonDenominator = 0;
        for (let i = 0; i < polygon.length; i++) {
          const p = polygon[i],
            q = polygon[(i + 1) % polygon.length],
            c = this.localParts ? cross(p, q) : Math.abs(cross(p, q));
          polygonNumerator += c * (dot(p, p) + dot(p, q) + dot(q, q));
          polygonDenominator += c;
        }
        numerator += Math.abs(polygonNumerator);
        denominator += Math.abs(polygonDenominator);
      }
      inertia = (this.mass * numerator) / Math.max(6 * denominator, 1);
    }
    this.invInertia = this.static ? 0 : 1 / Math.max(1, inertia);
    this.bounce = options.bounce ?? 0.24;
    this.friction = options.friction ?? 0.4;
    this.externalBounds = !!options.externalBounds;
    this.group = options.group || 0;
    this.soft = !!options.soft;
    this.plastic = !!options.plastic;
    this.sleep = 0;
    this.sleeping = false;
    this.entity = null;
    this.vertices = [];
    this.aabb = {};
    this.sync();
  }
  scale(factor) {
    if (!Number.isFinite(factor) || factor <= 0 || Math.abs(factor - 1) < 1e-6)
      return;
    const previousMass = this.mass;
    this.circle *= factor;
    this.local = this.local.map((p) => ({ x: p.x * factor, y: p.y * factor }));
    if (this.localParts)
      this.localParts = this.localParts.map((points) =>
        points.map((p) => ({ x: p.x * factor, y: p.y * factor })),
      );
    this.area *= factor * factor;
    this.mass = Math.max(0.06, this.mass * factor * factor);
    const inertiaRatio = (factor * factor * this.mass) / previousMass;
    if (this._sceneInvInertia) this._sceneInvInertia /= inertiaRatio;
    if (!this.static) {
      this.invMass = 1 / this.mass;
      this.invInertia /= inertiaRatio;
    }
    this.sync();
  }
  sync() {
    if (this.circle) {
      this.aabb = {
        minX: this.x - this.circle,
        minY: this.y - this.circle,
        maxX: this.x + this.circle,
        maxY: this.y + this.circle,
      };
      return;
    }
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle);
    const transform = (p) => ({
      x: this.x + p.x * c - p.y * s,
      y: this.y + p.x * s + p.y * c,
    });
    this.vertices = this.local.map(transform);
    if (this.localParts)
      this.parts = this.localParts.map((polygon) => {
        const vertices = polygon.map(transform),
          center = centroid(vertices);
        return {
          x: center.x,
          y: center.y,
          circle: 0,
          vertices,
          aabb: {
            minX: Math.min(...vertices.map((p) => p.x)),
            maxX: Math.max(...vertices.map((p) => p.x)),
            minY: Math.min(...vertices.map((p) => p.y)),
            maxY: Math.max(...vertices.map((p) => p.y)),
          },
        };
      });
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of this.vertices) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    this.aabb = { minX, minY, maxX, maxY };
  }
  wake() {
    this.sleeping = false;
    this.sleep = 0;
  }
  force(fx, fy, p) {
    if (this.static) return;
    this.wake();
    this.fx += fx;
    this.fy += fy;
    if (p) this.torque += (p.x - this.x) * fy - (p.y - this.y) * fx;
  }
  impulse(vx, vy) {
    if (this.static) return;
    this.wake();
    this.vx += vx;
    this.vy += vy;
  }
  polygon() {
    if (!this.circle) return this.vertices.map((p) => ({ x: p.x, y: p.y }));
    const out = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      out.push({
        x: this.x + Math.cos(a) * this.circle,
        y: this.y + Math.sin(a) * this.circle,
      });
    }
    return out;
  }
  renderPolygon() {
    return this.polygon();
  }
  overlapsCircle(x, y, radius) {
    return !!contact(this, {
      x,
      y,
      circle: radius,
      aabb: {
        minX: x - radius,
        maxX: x + radius,
        minY: y - radius,
        maxY: y + radius,
      },
    });
  }
  visualMetrics() {
    const w = this.circle
      ? this.circle * 2
      : Math.max(...this.local.map((p) => p.x)) -
        Math.min(...this.local.map((p) => p.x));
    const h = this.circle
      ? this.circle * 2
      : Math.max(...this.local.map((p) => p.y)) -
        Math.min(...this.local.map((p) => p.y));
    return { w, h, r: Math.max(w, h) };
  }
  static rectangle(x, y, w, h, o = {}) {
    return new Body(
      x,
      y,
      [
        { x: -w / 2, y: -h / 2 },
        { x: w / 2, y: -h / 2 },
        { x: w / 2, y: h / 2 },
        { x: -w / 2, y: h / 2 },
      ],
      o,
    );
  }
  static circle(x, y, r, o = {}) {
    return new Body(x, y, null, { ...o, radius: r });
  }
  // Convex pieces share one rigid body; gaps between them have no collision surface.
  static compound(x, y, parts, o = {}) {
    const points = parts.flat(),
      left = Math.min(...points.map((p) => p.x)),
      right = Math.max(...points.map((p) => p.x)),
      top = Math.min(...points.map((p) => p.y)),
      bottom = Math.max(...points.map((p) => p.y));
    return new Body(
      x,
      y,
      [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom },
      ],
      { ...o, parts },
    );
  }
  static fromPolygon(poly, o = {}) {
    const c = centroid(poly);
    return new Body(
      c.x,
      c.y,
      poly.map((p) => ({ x: p.x - c.x, y: p.y - c.y })),
      o,
    );
  }
}

function project(body, n) {
  if (body.circle) {
    const d = body.x * n.x + body.y * n.y;
    return [d - body.circle, d + body.circle];
  }
  let min = Infinity,
    max = -Infinity;
  for (const p of body.vertices) {
    const d = dot(p, n);
    min = Math.min(min, d);
    max = Math.max(max, d);
  }
  return [min, max];
}
function support(body, n, maximize) {
  const points = body.vertices;
  let best = maximize ? -Infinity : Infinity,
    selected = [];
  for (const p of points) {
    const d = dot(p, n);
    if ((maximize && d > best + 0.25) || (!maximize && d < best - 0.25)) {
      best = d;
      selected = [p];
    } else if (Math.abs(d - best) <= 0.25) selected.push(p);
  }
  return selected;
}
function contact(a, b) {
  if (!a.parts && !b.parts) return convexContact(a, b);
  let deepest = null;
  for (const partA of a.parts || [a])
    for (const partB of b.parts || [b]) {
      const candidate = convexContact(partA, partB);
      if (candidate && (!deepest || candidate.depth > deepest.depth))
        deepest = candidate;
    }
  return deepest;
}
function convexContact(a, b) {
  const aa = a.aabb,
    bb = b.aabb;
  if (
    aa.maxX <= bb.minX ||
    bb.maxX <= aa.minX ||
    aa.maxY <= bb.minY ||
    bb.maxY <= aa.minY
  )
    return null;
  if (a.circle && b.circle) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy),
      r = a.circle + b.circle;
    if (d >= r) return null;
    const n = d > 0.001 ? { x: dx / d, y: dy / d } : { x: 0, y: 1 };
    return {
      n,
      depth: r - d,
      points: [
        {
          x: a.x + n.x * (a.circle - (r - d) * 0.5),
          y: a.y + n.y * (a.circle - (r - d) * 0.5),
        },
      ],
    };
  }
  let depth = Infinity,
    norm = null;
  const axes = [];
  for (const body of [a, b])
    if (!body.circle) {
      const v = body.vertices;
      for (let i = 0; i < v.length; i++) {
        const p = v[i],
          q = v[(i + 1) % v.length],
          dx = q.x - p.x,
          dy = q.y - p.y,
          len = Math.hypot(dx, dy);
        if (len > 0.0001) axes.push({ x: -dy / len, y: dx / len });
      }
    }
  if (a.circle || b.circle) {
    const c = a.circle ? a : b,
      p = a.circle ? b : a;
    let near = null,
      ds = Infinity;
    for (const v of p.vertices) {
      const d = (v.x - c.x) ** 2 + (v.y - c.y) ** 2;
      if (d < ds) {
        ds = d;
        near = v;
      }
    }
    const dx = near.x - c.x,
      dy = near.y - c.y,
      len = Math.hypot(dx, dy);
    if (len > 0.001) axes.push({ x: dx / len, y: dy / len });
  }
  for (let n of axes) {
    const pa = project(a, n),
      pb = project(b, n),
      d = Math.min(pa[1] - pb[0], pb[1] - pa[0]);
    if (d <= 0) return null;
    if (d < depth) {
      depth = d;
      norm = { ...n };
    }
  }
  if (!norm) return null;
  if ((b.x - a.x) * norm.x + (b.y - a.y) * norm.y < 0) {
    norm.x *= -1;
    norm.y *= -1;
  }
  let points;
  if (a.circle)
    points = [
      {
        x: a.x + norm.x * (a.circle - depth * 0.5),
        y: a.y + norm.y * (a.circle - depth * 0.5),
      },
    ];
  else if (b.circle)
    points = [
      {
        x: b.x - norm.x * (b.circle - depth * 0.5),
        y: b.y - norm.y * (b.circle - depth * 0.5),
      },
    ];
  else {
    // 在碰撞法线对应的两个支撑面之间取接触点，平面接触保留两个点。
    const sa = support(a, norm, true),
      sb = support(b, norm, false),
      t = { x: -norm.y, y: norm.x };
    const ta = sa.map((p) => dot(p, t)),
      tb = sb.map((p) => dot(p, t));
    let lo = Math.max(Math.min(...ta), Math.min(...tb)),
      hi = Math.min(Math.max(...ta), Math.max(...tb));
    const nn = (dot(sa[0], norm) + dot(sb[0], norm)) * 0.5;
    if (lo > hi) {
      const q = sa.length === 1 ? sa[0] : sb[0];
      points = [{ x: q.x, y: q.y }];
    } else if (hi - lo > 5)
      points = [
        { x: norm.x * nn + t.x * lo, y: norm.y * nn + t.y * lo },
        { x: norm.x * nn + t.x * hi, y: norm.y * nn + t.y * hi },
      ];
    else {
      const v = (hi + lo) / 2;
      points = [{ x: norm.x * nn + t.x * v, y: norm.y * nn + t.y * v }];
    }
  }
  return { n: norm, depth, points };
}
function resolve(a, b, c, first, onImpact) {
  const sum = a.invMass + b.invMass;
  if (!sum) return;
  const n = c.n;
  if (a.sleeping && !b.sleeping && (Math.hypot(b.vx, b.vy) > 35 || c.depth > 2))
    a.wake();
  if (b.sleeping && !a.sleeping && (Math.hypot(a.vx, a.vy) > 35 || c.depth > 2))
    b.wake();
  const correction = (Math.max(0, c.depth - 0.16) * 0.63) / sum;
  if (!a.static) {
    a.x -= n.x * correction * a.invMass;
    a.y -= n.y * correction * a.invMass;
  }
  if (!b.static) {
    b.x += n.x * correction * b.invMass;
    b.y += n.y * correction * b.invMass;
  }
  let maxSpeed = 0;
  for (const p of c.points) {
    const ra = { x: p.x - a.x, y: p.y - a.y },
      rb = { x: p.x - b.x, y: p.y - b.y };
    let rv = {
      x: b.vx - b.omega * rb.y - a.vx + a.omega * ra.y,
      y: b.vy + b.omega * rb.x - a.vy - a.omega * ra.x,
    };
    const vn = dot(rv, n);
    maxSpeed = Math.max(maxSpeed, -vn);
    if (vn >= 0) continue;
    const raN = cross(ra, n),
      rbN = cross(rb, n),
      den = sum + raN * raN * a.invInertia + rbN * rbN * b.invInertia;
    const e =
      -vn > 45 && !a.plastic && !b.plastic
        ? a.static
          ? b.bounce
          : b.static
            ? a.bounce
            : Math.max(a.bounce, b.bounce)
        : 0;
    const j = (-(1 + e) * vn) / Math.max(0.0001, den) / c.points.length;
    const ix = j * n.x,
      iy = j * n.y;
    if (!a.static) {
      a.vx -= ix * a.invMass;
      a.vy -= iy * a.invMass;
      a.omega -= cross(ra, { x: ix, y: iy }) * a.invInertia;
    }
    if (!b.static) {
      b.vx += ix * b.invMass;
      b.vy += iy * b.invMass;
      b.omega += cross(rb, { x: ix, y: iy }) * b.invInertia;
    }
    rv = {
      x: b.vx - b.omega * rb.y - a.vx + a.omega * ra.y,
      y: b.vy + b.omega * rb.x - a.vy - a.omega * ra.x,
    };
    const t = { x: -n.y, y: n.x },
      rtA = cross(ra, t),
      rtB = cross(rb, t);
    let jt =
      -dot(rv, t) /
      (sum + rtA * rtA * a.invInertia + rtB * rtB * b.invInertia) /
      c.points.length;
    const mu = Math.sqrt(a.friction * b.friction);
    jt = clamp(jt, -j * mu, j * mu);
    const fx = jt * t.x,
      fy = jt * t.y;
    if (!a.static) {
      a.vx -= fx * a.invMass;
      a.vy -= fy * a.invMass;
      a.omega -= cross(ra, { x: fx, y: fy }) * a.invInertia;
    }
    if (!b.static) {
      b.vx += fx * b.invMass;
      b.vy += fy * b.invMass;
      b.omega += cross(rb, { x: fx, y: fy }) * b.invInertia;
    }
  }
  a.sync();
  b.sync();
  if (first && maxSpeed > 75 && onImpact) onImpact(a, b, maxSpeed, c.points[0]);
}

class SoftBody {
  constructor(poly, options = {}) {
    const a = Math.abs(area(poly)),
      n = clamp(Math.round(Math.sqrt(a) / 7), 12, 20),
      pts = resample(poly, n),
      center = centroid(poly);
    this.plastic = !!options.plastic;
    this.molding = false;
    this.grips = [];
    this.restArea = Math.abs(area(pts));
    this.referenceArea = this.restArea;
    this.nodes = [];
    this.links = [];
    this.id = nextID++;
    const perimeter = pts.reduce(
      (s, p, i) =>
        s + Math.hypot(p.x - pts[(i + 1) % n].x, p.y - pts[(i + 1) % n].y),
      0,
    );
    const r = clamp((perimeter / n) * 0.46, 3, 12);
    for (const p of pts)
      this.nodes.push(
        Body.circle(p.x, p.y, r, {
          ...options,
          group: this.id,
          soft: true,
          density: 0.48,
          bounce: this.plastic ? 0 : 0.25,
          friction: this.plastic ? 0.65 : 0.25,
        }),
      );
    this.center = Body.circle(
      center.x,
      center.y,
      Math.max(5, Math.sqrt(a / Math.PI) * 0.28),
      {
        ...options,
        group: this.id,
        soft: true,
        density: 0.38,
        bounce: this.plastic ? 0 : 0.2,
      },
    );
    this.bodies = [...this.nodes, this.center];
    this.referenceReach = Math.max(
      ...this.nodes.map((p) => Math.hypot(p.x - center.x, p.y - center.y)),
    );
    const add = (a, b, k) => {
      const rest = Math.hypot(a.x - b.x, a.y - b.y);
      this.links.push({
        a,
        b,
        rest,
        reference: rest,
        k: this.plastic ? k * 0.7 : k,
      });
    };
    for (let i = 0; i < n; i++) {
      add(this.nodes[i], this.nodes[(i + 1) % n], 0.32);
      add(this.nodes[i], this.nodes[(i + 2) % n], 0.075);
      add(this.nodes[i], this.center, 0.012);
    }
    for (let i = 0; i < Math.floor(n / 2); i++)
      add(this.nodes[i], this.nodes[(i + Math.floor(n / 2)) % n], 0.008);
    this.radius = Math.sqrt(a / Math.PI);
    this.popStrain = 0;
    this.kinematic = false;
  }
  setKinematic(value) {
    if (this.kinematic === value) return;
    this.kinematic = value;
    if (value) {
      this.motionStates = this.bodies.map((body) => ({
        body,
        static: body.static,
        invMass: body.invMass,
        invInertia: body.invInertia,
      }));
      for (const { body } of this.motionStates) {
        body.static = true;
        body.invMass = body.invInertia = 0;
        body.vx = body.vy = body.omega = body.fx = body.fy = body.torque = 0;
      }
    } else {
      for (const state of this.motionStates) {
        Object.assign(state.body, {
          static: state.static,
          invMass: state.invMass,
          invInertia: state.invInertia,
          vx: 0,
          vy: 0,
          omega: 0,
          fx: 0,
          fy: 0,
          torque: 0,
        });
        state.body.wake();
      }
      this.motionStates = undefined;
    }
  }
  polygon() {
    return this.nodes.map((n) => ({ x: n.x, y: n.y }));
  }
  gripAt(p) {
    // A material point inside the soft surface, not the nearest perimeter node.
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.center,
        b = this.nodes[i],
        c = this.nodes[(i + 1) % this.nodes.length];
      const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(den) < 0.001) continue;
      const u = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / den;
      const v = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / den,
        w = 1 - u - v;
      if (Math.min(u, v, w) >= -0.001)
        return [
          { body: a, w: u },
          { body: b, w: v },
          { body: c, w },
        ];
    }
    const b = this.bodies.reduce((a, b) =>
      Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y)
        ? a
        : b,
    );
    return [{ body: b, w: 1 }];
  }
  pin(grip) {
    if (this.plastic) {
      pinClay(this, grip);
      this.repairClayContour();
      return;
    }
    const points = grip.weights,
      anchor = points.reduce(
        (a, p) => ({ x: a.x + p.body.x * p.w, y: a.y + p.body.y * p.w }),
        { x: 0, y: 0 },
      );
    const sum = points.reduce((s, p) => s + p.w * p.w, 0) || 1;
    for (const p of points) {
      p.body.x += ((grip.target.x - anchor.x) * p.w) / sum;
      p.body.y += ((grip.target.y - anchor.y) * p.w) / sum;
      p.body.wake();
    }
  }
  solve(dt) {
    if (this.kinematic) return;
    const old = this.bodies.map((b) => ({ x: b.x, y: b.y }));
    if (this.plastic) moldClay(this, dt);
    for (let iter = 0; iter < 5; iter++) {
      for (const l of this.links) {
        const dx = l.b.x - l.a.x,
          dy = l.b.y - l.a.y,
          d = Math.hypot(dx, dy);
        if (d < 0.001) continue;
        const c = (((d - l.rest) / d) * l.k) / (l.a.invMass + l.b.invMass);
        l.a.x += dx * c * l.a.invMass;
        l.a.y += dy * c * l.a.invMass;
        l.b.x -= dx * c * l.b.invMass;
        l.b.y -= dy * c * l.b.invMass;
      }
      const n = this.nodes.length,
        pts = this.nodes;
      let signed = 0,
        sum = 0;
      const gradients = [];
      for (let i = 0; i < n; i++) {
        const p = pts[i],
          next = pts[(i + 1) % n],
          prev = pts[(i + n - 1) % n];
        signed += p.x * next.y - p.y * next.x;
        const g = { x: (next.y - prev.y) * 0.5, y: (prev.x - next.x) * 0.5 };
        gradients.push(g);
        sum += (g.x * g.x + g.y * g.y) * p.invMass;
      }
      const lambda =
        clamp((signed * 0.5 - this.restArea) / Math.max(sum, 1), -0.65, 0.65) *
        0.16;
      for (let i = 0; i < n; i++) {
        pts[i].x -= gradients[i].x * lambda * pts[i].invMass;
        pts[i].y -= gradients[i].y * lambda * pts[i].invMass;
      }
      for (const grip of this.grips) this.pin(grip);
    }
    if (this.plastic) {
      constrainClay(this);
      this.repairClayContour();
    }
    this.bodies.forEach((b, i) => {
      const feedback = this.plastic ? 0.12 : 0.9;
      b.vx += ((b.x - old[i].x) / dt) * feedback;
      b.vy += ((b.y - old[i].y) / dt) * feedback;
      b.sync();
    });
    if (this.plastic) settleClay(this, dt);
  }
  repairClayContour() {
    if (!clayContourCrosses(this.nodes)) return;
    // Rare recovery after an extreme drag: reuse the existing hull and resampler.
    const outline = resample(hull(this.nodes), this.nodes.length),
      origin = this.nodes[0];
    let start = 0;
    for (let i = 1; i < outline.length; i++)
      if (
        Math.hypot(outline[i].x - origin.x, outline[i].y - origin.y) <
        Math.hypot(outline[start].x - origin.x, outline[start].y - origin.y)
      )
        start = i;
    for (let i = 0; i < this.nodes.length; i++) {
      const point = outline[(i + start) % outline.length];
      this.nodes[i].x = point.x;
      this.nodes[i].y = point.y;
    }
    const center = centroid(outline);
    this.center.x = center.x;
    this.center.y = center.y;
  }
}

class World {
  constructor(w, h) {
    this.bodies = [];
    this.soft = [];
    this.gravity = 850;
    this.gravityX = 0;
    this.onImpact = null;
    this.pairs = 0;
    this.bounds = [];
    this.floorInset = 15;
    this.ceiling = 36;
    this._cells = new Map();
    this._cellLists = [];
    this._collisionPairs = [];
    this._seenPairs = new Set();
    this.resize(w, h);
  }
  resize(w, h) {
    this.width = w;
    this.height = h;
    const o = { static: true, bounce: 0.65, friction: 0.65 };
    this.bounds = [
      Body.rectangle(w / 2, h + 50 - this.floorInset, w + 200, 100, o),
      Body.rectangle(-45, h / 2, 100, h + 400, o),
      Body.rectangle(w + 45, h / 2, 100, h + 400, o),
      Body.rectangle(w / 2, this.ceiling - 50, w + 200, 100, o),
    ];
  }
  add(b) {
    this.bodies.push(b);
    return b;
  }
  remove(b) {
    const i = this.bodies.indexOf(b);
    if (i >= 0) this.bodies.splice(i, 1);
  }
  addSoft(s) {
    this.soft.push(s);
    s.bodies.forEach((b) => this.add(b));
  }
  removeSoft(s) {
    s.bodies.forEach((b) => this.remove(b));
    const i = this.soft.indexOf(s);
    if (i >= 0) this.soft.splice(i, 1);
  }
  clear() {
    this.bodies = [];
    this.soft = [];
    this._cells = new Map();
    this._cellLists = [];
    this._collisionPairs = [];
    this._seenPairs = new Set();
  }
  step(dt) {
    const rigidDamp = Math.exp(-0.12 * dt),
      softDamp = Math.exp(-0.65 * dt),
      angularDamp = Math.exp(-0.6 * dt);
    for (const b of this.bodies) {
      if (!b.static && !b.sleeping) {
        b.vx += (this.gravityX + b.fx * b.invMass) * dt;
        b.vy += (this.gravity + b.fy * b.invMass) * dt;
        b.omega += b.torque * b.invInertia * dt;
        const damp = b.soft ? softDamp : rigidDamp;
        b.vx *= damp;
        b.vy *= damp;
        b.omega *= angularDamp;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 1150) {
          b.vx *= 1150 / speed;
          b.vy *= 1150 / speed;
        }
        b.omega = clamp(b.omega, -22, 22);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.omega * dt;
        b.sync();
      }
      b.fx = b.fy = b.torque = 0;
    }
    for (const s of this.soft) s.solve(dt);
    // Each grid coordinate is clamped to [-1, ceil(size / 48)]; the stride
    // therefore gives unique numeric keys without allocating cell-name strings.
    // Cell and pair traversal order stays identical to the original broad phase.
    const cells = this._cells,
      cellLists = this._cellLists,
      pairs = this._collisionPairs,
      seen = this._seenPairs,
      size = 48,
      maxCellX = Math.ceil(this.width / size),
      maxCellY = Math.ceil(this.height / size),
      columns = maxCellX + 2;
    cells.clear();
    seen.clear();
    let usedCells = 0,
      usedPairs = 0;
    const addPair = (a, b) => {
      const pair = pairs[usedPairs];
      if (pair) {
        pair[0] = a;
        pair[1] = b;
      } else pairs[usedPairs] = [a, b];
      usedPairs++;
    };
    for (const b of this.bodies) {
      if (
        !Number.isFinite(b.x + b.y + b.vx + b.vy + b.angle) ||
        Math.abs(b.x) > this.width + 10000 ||
        Math.abs(b.y) > this.height + 10000
      ) {
        b.x = this.width / 2;
        b.y = this.ceiling + Math.max(5, b.circle);
        b.vx = b.vy = b.omega = b.angle = 0;
        b.sync();
      }
      const q = b.aabb;
      if (
        !Number.isFinite(q.minX) ||
        !Number.isFinite(q.maxX) ||
        !Number.isFinite(q.minY) ||
        !Number.isFinite(q.maxY)
      )
        continue;
      const x0 = Math.max(-1, Math.floor(q.minX / size)),
        x1 = Math.min(maxCellX, Math.floor(q.maxX / size)),
        y0 = Math.max(-1, Math.floor(q.minY / size)),
        y1 = Math.min(maxCellY, Math.floor(q.maxY / size));
      if (x1 - x0 > 60 || y1 - y0 > 60) continue;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const key = (y + 1) * columns + x + 1,
            existing = cells.get(key);
          let cell = existing;
          if (!cell) {
            cell = cellLists[usedCells] ?? (cellLists[usedCells] = []);
            cell.length = 0;
            usedCells++;
            cells.set(key, cell);
          }
          for (const other of cell) {
            if (
              (b.group && b.group === other.group) ||
              (b.sleeping && other.sleeping)
            )
              continue;
            const a = b.aabb,
              o = other.aabb;
            if (
              a.maxX + 2 < o.minX ||
              o.maxX + 2 < a.minX ||
              a.maxY + 2 < o.minY ||
              o.maxY + 2 < a.minY
            )
              continue;
            const pk =
              Math.min(b.id, other.id) + ':' + Math.max(b.id, other.id);
            if (!seen.has(pk)) {
              seen.add(pk);
              addPair(b, other);
            }
          }
          cell.push(b);
        }
      if (!b.sleeping && !b.externalBounds)
        for (const wall of this.bounds) {
          const a = b.aabb,
            o = wall.aabb;
          if (
            a.maxX + 2 >= o.minX &&
            o.maxX + 2 >= a.minX &&
            a.maxY + 2 >= o.minY &&
            o.maxY + 2 >= a.minY
          )
            addPair(b, wall);
        }
    }
    pairs.length = usedPairs;
    cellLists.length = usedCells;
    this.pairs = pairs.length;
    for (let iter = 0; iter < 4; iter++)
      for (const [a, b] of pairs) {
        const c = contact(a, b);
        if (c) resolve(a, b, c, iter === 0, this.onImpact);
      }
    for (const b of this.bodies) {
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy + b.angle)) {
        b.x = this.width / 2;
        b.y = 50;
        b.vx = b.vy = b.omega = b.angle = 0;
        b.sync();
      }
      this.contain(b);
      if (!b.soft) {
        if (Math.hypot(b.vx, b.vy) < 8 && Math.abs(b.omega) < 0.15) {
          b.sleep += dt;
          if (b.sleep > 1.0) {
            b.sleeping = true;
            b.vx = b.vy = b.omega = 0;
          }
        } else b.sleep = 0;
      }
    }
  }
  contain(b) {
    if (b.static || b.externalBounds) return;
    b.sync();
    const q = b.aabb;
    const dx =
      q.minX < 5
        ? 5 - q.minX
        : q.maxX > this.width - 5
          ? this.width - 5 - q.maxX
          : 0;
    const dy =
      q.minY < this.ceiling
        ? this.ceiling - q.minY
        : q.maxY > this.height - this.floorInset
          ? this.height - this.floorInset - q.maxY
          : 0;
    if (dx) {
      b.x += dx;
      if (b.vx * dx < 0) b.vx = -b.vx * b.bounce;
    }
    if (dy) {
      b.y += dy;
      if (b.vy * dy < 0) b.vy = -b.vy * b.bounce;
    }
    if (dx || dy) b.sync();
  }
}

export const Physics = {
  Body,
  World,
  SoftBody,
  area,
  centroid,
  pointIn,
  hull,
  split,
  clipHalf,
  resample,
  contact,
};
