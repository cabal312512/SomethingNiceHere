import type { StarstormAura } from './model';
import { clamp, star, tau } from './paint-primitives';
import { paintEngravedSeal } from './engraved-seal-paint';
export function paintSproutMagicCircle(
  ctx: CanvasRenderingContext2D,
  aura:
    Pick<StarstormAura, 'x' | 'y' | 'size' | 'start' | 'end'> | StarstormAura,
  now: number,
  style: { engraved?: boolean } = {},
) {
  if (style.engraved) return paintEngravedSeal(ctx, aura, now);
  const age = now - aura.start,
    fade = Math.min(clamp(age / 280), clamp((aura.end - now) / 350));
  const radius = aura.size * 1.05;
  const pulse = 0.88 + Math.sin(age * 0.0055) * 0.08;
  ctx.save();
  ctx.translate(aura.x, aura.y);
  const expand = 0.85 + clamp(age / 300) * 0.15;
  ctx.scale(expand, expand);
  const haloPulse = 0.72 + Math.sin(age * 0.004) * 0.2;
  const haloRadius = radius * (1.25 + Math.sin(age * 0.004) * 0.035);
  const halo = ctx.createRadialGradient(0, 0, radius * 0.78, 0, 0, haloRadius);
  halo.addColorStop(0, '#8affda00');
  halo.addColorStop(0.42, '#9fffe1a0');
  halo.addColorStop(0.63, '#79f8cf50');
  halo.addColorStop(1, '#8affda00');
  ctx.globalAlpha = fade * haloPulse * 0.58;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloRadius, 0, tau);
  ctx.fill();
  ctx.globalAlpha = fade * haloPulse * 0.2;
  ctx.strokeStyle = '#a5ffe1';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  ctx.rotate(age * 0.00028);
  const enamel = ctx.createLinearGradient(-radius, -radius, radius, radius);
  enamel.addColorStop(0, '#f6ffe8');
  enamel.addColorStop(0.27, '#a8ffe1');
  enamel.addColorStop(0.48, '#fafff0');
  enamel.addColorStop(0.72, '#68dcbf');
  enamel.addColorStop(1, '#e4ffdb');
  for (const [r, color, width] of [
    [1, enamel, 2.1],
    [0.89, '#9df5d9', 1],
    [0.7, '#fff2bf', 1.35],
  ] as const) {
    ctx.globalAlpha = fade * pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius * r, 0, tau);
    ctx.stroke();
  }
  // A hollow hexagonal seal keeps the character's face clear.
  ctx.globalAlpha = fade * 0.72;
  ctx.strokeStyle = '#c3ffdf';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (let n = 0; n <= 6; n++) {
    const a = (n * tau) / 6,
      r = radius * 0.81;
    if (!n) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  for (let n = 0; n < 48; n++) {
    const major = n % 8 === 0;
    const a = (n * tau) / 48,
      inner = radius * (major ? 0.91 : n % 2 ? 0.975 : 0.95);
    ctx.globalAlpha = fade * (major ? 0.95 : 0.62);
    ctx.strokeStyle = major ? '#fff3c4' : '#c1fff0';
    ctx.lineWidth = major ? 1.4 : 0.85;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }
  for (let n = 0; n < 6; n++) {
    const a = (n * tau) / 6;
    // Six separated polished arcs make the rim readable without filling its centre.
    ctx.globalAlpha = fade * (0.55 + Math.sin(age * 0.004 + n) * 0.2);
    ctx.strokeStyle = '#f4fff0';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.035, a + 0.13, a + 0.36);
    ctx.stroke();
    ctx.save();
    ctx.translate(Math.cos(a) * radius * 1.025, Math.sin(a) * radius * 1.025);
    ctx.rotate(a);
    const glint = 0.65 + Math.sin(age * 0.006 + n) * 0.25;
    ctx.globalAlpha = fade * glint * 0.13;
    ctx.fillStyle = '#b6ffe1';
    ctx.beginPath();
    ctx.arc(0, 0, aura.size * 0.12, 0, tau);
    ctx.fill();
    ctx.globalAlpha = fade * glint;
    ctx.fillStyle = '#fff0b8';
    ctx.strokeStyle = '#edfff0';
    ctx.lineWidth = 0.9;
    star(ctx, aura.size * 0.075, -a);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(a + Math.PI / 6);
    ctx.translate(radius * 0.8, 0);
    ctx.globalAlpha = fade * 0.9;
    ctx.strokeStyle = '#e4ffe8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const unit = radius * 0.025;
    ctx.moveTo(-unit * 2, 0);
    ctx.lineTo(0, -unit * 2.3);
    ctx.lineTo(unit * 2, 0);
    ctx.lineTo(0, unit * 2.3);
    ctx.closePath();
    ctx.moveTo(-unit * 3, 0);
    ctx.lineTo(unit * 3, 0);
    ctx.stroke();
    ctx.restore();
  }
  if (age < 380) {
    ctx.globalAlpha = (1 - age / 380) * fade;
    ctx.strokeStyle = '#fff9da';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.8 + age / 600), 0, tau);
    ctx.stroke();
  }
  ctx.restore();
}
