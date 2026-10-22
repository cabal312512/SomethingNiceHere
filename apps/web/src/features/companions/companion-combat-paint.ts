import { paintSproutMagicCircle } from './combat/sprout-circle-paint';
export { paintSproutMagicCircle } from './combat/sprout-circle-paint';
import { paintSeekerProjectile } from './combat/seeker-paint';
export { paintSeekerProjectile } from './combat/seeker-paint';
import {
  combatRayLength,
  laserTiming,
  novaTiming,
  combatImpactDuration,
  type CompanionCombat,
  type CombatMissile,
  type CombatRay,
  type CombatBlast,
  type NovaAura,
  type CombatWave,
} from './companion-combat';
import { paintCometDashes, paintDashImpact } from './combat/dash-paint';
import { paintVerdantShields } from './combat/defense-paint';
import { paintFlameBreath } from './combat/flame-paint';
import { paintEmberInfernos } from './combat/ember-inferno-paint';
import { paintMeteorStorms } from './combat/meteor-storm-paint';
import { paintStarNets } from './combat/star-net-paint';
import { paintCometLaserBeam } from './combat/laser-beam-paint';
import { paintCalculatorPulses } from './combat/calculator-pulse-paint';
import { paintSkillInterruptions } from './combat/skill-interruptions-paint';
import { paintCalculatorDeathWave } from './combat/death-wave-paint';
import { paintEntityBuffs } from '../entities/buff-paint';
import { combatId } from './combat/model';
import {
  paintCalculatorWeapons,
  paintPrismShields,
  paintPrismBeam,
  paintReplicaTransitions,
} from './combat/calculator-paint';
import { tau, clamp, dot, star, drop, ribbon } from './combat/paint-primitives';
export function paintCompanionLaser(
  ctx: CanvasRenderingContext2D,
  shot: Pick<CombatRay, 'x' | 'y' | 'angle' | 'size' | 'start' | 'duration'> & {
    length?: number;
  },
  now: number,
  width: number,
  height: number,
) {
  const age = now - shot.start;
  if (age < 0 || age >= shot.duration) return;
  const activeEnd = laserTiming.charge + laserTiming.sustain;
  const charge = clamp(age / laserTiming.charge),
    firing = age >= laserTiming.charge && age < activeEnd;
  const fade =
    age < activeEnd ? 1 : clamp((shot.duration - age) / laserTiming.fade);
  const powerUp = clamp((age - laserTiming.charge) / 420);
  const length =
    shot.length ?? combatRayLength(shot, shot.angle, width, height);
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
    paintCometLaserBeam(ctx, length, shot.size, age, powerUp, power, fade);
  }
  ctx.translate(shot.size * 0.47, 0);
  if (age < laserTiming.charge)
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
  ribbon(
    ctx,
    shot.trail,
    '#7ee8e4',
    2.4,
    fade * 0.4,
    Math.max(0, shot.trail.length - 7),
  );
  ribbon(
    ctx,
    shot.trail,
    '#ddfff3',
    0.8,
    fade * 0.8,
    Math.max(0, shot.trail.length - 5),
  );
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
function smallImpact(
  ctx: CanvasRenderingContext2D,
  blast: CombatBlast,
  p: number,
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
    for (let n = 0; n < 9; n++) {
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
    for (let n = 0; n < 7; n++) {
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
    for (let n = 0; n < 10; n++) {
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
/** Shared homing-star explosion, also used by authored decorative volleys. */
export function paintSeekerImpact(
  ctx: CanvasRenderingContext2D,
  blast: Pick<CombatBlast, 'x' | 'y' | 'radius'>,
  p: number,
) {
  const r = blast.radius * (0.15 + (1 - (1 - p) ** 3));
  ctx.save();
  ctx.translate(blast.x, blast.y);
  const color = '#b3ffe4';
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  glow.addColorStop(0, '#fffbd2aa');
  glow.addColorStop(0.25, '#caffdf66');
  glow.addColorStop(1, '#91ffe000');
  ctx.globalAlpha = (1 - p) * 0.95;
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
    ctx.lineWidth = 3.4 * (1 - p) + 0.4;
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
  for (let n = 0; n < 18; n++) {
    const a = n * 2.399 + p * 0.2,
      radius = r * (0.75 + (n % 3) * 0.17);
    ctx.globalAlpha = (1 - p) * 0.9;
    ctx.strokeStyle = n % 3 ? color : '#fff1b9';
    ctx.lineWidth = n % 3 ? 1.3 : 2.5;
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
function nova(
  ctx: CanvasRenderingContext2D,
  aura: NovaAura,
  now: number,
  width: number,
  height: number,
) {
  if (aura.detonated) return;
  const age = now - aura.start,
    charge = clamp(age / novaTiming.charge);
  const progress = clamp((age - novaTiming.charge) / novaTiming.spin);
  const angle = aura.angle;
  const radius = aura.size * (0.8 + charge * 0.17);
  const fade = clamp(age / 220);
  ctx.save();
  ctx.translate(aura.x, aura.y);
  if (age >= novaTiming.charge)
    for (let n = 0; n < novaTiming.rays; n++) {
      const direction = angle + (n * tau) / novaTiming.rays;
      const length =
        aura.segments?.[n]?.[0]?.length ??
        combatRayLength(aura, direction, width, height);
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
  foreground = ctx,
  options: {
    waves?: boolean;
    buffs?: boolean;
  } = {},
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paintCometDashes(ctx, combat.dashes, now, foreground);
  paintEmberInfernos(ctx, combat.infernos, now, foreground);
  paintMeteorStorms(ctx, combat.meteors, now, foreground);
  paintStarNets(ctx, combat.starNets, now);
  paintCalculatorPulses(ctx, combat.pulses, now);
  paintSkillInterruptions(foreground, combat.interruptions, now);
  for (const aura of combat.auras) {
    if (aura.kind === 'starstorm') paintSproutMagicCircle(ctx, aura, now);
    else nova(ctx, aura, now, width, height);
  }
  if (options.waves !== false)
    paintCombatWaves(ctx, combat.waves, now, width, height);
  for (const shot of combat.attacks) {
    if (now < shot.start) continue;
    if (shot.kind === 'laser') {
      paintCompanionLaser(
        ctx,
        { ...shot, length: shot.segments?.[0]?.length },
        now,
        width,
        height,
      );
      for (const leg of shot.segments?.slice(1) ?? [])
        paintPrismBeam(ctx, leg, shot.size, now);
    } else if (shot.kind === 'flame') paintFlameBreath(ctx, shot, now);
    else if (shot.kind === 'seeker') paintSeekerProjectile(ctx, shot, now);
    else water(ctx, shot, now);
  }
  for (const blast of combat.blasts) {
    const p = clamp((now - blast.start) / combatImpactDuration(blast.kind));
    if (p >= 1) continue;
    if (blast.kind === 'dash') {
      paintDashImpact(ctx, blast, p);
      continue;
    }
    if (blast.kind !== 'seeker') {
      smallImpact(ctx, blast, p);
      continue;
    }
    paintSeekerImpact(ctx, blast, p);
  }
  paintVerdantShields(ctx, combat.shields, now);
  for (const aura of combat.auras)
    if (aura.kind === 'nova' && !aura.detonated)
      for (const ray of aura.segments ?? [])
        for (const leg of ray.slice(1))
          paintPrismBeam(ctx, leg, aura.size, now);
  paintPrismShields(ctx, combat.prisms, now);
  paintCalculatorWeapons(
    ctx,
    combat.calculators,
    combat.actors,
    now,
    width,
    height,
    foreground,
  );
  paintReplicaTransitions(ctx, combat.replicas, now);
  if (options.buffs !== false && !combat.buffs.empty)
    paintEntityBuffs(
      ctx,
      combat.buffs,
      combat.targets.map((a) => ({ ...a, id: combatId(a) })),
      now,
    );
  ctx.restore();
}
export function paintCombatWaves(
  ctx: CanvasRenderingContext2D,
  waves: readonly CombatWave[],
  now: number,
  width: number,
  height: number,
) {
  for (const wave of waves)
    if (wave.kind === 'calculator-death')
      paintCalculatorDeathWave(ctx, wave, now, width, height);
    else shockwave(ctx, wave, now, width, height);
}
