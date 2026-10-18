import {
  combatRayLength,
  laserTiming,
  novaTiming,
  type CompanionCombat,
  type CombatPoint,
  type CombatMissile,
  type CombatRay,
  type CombatBlast,
  type NovaAura,
  type StarstormAura,
  type CombatWave,
} from './companion-combat';

const tau = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function tint(
  from: readonly number[],
  to: readonly number[],
  progress: number,
) {
  return `rgb(${from.map((channel, i) => Math.round(channel + (to[i]! - channel) * progress)).join(' ')})`;
}
function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, tau);
  ctx.fill();
}
function star(ctx: CanvasRenderingContext2D, radius: number, rotation = 0) {
  ctx.beginPath();
  for (let n = 0; n < 10; n++) {
    const a = rotation - Math.PI / 2 + (n * Math.PI) / 5,
      r = radius * (n % 2 ? 0.44 : 1);
    if (!n) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
function drop(ctx: CanvasRenderingContext2D, radius: number) {
  ctx.beginPath();
  ctx.moveTo(-radius * 2.1, 0);
  ctx.bezierCurveTo(-radius * 0.4, -radius, radius, -radius, radius, 0);
  ctx.bezierCurveTo(radius, radius, -radius * 0.4, radius, -radius * 2.1, 0);
  ctx.closePath();
}
function ribbon(
  ctx: CanvasRenderingContext2D,
  points: readonly CombatPoint[],
  color: string,
  width: number,
  alpha: number,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (let n = 1; n < points.length; n++) {
    ctx.globalAlpha = (alpha * n) / points.length;
    ctx.beginPath();
    ctx.moveTo(points[n - 1]!.x, points[n - 1]!.y);
    ctx.lineTo(points[n]!.x, points[n]!.y);
    ctx.stroke();
  }
}
function laser(
  ctx: CanvasRenderingContext2D,
  shot: CombatRay,
  now: number,
  width: number,
  height: number,
  reduced: boolean,
) {
  const age = now - shot.start;
  const activeEnd = laserTiming.charge + laserTiming.sustain;
  const charge = clamp(age / laserTiming.charge),
    firing = age >= laserTiming.charge && age < activeEnd;
  const fade =
    age < activeEnd ? 1 : clamp((shot.duration - age) / laserTiming.fade);
  const powerUp = clamp((age - laserTiming.charge) / 420);
  const length = combatRayLength(shot, shot.angle, width, height);
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(shot.angle);
  ctx.lineCap = 'round';
  if (age < laserTiming.charge) {
    ctx.globalAlpha = 0.12 + charge * 0.22;
    ctx.strokeStyle = '#ddd7ff';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 12]);
    ctx.beginPath();
    ctx.moveTo(shot.size * 0.45, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const power = (firing ? 1 : fade) * (1 + powerUp * 0.28);
    const prism = ctx.createLinearGradient(0, 0, Math.max(1, length), 0);
    prism.addColorStop(0, tint([216, 186, 255], [178, 255, 244], powerUp));
    prism.addColorStop(0.35, tint([175, 186, 255], [135, 231, 245], powerUp));
    prism.addColorStop(0.7, tint([231, 220, 255], [222, 255, 246], powerUp));
    prism.addColorStop(1, '#fff0dc');
    for (const [lineWidth, color, alpha] of [
      [32, tint([187, 167, 255], [159, 239, 233], powerUp), 0.17],
      [14, '#c6ccff', 0.78],
      [4.5, '#fffdf0', 0.98],
    ] as const) {
      ctx.lineWidth = lineWidth * (shot.size / 50) * power;
      ctx.strokeStyle = lineWidth === 14 ? prism : color;
      ctx.globalAlpha = alpha * fade;
      ctx.beginPath();
      ctx.moveTo(shot.size * 0.4, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
    }
    if (!reduced)
      for (let n = 0; n < 16; n++) {
        const x = (age * 2.8 + n * 79) % Math.max(1, length);
        const side = n % 2 ? -1 : 1;
        ctx.globalAlpha = fade * 0.55;
        ctx.strokeStyle = n % 3 ? '#e4ddff' : '#fff0ae';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(x, side * 5);
        ctx.lineTo(x + 16, side * 3);
        ctx.stroke();
      }
  }
  ctx.translate(shot.size * 0.47, 0);
  if (!reduced && age < laserTiming.charge)
    for (let n = 0; n < 6; n++) {
      const a = (n * tau) / 6 + age * 0.004,
        radius = 5 + (1 - charge) * (18 + n * 2);
      ctx.globalAlpha = charge * 0.75;
      ctx.strokeStyle = n % 2 ? '#fff1be' : '#d9ceff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 1.35, Math.sin(a) * radius * 1.35);
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.stroke();
      dot(ctx, Math.cos(a) * radius, Math.sin(a) * radius, 1.1, '#fff9e6');
    }
  ctx.strokeStyle = '#e9e0ff';
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = (0.5 + charge * 0.5) * fade;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3 + charge * 3, 5 + charge * 8, 0, 0, tau);
  ctx.stroke();
  ctx.globalAlpha = 0.4 * charge * fade;
  ctx.beginPath();
  ctx.ellipse(
    0,
    0,
    4 + charge * 3,
    7 + charge * 11,
    Math.sin(now * 0.003) * 0.35,
    0,
    tau,
  );
  ctx.stroke();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#fff6cf';
  star(ctx, (3 + charge * 3) * fade, now * 0.002);
  ctx.fill();
  ctx.restore();
}
function water(
  ctx: CanvasRenderingContext2D,
  shot: CombatMissile,
  now: number,
) {
  const fade = clamp((shot.end - now) / 130);
  ribbon(ctx, shot.trail.slice(-7), '#7ee8e4', 2.4, fade * 0.4);
  ribbon(ctx, shot.trail.slice(-5), '#ddfff3', 0.8, fade * 0.8);
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(shot.angle);
  ctx.globalAlpha = fade;
  const s = shot.size / 50;
  ctx.scale(s, s);
  const fill = ctx.createLinearGradient(-7, -3, 4, 3);
  fill.addColorStop(0, '#d2fff0');
  const jade = Math.floor(shot.start / 110) % 2 === 0;
  fill.addColorStop(0.45, jade ? '#78ecd4' : '#79e4ed');
  fill.addColorStop(1, jade ? '#4fc6c7' : '#52bedf');
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#c8fff1';
  ctx.lineWidth = 0.65;
  drop(ctx, 4.2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#f1fff8';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(1, -1.4, 1.8, 0.8, -0.3, Math.PI, tau);
  ctx.stroke();
  dot(ctx, 2.4, 1.4, 0.6, '#d2fff2');
  ctx.globalAlpha = fade * 0.6;
  dot(ctx, -11, -1.5, 1.1, '#baffed');
  dot(ctx, -15, 1.2, 0.7, '#c8faff');
  ctx.restore();
}
function seeker(
  ctx: CanvasRenderingContext2D,
  shot: CombatMissile,
  now: number,
  reduced: boolean,
) {
  if (!shot.storm) ribbon(ctx, shot.trail, '#91f6d3', 8, 0.13);
  ribbon(ctx, shot.trail, '#9ef9e3', shot.storm ? 1.4 : 2.4, 0.75);
  ribbon(ctx, shot.trail, '#fff8cf', shot.storm ? 0.65 : 0.85, 0.92);
  const r = shot.size * (shot.storm ? 0.105 : 0.17);
  ctx.save();
  ctx.translate(shot.x, shot.y);
  const glow = ctx.createRadialGradient(
    0,
    0,
    0,
    0,
    0,
    r * (shot.storm ? 2.6 : 3.3),
  );
  glow.addColorStop(0, '#e9ffe9bb');
  glow.addColorStop(1, '#9effd900');
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * (shot.storm ? 2.6 : 3.3), 0, tau);
  ctx.fill();
  ctx.strokeStyle = '#c3ffe6';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.8, r * 0.75, now * 0.003, 0, tau);
  ctx.stroke();
  if (!reduced && !shot.storm) {
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#fff4c0';
    ctx.lineWidth = 0.75;
    ctx.setLineDash([1.5, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.15, r * 0.95, -now * 0.002, 0, tau * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff4ba';
  ctx.strokeStyle = '#f3fff1';
  ctx.lineWidth = 1;
  star(ctx, r, now * 0.005);
  ctx.fill();
  ctx.stroke();
  dot(ctx, -r * 0.15, -r * 0.25, r * 0.19, '#fffef0');
  if (!reduced && !shot.storm)
    for (let n = 0; n < 3; n++) {
      const a = now * 0.006 + (n * tau) / 3;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 1.8, Math.sin(a) * r * 1.2);
      ctx.fillStyle = n % 2 ? '#fff1b2' : '#c7ffe7';
      star(ctx, 1.8, -a);
      ctx.fill();
      ctx.restore();
    }
  ctx.restore();
}
function flame(
  ctx: CanvasRenderingContext2D,
  shot: CombatRay,
  now: number,
  reduced: boolean,
) {
  const age = now - shot.start,
    fade = Math.min(clamp(age / 120), clamp((shot.duration - age) / 220));
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(shot.angle);
  const count = reduced ? 18 : 38;
  for (let n = 0; n < count; n++) {
    const p = (age * 0.0028 + n * 0.618) % 1;
    const spread = Math.sin(n * 13.7) * 0.57;
    const x = shot.size * 0.3 + p * shot.range,
      y = Math.tan(spread) * p * shot.range;
    const size = shot.size * (0.035 + p * 0.16);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spread);
    ctx.globalAlpha = fade * Math.sin(Math.PI * p) * (n % 3 ? 0.65 : 0.9);
    if (n % 3 === 0) {
      ctx.strokeStyle = '#ffedbb';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-size * 2.5, 0);
      ctx.lineTo(size * 0.5, 0);
      ctx.stroke();
      dot(ctx, size * 0.5, 0, 0.8 + p, '#fff3c3');
      ctx.restore();
      continue;
    }
    const fill = ctx.createLinearGradient(-size * 2.5, 0, size, 0);
    fill.addColorStop(0, '#fff4c600');
    fill.addColorStop(0.5, n % 2 ? '#ffc989' : '#ffa795');
    fill.addColorStop(1, '#fff3bd');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-size * 2.6, 0);
    ctx.bezierCurveTo(
      -size * 0.3,
      -size,
      -size * 0.4,
      -size * 0.3,
      size * 1.4,
      -size * 0.25,
    );
    ctx.quadraticCurveTo(size * 0.3, size * 0.95, -size * 2.6, 0);
    ctx.fill();
    ctx.restore();
  }
  // Narrow curling tongues give the breath a hot core, without a solid cone.
  for (let n = 0; n < (reduced ? 3 : 5); n++) {
    const side = n - 2,
      length = shot.range * (0.62 + Math.sin(age * 0.019 + n * 2.2) * 0.11),
      tip = side * shot.range * 0.12,
      thick = shot.size * (0.14 + (n % 2) * 0.05);
    const fill = ctx.createLinearGradient(shot.size * 0.35, 0, length, tip);
    fill.addColorStop(0, '#fff7d5');
    fill.addColorStop(0.38, '#ffd18c');
    fill.addColorStop(0.76, '#ffad8799');
    fill.addColorStop(1, '#ffad8700');
    ctx.fillStyle = fill;
    ctx.globalAlpha = fade * 0.7;
    ctx.beginPath();
    ctx.moveTo(shot.size * 0.4, -thick * 0.3);
    ctx.bezierCurveTo(
      length * 0.3,
      tip * 0.1 - thick,
      length * 0.7,
      tip + thick,
      length,
      tip - thick * 0.8,
    );
    ctx.bezierCurveTo(
      length * 0.76,
      tip + thick * 1.5,
      length * 0.45,
      tip - thick * 0.6,
      shot.size * 0.4,
      thick * 0.3,
    );
    ctx.fill();
  }
  ctx.globalAlpha = fade * 0.85;
  dot(ctx, shot.size * 0.48, 0, shot.size * 0.055, '#fff8d8');
  ctx.restore();
}
function smallImpact(
  ctx: CanvasRenderingContext2D,
  blast: CombatBlast,
  p: number,
  reduced: boolean,
) {
  const radius = blast.radius * (0.2 + (1 - (1 - p) ** 3));
  ctx.save();
  ctx.translate(blast.x, blast.y);
  ctx.globalAlpha = 1 - p;
  if (blast.kind === 'water') {
    ctx.strokeStyle = '#9cebdc';
    ctx.lineWidth = 1.2;
    for (let n = 0; n < 2; n++) {
      ctx.globalAlpha = (1 - p) * (n ? 0.4 : 0.8);
      ctx.beginPath();
      ctx.ellipse(
        0,
        radius * 0.1,
        radius * (1 - n * 0.22),
        radius * (0.47 - n * 0.1),
        -0.15,
        0,
        tau,
      );
      ctx.stroke();
    }
    for (let n = 0; n < (reduced ? 4 : 9); n++) {
      const a = n * 2.399,
        travel = radius * (0.65 + (n % 3) * 0.16);
      ctx.save();
      ctx.translate(
        Math.cos(a) * travel,
        Math.sin(a) * travel * 0.7 + p * p * 20,
      );
      ctx.rotate(a);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.fillStyle = n % 2 ? '#8be7d6' : '#a7eff2';
      ctx.strokeStyle = '#dffff3';
      ctx.lineWidth = 0.65;
      const size = (2.3 + (n % 3) * 0.7) * (1 - p * 0.5);
      drop(ctx, size);
      ctx.fill();
      ctx.stroke();
      dot(ctx, size * 0.3, -size * 0.25, 0.65, '#f5fff8');
      ctx.restore();
    }
  } else if (blast.kind === 'laser') {
    ctx.strokeStyle = '#d6caff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.62, -0.5, 0, tau);
    ctx.stroke();
    for (let n = 0; n < (reduced ? 3 : 7); n++) {
      const a = n * 2.399,
        d = radius * (0.55 + (n % 3) * 0.2);
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(a);
      ctx.fillStyle = n % 2 ? '#ded5ff' : '#fff1c0';
      ctx.strokeStyle = '#f8f5ff';
      ctx.lineWidth = 0.55;
      const s = 2.8 * (1 - p) + 0.5;
      ctx.beginPath();
      ctx.moveTo(-s * 3, 0);
      ctx.lineTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    for (let n = 0; n < (reduced ? 4 : 10); n++) {
      const a = n * 2.399,
        travel = radius * (0.35 + p * 0.7);
      ctx.save();
      ctx.translate(
        Math.cos(a) * travel,
        Math.sin(a) * travel - p * radius * 0.4,
      );
      ctx.rotate(a);
      ctx.strokeStyle = n % 2 ? '#ffbb8c' : '#ffe8ac';
      ctx.lineWidth = 1.8 * (1 - p) + 0.4;
      ctx.beginPath();
      ctx.moveTo(-5 * (1 - p), 0);
      ctx.quadraticCurveTo(1, -3, 5 * (1 - p), 0);
      ctx.stroke();
      dot(ctx, 2, -1, 1.1 * (1 - p) + 0.3, '#fff0bc');
      ctx.restore();
    }
  }
  ctx.restore();
}
function magicCircle(
  ctx: CanvasRenderingContext2D,
  aura: StarstormAura,
  now: number,
  reduced: boolean,
) {
  const age = now - aura.start,
    fade = Math.min(clamp(age / 280), clamp((aura.end - now) / 350));
  const radius = aura.size * 1.05;
  const pulse = reduced ? 0.8 : 0.7 + Math.sin(age * 0.0055) * 0.17;
  ctx.save();
  ctx.translate(aura.x, aura.y);
  const expand = 0.85 + clamp(age / 300) * 0.15;
  ctx.scale(expand, expand);
  ctx.globalAlpha = fade * 0.07;
  ctx.strokeStyle = '#a5ffe1';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  ctx.rotate(reduced ? 0 : age * 0.00028);
  for (const [r, color, width] of [
    [1, '#c5ffe8', 1.5],
    [0.89, '#96e9d5', 0.7],
    [0.7, '#fff2bf', 1],
  ] as const) {
    ctx.globalAlpha = fade * pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius * r, 0, tau);
    ctx.stroke();
  }
  // A hollow hexagonal seal keeps the character's face clear.
  ctx.globalAlpha = fade * 0.5;
  ctx.strokeStyle = '#c3ffdf';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let n = 0; n <= 6; n++) {
    const a = (n * tau) / 6,
      r = radius * 0.81;
    if (!n) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  for (let n = 0; n < 24; n++) {
    const a = (n * tau) / 24,
      inner = radius * (n % 4 ? 0.95 : 0.91);
    ctx.globalAlpha = fade * (n % 4 ? 0.35 : 0.8);
    ctx.strokeStyle = n % 4 ? '#c1fff0' : '#fff3c4';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }
  for (let n = 0; n < 6; n++) {
    const a = (n * tau) / 6;
    ctx.save();
    ctx.translate(Math.cos(a) * radius * 1.025, Math.sin(a) * radius * 1.025);
    ctx.rotate(a);
    ctx.globalAlpha =
      fade * (0.65 + (reduced ? 0.15 : Math.sin(age * 0.006 + n) * 0.25));
    ctx.fillStyle = '#fff0b8';
    ctx.strokeStyle = '#edfff0';
    ctx.lineWidth = 0.65;
    star(ctx, aura.size * 0.075, -a);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(a + Math.PI / 6);
    ctx.translate(radius * 0.81, 0);
    ctx.globalAlpha = fade * 0.75;
    ctx.strokeStyle = '#e4ffe8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.lineTo(2, 0);
    ctx.lineTo(-2, 3);
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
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
function nova(
  ctx: CanvasRenderingContext2D,
  aura: NovaAura,
  now: number,
  width: number,
  height: number,
  reduced: boolean,
) {
  if (aura.detonated) return;
  const age = now - aura.start,
    charge = clamp(age / novaTiming.charge);
  const progress = clamp((age - novaTiming.charge) / novaTiming.spin);
  const angle = reduced ? progress * 0.6 : aura.angle;
  const radius = aura.size * (0.8 + charge * 0.17);
  const fade = clamp(age / 220);
  ctx.save();
  ctx.translate(aura.x, aura.y);
  if (age >= novaTiming.charge)
    for (let n = 0; n < novaTiming.rays; n++) {
      const direction = angle + (n * tau) / novaTiming.rays;
      const length = combatRayLength(aura, direction, width, height);
      if (length <= radius) continue;
      ctx.save();
      ctx.rotate(direction);
      const color =
        n % 3 === 0 ? '#d6baff' : n % 3 === 1 ? '#b1f7f3' : '#ffedb8';
      for (const [lineWidth, alpha] of [
        [25 + progress * 13, 0.075],
        [6 + progress * 3.5, 0.58],
        [1.8 + progress * 0.7, 0.95],
      ] as const) {
        ctx.globalAlpha = alpha * fade;
        ctx.lineWidth = lineWidth * (aura.size / 50);
        ctx.strokeStyle = lineWidth < 3 ? '#fffaf0' : color;
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.lineTo(length, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  ctx.rotate(angle);
  ctx.globalAlpha = fade * 0.12;
  ctx.strokeStyle = '#d8d5ff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  for (const [r, color, line] of [
    [1, '#e6d4ff', 1.4],
    [0.83, '#fff1bf', 0.8],
    [1.08, '#c5edff', 0.65],
  ] as const) {
    ctx.globalAlpha = fade * (0.6 + progress * 0.35);
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(0, 0, radius * r, 0, tau);
    ctx.stroke();
  }
  for (let n = 0; n < novaTiming.rays; n++) {
    const a = (n * tau) / novaTiming.rays;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(radius, 0);
    ctx.globalAlpha = fade;
    ctx.fillStyle = n % 2 ? '#e3dcff' : '#fff0b8';
    ctx.strokeStyle = '#fffaf1';
    ctx.lineWidth = 0.7;
    const s = aura.size * 0.05;
    ctx.beginPath();
    ctx.moveTo(-s * 1.4, 0);
    ctx.lineTo(0, -s);
    ctx.lineTo(s * 1.6, 0);
    ctx.lineTo(0, s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function shockwave(
  ctx: CanvasRenderingContext2D,
  wave: CombatWave,
  now: number,
  width: number,
  height: number,
  reduced: boolean,
) {
  const p = clamp((now - wave.start) / wave.duration);
  const radius = Math.max(1, wave.radius * (1 - (1 - p) ** 3));
  const fade = Math.min(1, (1 - p) * 5);
  ctx.save();
  ctx.translate(wave.x, wave.y);
  const glow = ctx.createRadialGradient(
    0,
    0,
    Math.max(0, radius - 46),
    0,
    0,
    radius + 24,
  );
  glow.addColorStop(0, '#dad1ff00');
  glow.addColorStop(0.32, '#a7f2ed33');
  glow.addColorStop(0.64, '#d5c4ffaa');
  glow.addColorStop(0.84, '#fff0c780');
  glow.addColorStop(1, '#d0eeff00');
  ctx.strokeStyle = glow;
  ctx.globalAlpha = fade * 0.72;
  ctx.lineWidth = 72;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.stroke();
  for (const [r, color, line] of [
    [1, '#c8b5ff', 9.5],
    [1, '#fff8ed', 3.2],
    [0.96, '#a9e8ec', 3.5],
    [0.87, '#ffe6ae', 2.7],
  ] as const) {
    ctx.globalAlpha = fade * (r === 1 ? 0.95 : 0.65);
    ctx.strokeStyle = color;
    ctx.lineWidth = line * (1 - p * 0.35) + 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * r, 0, tau);
    ctx.stroke();
  }
  if (!reduced)
    for (let n = 0; n < 36; n++) {
      const a = n * 2.399,
        x = Math.cos(a) * radius,
        y = Math.sin(a) * radius;
      if (
        x + wave.x < -8 ||
        x + wave.x > width + 8 ||
        y + wave.y < -8 ||
        y + wave.y > height + 8
      )
        continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = fade * 0.95;
      ctx.fillStyle = n % 2 ? '#fff0c2' : '#e8dfff';
      star(ctx, 3.5 + (1 - p) * 2.5, a);
      ctx.fill();
      ctx.restore();
    }
  ctx.restore();
}
export function paintCompanionCombat(
  ctx: CanvasRenderingContext2D,
  combat: CompanionCombat,
  now: number,
  width: number,
  height: number,
  reduced = false,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const aura of combat.auras) {
    if (aura.kind === 'starstorm') magicCircle(ctx, aura, now, reduced);
    else nova(ctx, aura, now, width, height, reduced);
  }
  for (const wave of combat.waves)
    shockwave(ctx, wave, now, width, height, reduced);
  for (const shot of combat.attacks) {
    if (now < shot.start) continue;
    if (shot.kind === 'laser') laser(ctx, shot, now, width, height, reduced);
    else if (shot.kind === 'flame') flame(ctx, shot, now, reduced);
    else if (shot.kind === 'seeker') seeker(ctx, shot, now, reduced);
    else water(ctx, shot, now);
  }
  for (const blast of combat.blasts) {
    const p = clamp(
      (now - blast.start) / (blast.kind === 'seeker' ? 850 : 450),
    );
    if (p >= 1) continue;
    if (blast.kind !== 'seeker') {
      smallImpact(ctx, blast, p, reduced);
      continue;
    }
    const r = blast.radius * (0.15 + (1 - (1 - p) ** 3));
    ctx.save();
    ctx.translate(blast.x, blast.y);
    const color = '#b3ffe4';
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, '#fffbd2aa');
    glow.addColorStop(0.25, '#caffdf66');
    glow.addColorStop(1, '#91ffe000');
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.fill();
    // A brief central star opens into the wider shock rings.
    if (p < 0.42) {
      ctx.globalAlpha = (1 - p / 0.42) * 0.85;
      ctx.fillStyle = '#fff5cc';
      star(ctx, blast.radius * (0.12 + p * 0.45), p * 0.8);
      ctx.fill();
    }
    for (let ring = 0; ring < 3; ring++) {
      ctx.globalAlpha = (1 - p) * (ring ? 0.4 : 0.85);
      ctx.strokeStyle = ring % 2 ? '#fff2bb' : color;
      ctx.lineWidth = 2.4 * (1 - p) + 0.3;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        r * (1 - ring * 0.18),
        r * (ring === 2 ? 0.43 : 1 - ring * 0.12),
        ring === 2 ? -0.4 : 0,
        0,
        tau,
      );
      ctx.stroke();
    }
    for (let n = 0; n < (reduced ? 5 : 18); n++) {
      const a = n * 2.399 + p * 0.2,
        radius = r * (0.75 + (n % 3) * 0.17);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = n % 3 ? color : '#fff1b9';
      ctx.lineWidth = n % 3 ? 1 : 1.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7);
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.stroke();
      if (n % 3 === 0) {
        ctx.save();
        ctx.translate(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.fillStyle = '#fff6cc';
        star(ctx, 4 * (1 - p), a);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
