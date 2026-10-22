import type { SkillInterruptions } from './skill-interruptions';
import { clamp, star, tau } from './paint-primitives';
const colors = {
  green: ['#a0ffdc', '#e9ffe0'],
  purple: ['#c18bff', '#f0ceff'],
  blue: ['#82cfff', '#e1faff'],
  fire: ['#ffad4b', '#fff0a4'],
} as const;
export function paintSkillInterruptions(
  ctx: CanvasRenderingContext2D,
  effects: SkillInterruptions,
  now: number,
) {
  ctx.save();
  for (const [index, effect] of effects.effects.entries()) {
    const p = clamp((now - effect.start) / 650),
      r = effect.size * (effect.large ? 1.8 : 0.8) * (0.15 + p),
      fade = (1 - p) ** 1.5,
      [color, light] = colors[effect.color];
    ctx.globalAlpha = fade * 0.2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r * 0.75, 0, tau);
    ctx.fill();
    ctx.globalAlpha = fade * 0.8;
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r, 0, tau);
    ctx.stroke();
    for (let n = 0; n < (effect.large ? 22 : 10); n++) {
      const a = n * 2.399 + index * 0.4,
        distance = r * (0.5 + (n % 4) * 0.2);
      ctx.save();
      ctx.translate(
        effect.x + Math.cos(a) * distance,
        effect.y + Math.sin(a) * distance + p * p * 12,
      );
      ctx.globalAlpha = fade;
      ctx.fillStyle = n % 3 ? color : light;
      if (n % 3 === 0) {
        star(
          ctx,
          Math.max(0.2, effect.size * (effect.large ? 0.075 : 0.045) * (1 - p)),
          a + p * 3,
        );
        ctx.fill();
      } else {
        ctx.rotate(a);
        ctx.fillRect(-1, -1, effect.size * 0.045 * (1 - p) + 1, 1.5);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
