import { starNetAttributes } from '@snh/contracts/entity-attributes';
import { starNodeWaveRadius, type StarNets } from './star-net';
import { paintStarNode } from './star-node-paint';
import { paintCometLaserBeam } from './laser-beam-paint';
import { clamp, dot, star, tau } from './paint-primitives';

/** Full graph during the hold; each node then disappears into its own sequential screen-wide wave. */
export function paintStarNets(
  ctx: CanvasRenderingContext2D,
  nets: StarNets,
  now: number,
) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const net of nets.active) {
    const fade = net.phase === 'ending' ? clamp((net.end - now) / 350) : 1;
    const available = (node: (typeof net.nodes)[number]) =>
      !node.wave || now < node.wave.start;
    if (net.phase !== 'ending' || net.burstAt === undefined)
      for (let a = 0; a < net.nodes.length; a++)
        for (let b = a + 1; b < net.nodes.length; b++) {
          const from = net.nodes[a]!,
            to = net.nodes[b]!;
          if (!available(from) || !available(to)) continue;
          const age = now - to.start,
            appear = clamp(age / 110),
            powerUp = 0.5 - Math.cos(age * 0.0015) * 0.5,
            dx = to.x - from.x,
            dy = to.y - from.y;
          ctx.save();
          ctx.translate(from.x, from.y);
          ctx.rotate(Math.atan2(dy, dx));
          paintCometLaserBeam(
            ctx,
            Math.hypot(dx, dy) * appear,
            net.size,
            age,
            powerUp,
            1 + powerUp * 0.28,
            fade * appear,
            0,
          );
          ctx.restore();
        }
    for (const [index, node] of net.nodes.entries()) {
      const wave = node.wave;
      if (available(node)) {
        if (net.phase !== 'ending' || net.burstAt === undefined)
          paintStarNode(ctx, node, net.size, index, now, fade);
        continue;
      }
      if (
        !wave ||
        now >= wave.end ||
        (wave.stopped !== undefined && wave.stopped < wave.start)
      )
        continue;
      const age = (wave.stopped ?? now) - wave.start,
        p = clamp(age / starNetAttributes.burst),
        radius = Math.max(1, starNodeWaveRadius(wave, now)),
        opacity = clamp(age / 45) * clamp((wave.end - now) / 240),
        width = net.size * 0.13;
      const glow = ctx.createRadialGradient(
        node.x,
        node.y,
        Math.max(0, radius - width * 4),
        node.x,
        node.y,
        radius + width * 3,
      );
      glow.addColorStop(0, '#b078ff00');
      glow.addColorStop(0.5, '#aa6bff42');
      glow.addColorStop(0.65, '#e0b0ff80');
      glow.addColorStop(1, '#b078ff00');
      ctx.globalAlpha = opacity;
      ctx.fillStyle = glow;
      ctx.fillRect(
        node.x - radius - width * 3,
        node.y - radius - width * 3,
        radius * 2 + width * 6,
        radius * 2 + width * 6,
      );
      for (const [line, alpha, color, r] of [
        [width * 1.6, 0.2, '#a567ff', radius],
        [width * 0.5, 0.8, '#d1a1ff', radius],
        [1.8, 1, '#fae3ff', radius],
        [1, 0.48, '#c799ff', radius * 0.95],
      ] as const) {
        ctx.globalAlpha = opacity * alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = line;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, tau);
        ctx.stroke();
      }
      for (let n = 0; n < 48; n++) {
        const a = n * 2.399 + index,
          r = radius * (0.9 + (n % 4) * 0.03);
        ctx.globalAlpha = opacity * (0.45 + (n % 4) * 0.13);
        ctx.strokeStyle = n % 3 ? '#d4a5ff' : '#fff0d3';
        ctx.lineWidth = 1 + (n % 3) * 0.4;
        ctx.beginPath();
        ctx.moveTo(node.x + Math.cos(a) * r, node.y + Math.sin(a) * r);
        ctx.lineTo(
          node.x + Math.cos(a) * (r + width * 2),
          node.y + Math.sin(a) * (r + width * 2),
        );
        ctx.stroke();
      }
      for (let n = 0; n < 24; n++) {
        const a = n * 2.399 + index,
          r = net.size * (0.2 + p * (1.8 + (n % 4) * 0.4));
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.save();
        ctx.translate(
          node.x + Math.cos(a) * r,
          node.y + Math.sin(a) * r + p * p * 22,
        );
        ctx.fillStyle = n % 3 ? '#d49bff' : '#fff0d3';
        if (n % 4 === 0) {
          star(ctx, (4 + (n % 3)) * (1 - p), a + p * 3);
          ctx.fill();
        } else
          dot(
            ctx,
            0,
            0,
            (2 + (n % 3)) * (1 - p),
            n % 2 ? '#edc9ff' : '#af76ff',
          );
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
