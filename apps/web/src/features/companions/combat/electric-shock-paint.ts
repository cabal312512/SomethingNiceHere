import type { CombatPoint } from './model';
type Shock = CombatPoint & {
  size: number;
  start: number;
  until?: number;
};
export const electricImpactLife = 680;
// Open, uneven paths crawl around the silhouette rather than forming a radial halo.
const arcs = [
  [
    -0.27, -0.65, -0.51, -0.5, -0.4, -0.3, -0.67, -0.14, -0.49, 0.12, -0.6,
    0.35, -0.35, 0.53,
  ],
  [
    0.08, -0.56, 0.31, -0.69, 0.29, -0.44, 0.57, -0.32, 0.45, -0.11, 0.65, 0.06,
    0.46, 0.24,
  ],
  [-0.22, 0.39, -0.07, 0.63, 0.1, 0.47, 0.32, 0.58, 0.29, 0.35, 0.52, 0.27],
] as const;
const branches = [
  [-0.53, -0.17, -0.83, -0.3, -0.78, -0.08, -0.98, -0.18],
  [0.56, 0.05, 0.85, -0.11, 0.79, 0.11, 1.02, 0.04],
] as const;
const chargeStrokes = [
  [7, '#8ec6f5', 0.16],
  [2.3, '#7db7ef', 0.9],
  [1.7, '#a0d8ff', 1],
  [0.65, '#effbff', 1],
] as const;
function strokeCharge(
  ctx: CanvasRenderingContext2D,
  opacity: number,
  scale: number,
) {
  for (const [width, color, alpha] of chargeStrokes) {
    ctx.globalAlpha = opacity * alpha;
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
export function paintElectricShock(
  ctx: CanvasRenderingContext2D,
  shock: Shock,
  now: number,
) {
  const age = now - shock.start;
  const duration =
    shock.until === undefined ? electricImpactLife : shock.until - shock.start;
  if (age < 0 || age >= duration) return;
  const p = age / duration,
    fade =
      Math.min(1, age / 45) *
      Math.min(1, (1 - p) * (shock.until === undefined ? 3 : duration / 160)),
    frame = Math.floor(age / 65),
    size = shock.size * 0.84,
    lineScale = Math.max(0.65, size / 65);
  ctx.save();
  ctx.translate(shock.x, shock.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const glow = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.95);
  glow.addColorStop(0, '#a8deff00');
  glow.addColorStop(0.6, '#a3d6f526');
  glow.addColorStop(1, '#8ec6f500');
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  for (let a = 0; a < arcs.length; a++) {
    const path = arcs[a]!,
      flicker = 0.62 + 0.38 * Math.sin(frame * 1.9 + a * 2.3) ** 2;
    ctx.beginPath();
    for (let n = 0; n < path.length; n += 2) {
      // The endpoints stay still; small interior changes make the current snap in place.
      const jitter =
        n > 0 && n < path.length - 2
          ? Math.sin(frame * 2.1 + n * 4 + a) * 0.035
          : 0;
      const x = (path[n]! + jitter) * size,
        y = (path[n + 1]! - jitter) * size;
      if (n) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    strokeCharge(ctx, fade * flicker, lineScale);
    {
      const count = path.length / 2 - 1,
        t = ((age / 240 + a * 0.37) % 1) * count,
        n = Math.floor(t) * 2,
        f = t % 1,
        x = (path[n]! + (path[n + 2]! - path[n]!) * f) * size,
        y = (path[n + 1]! + (path[n + 3]! - path[n + 1]!) * f) * size;
      ctx.globalAlpha = fade * flicker;
      ctx.fillStyle = '#ecfbff';
      ctx.beginPath();
      ctx.arc(x, y, lineScale * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  {
    for (let b = 0; b < branches.length; b++) {
      const path = branches[b]!;
      if ((frame + b * 2) % 5 > 2) continue;
      ctx.beginPath();
      for (let n = 0; n < path.length; n += 2) {
        if (n) ctx.lineTo(path[n]! * size, path[n + 1]! * size);
        else ctx.moveTo(path[n]! * size, path[n + 1]! * size);
      }
      strokeCharge(ctx, fade * 0.45, lineScale * 0.75);
    }
    // A few drifting charge specks, deliberately staggered and never arranged in a ring.
    ctx.fillStyle = '#a3d5f8';
    for (let n = 0; n < 6; n++) {
      const side = n % 2 ? 1 : -1,
        t = (p * 1.35 + n * 0.19) % 1,
        x = side * size * (0.6 + t * 0.24),
        y = size * (0.4 - n * 0.14 - t * 0.45);
      ctx.globalAlpha = fade * Math.sin(t * Math.PI) * 0.85;
      ctx.fillRect(x, y, lineScale * 2, lineScale * (n % 3 ? 2 : 4));
    }
  }
  ctx.restore();
}
