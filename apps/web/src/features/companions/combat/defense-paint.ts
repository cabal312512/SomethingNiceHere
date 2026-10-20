import type { VerdantShields } from './shields';
import { tau, clamp, dot, drop } from './paint-primitives';
function leaf(ctx: CanvasRenderingContext2D, size: number) {
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.bezierCurveTo(
    -size * 0.1,
    -size * 0.9,
    size * 0.75,
    -size * 0.7,
    size,
    0,
  );
  ctx.bezierCurveTo(size * 0.1, size * 0.8, -size * 0.65, size * 0.6, -size, 0);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.65, 0);
  ctx.quadraticCurveTo(0, -size * 0.15, size * 0.65, 0);
  ctx.stroke();
}
export function paintVerdantShields(
  ctx: CanvasRenderingContext2D,
  shields: VerdantShields,
  now: number,
) {
  for (const shield of shields.active) {
    const age = now - shield.start;
    const fade = Math.min(clamp(age / 180), clamp((shield.end - now) / 280));
    const radius =
      shield.size * (0.78 + 0.06 * Math.sin(Math.min(1, age / 240) * Math.PI));
    ctx.save();
    ctx.translate(shield.x, shield.y);
    ctx.globalAlpha = fade;
    // Fresnel color is strongest at the rim; the face stays visible through the center.
    const shell = ctx.createRadialGradient(
      -radius * 0.22,
      -radius * 0.3,
      radius * 0.1,
      0,
      0,
      radius,
    );
    shell.addColorStop(0, '#d5ffcf35');
    shell.addColorStop(0.56, '#7eecb62c');
    shell.addColorStop(0.84, '#42c99550');
    shell.addColorStop(0.96, '#7be7b975');
    shell.addColorStop(1, '#effff8b8');
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, tau);
    ctx.fill();
    ctx.strokeStyle = '#b9ffe1';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#8affd2';
    ctx.shadowBlur = 9;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, 0, tau);
    ctx.clip();
    const light = ctx.createRadialGradient(
      -radius * 0.35,
      -radius * 0.4,
      0,
      -radius * 0.25,
      -radius * 0.3,
      radius * 0.85,
    );
    light.addColorStop(0, '#f6fff5a0');
    light.addColorStop(0.28, '#dcffe83a');
    light.addColorStop(1, '#c4ffe000');
    ctx.fillStyle = light;
    ctx.globalAlpha = fade * 0.8;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    // The lower hemisphere carries a curved caustic, completing the glass-like volume.
    ctx.globalAlpha = fade * 0.28;
    ctx.strokeStyle = '#45bf91';
    ctx.lineWidth = radius * 0.09;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.03, radius * 0.91, 0.2, Math.PI * 0.87);
    ctx.stroke();
    ctx.globalAlpha = fade * 0.6;
    ctx.strokeStyle = '#d1ffe2';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(
      0,
      radius * 0.56,
      radius * 0.7,
      radius * 0.19,
      -0.16,
      0.12,
      Math.PI * 0.9,
    );
    ctx.stroke();
    // Slow flowing latitude arcs follow the spherical surface, rather than a flat grid.
    for (let n = 0; n < 5; n++) {
      const latitude = ((n / 5 + age * 0.00012) % 1) * 2 - 1;
      const breadth = Math.sqrt(Math.max(0, 1 - latitude * latitude)) * radius;
      ctx.globalAlpha = fade * (0.12 + Math.abs(latitude) * 0.25);
      ctx.strokeStyle = n % 2 ? '#e1fff4' : '#70e7ba';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(
        0,
        latitude * radius * 0.9,
        breadth,
        breadth * 0.19,
        -0.26,
        0,
        Math.PI,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = fade * 0.85;
    ctx.strokeStyle = '#effff6';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(
      -radius * 0.04,
      -radius * 0.06,
      radius * 0.9,
      Math.PI * 1.12,
      Math.PI * 1.46,
    );
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = fade * 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.94, 0.17, 0.9);
    ctx.stroke();
    ctx.restore();
    for (let n = 0; n < 10; n++) {
      const angle = n * 2.399 + age * (n % 2 ? 0.001 : -0.00075);
      const orbit = radius * (1.12 + (n % 3) * 0.05),
        x = Math.cos(angle) * orbit,
        y = Math.sin(angle) * orbit * 0.9;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.globalAlpha = fade * (0.6 + Math.sin(angle) * 0.25);
      ctx.fillStyle = n % 2 ? '#99e8bd' : '#b3fff0';
      ctx.strokeStyle = '#e8fff1';
      ctx.lineWidth = 0.65;
      if (n % 3 === 0) leaf(ctx, shield.size * 0.085);
      else if (n % 3 === 1) {
        drop(ctx, shield.size * 0.035);
        ctx.fill();
        ctx.stroke();
      } else dot(ctx, 0, 0, 1.5, '#e7ffd6');
      ctx.restore();
    }
    const hitAge = now - shield.impactAt;
    // Small rising mint glints signal regeneration without hiding the spherical surface.
    ctx.strokeStyle = '#dcffec';
    ctx.lineWidth = 1.3;
    for (let n = 0; n < 3; n++) {
      const cycle = ((age + n * 360) % 1100) / 1100;
      const x = (n - 1) * radius * 0.52;
      const y = radius * (0.55 - cycle * 1.45);
      const r = 1.8 + Math.sin(cycle * Math.PI) * 1.2;
      ctx.globalAlpha = fade * Math.sin(cycle * Math.PI) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.stroke();
    }
    if (hitAge >= 0 && hitAge < 380) {
      const p = hitAge / 380;
      ctx.save();
      ctx.rotate(shield.impactAngle);
      ctx.translate(radius * 0.85, 0);
      ctx.globalAlpha = fade * (1 - p);
      ctx.strokeStyle = '#ecfff3';
      ctx.lineWidth = 2 * (1 - p) + 0.4;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        radius * (0.08 + p * 0.14),
        radius * (0.12 + p * 0.45),
        0,
        0,
        tau,
      );
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  for (const cast of shields.casts) {
    const p = clamp((now - cast.start) / (cast.end - cast.start));
    const dx = cast.to.x - cast.from.x,
      dy = cast.to.y - cast.from.y;
    ctx.save();
    // A small lifting seal and curved stream make the caster's action legible.
    ctx.translate(cast.from.x, cast.from.y);
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
    ctx.strokeStyle = '#a8ffe0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 20 - p * 18, 29 + p * 8, 9, -0.1, 0, tau);
    ctx.stroke();
    for (let n = 0; n < 9; n++) {
      const t = (p * 1.5 + n / 9) % 1;
      const x = dx * t,
        y = dy * t - Math.sin(t * Math.PI) * 34;
      dot(ctx, x, y, n % 3 ? 1.5 : 2.7, n % 2 ? '#a3f5ca' : '#ecffda');
    }
    ctx.restore();
  }
}
