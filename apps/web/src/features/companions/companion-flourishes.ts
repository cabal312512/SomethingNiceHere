import type { CompanionKind } from '@snh/contracts/companions';
import type { CompanionParticle, EffectSample } from './companion-effects';
import { emitCloudFlight } from './cloud-flight-effects';

export type CompanionFlourish = {
  kind:
    | 'water-ribbon'
    | 'elastic-wave'
    | 'heat'
    | 'wind'
    | 'crystal-glint'
    | 'wave'
    | 'bubble'
    | 'pollen'
    | 'petal-trace'
    | 'constellation'
    | 'meteor'
    | 'firefly'
    | 'cloud-flight';
  phase: number;
  angle: number;
};
type Detail = {
  kind: CompanionFlourish['kind'];
  dx: number;
  dy: number;
  size: number;
  color: string;
  vx?: number;
  vy?: number;
  gravity?: number;
  life?: number;
  angle?: number;
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** A separate, short light-particle event, selected by the random scheduler. */
export function emitCompanionFlourish(
  particles: CompanionParticle[],
  kind: CompanionKind,
  sample: EffectSample,
  strength: number,
  random: () => number = Math.random,
) {
  const w = sample.w,
    h = sample.h,
    u = clamp(w / 62, 0.45, 1.6) * Math.sqrt(clamp(strength, 0.8, 1.3));
  const add = (detail: Detail) => {
    const life = (detail.life ?? 1350) * 1.15;
    particles.push({
      x: sample.x + detail.dx,
      y: sample.y + detail.dy,
      vx: (detail.vx ?? 0) * u,
      vy: (detail.vy ?? -8) * u,
      gravity: (detail.gravity ?? 0) * u,
      life,
      max: life,
      color: detail.color,
      size: detail.size * u * 1.15,
      star: false,
      opacity: 1,
      flourish: {
        kind: detail.kind,
        phase: random() * Math.PI * 2,
        angle: detail.angle ?? 0,
      },
    });
  };
  switch (kind) {
    case 'sprout':
      for (const side of [-1, 1])
        add({
          kind: 'water-ribbon',
          dx: side * w * 0.56,
          dy: h * 0.1,
          size: 11,
          color: side < 0 ? '#52e6c4' : '#b3ffe9',
          vx: side * 9,
          vy: -15,
          angle: side * 0.5,
          life: 1100,
        });
      break;
    case 'pudding':
      for (let n = 0; n < 3; n++)
        add({
          kind: 'elastic-wave',
          dx: (n - 1) * w * 0.45,
          dy: h * (n === 1 ? -0.5 : 0.32),
          size: n === 1 ? 3.5 : 4.5,
          color: n % 2 ? '#ffe7a4' : '#f5c36a',
          vx: (n - 1) * 20,
          vy: -28 - n * 7,
          gravity: 65,
          angle: n * 0.4,
        });
      break;
    case 'ember':
      for (let n = 0; n < 3; n++)
        add({
          kind: 'heat',
          dx: (n - 1) * w * 0.43,
          dy: -h * (n === 1 ? 0.56 : 0.1),
          size: n === 1 ? 7 : 5,
          color: n === 1 ? '#ffbd67' : '#ff8e75',
          vx: (n - 1) * 12,
          vy: -42 - n * 6,
          gravity: -8,
          life: 1000,
        });
      break;
    case 'cloud':
      for (const side of [-1, 1])
        add({
          kind: 'wind',
          dx: side * w * 0.72,
          dy: side * h * 0.1,
          size: 14,
          color: '#c9efff',
          vx: side * 16,
          vy: -5,
          angle: side < 0 ? Math.PI : 0,
          life: 1600,
        });
      break;
    case 'pebble':
      for (let n = 0; n < 4; n++) {
        const side = n % 2 ? 1 : -1;
        add({
          kind: 'crystal-glint',
          dx: side * w * 0.45,
          dy: h * 0.34,
          size: 3.5 + n * 0.5,
          color: n % 2 ? '#b4b9ef' : '#8c94d9',
          vx: side * (24 + n * 6),
          vy: -32 - n * 8,
          gravity: 85,
          angle: n * 0.7,
          life: 950,
        });
      }
      break;
    case 'tide':
      add({
        kind: 'wave',
        dx: 0,
        dy: h * 0.48,
        size: 24,
        color: '#5ad8cb',
        vy: 0,
        life: 1050,
      });
      for (let n = 0; n < 3; n++)
        add({
          kind: 'bubble',
          dx: w * (0.48 + n * 0.08),
          dy: h * (0.25 - n * 0.3),
          size: 2.3 + n * 0.7,
          color: '#c2fff0',
          vx: 7,
          vy: -20 - n * 4,
          life: 1400,
        });
      break;
    case 'moss':
      for (let n = 0; n < 5; n++)
        add({
          kind: 'pollen',
          dx: (n - 2) * w * 0.24,
          dy: -h * 0.38,
          size: n % 2 ? 1.8 : 3,
          color: n % 2 ? '#ffe68d' : '#afdb78',
          vx: (n - 2) * 10,
          vy: -25 - (2 - Math.abs(n - 2)) * 11,
          gravity: 9,
          life: 1650,
        });
      break;
    case 'plum':
      for (let n = 0; n < 3; n++)
        add({
          kind: 'petal-trace',
          dx: (n - 1.5) * w * 0.36,
          dy: -h * (0.32 + n * 0.12),
          size: 4.5 + n * 0.4,
          color: n === 1 ? '#d9a2ed' : '#f5a5cb',
          vx: 13 + n * 4,
          vy: -12,
          gravity: 16,
          angle: n * 0.8,
          life: 1800,
        });
      break;
    case 'comet':
      add({
        kind: 'constellation',
        dx: -w * 0.58,
        dy: -h * 0.42,
        size: 16,
        color: '#d0b5ff',
        vx: -3,
        vy: -5,
        life: 1500,
      });
      for (const side of [-1, 1])
        add({
          kind: 'meteor',
          dx: side * w * 0.57,
          dy: h * 0.13,
          size: 6,
          color: side < 0 ? '#ffeab0' : '#c8afff',
          vx: side * 26,
          vy: -28,
          angle: side * 0.45,
          life: 1000,
        });
      break;
    case 'lantern':
      for (let n = 0; n < 4; n++)
        add({
          kind: 'firefly',
          dx: (n % 2 ? 1 : -1) * w * (0.51 + n * 0.05),
          dy: h * (0.3 - n * 0.22),
          size: 3.1,
          color: n % 2 ? '#ffe4a2' : '#ffc17f',
          vx: (n % 2 ? 1 : -1) * 4,
          vy: -9 - n * 3,
          life: 1800,
        });
      break;
  }
}

export { paintCompanionFlourish } from './companion-flourish-paint';

/** Each body gets independent occasional events; original accents are untouched.
 * Weak keys also discard the schedule when a scene or companion is removed. */
export class CompanionFlourishes {
  private next = new WeakMap<object, number>();
  private flight = new WeakMap<object, number>();
  update(
    particles: CompanionParticle[],
    identity: object,
    kind: CompanionKind,
    sample: EffectSample,
    time: number,
    reduced = false,
    random: () => number = Math.random,
  ) {
    if (reduced) return;
    if (
      kind === 'cloud' &&
      sample.flying &&
      sample.expression !== 'sleepy' &&
      time >= (this.flight.get(identity) ?? 0)
    ) {
      emitCloudFlight(particles, sample, time);
      this.flight.set(identity, time + 110);
    }
    const next = this.next.get(identity);
    if (next === undefined) {
      this.next.set(identity, time + 2200 + random() * 5000);
      return;
    }
    if (time < next) return;
    this.next.set(identity, time + 7000 + random() * 6000);
    if (random() < 0.45)
      emitCompanionFlourish(particles, kind, sample, 1, random);
  }
}
