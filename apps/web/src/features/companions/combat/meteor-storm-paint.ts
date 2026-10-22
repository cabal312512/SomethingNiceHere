import { meteorAttributes } from '@snh/contracts/entity-attributes';
import type { MeteorStorms } from './meteor-storm';
import { paintSproutMagicCircle } from './sprout-circle-paint';
import { paintSeekerProjectile } from './seeker-paint';
import { clamp, tau, dot } from './paint-primitives';
import { sproutOrbitPose, projectSproutOrbit } from './sprout-orbits';

/** Perspective-projected inner orbits, two shared engraved seals, and the existing star artwork. */
export function paintMeteorStorms(
  ctx: CanvasRenderingContext2D,
  storms: MeteorStorms,
  now: number,
  foreground: CanvasRenderingContext2D,
) {
  for (const circle of storms.circles) {
    const age = now - circle.start,
      charge = clamp(age / meteorAttributes.charge),
      displayEnd = circle.visualEnd ?? circle.end + 2500,
      fade = Math.min(clamp(age / 180), clamp((displayEnd - now) / 350));
    if (fade <= 0) continue;
    paintSproutMagicCircle(
      ctx,
      { ...circle, end: displayEnd, size: circle.size * 2.1 },
      now,
      { engraved: true },
    );
    if (now >= circle.release)
      paintSproutMagicCircle(
        ctx,
        {
          ...circle,
          end: displayEnd,
          size: circle.size * 3.25,
          start: circle.release,
        },
        now,
        { engraved: true },
      );
    ctx.save();
    ctx.translate(circle.x, circle.y);
    const bodyRadius = circle.size * (1.3 + charge * 0.35),
      bodyGlow = ctx.createRadialGradient(
        0,
        0,
        circle.size * 0.08,
        0,
        0,
        bodyRadius,
      );
    bodyGlow.addColorStop(0, '#efffead0');
    bodyGlow.addColorStop(0.24, '#bdff82aa');
    bodyGlow.addColorStop(0.48, '#67f8a97a');
    bodyGlow.addColorStop(0.76, '#36e9ab32');
    bodyGlow.addColorStop(1, '#36e9ab00');
    ctx.globalAlpha =
      fade * (0.45 + charge * 0.5) * (0.88 + Math.sin(now * 0.009) * 0.1);
    ctx.fillStyle = bodyGlow;
    ctx.fillRect(-bodyRadius, -bodyRadius, bodyRadius * 2, bodyRadius * 2);
    const radius = circle.size * (1.65 + charge * 0.25),
      halo = ctx.createRadialGradient(0, 0, circle.size * 0.35, 0, 0, radius);
    halo.addColorStop(0, '#b9ffe800');
    halo.addColorStop(0.4, '#94ffd652');
    halo.addColorStop(0.72, '#a5ffe635');
    halo.addColorStop(1, '#8effd500');
    ctx.globalAlpha =
      fade * (0.12 + charge * 0.35) * (0.8 + Math.sin(now * 0.006) * 0.15);
    ctx.fillStyle = halo;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    for (let plane = 0; plane < 3; plane++) {
      const pose = sproutOrbitPose(now, plane, circle.size);
      const project = (angle: number) => projectSproutOrbit(pose, angle);
      for (let pass = 0; pass < 2; pass++) {
        ctx.globalAlpha = fade * (0.18 + charge * 0.65) * (pass ? 0.95 : 0.35);
        ctx.strokeStyle = pass ? '#b8ffde' : '#6ddcb5';
        ctx.lineWidth = pass ? 1.35 : 0.9;
        ctx.beginPath();
        ctx.setLineDash([circle.size * 0.22, circle.size * 0.07]);
        ctx.lineDashOffset = -now * 0.015 * (plane % 2 ? -1 : 1);
        let drawing = false;
        for (let n = 0; n <= 72; n++) {
          const p = project((n / 72) * tau);
          if (p.z >= 0 !== !!pass) {
            drawing = false;
            continue;
          }
          if (!drawing) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
          drawing = true;
        }
        if (pass) {
          ctx.strokeStyle = '#8bffd6';
          ctx.lineWidth = 3.2;
          ctx.globalAlpha *= 0.18;
          ctx.stroke();
          ctx.globalAlpha = fade * (0.18 + charge * 0.65) * 0.95;
          ctx.strokeStyle = '#d1ffe8';
          ctx.lineWidth = 1;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (let n = 0; n < 7; n++) {
        const p = project(now * 0.0015 + (n / 7) * tau + plane);
        ctx.globalAlpha =
          fade *
          (0.18 + charge * 0.8) *
          (0.6 + Math.sin(now * 0.008 + n * 2 + plane) * 0.3);
        dot(
          ctx,
          p.x,
          p.y,
          circle.size * (0.018 + charge * 0.012),
          n % 3 ? '#ceffe6' : '#fff3b8',
        );
      }
    }
    for (let n = 0; n < 42; n++) {
      const p = (now * 0.0004 + n * 0.618) % 1,
        angle = n * 2.399 + now * 0.0007,
        r = circle.size * (0.5 + p * 1.1);
      ctx.globalAlpha = fade * Math.sin(p * Math.PI) * (0.12 + charge * 0.7);
      dot(
        ctx,
        Math.cos(angle) * r,
        Math.sin(angle) * r - p * circle.size * 0.3,
        0.8 + charge,
        n % 4 ? '#aaffe0' : '#fff3c7',
      );
    }
    ctx.restore();
  }
  for (const meteor of storms.meteors)
    paintSeekerProjectile(
      foreground,
      { ...meteor, storm: false },
      now,
      clamp((meteor.end - now) / 120),
      'meteor',
    );
}
