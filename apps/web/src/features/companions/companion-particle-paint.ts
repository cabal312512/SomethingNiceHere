import type { CompanionParticle } from './companion-particle';
import { paintCometLight } from './comet-paint';
import { paintElectricSpark } from './combat/electric-paint';
import { paintCompanionFlourish } from './companion-flourishes';
import { paintLeafTransfer } from './leaf-transfer-paint';
type ParticlePainter = (
  ctx: CanvasRenderingContext2D,
  particle: Readonly<CompanionParticle>,
) => void;
const drawComet: ParticlePainter = (ctx, p) => {
  paintCometLight(ctx, p);
};
const drawFlare: ParticlePainter = (ctx, p) => {
  const radius = p.size * (1.15 - (p.life / p.max) * 0.35),
    glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, '#fffff5f2');
  glow.addColorStop(0.15, '#fff9d9d9');
  glow.addColorStop(0.4, '#ffe5a980');
  glow.addColorStop(1, '#ffd07a00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
};
const drawBeam: ParticlePainter = (ctx, p) => {
  ctx.rotate(p.beamAngle ?? Math.atan2(p.vy, p.vx));
  const trail = ctx.createLinearGradient(-p.size * 2, 0, p.size * 0.5, 0);
  trail.addColorStop(
    0,
    p.comet ? '#c6b1ff00' : p.dash ? '#9df6dc00' : '#ffe1a500',
  );
  trail.addColorStop(0.65, p.color);
  trail.addColorStop(1, p.comet ? '#fff4d8' : p.dash ? '#dffff0' : '#fffbe5');
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.size * 2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
};
const drawElectric: ParticlePainter = (ctx, p) => {
  ctx.rotate(Math.atan2(p.vy, p.vx));
  paintElectricSpark(ctx, p.size);
};
const drawChip: ParticlePainter = (ctx, p) => {
  ctx.rotate(Math.atan2(p.vy, p.vx) + (p.max - p.life) * 0.007);
  ctx.fillRect(-p.size * 1.4, -p.size * 0.5, p.size * 2.8, p.size);
};
const drawFlourish: ParticlePainter = (ctx, p) => {
  paintCompanionFlourish(ctx, p);
};
const drawHeart: ParticlePainter = (ctx, p) => {
  ctx.rotate(Math.sin((p.max - p.life) * 0.003) * 0.2);
  ctx.beginPath();
  ctx.moveTo(0, p.size * 1.4);
  ctx.bezierCurveTo(
    -p.size * 3,
    -p.size * 0.3,
    -p.size,
    -p.size * 2.5,
    0,
    -p.size * 0.8,
  );
  ctx.bezierCurveTo(
    p.size,
    -p.size * 2.5,
    p.size * 3,
    -p.size * 0.3,
    0,
    p.size * 1.4,
  );
  ctx.fill();
};
const drawPuff: ParticlePainter = (ctx, p) => {
  const expansion = 1 + (1 - p.life / p.max) * 0.7;
  ctx.scale(expansion, expansion);
  ctx.beginPath();
  ctx.arc(-p.size * 0.7, 0, p.size * 0.75, 0, Math.PI * 2);
  ctx.arc(0, -p.size * 0.3, p.size, 0, Math.PI * 2);
  ctx.arc(p.size * 0.8, 0, p.size * 0.7, 0, Math.PI * 2);
  ctx.fill();
};
const drawLeaf: ParticlePainter = (ctx, p) => {
  ctx.rotate((p.max - p.life) * 0.002 * Math.sign(p.vx));
  ctx.beginPath();
  ctx.moveTo(0, -p.size * 1.7);
  ctx.quadraticCurveTo(p.size * 2, 0, 0, p.size * 1.7);
  ctx.quadraticCurveTo(-p.size * 1.4, 0, 0, -p.size * 1.7);
  ctx.fill();
  ctx.strokeStyle = '#f4ffdb';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(0, -p.size);
  ctx.lineTo(0, p.size);
  ctx.stroke();
};
const drawEmber: ParticlePainter = (ctx, p) => {
  ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2);
  ctx.beginPath();
  ctx.ellipse(0, 0, p.size * 0.65, p.size * 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
};
const drawRing: ParticlePainter = (ctx, p) => {
  ctx.strokeStyle = p.color;
  ctx.lineWidth = (p.lineWidth ?? 1) * Math.min(1, (p.life / p.max) * 2);
  ctx.beginPath();
  ctx.ellipse(
    0,
    0,
    p.size + (1 - p.life / p.max) * (p.ringGrowth ?? 28),
    (p.size + (1 - p.life / p.max) * (p.ringGrowth ?? 28)) *
      (p.ringAspect ?? 0.28),
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
};
const drawWater: ParticlePainter = (ctx, p) => {
  ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -p.size * 1.6);
  ctx.bezierCurveTo(
    p.size * 1.2,
    -p.size * 0.2,
    p.size,
    p.size,
    0,
    p.size * 1.3,
  );
  ctx.bezierCurveTo(
    -p.size,
    p.size,
    -p.size * 1.2,
    -p.size * 0.2,
    0,
    -p.size * 1.6,
  );
  ctx.fill();
  ctx.strokeStyle = '#f4fffbad';
  ctx.lineWidth = 0.65;
  ctx.stroke();
};
const drawShell: ParticlePainter = (ctx, p) => {
  const shell = p.shell!;
  ctx.rotate(shell * (p.max - p.life) * 0.004);
  ctx.strokeStyle = '#f8ffed';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(
    0,
    0,
    p.size,
    shell < 0 ? 0 : Math.PI,
    shell < 0 ? Math.PI : Math.PI * 2,
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};
const drawStar: ParticlePainter = (ctx, p) => {
  ctx.rotate((p.max - p.life) * 0.002);
  ctx.beginPath();
  ctx.moveTo(0, -p.size * 1.7);
  ctx.lineTo(p.size * 0.5, -p.size * 0.5);
  ctx.lineTo(p.size * 1.7, 0);
  ctx.lineTo(p.size * 0.5, p.size * 0.5);
  ctx.lineTo(0, p.size * 1.7);
  ctx.lineTo(-p.size * 0.5, p.size * 0.5);
  ctx.lineTo(-p.size * 1.7, 0);
  ctx.lineTo(-p.size * 0.5, -p.size * 0.5);
  ctx.closePath();
  ctx.fill();
};
const drawDot: ParticlePainter = (ctx, p) => {
  ctx.beginPath();
  ctx.arc(0, 0, p.size, 0, Math.PI * 2);
  ctx.fill();
};

/** Read-only painting; existing flag precedence is deliberate and stays compatible with all emitters. */
export function drawCompanionParticles(
  ctx: CanvasRenderingContext2D,
  particles: readonly CompanionParticle[],
) {
  for (const p of particles) {
    if (p.life <= 0 || (p.delay && p.life > p.max)) continue;
    const alpha =
      Math.max(0, Math.min(1, (p.life / p.max) * 2)) * (p.opacity ?? 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    if (p.leafTrail) paintLeafTransfer(ctx, p);
    else if (p.portal || (p.comet && p.beam)) drawComet(ctx, p);
    else if (p.flare) drawFlare(ctx, p);
    else if (p.beam) drawBeam(ctx, p);
    else if (p.electric) drawElectric(ctx, p);
    else if (p.chip) drawChip(ctx, p);
    else if (p.flourish) drawFlourish(ctx, p);
    else if (p.accent === 'heart') drawHeart(ctx, p);
    else if (p.accent === 'puff') drawPuff(ctx, p);
    else if (p.accent === 'leaf') drawLeaf(ctx, p);
    else if (p.accent === 'ember') drawEmber(ctx, p);
    else if (p.ring) drawRing(ctx, p);
    else if (p.water) drawWater(ctx, p);
    else if (p.shell) drawShell(ctx, p);
    else if (p.star) drawStar(ctx, p);
    else drawDot(ctx, p);

    ctx.restore();
  }
}
