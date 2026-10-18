import type { CompanionParticle } from './companion-effects';

type Point = { x: number; y: number };
const strands = [
  { offset: 0, length: 1, width: 7, alpha: 0.12, color: '#d6c8ff' },
  { offset: 0, length: 1, width: 1.9, alpha: 0.95, color: '#fff4e0' },
  { offset: -4, length: 0.88, width: 1.05, alpha: 0.62, color: '#d2bcff' },
  { offset: 4, length: 0.76, width: 1.1, alpha: 0.65, color: '#d7edff' },
  { offset: -8, length: 0.57, width: 0.7, alpha: 0.4, color: '#e6d7ff' },
  { offset: 8, length: 0.43, width: 0.7, alpha: 0.45, color: '#fff0cc' },
] as const;
const makePoints = () => Array.from({ length: 30 }, () => ({ x: 0, y: 0 }));
type TrailGeometry = {
  points: Point[];
  rail: Point[];
  midpoints: Point[];
  count: number;
};
// Particle ownership bounds this scratch memory; it disappears with the ribbon.
const trailGeometry = new WeakMap<CompanionParticle, TrailGeometry>();
const fadeColor = (color: string, t: number) =>
  color +
  Math.round(Math.pow(Math.max(0, 1 - t), 0.75) * 255)
    .toString(16)
    .padStart(2, '0');
const strandStops = [29, 30].map((count) =>
  strands.map((strand) => {
    const end = Math.max(3, Math.floor((count - 1) * strand.length));
    return Array.from({ length: Math.floor(end / 5) + 1 }, (_, segment) => {
      const start = segment * 5,
        stop = Math.min(end, start + 4);
      return {
        from: fadeColor(strand.color, start / (end + 1)),
        to: fadeColor(strand.color, (stop + 1) / (end + 1)),
        flat: fadeColor(strand.color, (start + stop + 1) / (2 * (end + 1))),
      };
    });
  }),
);

/** Follow the shortest angular arc, and ease length independently of speed noise. */
export function advanceCometTrail(p: CompanionParticle, dt: number) {
  const target = p.cometTrail;
  if (!target) return;
  const blend = 1 - Math.exp(-Math.max(0, Math.min(100, dt)) * 0.012);
  const angle = p.beamAngle ?? target.angle;
  const difference = Math.atan2(
    Math.sin(target.angle - angle),
    Math.cos(target.angle - angle),
  );
  p.beamAngle = angle + difference * blend;
  p.size += (target.length * 0.5 - p.size) * blend;
  p.x = target.x;
  p.y = target.y;
  const path = (p.cometPath ??= []);
  const last = path[path.length - 1];
  if (!last || Math.hypot(last.x - target.x, last.y - target.y) > 3) {
    path.push({ x: target.x, y: target.y });
    if (path.length > 128) path.shift();
  }
}

/** Sample the actual flight path, so a long tail bends behind a turn instead of pivoting as a rigid beam. */
function trailPoints(p: CompanionParticle) {
  let geometry = trailGeometry.get(p);
  if (!geometry) {
    geometry = {
      points: makePoints(),
      rail: makePoints(),
      midpoints: makePoints(),
      count: 0,
    };
    trailGeometry.set(p, geometry);
  }
  const points = geometry.points,
    history = p.cometPath;
  const length = p.size * 2,
    skip = (p.cometTrail?.w ?? 48) * 0.48;
  let count = 0;
  let walked = 0,
    previous: Point = p,
    nextDistance = skip;
  const spacing = length / 28;
  let direction = p.beamAngle ?? 0;
  for (
    let i = (history?.length ?? 0) - 1;
    i >= 0 && walked < length + skip;
    i--
  ) {
    const next = history![i]!,
      distance = Math.hypot(next.x - previous.x, next.y - previous.y);
    if (distance < 0.01) continue;
    direction = Math.atan2(previous.y - next.y, previous.x - next.x);
    while (nextDistance <= walked + distance && count < 30) {
      const t = (nextDistance - walked) / distance;
      const point = points[count++]!;
      point.x = previous.x + (next.x - previous.x) * t - p.x;
      point.y = previous.y + (next.y - previous.y) * t - p.y;
      nextDistance += spacing;
    }
    walked += distance;
    previous = next;
  }
  while (count < 29) {
    const distance = Math.max(0, nextDistance - walked);
    const point = points[count++]!;
    point.x = previous.x - Math.cos(direction) * distance - p.x;
    point.y = previous.y - Math.sin(direction) * distance - p.y;
    nextDistance += spacing;
  }
  geometry.count = count;
  return geometry;
}

function starPath(ctx: CanvasRenderingContext2D, radius: number, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5,
      r = radius * (i % 2 ? 0.46 : 1);
    if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Fine open light paths; the body stays readable through the effect. */
export function paintCometLight(
  ctx: CanvasRenderingContext2D,
  p: CompanionParticle,
) {
  const t = Math.max(0, Math.min(1, 1 - p.life / p.max));
  ctx.lineCap = 'round';
  if (p.portal) {
    const incoming = p.portal.endsWith('in'),
      leaf = p.portal.startsWith('leaf'),
      cloud = p.portal.startsWith('cloud');
    const radius = p.size * (incoming ? 1.9 - t * 1.35 : 0.45 + t * 1.7);
    ctx.globalAlpha *= Math.sin(Math.PI * Math.min(0.98, t)) * 0.95;
    ctx.save();
    ctx.rotate(t * 2.3 + 0.35);
    ctx.strokeStyle = leaf ? '#a1f8d4' : cloud ? '#d9f4ff' : '#d9caff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.8, 0, 0.2 + t, Math.PI * 1.8 + t);
    ctx.stroke();
    ctx.restore();
    if (!leaf && !cloud) {
      ctx.strokeStyle = '#f7ecff';
      ctx.lineWidth = 1.15;
      starPath(ctx, radius * 0.7, t * 0.8);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + t * (incoming ? -2 : 2),
        r = radius;
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.8);
      ctx.strokeStyle = leaf ? '#c8ffea' : cloud ? '#edfbff' : '#f4eaff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(3, 0);
      ctx.moveTo(0, -3);
      ctx.lineTo(0, 3);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }
  const { points, rail, midpoints, count } = trailPoints(p);
  const alpha = ctx.globalAlpha;
  // One bright spine, two quiet rails and two shorter hairlines share one path.
  for (let strandIndex = 0; strandIndex < strands.length; strandIndex++) {
    const strand = strands[strandIndex]!;
    const end = Math.max(3, Math.floor((count - 1) * strand.length));
    ctx.lineWidth = strand.width;
    ctx.globalAlpha = alpha * strand.alpha;
    for (let i = 0; i <= end; i++) {
      const point = points[i]!,
        next = points[Math.min(i + 1, count - 1)]!;
      const a = Math.atan2(next.y - point.y, next.x - point.x),
        spread = Math.sin((i / end) * Math.PI) * strand.offset;
      const x = point.x - Math.sin(a) * spread,
        y = point.y + Math.cos(a) * spread;
      const vertex = rail[i]!;
      vertex.x = x;
      vertex.y = y;
    }
    for (let i = 0; i < end; i++) {
      const a = rail[i]!,
        b = rail[i + 1]!,
        point = midpoints[i]!;
      point.x = (a.x + b.x) * 0.5;
      point.y = (a.y + b.y) * 0.5;
    }
    // Fade by distance along the path, not by its bounding chord: a looping
    // trail must not blink out when its two ends happen to meet.
    for (let start = 0; start <= end; start += 5) {
      const stop = Math.min(end, start + 4);
      const from = start === 0 ? rail[0]! : midpoints[start - 1]!;
      const to = stop === end ? rail[end]! : midpoints[stop]!;
      const stops = strandStops[count - 29]![strandIndex]![start / 5]!;
      if (Math.hypot(to.x - from.x, to.y - from.y) > 1) {
        const fade = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
        fade.addColorStop(0, stops.from);
        fade.addColorStop(1, stops.to);
        ctx.strokeStyle = fade;
      } else ctx.strokeStyle = stops.flat;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      for (let i = start; i <= stop; i++) {
        const control = rail[i]!,
          next = i === end ? control : midpoints[i]!;
        ctx.quadraticCurveTo(control.x, control.y, next.x, next.y);
      }
      ctx.stroke();
    }
  }
}
