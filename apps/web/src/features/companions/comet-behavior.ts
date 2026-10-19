import type { CompanionExpression } from './CompanionArt';
import type { CompanionParticle } from './companion-effects';
import { emitCometBlink, emitCometTrail } from './comet-effects';

export type FlightBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  wake(): void;
  sync?(): void;
};
export type FlightSpace = {
  width: number;
  height: number;
  floor: number;
  project?: (point: { x: number; y: number }) => { x: number; y: number };
  navigate?: (
    from: { x: number; y: number },
    goal: { x: number; y: number },
  ) => { x: number; y: number };
  active?: boolean;
  /** Optional activity multiplier. Defaults preserve the ordinary shared flight. */
  tempo?: number;
};
type Flight = {
  mode: 'loop' | 'dash' | 'blink' | 'hover';
  start: number;
  end: number;
  x: number;
  y: number;
  ox: number;
  oy: number;
  phase: number;
  blinked: boolean;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Star's quick, frequent flight choices are shared by every companion surface. */
export class CometFlight {
  private flights = new WeakMap<object, Flight>();
  update(
    body: FlightBody,
    size: number,
    time: number,
    dt: number,
    space: FlightSpace,
    particles: CompanionParticle[],
    reduced = false,
    random: () => number = Math.random,
  ): CompanionExpression {
    const tempo = reduced ? 1 : clamp(space.tempo ?? 1, 1, 3);
    let flight = this.flights.get(body);
    if (!flight || time >= flight.end) {
      const choice = reduced ? 0.95 : random();
      const mode =
        choice < 0.2 + (tempo - 1) * 0.07
          ? 'blink'
          : choice < (space.active ? 0.58 : 0.48)
            ? 'dash'
            : choice < (tempo > 1 ? 0.99 : space.active ? 0.94 : 0.79)
              ? 'loop'
              : 'hover';
      flight = {
        mode,
        start: time,
        end:
          time +
          (mode === 'dash'
            ? 850
            : mode === 'blink'
              ? 1100
              : (space.active ? 1700 : 2800) +
                random() * (space.active ? 1700 : 2400)) /
            tempo,
        ox: body.x,
        oy: body.y,
        x: clamp(
          space.width * (0.12 + random() * 0.76),
          size,
          space.width - size,
        ),
        y: clamp(
          space.height *
            ((tempo > 1 ? 0.12 : 0.16) + random() * (tempo > 1 ? 0.74 : 0.45)),
          size,
          space.floor - size,
        ),
        phase: random() * Math.PI * 2,
        blinked: false,
      };
      this.flights.set(body, flight);
    }
    const t = clamp((time - flight.start) / (flight.end - flight.start), 0, 1);
    let x = flight.x,
      y = flight.y;
    if (space.project) ({ x, y } = space.project({ x, y }));
    if (flight.mode === 'blink' && t > 0.42 && !flight.blinked) {
      const from = { x: body.x, y: body.y };
      body.x = x;
      body.y = y;
      body.vx = body.vy = 0;
      body.sync?.();
      flight.blinked = true;
      emitCometBlink(particles, from, { x, y }, size, reduced);
    }
    if (flight.mode === 'loop') {
      const radius = Math.min(space.width * 0.15, space.height * 0.2);
      x += Math.cos(t * Math.PI * 3 + flight.phase) * radius;
      y += Math.sin(t * Math.PI * 3 + flight.phase) * radius * 0.65;
    } else if (flight.mode === 'hover') {
      x += Math.sin(time * 0.002) * size * 0.5;
      y += Math.cos(time * 0.003) * size * 0.2;
    }
    x = clamp(x, size * 0.65, space.width - size * 0.65);
    y = clamp(y, size * 0.65, space.floor - size * 0.65);
    if (space.project) ({ x, y } = space.project({ x, y }));
    if (space.navigate && flight.mode !== 'blink')
      ({ x, y } = space.navigate(body, { x, y }));
    const fast = flight.mode === 'dash',
      gain = reduced ? 2 : (fast ? 15 : 5.5) * tempo,
      cap = reduced
        ? 90
        : Math.min(1400, space.width * (fast ? 1.6 : 0.9)) * tempo;
    const blend = 1 - Math.exp(-dt * (fast ? 9 : 4) * tempo);
    body.wake();
    body.vx += (clamp((x - body.x) * gain, -cap, cap) - body.vx) * blend;
    body.vy += (clamp((y - body.y) * gain, -cap, cap) - body.vy) * blend;
    body.omega += (-body.angle * 9 - body.omega * 3) * dt;
    emitCometTrail(
      particles,
      { x: body.x, y: body.y, vx: body.vx, vy: body.vy, w: size, h: size },
      time,
      dt * 1000,
      fast,
      reduced,
    );
    return flight.mode === 'blink'
      ? 'twinkle'
      : fast
        ? 'excited'
        : flight.mode === 'hover'
          ? 'looking'
          : 'happy';
  }
  interrupt(body: object) {
    this.flights.delete(body);
  }
}
