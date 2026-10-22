import { paintWorkshopWind } from './wind-paint.js';
const TAU = Math.PI * 2;
const clamp = (n) => Math.max(0, Math.min(1, n));
function sparkle(ctx, x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(radius * 0.16, -radius * 0.16, radius, 0);
  ctx.quadraticCurveTo(radius * 0.16, radius * 0.16, 0, radius);
  ctx.quadraticCurveTo(-radius * 0.16, radius * 0.16, -radius, 0);
  ctx.quadraticCurveTo(-radius * 0.16, -radius * 0.16, 0, -radius);
  ctx.fill();
  ctx.restore();
}

/** Bounded analytic light layers: no persistent DOM, textures or per-frame particles. */
export function paintWorkshopPowers(ctx, blooms, winds) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const bloom of blooms) {
    const age = 1 - bloom.life / bloom.max,
      fade = (1 - age) ** 1.3,
      spread = 1 - (1 - age) ** 3,
      radius = bloom.radius * (0.1 + spread * 0.9);
    const halo = ctx.createRadialGradient(
      bloom.x,
      bloom.y,
      0,
      bloom.x,
      bloom.y,
      radius,
    );
    halo.addColorStop(0, '#fff9dba0');
    halo.addColorStop(0.22, '#ffd3a161');
    halo.addColorStop(0.55, '#e8baff28');
    halo.addColorStop(1, '#d3fce400');
    ctx.globalAlpha = fade * 0.8;
    ctx.fillStyle = halo;
    ctx.fillRect(bloom.x - radius, bloom.y - radius, radius * 2, radius * 2);
    for (let ring = 0; ring < 3; ring++) {
      ctx.globalAlpha = fade * (0.6 - ring * 0.12);
      ctx.strokeStyle = ['#fff3c5', '#ffc8de', '#bfffea'][ring];
      ctx.lineWidth = (1 - age) * (4 - ring) + 0.6;
      ctx.beginPath();
      ctx.arc(bloom.x, bloom.y, radius * (0.65 + ring * 0.17), 0, TAU);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (let n = 0; n < 16; n++) {
      const angle = (n / 16) * TAU + bloom.phase + age * 0.28,
        petal = radius * (0.7 + Math.sin(n * 3.7) * 0.18),
        x = bloom.x + Math.cos(angle) * petal,
        y = bloom.y + Math.sin(angle) * petal;
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = n % 2 ? '#fff1c8' : '#cdfded';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(
        bloom.x + Math.cos(angle) * petal * 0.3,
        bloom.y + Math.sin(angle) * petal * 0.3,
      );
      ctx.quadraticCurveTo(
        x + Math.sin(angle) * radius * 0.17,
        y - Math.cos(angle) * radius * 0.17,
        x,
        y,
      );
      ctx.stroke();
      ctx.fillStyle = n % 3 ? '#fff4d3' : '#ffcce9';
      sparkle(ctx, x, y, (3 + (n % 4)) * (0.5 + fade), angle + age);
    }
    ctx.globalAlpha = clamp(1 - age * 3);
    ctx.fillStyle = '#fffbe8';
    sparkle(ctx, bloom.x, bloom.y, radius * 0.45, age);
  }
  paintWorkshopWind(ctx, winds);
  ctx.restore();
}
