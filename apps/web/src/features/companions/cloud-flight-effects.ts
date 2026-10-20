import type { CompanionParticle, EffectSample } from './companion-effects';

type Flight = {
  x: number;
  y: number;
  angle: number;
  time: number;
  carry: number;
  active: boolean;
  births: number[];
};
export const cloudFlightLimits = { rate: 76, life: 560, perBody: 48 } as const;

/** Time-based spray: free particles retain their own motion after leaving the cloud. */
export class CloudFlightEffects {
  private readonly flights = new WeakMap<object, Flight>();
  update(
    particles: CompanionParticle[],
    identity: object,
    sample: EffectSample,
    time: number,
    random: () => number = Math.random,
  ) {
    const vx = sample.vx ?? 0,
      vy = sample.vy ?? 0,
      speed = Math.hypot(vx, vy);
    const flying =
      !!sample.flying && sample.expression !== 'sleepy' && speed >= 7;
    let flight = this.flights.get(identity);
    if (!flight) {
      flight = {
        x: sample.x,
        y: sample.y,
        angle: Math.atan2(vy, vx),
        time,
        carry: 1,
        active: false,
        births: [],
      };
      this.flights.set(identity, flight);
    }
    if (!flying) {
      flight.active = false;
      flight.time = time;
      return;
    }
    const elapsed = Math.max(0, time - flight.time),
      heading = Math.atan2(vy, vx);
    const restart =
      !flight.active ||
      elapsed > 120 ||
      Math.hypot(sample.x - flight.x, sample.y - flight.y) > sample.w * 4;
    if (restart) {
      flight.x = sample.x;
      flight.y = sample.y;
      flight.angle = heading;
      flight.carry = 1;
    }
    const dt = restart ? 0 : Math.min(elapsed, 80);
    flight.angle +=
      Math.atan2(
        Math.sin(heading - flight.angle),
        Math.cos(heading - flight.angle),
      ) *
      (1 - Math.exp(-dt / 65));
    flight.carry += (dt * cloudFlightLimits.rate) / 1000;
    while (
      flight.births.length &&
      flight.births[0]! <= time - cloudFlightLimits.life
    )
      flight.births.shift();
    if (!particles.length) flight.births.length = 0;
    const count = Math.min(
      Math.floor(flight.carry),
      cloudFlightLimits.perBody - flight.births.length,
    );
    flight.carry -= Math.floor(flight.carry);
    const dx = Math.cos(flight.angle),
      dy = Math.sin(flight.angle),
      unit = sample.w / 70;
    for (let n = 0; n < count; n++) {
      const t = (n + 0.5) / count,
        spread = (random() - 0.5) * sample.w * 0.55;
      const sideSpeed = (random() - 0.5) * 46 * unit;
      const speed = (42 + random() * 80) * unit;
      const life = 300 + random() * 260,
        variant = random();
      particles.push({
        x:
          flight.x +
          (sample.x - flight.x) * t -
          dx * sample.w * 0.24 -
          dy * spread,
        y:
          flight.y +
          (sample.y - flight.y) * t -
          dy * sample.h * 0.22 +
          dx * spread,
        vx: -dx * speed - dy * sideSpeed + vx * 0.1,
        vy: -dy * speed + dx * sideSpeed + vy * 0.1,
        gravity: -5 * unit,
        life,
        max: life,
        size:
          (variant < 0.22 ? 3.1 + random() * 1.8 : 1 + random() * 1.6) * unit,
        color:
          variant < 0.22 ? '#dff6ff' : variant > 0.8 ? '#c5d9ff' : '#a9e9fa',
        star: false,
        opacity: 0.9,
        flourish: { kind: 'cloud-flight', angle: flight.angle, phase: variant },
      });
      flight.births.push(time);
    }
    flight.x = sample.x;
    flight.y = sample.y;
    flight.time = time;
    flight.active = true;
    if (particles.length > 300) particles.splice(0, particles.length - 300);
  }
}
