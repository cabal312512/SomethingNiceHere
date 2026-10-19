import { calculatorMount } from '../calculator-behavior';
import { paintCombatReticle } from './dash-paint';
import {
  combatId,
  combatRayLength,
  type Combatant,
  type LaserSegment,
} from './model';
import type { CalculatorWeapons } from './calculator-weapons';
import { prismOutline, type PrismShields } from './prism-shields';
import type { CalculatorReplicas } from './calculator-replicas';
const tau = Math.PI * 2;
const prismPaths = new Map<string, Path2D>();
function cachedPrismPath(radius: number, x: number, y: number) {
  if (typeof Path2D === 'undefined') return;
  const key = `${radius}:${x}:${y}`;
  let path = prismPaths.get(key);
  if (!path) {
    path = new Path2D();
    for (const [n, p] of prismOutline.entries()) {
      if (n) path.lineTo(p[0] * radius + x, p[1] * radius + y);
      else path.moveTo(p[0] * radius + x, p[1] * radius + y);
    }
    path.closePath();
    if (prismPaths.size >= 12)
      prismPaths.delete(prismPaths.keys().next().value!);
    prismPaths.set(key, path);
  }
  return path;
}

export function paintPrismBeam(
  ctx: CanvasRenderingContext2D,
  leg: LaserSegment,
  size: number,
  now: number,
) {
  ctx.save();
  ctx.translate(leg.x, leg.y);
  ctx.rotate(leg.angle);
  ctx.lineCap = 'round';
  const light = ctx.createLinearGradient(0, 0, Math.max(1, leg.length), 0);
  light.addColorStop(0, '#e5ffff');
  light.addColorStop(0.2, '#72c5ff');
  light.addColorStop(1, '#d5eeff');
  for (const [w, a, color] of [
    [24, 0.13, '#388fff'],
    [9, 0.7, light],
    [2, 0.98, '#f1ffff'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = a;
    ctx.lineWidth = (w * size) / 50;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(leg.length, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c1f4ff';
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 0.8;
  for (let n = 0; n < 9; n++) {
    const x = (now * 1.7 + n * 79) % Math.max(1, leg.length);
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.lineTo(x + 10, -2);
    ctx.stroke();
  }
  ctx.restore();
}
export function paintPrismShields(
  ctx: CanvasRenderingContext2D,
  shields: PrismShields,
  now: number,
  reduced: boolean,
) {
  for (const s of shields.active) {
    const fade = Math.min(1, (now - s.start) / 180, (s.end - now) / 250),
      r = s.size * 0.74,
      d = s.size * 0.15;
    if (fade <= 0) continue;
    const outline = (radius: number, mode: 'fill' | 'stroke', x = 0, y = 0) => {
      const path = cachedPrismPath(radius, x, y);
      if (path) {
        if (mode === 'fill') ctx.fill(path);
        else ctx.stroke(path);
        return;
      }
      ctx.beginPath();
      for (const [n, p] of prismOutline.entries()) {
        if (n) ctx.lineTo(p[0] * radius + x, p[1] * radius + y);
        else ctx.moveTo(p[0] * radius + x, p[1] * radius + y);
      }
      ctx.closePath();
      if (mode === 'fill') ctx.fill();
      else ctx.stroke();
    };
    ctx.save();
    ctx.translate(s.x, s.y);
    const face = ctx.createLinearGradient(-r, -r, r, r);
    face.addColorStop(0, '#e6faff35');
    face.addColorStop(0.38, '#6bb7ff12');
    face.addColorStop(1, '#4188ed3b');
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#ecffff');
    rim.addColorStop(0.35, '#70c2ff');
    rim.addColorStop(0.7, '#4294ef');
    rim.addColorStop(1, '#c8eeff');
    ctx.globalAlpha = fade * 0.65;
    ctx.fillStyle = '#87c4ff13';
    ctx.strokeStyle = '#6eaff6';
    ctx.lineWidth = 1;
    outline(r, 'fill', d, -d);
    outline(r, 'stroke', d, -d);
    // Four cut corner facets join the offset rear pane to the front optical face.
    for (const n of [1, 3, 5, 7]) {
      const a = prismOutline[n]!,
        b = prismOutline[(n + 1) % 8]!;
      ctx.globalAlpha = fade * 0.48;
      ctx.fillStyle = n < 4 ? '#8ac9ff38' : '#b4dfff22';
      ctx.beginPath();
      ctx.moveTo(a[0] * r, a[1] * r);
      ctx.lineTo(b[0] * r, b[1] * r);
      ctx.lineTo(b[0] * r + d, b[1] * r - d);
      ctx.lineTo(a[0] * r + d, a[1] * r - d);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#addaff';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    ctx.globalAlpha = fade;
    ctx.fillStyle = face;
    outline(r, 'fill');
    for (const [width, alpha] of [
      [7, 0.13],
      [2.2, 0.95],
      [0.65, 1],
    ]) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = width!;
      ctx.globalAlpha = fade * alpha!;
      outline(r, 'stroke');
    }
    ctx.globalAlpha = fade * 0.42;
    ctx.lineWidth = 0.65;
    outline(r * 0.87, 'stroke');
    // Detached corner prisms emphasize the cut silhouette without filling the face.
    for (const n of [1, 3, 5, 7]) {
      const a = prismOutline[n]!,
        b = prismOutline[(n + 1) % 8]!,
        mx = (a[0] + b[0]) / 2,
        my = (a[1] + b[1]) / 2;
      ctx.globalAlpha = fade * 0.94;
      ctx.strokeStyle = '#e5faff';
      ctx.fillStyle = '#abdfff3b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a[0] * r * 1.06, a[1] * r * 1.06);
      ctx.lineTo(mx * r * 1.22, my * r * 1.22);
      ctx.lineTo(b[0] * r * 1.06, b[1] * r * 1.06);
      ctx.lineTo(mx * r * 1.05, my * r * 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#78c9ff';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(
        mx * r * 1.1 - (b[0] - a[0]) * r * 0.15,
        my * r * 1.1 - (b[1] - a[1]) * r * 0.15,
      );
      ctx.lineTo(
        mx * r * 1.1 + (b[0] - a[0]) * r * 0.15,
        my * r * 1.1 + (b[1] - a[1]) * r * 0.15,
      );
      ctx.stroke();
    }
    ctx.strokeStyle = '#d2f0ff';
    ctx.globalAlpha = fade * 0.16;
    ctx.lineWidth = 0.6;
    for (const n of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.86, (n * r) / 3);
      ctx.lineTo(r * 0.86, (n * r) / 3);
      ctx.stroke();
    }
    ctx.globalAlpha = fade * 0.6;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.79, -r * 0.24);
    ctx.lineTo(-r * 0.24, -r * 0.79);
    ctx.moveTo(-r * 0.7, r * 0.03);
    ctx.lineTo(r * 0.03, -r * 0.7);
    ctx.stroke();
    if (!reduced) {
      for (const offset of [0, 4]) {
        const p = (now * 0.00065 + offset) % 8,
          side = Math.floor(p),
          t = p % 1,
          a = prismOutline[side]!,
          b = prismOutline[(side + 1) % 8]!;
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#efffff';
        ctx.beginPath();
        ctx.arc(
          (a[0] + (b[0] - a[0]) * t) * r,
          (a[1] + (b[1] - a[1]) * t) * r,
          1.8,
          0,
          tau,
        );
        ctx.fill();
      }
    }
    const impact = 1 - (now - s.impactAt) / 240;
    if (impact > 0) {
      ctx.globalAlpha = impact * fade * 0.7;
      ctx.strokeStyle = '#efffff';
      ctx.lineWidth = 3;
      outline(r, 'stroke');
    }
    ctx.restore();
  }
}
export function paintCalculatorWeapons(
  ctx: CanvasRenderingContext2D,
  weapons: CalculatorWeapons,
  actors: readonly Combatant[],
  now: number,
  width: number,
  height: number,
  reduced: boolean,
  foreground = ctx,
) {
  for (const a of actors) {
    if (a.kind !== 'calculator') continue;
    const u = weapons.units.get(combatId(a));
    if (!u) continue;
    const angle = u.angle,
      port = calculatorMount(a, angle);
    if (u?.scan) {
      const target = actors.find((a) => combatId(a) === u.scan?.lock);
      const length = target
        ? Math.hypot(target.x - port.x, target.y - port.y)
        : combatRayLength(port, angle, width, height);
      ctx.save();
      ctx.lineCap = 'round';
      for (const [w, alpha] of [
        [4, 0.15],
        [0.9, 0.9],
      ]) {
        ctx.globalAlpha = alpha!;
        ctx.lineWidth = w!;
        ctx.strokeStyle = u.scan.lock ? '#ff849b' : '#ffb0b5';
        ctx.beginPath();
        ctx.moveTo(port.x, port.y);
        ctx.lineTo(
          target?.x ?? port.x + Math.cos(angle) * length,
          target?.y ?? port.y + Math.sin(angle) * length,
        );
        ctx.stroke();
      }
      ctx.restore();
      if (target)
        paintCombatReticle(
          foreground,
          {
            size: target.size * 0.34,
            lock: target,
            start: u.scan.lockedAt ?? now,
          },
          now,
          reduced,
          'red',
        );
    }
    u?.bolts.paint(ctx, now, reduced);
  }
}
export function paintReplicaTransitions(
  ctx: CanvasRenderingContext2D,
  replicas: CalculatorReplicas,
  now: number,
  reduced: boolean,
) {
  for (const flash of replicas.flashes) {
    const p = (now - flash.start) / 900;
    if (p < 0 || p > 1) continue;
    for (const [point, reverse] of [
      [flash, false],
      [flash.to, true],
    ] as const) {
      const r = flash.size * (reverse ? 1.35 - p : 0.5 + p),
        alpha = (1 - p) * 0.8;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate((reverse ? -1 : 1) * p * 0.3);
      ctx.strokeStyle = '#8bd7ff';
      ctx.globalAlpha = alpha * 0.18;
      ctx.lineWidth = 6;
      ctx.strokeRect(-r * 0.65, -r * 0.8, r * 1.3, r * 1.6);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-r * 0.65, -r * 0.8, r * 1.3, r * 1.6);
      for (let n = 0; n < (reduced ? 6 : 18); n++) {
        const a = n * 2.399,
          d = r * (0.8 + (n % 3) * 0.18);
        ctx.fillStyle = n % 3 ? '#8fcaff' : '#ecffff';
        ctx.globalAlpha = alpha;
        ctx.fillRect(
          Math.cos(a) * d,
          Math.sin(a) * d,
          n % 3 ? 1.5 : 3,
          n % 3 ? 1.5 : 3,
        );
      }
      ctx.restore();
    }
  }
}
