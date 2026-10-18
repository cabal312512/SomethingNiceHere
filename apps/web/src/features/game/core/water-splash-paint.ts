export type WaterImpact = {
  x: number;
  y: number;
  start: number;
  power: number;
  radius: number;
};
export const waterImpactLife = 1250;
const drops = Array.from({ length: 44 }, (_, n) => ({
  vx: (((n * 67) % 101) - 50) * 2.4,
  vy: 100 + ((n * 37) % 91),
  radius: 1.1 + ((n * 11) % 17) / 10,
  delay: (n % 4) * 0.018,
}));

/** Two curling water sheets, then separate ballistic droplets; anchored to the hit, never the body. */
export function paintWaterImpact(
  ctx: CanvasRenderingContext2D,
  impact: WaterImpact,
  now: number,
  reduced: boolean,
) {
  const age = now - impact.start;
  if (age < 0 || age >= waterImpactLife) return;
  const p = age / 850,
    unit = Math.min(34, Math.max(16, impact.radius * 0.6)),
    fade = Math.min(1, (1 - age / waterImpactLife) * 3),
    lift =
      p < 1
        ? Math.sin(Math.PI * Math.sqrt(p)) * unit * (1.5 + impact.power * 0.8)
        : 0,
    width = unit * (0.65 + Math.min(1, p) * 1.7) * Math.sqrt(impact.power);
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (lift > 1) {
    const water = ctx.createLinearGradient(0, -lift, 0, 3);
    water.addColorStop(0, '#e9ffffd9');
    water.addColorStop(0.35, '#b5f3ffb3');
    water.addColorStop(1, '#6ed6ec24');
    ctx.fillStyle = water;
    ctx.strokeStyle = '#e6ffff';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      const h = lift * (side === -1 ? 1 : 0.85);
      ctx.globalAlpha = fade * 0.85;
      ctx.beginPath();
      ctx.moveTo(side * unit * 0.08, 2);
      ctx.bezierCurveTo(
        side * unit * 0.25,
        -h * 0.6,
        side * width * 0.5,
        -h * 1.15,
        side * width,
        -h * 0.45,
      );
      ctx.bezierCurveTo(
        side * width * 0.82,
        -h * 0.6,
        side * width * 0.56,
        -h * 0.8,
        side * width * 0.5,
        -h * 0.62,
      );
      ctx.quadraticCurveTo(side * unit * 0.25, -h * 0.2, side * unit * 0.28, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = fade * 0.6;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(side * unit * 0.18, -3);
      ctx.quadraticCurveTo(
        side * width * 0.34,
        -h * 0.65,
        side * width * 0.71,
        -h * 0.7,
      );
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ddfbff';
  ctx.globalAlpha = fade * 0.95;
  ctx.beginPath();
  const count = reduced
    ? 14
    : Math.min(drops.length, 22 + Math.round(impact.power * 8));
  for (let n = 0; n < count; n++) {
    const drop = drops[n]!,
      t = age / 1000 - drop.delay;
    if (t < 0) continue;
    const power = Math.sqrt(impact.power),
      x = drop.vx * t * power,
      y = -drop.vy * t * power + 225 * t * t,
      r = drop.radius * (0.8 + power * 0.22);
    if (y > 6) continue;
    ctx.moveTo(x + r, y);
    ctx.ellipse(x, y, r, r * 1.5, -drop.vx * 0.004, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}
