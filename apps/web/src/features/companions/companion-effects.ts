import type { CompanionKind } from '@snh/contracts/companions';
import type { CompanionExpression } from './companion-expressions';
import type { SproutExcursion } from './sprout-behavior';
import { compactLivingParticles } from '../../lib/particle-buffer';
import { paintCometLight, advanceCometTrail } from './comet-paint';
import { emitCalculatorTouch } from './calculator-effects';
import { paintElectricSpark } from './combat/electric-paint';
import {
  paintCompanionFlourish,
  type CompanionFlourish,
} from './companion-flourishes';
export { CompanionFlourishes } from './companion-flourishes';

export type CompanionParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  star: boolean;
  shell?: number;
  water?: boolean;
  ring?: boolean;
  ringGrowth?: number;
  opacity?: number;
  accent?: 'heart' | 'puff' | 'leaf' | 'ember';
  gravity?: number;
  flare?: boolean;
  beam?: boolean;
  comet?: boolean;
  cometPath?: { x: number; y: number }[];
  cometTrail?: {
    x: number;
    y: number;
    angle: number;
    length: number;
    w: number;
    h: number;
  };
  beamAngle?: number;
  portal?:
    'star-in' | 'star-out' | 'leaf-in' | 'leaf-out' | 'cloud-in' | 'cloud-out';
  delay?: number;
  dash?: boolean;
  chip?: boolean;
  electric?: boolean;
  ringAspect?: number;
  lineWidth?: number;
  flourish?: CompanionFlourish;
};

export type EffectSample = {
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  expression?: CompanionExpression;
  flying?: boolean;
  vx?: number;
  vy?: number;
};
/** Water gathers before launch, then leaves a tapered wake behind the character. */
export function paintSproutDash(
  ctx: CanvasRenderingContext2D,
  sample: EffectSample,
  state: SproutExcursion,
  time: number,
  reduced = false,
) {
  if (sample.expression === 'sleepy') return;
  if (state.kind !== 'dash' || time < state.start || time >= state.end) return;
  const progress = (time - state.start) / (state.end - state.start),
    angle = Math.atan2(
      state.y - (state.originY ?? state.y),
      state.x - (state.originX ?? state.x),
    ),
    w = sample.w,
    h = sample.h,
    alpha = Math.min(1, progress * 9, (1 - progress) * 9);
  ctx.save();
  ctx.translate(sample.x, sample.y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  if (progress < 0.32) {
    const t = progress / 0.32;
    for (let n = 0; n < (reduced ? 3 : 7); n++) {
      const phase = (t * 1.45 + n / 7) % 1,
        a = (n * Math.PI * 2) / 7 + 0.22,
        radius = w * (1.65 - phase * 0.92),
        x = Math.cos(a) * radius,
        y = Math.sin(a) * radius * 0.8,
        size = w * (0.028 + phase * 0.028);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.globalAlpha = alpha * Math.sin(phase * Math.PI) * 0.85;
      ctx.fillStyle = n % 2 ? '#c9fff1' : '#86eacc';
      ctx.beginPath();
      ctx.moveTo(-size * 2.7, 0);
      ctx.quadraticCurveTo(size * 0.3, -size * 1.25, size, 0);
      ctx.quadraticCurveTo(size * 0.3, size * 1.25, -size * 2.7, 0);
      ctx.fill();
      ctx.fillStyle = '#f1fff5';
      ctx.beginPath();
      ctx.ellipse(
        -size * 0.2,
        -size * 0.23,
        size * 0.65,
        size * 0.2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
    // A small backlight brightens as the body tucks in; the face stays unobstructed.
    const glow = ctx.createRadialGradient(
      -w * 0.1,
      0,
      w * 0.35,
      -w * 0.1,
      0,
      w * 0.94,
    );
    glow.addColorStop(0, '#b5ffe300');
    glow.addColorStop(0.56, `rgba(166,255,218,${t * 0.22})`);
    glow.addColorStop(1, '#b5ffe300');
    ctx.fillStyle = glow;
    ctx.globalAlpha = alpha;
    ctx.fillRect(-w * 1.1, -w, w * 2, w * 2);
  } else {
    const t = (progress - 0.32) / 0.68,
      length = w * (1.4 + Math.min(1, t * 2) * 2.6),
      grad = ctx.createLinearGradient(-length, 0, -w * 0.55, 0);
    grad.addColorStop(0, '#69dfc400');
    grad.addColorStop(0.5, '#85e5ce52');
    grad.addColorStop(1, '#d9fff0bf');
    ctx.globalAlpha = alpha * (reduced ? 0.45 : 0.9);
    ctx.fillStyle = grad;
    // Two open water ribbons, with narrow tails and softly rounded leading edges.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-length, side * h * 0.08);
      ctx.bezierCurveTo(
        -length * 0.68,
        side * h * 0.08,
        -w * 1.05,
        side * h * 0.42,
        -w * 0.58,
        side * h * 0.23,
      );
      ctx.quadraticCurveTo(
        -w * 0.45,
        side * h * 0.15,
        -w * 0.67,
        side * h * 0.14,
      );
      ctx.bezierCurveTo(
        -w * 1.2,
        side * h * 0.27,
        -length * 0.62,
        side * h * 0.06,
        -length,
        side * h * 0.08,
      );
      ctx.fill();
    }
    if (!reduced) {
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(0.9, w * 0.027);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-length * 0.82, side * h * 0.44);
        ctx.quadraticCurveTo(
          -w * 1.6,
          side * h * 0.59,
          -w * 0.82,
          side * h * 0.4,
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  // A single expanding launch ripple stays at the take-off point and fades quickly.
  const sinceLaunch = time - (state.start + (state.end - state.start) * 0.32);
  if (!reduced && sinceLaunch >= 0 && sinceLaunch < 240) {
    const t = sinceLaunch / 240;
    ctx.save();
    ctx.translate(state.originX ?? sample.x, state.originY ?? sample.y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#cffff0';
    ctx.globalAlpha = (1 - t) * 0.65;
    ctx.lineWidth = 2 * (1 - t) + 0.5;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      w * (0.13 + t * 0.15),
      h * (0.5 + t * 0.42),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }
}
/** A light, open particle halo for objects being moved by sprout. */
export function paintSproutControl(
  ctx: CanvasRenderingContext2D,
  sample: EffectSample,
  time: number,
  strength = 1,
  reduced = false,
) {
  if (strength <= 0) return;
  const rx = Math.max(15, sample.w * 0.75),
    ry = Math.max(11, sample.h * 0.68),
    turn = reduced ? 0 : time * 0.0023,
    count = reduced ? 7 : 19;
  ctx.save();
  ctx.translate(sample.x, sample.y);
  ctx.rotate(sample.angle ?? -0.22);
  ctx.globalAlpha = strength * 0.45;
  ctx.strokeStyle = '#80efb9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let n = 0; n < count; n++) {
    const angle = turn + (n * Math.PI * 2) / count,
      spread = 1 + Math.sin(time * 0.003 + n * 1.7) * 0.1,
      x = Math.cos(angle) * rx * spread,
      y = Math.sin(angle) * ry * spread,
      r = n % 4 === 0 ? 2.5 : 1.25;
    ctx.globalAlpha = strength * (0.55 + (n % 4) * 0.12);
    ctx.fillStyle =
      n % 3 === 0 ? '#edffe0' : n % 3 === 1 ? '#78edaf' : '#baffcf';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (n % 6 === 0) {
      ctx.strokeStyle = '#c9ffe5';
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y + 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}
export function paintCompanionLink(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  time: number,
  color = '#b9ffe6',
  points?: readonly { x: number; y: number }[],
) {
  const sway = Math.sin(time * 0.004) * 3;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  if (points && points.length > 1) {
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i]!,
        b = points[i + 1]!;
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    }
    ctx.lineTo(to.x, to.y);
  } else
    ctx.quadraticCurveTo(
      (from.x + to.x) / 2 + sway,
      (from.y + to.y) / 2,
      to.x,
      to.y,
    );
  ctx.stroke();
  ctx.strokeStyle = color === '#b9ffe6' ? '#f3fff0' : '#f6f0ff';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = color === '#b9ffe6' ? '#e1fff1' : color;
  for (const p of [from, to]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
export function paintCompanionArrival(
  ctx: CanvasRenderingContext2D,
  sample: EffectSample,
  progress: number,
  reduced = false,
) {
  if (progress <= 0 || progress >= 1) return;
  const t = Math.max(0, Math.min(1, progress)),
    fade = Math.min(1, t * 6, (1 - t) * 5),
    radius = sample.w * (1.65 * (1 - t) ** 0.8 + 0.12);
  ctx.save();
  ctx.translate(sample.x, sample.y);
  ctx.globalAlpha = fade * 0.55;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, sample.w * 0.9);
  glow.addColorStop(0, '#effff3b3');
  glow.addColorStop(0.35, '#a4f3de45');
  glow.addColorStop(1, '#98f3e000');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, sample.w * 0.9, 0, Math.PI * 2);
  ctx.fill();
  for (let n = 0; n < (reduced ? 12 : 38); n++) {
    const angle = n * 2.39996 + t * (n % 2 ? 2.6 : -1.8),
      r = radius * (0.4 + (n % 7) / 10),
      x = Math.cos(angle) * r,
      y = Math.sin(angle) * r * 0.78,
      size = (n % 4 === 0 ? 2.6 : 1.3) * (sample.w / 65);
    ctx.globalAlpha = fade * (0.45 + (n % 5) * 0.1);
    ctx.fillStyle =
      n % 3 === 0 ? '#fff5ba' : n % 3 === 1 ? '#d8fff5' : '#8be9d5';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    if (n % 7 === 0) {
      ctx.strokeStyle = '#ddfff5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - size * 2, y);
      ctx.lineTo(x + size * 2, y);
      ctx.moveTo(x, y - size * 2);
      ctx.lineTo(x, y + size * 2);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#c6ffec';
  ctx.globalAlpha = fade * 0.7;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(
    0,
    sample.h * 0.12,
    radius * 0.85,
    radius * 0.22,
    -0.2,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.restore();
}
export function emitSunExplosion(
  particles: CompanionParticle[],
  sample: EffectSample,
  reduced: boolean,
  random: () => number = Math.random,
) {
  const { x, y, w } = sample;
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    life: reduced ? 350 : 700,
    max: reduced ? 350 : 700,
    color: '#ffe0a2',
    size: w * 2.4,
    star: false,
    gravity: 0,
    flare: true,
  });
  for (let i = 0; i < (reduced ? 1 : 3); i++)
    particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 750 + i * 150,
      max: 750 + i * 150,
      color: i % 2 ? '#ffce77' : '#fff6d7',
      size: w * (0.25 + i * 0.1),
      star: false,
      ring: true,
      ringAspect: 1,
      ringGrowth: w * (2.6 + i * 0.5),
      lineWidth: 4 - i,
      opacity: 0.85,
      gravity: 0,
    });
  const count = reduced ? 18 : 78;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (random() - 0.5) * 0.3,
      speed = (100 + random() * 320) * (w / 90);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 650 + random() * 700,
      max: 1350,
      color: i % 3 === 0 ? '#fff9db' : i % 3 === 1 ? '#ffcb76' : '#ffb36e',
      size: i < 14 ? 14 + random() * 14 : 1.7 + random() * 3.5,
      star: i >= 14 && i % 3 === 0,
      beam: i < 14,
      gravity: i < 14 ? 0 : 70,
      opacity: i < 14 ? 0.8 : 0.95,
    });
  }
}
/** A short flash, expanding ring and a few chips; cosmetic, with no damage. */
/** A soft inflated object pops into light and dots, never splinters. */
export function emitBalloonPop(
  particles: CompanionParticle[],
  sample: EffectSample,
  color: string,
  reduced = false,
  random: () => number = Math.random,
) {
  const still = {
    x: sample.x,
    y: sample.y,
    vx: 0,
    vy: 0,
    star: false,
    gravity: 0,
  };
  particles.push(
    {
      ...still,
      color: '#fff7e7',
      life: 160,
      max: 160,
      size: sample.w * 1.1,
      flare: true,
      opacity: 0.9,
    },
    {
      ...still,
      color,
      life: 480,
      max: 480,
      size: 3,
      ring: true,
      ringGrowth: sample.w * 1.15,
      lineWidth: 1.8,
      opacity: 0.85,
    },
  );
  emitCompanionBurst(
    particles,
    sample.x,
    sample.y,
    color,
    reduced ? 8 : 24,
    1.2,
    random,
  );
}
export function emitObjectImpact(
  particles: CompanionParticle[],
  sample: EffectSample,
  strength = 1,
  reduced = false,
  random: () => number = Math.random,
) {
  const unit = Math.max(0.6, sample.w / 90),
    { x, y } = sample;
  particles.push(
    {
      x,
      y,
      vx: 0,
      vy: 0,
      life: 180,
      max: 180,
      color: '#fff1bd',
      size: sample.w * 0.55 * strength,
      star: false,
      flare: true,
      gravity: 0,
      opacity: 0.9,
    },
    {
      x,
      y,
      vx: 0,
      vy: 0,
      life: 460,
      max: 460,
      color: '#fff1bf',
      size: 4 * unit,
      star: false,
      ring: true,
      ringGrowth: sample.w * 0.65 * strength,
      ringAspect: 0.65,
      lineWidth: 2.6 * unit,
      gravity: 0,
      opacity: 0.95,
    },
  );
  for (let n = 0, count = reduced ? 5 : 13; n < count; n++) {
    const angle =
      Math.PI + (n / (count - 1)) * Math.PI + (random() - 0.5) * 0.2;
    const speed = (60 + random() * 95) * unit * strength;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 22 * unit,
      life: 420 + random() * 240,
      max: 660,
      color: n % 3 ? '#efd09b' : '#fff3d0',
      size: (1.8 + random() * 1.6) * unit,
      star: n % 4 === 0,
      chip: n % 4 !== 0,
      gravity: 135 * unit,
      opacity: 0.95,
    });
  }
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}
export function emitCompanionBurst(
  particles: CompanionParticle[],
  x: number,
  y: number,
  color: string,
  count: number,
  scale: number,
  random: () => number = Math.random,
) {
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2,
      speed = (30 + random() * 100) * scale;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 550 + random() * 550,
      max: 1100,
      color: i % 3 === 0 ? '#fff6ce' : color,
      size: 1.7 + random() * 3.5,
      star: i % 4 === 0,
    });
  }
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}
export type SproutOrbitState = { next: number; until: number };
export function paintSproutOrbit(
  ctx: CanvasRenderingContext2D,
  sample: EffectSample,
  time: number,
  state: SproutOrbitState,
  random: () => number = Math.random,
) {
  if (sample.expression === 'sleepy') {
    state.until = 0;
    return;
  }
  if (!state.next) state.next = time + 4500 + random() * 9000;
  if (time > state.next) {
    state.next = time + 16000 + random() * 16000;
    if (random() < 0.55) state.until = time + 3000;
  }
  if (time >= state.until) return;
  const fade = Math.min(1, (state.until - time) / 500),
    unit = sample.w / 65,
    radius = sample.w * 0.62 + Math.sin(time * 0.003) * 3 * unit;
  ctx.save();
  ctx.strokeStyle = '#a0ffe0';
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.55 * fade;
  ctx.beginPath();
  ctx.ellipse(
    sample.x,
    sample.y + sample.h * 0.22,
    radius,
    radius * 0.28,
    Math.sin(time * 0.001) * 0.18,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.fillStyle = '#fff3b8';
  ctx.globalAlpha = 0.9 * fade;
  for (let n = 0; n < 3; n++) {
    const a = time * 0.0012 + (n * Math.PI * 2) / 3,
      x = sample.x + Math.cos(a) * radius,
      y = sample.y + sample.h * 0.2 + Math.sin(a) * radius * 0.48,
      r = 3.8 * unit;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.3, y - r * 0.3);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x + r * 0.3, y + r * 0.3);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.3, y + r * 0.3);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - r * 0.3, y - r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
export function emitCompanionAccent(
  particles: CompanionParticle[],
  kind: CompanionKind,
  sample: EffectSample,
  scale: number,
  reduced = false,
  random: () => number = Math.random,
) {
  if (kind === 'calculator') {
    emitCalculatorTouch(particles, sample, reduced, random);
    return;
  }
  if (reduced) return;
  const b = sample,
    palettes = {
      pudding: ['#efd39b', '#fff0bc'],
      ember: ['#ffc77a', '#f6a087'],
      cloud: ['#e7f9ff', '#c7e5f7'],
      pebble: ['#bccce5', '#deebf4'],
      tide: ['#a8e5e3', '#d8fbef'],
      moss: ['#abd989', '#d5e9ad'],
      plum: ['#efbad3', '#ffd9dc'],
      comet: ['#e5d7ff', '#fff2b5'],
      lantern: ['#ffe9a5', '#ffcb80'],
      sprout: ['#a8ecd8', '#e8fff0'],
      calculator: ['#8dd8ff', '#c3deff'],
    },
    count = kind === 'ember' || kind === 'lantern' ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1,
      feet = kind === 'pebble' || kind === 'tide',
      size = kind === 'cloud' ? 3.5 : kind === 'pebble' ? 2.2 : 1.8;
    particles.push({
      x: b.x + side * (sample.w * 0.32 + random() * 7),
      y:
        b.y +
        (feet ? sample.h * 0.38 : -sample.h * 0.18) +
        (random() - 0.5) * 10,
      vx: side * (7 + random() * 17),
      vy: feet ? -10 - random() * 12 : -18 - random() * 17,
      life: 800 + random() * 500,
      max: 1300,
      color: palettes[kind][i % 2]!,
      size: (size + random() * 1.2) * scale,
      opacity: kind === 'cloud' ? 0.34 : 0.65,
      gravity: kind === 'ember' ? -7 : kind === 'pebble' ? 20 : -2,
      star: kind === 'comet',
      ring: kind === 'tide',
      ringGrowth: kind === 'tide' ? 9 : undefined,
      accent:
        kind === 'pudding' || kind === 'plum'
          ? 'heart'
          : kind === 'cloud' || kind === 'pebble'
            ? 'puff'
            : kind === 'moss'
              ? 'leaf'
              : kind === 'ember'
                ? 'ember'
                : undefined,
    });
  }
}
export function emitSproutSplash(
  particles: CompanionParticle[],
  x: number,
  y: number,
  size: number,
  random: () => number = Math.random,
) {
  for (let i = 0; i < 28; i++) {
    const angle = (Math.PI * 2 * i) / 28,
      speed = 55 + random() * 115;
    particles.push({
      x: x + Math.cos(angle) * size * 0.25,
      y: y + Math.sin(angle) * size * 0.25,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      life: 600 + random() * 500,
      max: 1100,
      color: i % 3 === 0 ? '#f0fffd' : '#83eadc',
      size: 1.6 + random() * 3.7,
      star: false,
      water: true,
    });
  }
  particles.push({
    x,
    y: y + size * 0.25,
    vx: 0,
    vy: 0,
    life: 600,
    max: 600,
    color: '#c9fff0',
    size: 5,
    star: false,
    ring: true,
  });
}
export function emitSproutTrail(
  particles: CompanionParticle[],
  sample: EffectSample & {
    vx: number;
    vy: number;
    dashing?: boolean;
    expression: CompanionExpression;
  },
  time: number,
  elapsed: number,
  hovering: boolean,
  random: () => number = Math.random,
) {
  if (sample.expression === 'sleepy') return;
  if (sample.dashing) {
    if (!hovering) emitCompanionDash(particles, sample, time, elapsed, random);
    return;
  }
  if (!hovering) {
    if (random() < Math.min(1, (0.78 * elapsed) / 16))
      particles.push({
        x: sample.x - sample.vx * 0.07 + (random() - 0.5) * 18,
        y: sample.y + sample.h * 0.29 - sample.vy * 0.07 + (random() - 0.5) * 9,
        vx: -sample.vx * 0.12 + (random() - 0.5) * 16,
        vy: -sample.vy * 0.1 + 6 + random() * 12,
        life: 620 + random() * 330,
        max: 950,
        color: random() < 0.6 ? '#b6f5e6' : '#f1f8d2',
        size: 1 + random() * 1.7,
        star: random() < 0.55,
        opacity: 0.48,
      });
  } else {
    if (random() < Math.min(1, (0.1 * elapsed) / 16)) {
      const angle = random() * Math.PI * 2,
        r = 20 + random() * 15;
      particles.push({
        x: sample.x + Math.cos(angle) * r,
        y: sample.y + Math.sin(angle) * r * 0.8,
        vx: Math.cos(angle) * 3,
        vy: -6,
        life: 900,
        max: 900,
        color: '#d8ffeb',
        size: 1.2 + random(),
        star: true,
      });
    }
    if (time % 1400 < elapsed)
      particles.push({
        x: sample.x,
        y: sample.y + sample.h * 0.35,
        vx: 0,
        vy: 0,
        life: 850,
        max: 850,
        color: '#cbffdf',
        size: 6,
        star: false,
        ring: true,
      });
  }
}
/** Short, open streaks stay behind the body; no blur or full-screen flash. */
export function emitCompanionDash(
  particles: CompanionParticle[],
  sample: EffectSample & { vx: number; vy: number },
  time: number,
  elapsed: number,
  random: () => number = Math.random,
) {
  if (time % 36 >= elapsed) return;
  const speed = Math.hypot(sample.vx, sample.vy) || 1,
    dx = sample.vx / speed,
    dy = sample.vy / speed;
  for (const side of [-1, 1])
    particles.push({
      x: sample.x - dx * sample.w * 0.48 - dy * sample.w * 0.18 * side,
      y: sample.y - dy * sample.h * 0.35 + dx * sample.w * 0.18 * side,
      vx: -dx * 60,
      vy: -dy * 60,
      life: 150 + random() * 100,
      max: 250,
      color: side < 0 ? '#9df6dc' : '#e0fff0',
      size: sample.w * 0.2,
      star: false,
      beam: true,
      dash: true,
      gravity: 0,
      opacity: 0.5,
    });
}
export function paintCompanionParticles(
  ctx: CanvasRenderingContext2D | null,
  particles: CompanionParticle[],
  dt: number,
): CompanionParticle[] {
  if (!ctx) {
    for (const particle of particles) {
      particle.life -= dt;
      advanceCometTrail(particle, dt);
    }
    return compactLivingParticles(particles, 300);
  }
  compactLivingParticles(particles, 300);
  if (!particles.length) return particles;
  for (const p of particles) {
    p.life -= dt;
    if (p.delay && p.life > p.max) continue;
    advanceCometTrail(p, dt);
    p.x += (p.vx * dt) / 1000;
    p.y += (p.vy * dt) / 1000;
    p.vy += ((p.gravity ?? 50) * dt) / 1000;
    if (p.life <= 0) continue;
    const alpha =
      Math.max(0, Math.min(1, (p.life / p.max) * 2)) * (p.opacity ?? 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    if (p.portal || (p.comet && p.beam)) {
      paintCometLight(ctx, p);
    } else if (p.flare) {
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
    } else if (p.beam) {
      ctx.rotate(p.beamAngle ?? Math.atan2(p.vy, p.vx));
      const trail = ctx.createLinearGradient(-p.size * 2, 0, p.size * 0.5, 0);
      trail.addColorStop(
        0,
        p.comet ? '#c6b1ff00' : p.dash ? '#9df6dc00' : '#ffe1a500',
      );
      trail.addColorStop(0.65, p.color);
      trail.addColorStop(
        1,
        p.comet ? '#fff4d8' : p.dash ? '#dffff0' : '#fffbe5',
      );
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.electric) {
      ctx.rotate(Math.atan2(p.vy, p.vx));
      paintElectricSpark(ctx, p.size);
    } else if (p.chip) {
      ctx.rotate(Math.atan2(p.vy, p.vx) + (p.max - p.life) * 0.007);
      ctx.fillRect(-p.size * 1.4, -p.size * 0.5, p.size * 2.8, p.size);
    } else if (p.flourish) {
      paintCompanionFlourish(ctx, p);
    } else if (p.accent === 'heart') {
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
    } else if (p.accent === 'puff') {
      const expansion = 1 + (1 - p.life / p.max) * 0.7;
      ctx.scale(expansion, expansion);
      ctx.beginPath();
      ctx.arc(-p.size * 0.7, 0, p.size * 0.75, 0, Math.PI * 2);
      ctx.arc(0, -p.size * 0.3, p.size, 0, Math.PI * 2);
      ctx.arc(p.size * 0.8, 0, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.accent === 'leaf') {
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
    } else if (p.accent === 'ember') {
      ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.65, p.size * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.ring) {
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
    } else if (p.water) {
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
    } else if (p.shell) {
      ctx.rotate(p.shell * (p.max - p.life) * 0.004);
      ctx.strokeStyle = '#f8ffed';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        p.size,
        p.shell < 0 ? 0 : Math.PI,
        p.shell < 0 ? Math.PI : Math.PI * 2,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.star) {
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
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return particles;
}
