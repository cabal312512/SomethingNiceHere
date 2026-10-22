import type { StarNode } from './star-net';
import { clamp, dot, star, tau } from './paint-primitives';

/** A luminous violet heart within five engraved sectors, a pentagram and counter-rotating jewels. */
export function paintStarNode(
  ctx: CanvasRenderingContext2D,
  node: StarNode,
  size: number,
  index: number,
  now: number,
  opacity: number,
) {
  const age = now - node.start,
    appear = clamp(age / 170),
    fade = appear * opacity,
    r = size * 1.05 * (0.9 + appear * 0.1),
    pulse = 0.87 + Math.sin(now * 0.005 + index * 1.7) * 0.12;
  ctx.save();
  ctx.translate(node.x, node.y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r * 2.15);
  glow.addColorStop(0, '#f7ddff');
  glow.addColorStop(0.16, '#d295ffd0');
  glow.addColorStop(0.5, '#a65bff43');
  glow.addColorStop(1, '#b267ff00');
  ctx.globalAlpha = fade * pulse;
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 2.15, -r * 2.15, r * 4.3, r * 4.3);
  ctx.save();
  ctx.rotate(now * (index % 2 ? -0.00065 : 0.00065) + index);
  for (let sector = 0; sector < 5; sector++) {
    const center = (sector * tau) / 5 - Math.PI / 2,
      from = center - 0.49,
      to = center + 0.49;
    ctx.globalAlpha = fade * 0.1;
    ctx.fillStyle = '#dbb5ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, from, to);
    ctx.arc(0, 0, r * 0.94, to, from, true);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = fade * 0.85;
    ctx.strokeStyle = '#dec0ff';
    ctx.lineWidth = 1.1;
    for (const radius of [r * 1.12, r * 0.94]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, from, to);
      ctx.stroke();
    }
    for (let tick = 0; tick < 5; tick++) {
      const a = from + ((to - from) * (tick + 1)) / 6;
      ctx.globalAlpha = fade * (tick === 2 ? 0.95 : 0.55);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(a) * r * (tick === 2 ? 0.97 : 1.04),
        Math.sin(a) * r * (tick === 2 ? 0.97 : 1.04),
      );
      ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
      ctx.stroke();
    }
    ctx.save();
    ctx.rotate(center);
    ctx.translate(r * 1.18, 0);
    ctx.globalAlpha = fade * pulse;
    ctx.strokeStyle = '#f8e5ff';
    ctx.fillStyle = '#c78aff';
    ctx.lineWidth = 0.8;
    const u = Math.max(2, r * 0.075);
    ctx.beginPath();
    ctx.moveTo(-u, 0);
    ctx.lineTo(0, -u * 1.5);
    ctx.lineTo(u, 0);
    ctx.lineTo(0, u * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.rotate(now * (index % 2 ? 0.001 : -0.001) + index * 0.7);
  ctx.globalAlpha = fade * 0.22;
  ctx.strokeStyle = '#a758ff';
  ctx.lineWidth = 6;
  star(ctx, r * 1.02);
  ctx.stroke();
  ctx.globalAlpha = fade * 0.96;
  ctx.strokeStyle = '#f1d8ff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  for (let n = 0; n <= 5; n++) {
    const a = -Math.PI / 2 + (n * tau * 2) / 5,
      x = Math.cos(a) * r * 0.97,
      y = Math.sin(a) * r * 0.97;
    if (!n) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.globalAlpha = fade * 0.7;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  for (let n = 0; n < 5; n++) {
    const a = -Math.PI / 2 + (n * tau) / 5;
    dot(ctx, Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, 2.3, '#fff1dc');
    ctx.save();
    ctx.rotate(a + tau / 10);
    ctx.translate(r * 0.64, 0);
    ctx.strokeStyle = '#e8c8ff';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2.5, -2);
    ctx.lineTo(1, 0);
    ctx.lineTo(-2.5, 2);
    ctx.moveTo(1, -3);
    ctx.lineTo(3, 0);
    ctx.lineTo(1, 3);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  for (let n = 0; n < 20; n++) {
    const p = (now * 0.0009 + n * 0.618 + index * 0.17) % 1,
      a = n * 2.399 + index,
      distance = r * (0.4 + p * 1.4);
    ctx.globalAlpha = fade * Math.sin(p * Math.PI) * 0.9;
    dot(
      ctx,
      Math.cos(a) * distance,
      Math.sin(a) * distance - p * r * 0.4,
      1 + (n % 3) * 0.5,
      n % 3 ? '#d7afff' : '#fff1d2',
    );
  }
  ctx.globalAlpha = fade;
  dot(ctx, 0, 0, size * 0.13, '#d196ff');
  dot(ctx, 0, 0, size * 0.065, '#fff2ff');
  dot(ctx, -size * 0.01, -size * 0.02, size * 0.035, '#ffffff');
  ctx.restore();
}
