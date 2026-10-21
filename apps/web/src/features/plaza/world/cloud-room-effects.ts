import type { CoreItem } from './core-types';
import {
  emitCompanionBurst,
  type CompanionParticle,
} from '../../companions/companion-effects';

/** Released bottle-light, not physical debris. All layers use the shared bounded particle lifecycle. */
export function emitCloudRoomShatter(
  particles: CompanionParticle[],
  item: CoreItem,
  random: () => number,
) {
  const color = item.prop === 'dream-elixir' ? '#e3ff9d' : item.color,
    { x, y } = item.body,
    scale = Math.max(0.7, item.w / 47);
  // Spread directions evenly so a dense explosion reads as scattered light, not one solid flower.
  for (let n = 0; n < 84; n++) {
    const angle = ((n + random() * 0.8) * Math.PI * 2) / 84,
      cos = Math.cos(angle),
      sin = Math.sin(angle),
      speed = (70 + random() * 240) * scale,
      life = 650 + random() * 850;
    particles.push({
      x: x + cos * item.w * 0.16,
      y: y + sin * item.h * 0.16,
      vx: cos * speed,
      vy: sin * speed,
      life,
      max: life,
      color: n % 5 === 0 ? '#f5ffff' : color,
      size: (0.8 + random() * 1.7) * scale,
      star: n % 6 === 0,
      beam: n % 11 === 0,
      gravity: 9,
    });
  }
  for (let n = 0; n < 3; n++) {
    const life = 380 + n * 150;
    particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life,
      max: life,
      color: n === 1 ? '#f4ffff' : color,
      size: item.w * 0.22,
      star: false,
      ring: true,
      ringGrowth: (120 + n * 28) * scale,
      ringAspect: 1,
      lineWidth: (n === 0 ? 5 : 1.6) * scale,
      opacity: n === 0 ? 0.85 : 0.65,
      gravity: 0,
    });
  }
  // Brief white core and a broad translucent colored bloom behind the sparks.
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 230,
    max: 230,
    color,
    size: 72 * scale,
    star: false,
    flare: true,
    gravity: 0,
  });
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 260,
    max: 260,
    color,
    size: 44 * scale,
    star: false,
    opacity: 0.16,
    gravity: 0,
  });
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}

export function emitCloudRoomLight(
  particles: CompanionParticle[],
  item: CoreItem,
  random: () => number,
  burst = false,
) {
  if (particles.length > 500) return;
  const elixir = item.prop === 'dream-elixir';
  if (!burst) {
    for (let n = 0; n < (elixir ? 5 : 1); n++) {
      const angle = random() * Math.PI * 2,
        cos = Math.cos(angle),
        sin = Math.sin(angle),
        speed = (elixir ? 105 : 65) + random() * (elixir ? 90 : 55),
        life = 1300 + random() * (elixir ? 700 : 400);
      particles.push({
        x: item.body.x + cos * item.w * 0.38,
        y: item.body.y + sin * item.h * 0.3,
        vx: cos * speed,
        vy: sin * speed - 8,
        life,
        max: life,
        color: elixir
          ? ['#e3ff9d', '#f4ffd6', '#bfffe0', '#fff1b8'][n % 4]!
          : item.color,
        size: (elixir ? 1.5 : 1.1) + random() * (elixir ? 1.6 : 1.2),
        star: random() < (elixir ? 0.35 : 0.22),
        gravity: -3,
        opacity: 0.85,
      });
    }
    return;
  }
  emitCompanionBurst(
    particles,
    item.body.x,
    item.body.y + item.h * 0.08,
    elixir ? '#e3ff9d' : item.color,
    elixir ? 88 : 38,
    elixir ? 1.25 : 1.05,
    random,
  );
}
export function paintCloudRoomLight(
  ctx: CanvasRenderingContext2D,
  item: CoreItem,
  now: number,
  controlled = false,
) {
  const lit = item.tone > 0,
    elixir = item.prop === 'dream-elixir';
  if (!lit && !controlled && item.prop !== 'dream-jar') return;
  const { x, y } = item.body,
    pulse = 0.85 + 0.15 * Math.sin(now * 0.0024 + x * 0.03);
  ctx.save();
  if (!controlled || lit) {
    const radius = item.w * (elixir ? 2.0 : lit ? 1.7 : 0.8) * pulse;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
    const color = elixir ? '#e3ff9d' : item.color;
    glow.addColorStop(0, color + (lit ? 'ba' : '35'));
    glow.addColorStop(0.3, color + (lit ? '53' : '18'));
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (controlled) {
    const r = item.w * 0.82;
    // A small orbital constellation, distinct from sprout's leaves and water rings.
    ctx.strokeStyle = '#d3b5ffb0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      r,
      r * 0.34,
      Math.sin(now * 0.001) * 0.25,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    for (let n = 0; n < 7; n++) {
      const a = now * 0.003 + (n * Math.PI * 2) / 7,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r * 0.48;
      ctx.fillStyle = n % 2 ? '#e5cdff' : '#fff0ff';
      ctx.beginPath();
      ctx.moveTo(px, py - 3);
      ctx.quadraticCurveTo(px + 0.7, py - 0.7, px + 3, py);
      ctx.quadraticCurveTo(px + 0.7, py + 0.7, px, py + 3);
      ctx.quadraticCurveTo(px - 0.7, py + 0.7, px - 3, py);
      ctx.quadraticCurveTo(px - 0.7, py - 0.7, px, py - 3);
      ctx.fill();
    }
  }
  ctx.restore();
}
