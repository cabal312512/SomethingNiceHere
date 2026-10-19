import type { CombatPoint } from './model';

type ElectricImpact = CombatPoint & {
  size: number;
  start: number;
  angle?: number;
};
const tau = Math.PI * 2;
// One immutable spray shared by every hit; no per-frame random particles or allocations.
const charges = Array.from({ length: 72 }, (_, n) => {
  const angle = n * 2.399963,
    speed = 3.2 + ((n * 43) % 37) / 10;
  return {
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed * 0.78 - 0.5,
    curl: (n % 2 ? 1 : -1) * (0.2 + (n % 5) * 0.06),
    life: 0.56 + ((n * 137) % 470) / 1000,
    delay: (n % 5) * 0.009,
    size: 0.8 + ((n * 17) % 13) / 10,
    ux: Math.cos(angle + 0.8),
    uy: Math.sin(angle + 0.8),
  };
});
const palette = ['#96c9f2', '#c4e9ff', '#effcff'] as const;
const travel = (t: number) => (1 - Math.exp(-t * 3.1)) / 3.1;

/** A quick ion flash gives way to curling blue charge fragments and lingering sparks. */
export function paintElectricImpact(
  ctx: CanvasRenderingContext2D,
  impact: ElectricImpact,
  now: number,
  reduced: boolean,
) {
  const age = (now - impact.start) / 1000;
  if (age < 0 || age > 1.05) return;
  const size = impact.size,
    scale = Math.max(0.8, size / 65),
    count = reduced ? 24 : charges.length;
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.rotate(impact.angle ?? 0);
  ctx.lineCap = 'round';
  if (age < 0.38) {
    const p = age / 0.38,
      radius = size * (0.25 + p * 1.25),
      glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#e8fbff');
    glow.addColorStop(0.16, '#b9e8ff');
    glow.addColorStop(0.5, '#6baff655');
    glow.addColorStop(1, '#87c5ff00');
    ctx.globalAlpha = (1 - p) ** 2 * 0.75;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.82, 0, 0, tau);
    ctx.fill();
  }
  // A tilted optical lens splits open perpendicular to the incoming pulse.
  // Hollow facets and travelling shards keep the burst crisp rather than a solid halo.
  if (age < 0.48) {
    const p = age / 0.48,
      r = size * (0.2 + p * 1.18),
      fade = (1 - p) ** 1.2;
    const edge = ctx.createLinearGradient(0, -r, 0, r);
    edge.addColorStop(0, '#f3ffff');
    edge.addColorStop(0.36, '#86cfff');
    edge.addColorStop(0.7, '#d7f6ff');
    edge.addColorStop(1, '#80c3ff');
    ctx.strokeStyle = edge;
    for (const [w, alpha] of [
      [6, 0.16],
      [1.8, 0.95],
    ]) {
      ctx.globalAlpha = fade * alpha!;
      ctx.lineWidth = w! * scale;
      ctx.beginPath();
      ctx.ellipse(p * size * 0.16, 0, r * 0.3, r, -0.15, -1.15, 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-p * size * 0.08, 0, r * 0.2, r * 0.7, 0.12, 1.9, 4.05);
      ctx.stroke();
    }
    ctx.lineWidth = scale * 0.9;
    for (let n = 0; n < 3; n++) {
      const side = n % 2 ? 1 : -1,
        y = side * r * (0.32 + n * 0.16),
        x = (n - 1) * r * 0.22;
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = '#d9f9ff25';
      ctx.beginPath();
      ctx.moveTo(x - 4 * scale, y);
      ctx.lineTo(x + r * 0.12, y - 8 * scale);
      ctx.lineTo(x + r * 0.2, y);
      ctx.lineTo(x, y + 7 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (age < 0.18) {
      ctx.globalAlpha = (1 - age / 0.18) * 0.95;
      ctx.strokeStyle = '#f5ffff';
      ctx.lineWidth = scale * 2.4;
      ctx.beginPath();
      ctx.moveTo(-size * 0.32, 0);
      ctx.lineTo(size * 0.8, 0);
      ctx.stroke();
    }
  }
  // Batch the small fragments by colour rather than issuing a glow/filter for every speck.
  for (let band = 0; band < palette.length; band++) {
    ctx.fillStyle = palette[band]!;
    ctx.globalAlpha =
      Math.min(1, (1.07 - age) * 3) * (band === 0 ? 0.85 : 0.95);
    ctx.beginPath();
    for (let n = band; n < count; n += palette.length) {
      const charge = charges[n]!,
        t = age - charge.delay;
      if (t < 0 || t >= charge.life) continue;
      const drag = travel(t),
        curl = Math.sin(t * 6) * t * charge.curl,
        x = size * (charge.vx * drag - charge.vy * curl * 0.14),
        y = size * (charge.vy * drag + charge.vx * curl * 0.14 + t * t * 0.3),
        r = charge.size * scale * Math.min(1, (1 - t / charge.life) * 3),
        ux = charge.ux * r,
        uy = charge.uy * r;
      if (n % 4 === 0) {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, tau);
      } else {
        ctx.moveTo(x + ux * 1.65, y + uy * 1.65);
        ctx.lineTo(x - uy * 0.65, y + ux * 0.65);
        ctx.lineTo(x - ux * 1.65, y - uy * 1.65);
        ctx.lineTo(x + uy * 0.65, y - ux * 0.65);
        ctx.closePath();
      }
    }
    ctx.fill();
  }
  // A sparse set of longer, slightly bent traces reads as electrical discharge, not confetti.
  ctx.globalAlpha = Math.max(0, 1 - age / 0.7) * 0.72;
  ctx.strokeStyle = '#c7ebff';
  ctx.lineWidth = scale * 1.1;
  ctx.beginPath();
  for (let n = 0; n < count; n += 4) {
    const charge = charges[n]!,
      t = age - charge.delay;
    if (t <= 0 || t >= charge.life) continue;
    const head = travel(t),
      tail = travel(Math.max(0, t - 0.055)),
      curl = Math.sin(t * 6) * t * charge.curl,
      x = size * (charge.vx * head - charge.vy * curl * 0.14),
      y = size * (charge.vy * head + charge.vx * curl * 0.14 + t * t * 0.3);
    ctx.moveTo(
      size * charge.vx * tail,
      size * (charge.vy * tail + t * t * 0.3),
    );
    ctx.quadraticCurveTo(
      x - charge.vy * scale * 0.5,
      y + charge.vx * scale * 0.5,
      x,
      y,
    );
  }
  ctx.stroke();
  ctx.restore();
}
