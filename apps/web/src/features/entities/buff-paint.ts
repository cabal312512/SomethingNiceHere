import type { EntityBuffs } from './buffs';
import { paintElectricShock } from '../companions/combat/electric-shock-paint';
export type BuffPose = {
  id: string;
  x: number;
  y: number;
  size: number;
};
const tau = Math.PI * 2;
/** Analytical, bounded particles: no timers or accumulating emitters. */
export function paintEntityBuffs(
  ctx: CanvasRenderingContext2D,
  buffs: EntityBuffs,
  poses: readonly BuffPose[],
  now: number,
) {
  if (buffs.empty) return;
  for (const pose of poses) {
    buffs.follow(pose.id, pose.x, pose.y);
    const paralysis = buffs.get(pose.id, 'paralyzed', now);
    if (paralysis)
      paintElectricShock(
        ctx,
        { ...pose, start: paralysis.start, until: paralysis.end },
        now,
      );
    const verdant = buffs.has(pose.id, 'verdant', now),
      burning = buffs.has(pose.id, 'burning', now);
    if (!verdant && !burning) continue;
    ctx.save();
    ctx.translate(pose.x, pose.y);
    if (verdant) {
      const radius = pose.size * (0.9 + Math.sin(now * 0.003) * 0.05);
      const glow = ctx.createRadialGradient(
        0,
        0,
        pose.size * 0.2,
        0,
        0,
        radius,
      );
      glow.addColorStop(0, '#a2ffce00');
      glow.addColorStop(0.5, '#8cf3bb25');
      glow.addColorStop(0.76, '#92f7be48');
      glow.addColorStop(1, '#78e5b100');
      ctx.fillStyle = glow;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.strokeStyle = '#baffd7';
      ctx.lineWidth = 1;
      for (let n = 0; n < 5; n++) {
        const p = (now / 1500 + n * 0.217) % 1,
          x = Math.sin(n * 2.399) * pose.size * 0.65,
          y = pose.size * (0.55 - p * 1.5);
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.75;
        ctx.beginPath();
        ctx.moveTo(x - 2, y);
        ctx.lineTo(x + 2, y);
        ctx.moveTo(x, y - 2);
        ctx.lineTo(x, y + 2);
        ctx.stroke();
      }
    }
    if (burning) {
      for (let n = 0; n < 10; n++) {
        const p = (now / 850 + n * 0.137) % 1;
        const side = Math.sin(n * 2.399),
          x = side * pose.size * (0.3 + p * 0.12),
          y = pose.size * (0.33 - p * 1.05);
        const r = pose.size * (0.018 + (n % 3) * 0.009) * Math.sin(p * Math.PI);
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
        ctx.fillStyle = n % 3 ? '#ffc173' : '#ff8864';
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          Math.max(0.1, r),
          Math.max(0.1, r * 2.1),
          side * 0.2,
          0,
          tau,
        );
        ctx.fill();
        ctx.fillStyle = '#ffeac2';
        ctx.fillRect(x - 0.6, y - 2.6, 1.2, 2.2);
      }
    }
    ctx.restore();
  }
  for (const shock of buffs.electric)
    if (poses.some((p) => p.id === shock.entity))
      paintElectricShock(ctx, shock, now);
}
